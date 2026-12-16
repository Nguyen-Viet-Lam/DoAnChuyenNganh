"""
Chuẩn bị, làm sạch, lọc trùng và chia split không rò rỉ dữ liệu cho NovelVerse AI:
- Hỗ trợ trộn 50-50 từ nguồn song ngữ công khai (TSV hoặc JSONL) + dữ liệu export từ NovelVerse.
- Hỗ trợ chuẩn hóa nguồn đơn (--input, ví dụ TSV/JSONL tự chuẩn bị) thành train/val/test JSONL.
- Chuẩn hóa Unicode NFC, lọc mojibake, lọc cặp ngôn ngữ, deduplicate và tách nhóm theo novelId/groupId.
- Không bao giờ tự tải dữ liệu qua mạng.
"""

import argparse
import hashlib
import json
import random
import re
import unicodedata
from pathlib import Path

MOJIBAKE_RE = re.compile(r"[\ufffd\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")
LATIN1_UTF8_ARTIFACT_RE = re.compile(r"(?:Ã.|Â.|Ð.|Ñ.){2,}")

LANGUAGE_ALIASES = {
    "zh": "zh",
    "zho": "zh",
    "zho_hans": "zh",
    "zh-cn": "zh",
    "en": "en",
    "eng": "en",
    "eng_latn": "en",
    "vi": "vi",
    "vie": "vi",
    "vie_latn": "vi",
}


def normalize_unicode_text(text: str) -> str:
    """Chuẩn hóa Unicode NFC và thu gọn khoảng trắng dòng đơn an toàn."""
    normalized = unicodedata.normalize("NFC", str(text or ""))
    normalized = normalized.replace("\r\n", "\n").replace("\r", "\n")
    return " ".join(normalized.split()).strip()


def normalize_language_tag(value: str) -> str:
    key = str(value or "").strip().lower()
    return LANGUAGE_ALIASES.get(key, key)


def looks_like_mojibake(text: str) -> bool:
    if not text:
        return False
    return bool(MOJIBAKE_RE.search(text) or LATIN1_UTF8_ARTIFACT_RE.search(text))


def _extract_group_id(row: dict) -> str:
    metadata = row.get("metadata") if isinstance(row.get("metadata"), dict) else {}
    return str(
        metadata.get("novelId")
        or metadata.get("groupId")
        or row.get("novelId")
        or row.get("groupId")
        or ""
    ).strip()


def read_pairs(path: Path, min_chars: int = 2, max_chars: int = 1800, stats: dict = None):
    pairs = []
    if not path.exists():
        raise FileNotFoundError(f"Không tìm thấy file dữ liệu: {path}")

    dropped = stats if stats is not None else {}
    for key in ("blank", "malformedTsv", "header", "usedForTrainingFalse", "tooShort", "tooLong", "mojibake"):
        dropped.setdefault(key, 0)

    is_tsv = path.suffix.lower() == ".tsv"
    for line_number, raw_line in enumerate(path.read_text(encoding="utf-8").splitlines(), start=1):
        if not raw_line.strip():
            dropped["blank"] += 1
            continue

        row = {}
        if is_tsv:
            parts = raw_line.rstrip("\r\n").split("\t")
            if len(parts) < 2:
                dropped["malformedTsv"] += 1
                continue
            src = normalize_unicode_text(parts[0])
            tgt = normalize_unicode_text(parts[1])
            if line_number == 1 and src.lower() in {"source", "input_text", "zh"} and tgt.lower() in {"target", "output_text", "vi"}:
                dropped["header"] += 1
                continue
            group_val = normalize_unicode_text(parts[2]) if len(parts) >= 3 else ""
            if group_val:
                row["metadata"] = {"groupId": group_val}
        else:
            try:
                parsed = json.loads(raw_line.strip())
            except json.JSONDecodeError as error:
                raise ValueError(f"{path}:{line_number} không phải JSONL hợp lệ: {error.msg}") from error
            if not isinstance(parsed, dict):
                raise ValueError(f"{path}:{line_number} phải là một JSON object")
            row = parsed
            src = normalize_unicode_text(row.get("input_text") or row.get("source") or "")
            tgt = normalize_unicode_text(row.get("output_text") or row.get("target") or "")

        if row.get("usedForTraining") is False:
            dropped["usedForTrainingFalse"] += 1
            continue
        if len(src) < min_chars or len(tgt) < min_chars:
            dropped["tooShort"] += 1
            continue
        if len(src) > max_chars or len(tgt) > max_chars:
            dropped["tooLong"] += 1
            continue
        if looks_like_mojibake(src) or looks_like_mojibake(tgt):
            dropped["mojibake"] += 1
            continue

        pair = {"input_text": src, "output_text": tgt}
        metadata = dict(row["metadata"]) if isinstance(row.get("metadata"), dict) else {}
        for top_key in ("novelId", "groupId", "sourceLanguage", "targetLanguage", "sourceId", "license"):
            if row.get(top_key) and not metadata.get(top_key):
                metadata[top_key] = row.get(top_key)
        if metadata:
            pair["metadata"] = metadata
        pairs.append(pair)
    return pairs


def pair_fingerprint(row):
    src = normalize_unicode_text(row.get("input_text", ""))
    tgt = normalize_unicode_text(row.get("output_text", ""))
    return hashlib.sha256(f"{src}\0{tgt}".encode("utf-8")).hexdigest()


def deduplicate(rows):
    seen = set()
    clean = []
    for row in rows:
        key = pair_fingerprint(row)
        if key in seen:
            continue
        seen.add(key)
        clean.append(row)
    return clean


def group_key(row):
    group_id = _extract_group_id(row)
    if group_id:
        return f"group:{group_id}"
    return f"row:{pair_fingerprint(row)}"


def matches_language_pair(row, source_lang, target_lang, require_metadata=False):
    metadata = row.get("metadata") if isinstance(row.get("metadata"), dict) else {}
    raw_source = metadata.get("sourceLanguage") or row.get("sourceLanguage") or ""
    raw_target = metadata.get("targetLanguage") or row.get("targetLanguage") or ""
    row_source = normalize_language_tag(raw_source)
    row_target = normalize_language_tag(raw_target)
    if not row_source or not row_target:
        return not require_metadata
    return (
        row_source == normalize_language_tag(source_lang)
        and row_target == normalize_language_tag(target_lang)
    )


def split_grouped(rows, rng, train_ratio=0.9):
    groups = {}
    for row in rows:
        groups.setdefault(group_key(row), []).append(row)

    group_items = list(groups.items())
    rng.shuffle(group_items)
    target_train = max(1, int(len(rows) * train_ratio))
    train_rows = []
    val_rows = []
    for _, grouped_rows in group_items:
        destination = train_rows if len(train_rows) < target_train else val_rows
        destination.extend(grouped_rows)

    if not val_rows and len(group_items) > 1:
        _, moved_rows = group_items[-1]
        moved_ids = {id(row) for row in moved_rows}
        train_rows = [row for row in train_rows if id(row) not in moved_ids]
        val_rows.extend(moved_rows)
    return train_rows, val_rows


def split_grouped_three_way(rows, rng, val_ratio=0.1, test_ratio=0.0):
    """Chia train/validation/test theo nhóm để tránh rò rỉ cùng novelId/groupId."""
    if test_ratio <= 0:
        train_rows, val_rows = split_grouped(rows, rng, train_ratio=max(0.1, 1.0 - val_ratio))
        return train_rows, val_rows, []

    groups = {}
    for row in rows:
        groups.setdefault(group_key(row), []).append(row)

    group_items = list(groups.items())
    if len(group_items) < 3:
        raise RuntimeError("Cần ít nhất 3 nhóm dữ liệu độc lập để chia train/validation/test.")

    rng.shuffle(group_items)
    total_rows = len(rows)
    target_test = max(1, int(total_rows * test_ratio))
    target_val = max(1, int(total_rows * val_ratio))

    test_rows = []
    val_rows = []
    train_rows = []
    for index, (_, grouped_rows) in enumerate(group_items):
        remaining_groups = len(group_items) - index
        if len(test_rows) < target_test and remaining_groups >= 3:
            test_rows.extend(grouped_rows)
        elif len(val_rows) < target_val and remaining_groups >= 2:
            val_rows.extend(grouped_rows)
        else:
            train_rows.extend(grouped_rows)

    if not test_rows:
        test_rows.extend(group_items[0][1])
        train_rows = [r for r in train_rows if r not in test_rows]
    if not val_rows:
        val_rows.extend(group_items[1][1])
        train_rows = [r for r in train_rows if r not in val_rows]
    if not train_rows:
        raise RuntimeError("Không đủ nhóm dữ liệu còn lại cho tập train sau khi tách validation/test.")
    return train_rows, val_rows, test_rows


def _prepare_single_source(args, rng):
    dropped = {}
    parsed = read_pairs(args.input, min_chars=args.min_chars, max_chars=args.max_chars, stats=dropped)
    deduped = deduplicate(parsed)
    dropped["duplicate"] = len(parsed) - len(deduped)
    rows = [
        row for row in deduped
        if matches_language_pair(row, args.source_lang, args.target_lang, require_metadata=False)
    ]
    dropped["languageMismatch"] = len(deduped) - len(rows)
    if not rows:
        raise RuntimeError("Nguồn dữ liệu đầu vào rỗng sau khi làm sạch và lọc ngôn ngữ.")
    train_rows, val_rows, test_rows = split_grouped_three_way(
        rows, rng, val_ratio=args.val_ratio, test_ratio=args.test_ratio
    )
    if not val_rows:
        raise RuntimeError("Không thể tạo tập validation độc lập từ nguồn đầu vào.")
    rng.shuffle(train_rows)
    rng.shuffle(val_rows)
    rng.shuffle(test_rows)
    report = {
        "mode": "single-source",
        "status": "DRY_RUN" if args.dry_run else "WRITTEN",
        "eligibleRows": len(rows),
        "droppedReasons": dropped,
        "trainRows": len(train_rows),
        "validationRows": len(val_rows),
        "testRows": len(test_rows),
        "seed": args.seed,
        "sourceLanguage": normalize_language_tag(args.source_lang),
        "targetLanguage": normalize_language_tag(args.target_lang),
    }
    return train_rows, val_rows, test_rows, report


def _prepare_balanced_sources(args, rng):
    public_dropped = {}
    novel_dropped = {}
    public_parsed = read_pairs(args.public, min_chars=args.min_chars, max_chars=args.max_chars, stats=public_dropped)
    novel_parsed = read_pairs(args.novelverse, min_chars=args.min_chars, max_chars=args.max_chars, stats=novel_dropped)
    public_rows = deduplicate(public_parsed)
    novel_rows = deduplicate(novel_parsed)
    public_dropped["duplicate"] = len(public_parsed) - len(public_rows)
    novel_dropped["duplicate"] = len(novel_parsed) - len(novel_rows)

    public_lang_ok = [
        row for row in public_rows
        if matches_language_pair(row, args.source_lang, args.target_lang)
    ]
    novel_lang_ok = [
        row for row in novel_rows
        if matches_language_pair(row, args.source_lang, args.target_lang, require_metadata=True)
    ]
    public_dropped["languageMismatch"] = len(public_rows) - len(public_lang_ok)
    novel_dropped["languageMismatch"] = len(novel_rows) - len(novel_lang_ok)

    novel_fingerprints = {pair_fingerprint(row) for row in novel_lang_ok}
    public_rows = [row for row in public_lang_ok if pair_fingerprint(row) not in novel_fingerprints]
    public_dropped["overlapWithNovelverse"] = len(public_lang_ok) - len(public_rows)
    novel_rows = novel_lang_ok

    target_each = min(len(public_rows), len(novel_rows))
    if target_each == 0:
        raise RuntimeError("Một trong hai nguồn dữ liệu rỗng sau khi lọc.")

    rng.shuffle(public_rows)
    rng.shuffle(novel_rows)

    selected_public = public_rows[:target_each]
    selected_novel = novel_rows[:target_each]
    public_train, public_val, public_test = split_grouped_three_way(
        selected_public, rng, val_ratio=args.val_ratio, test_ratio=args.test_ratio
    )
    novel_train, novel_val, novel_test = split_grouped_three_way(
        selected_novel, rng, val_ratio=args.val_ratio, test_ratio=args.test_ratio
    )
    if not novel_val:
        raise RuntimeError(
            "Không thể tạo validation NovelVerse độc lập. Cần dữ liệu hợp lệ từ ít nhất 2 tiểu thuyết."
        )
    train_rows = deduplicate(public_train + novel_train)
    val_rows = deduplicate(public_val + novel_val)
    test_rows = deduplicate(public_test + novel_test)
    rng.shuffle(train_rows)
    rng.shuffle(val_rows)
    rng.shuffle(test_rows)

    report = {
        "mode": "balanced-50-50",
        "status": "DRY_RUN" if args.dry_run else "WRITTEN",
        "publicEligible": len(public_rows),
        "novelverseEligible": len(novel_rows),
        "droppedReasons": {
            "public": public_dropped,
            "novelverse": novel_dropped,
        },
        "selectedPerSource": target_each,
        "trainRows": len(train_rows),
        "validationRows": len(val_rows),
        "testRows": len(test_rows),
        "trainPublicRows": len(public_train),
        "trainNovelverseRows": len(novel_train),
        "validationPublicRows": len(public_val),
        "validationNovelverseRows": len(novel_val),
        "seed": args.seed,
        "sourceLanguage": normalize_language_tag(args.source_lang),
        "targetLanguage": normalize_language_tag(args.target_lang),
    }
    return train_rows, val_rows, test_rows, report


def _write_jsonl(path: Path, rows):
    content = "\n".join(json.dumps(r, ensure_ascii=False) for r in rows)
    path.write_text(content + ("\n" if content else ""), encoding="utf-8")


def main():
    parser = argparse.ArgumentParser(
        description="Chuẩn bị dataset cho fine-tune dịch tiểu thuyết (hỗ trợ JSONL/TSV, không tự tải qua mạng)"
    )
    parser.add_argument("--input", type=Path, help="File .tsv hoặc .jsonl đơn lẻ để làm sạch và chia split")
    parser.add_argument("--public", type=Path, help="File .tsv hoặc .jsonl nguồn công khai (chế độ trộn 50-50)")
    parser.add_argument("--novelverse", type=Path, help="File .jsonl xuất từ NovelVerse (chế độ trộn 50-50)")
    parser.add_argument("--out-dir", type=Path, default=Path("data"), help="Thư mục lưu train.jsonl & val.jsonl")
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--source-lang", default="zh", choices=["zh", "en"], help="Ngôn ngữ nguồn cần chuẩn bị")
    parser.add_argument("--target-lang", default="vi", choices=["vi"], help="Ngôn ngữ đích cần chuẩn bị")
    parser.add_argument("--min-chars", type=int, default=2)
    parser.add_argument("--max-chars", type=int, default=1800)
    parser.add_argument("--val-ratio", type=float, default=0.1)
    parser.add_argument("--test-ratio", type=float, default=0.0)
    parser.add_argument("--dry-run", action="store_true", help="Chỉ kiểm tra và thống kê, không ghi file")
    args = parser.parse_args()

    if not args.input and not (args.public and args.novelverse):
        parser.error("Cần truyền --input (nguồn đơn) hoặc đủ cặp --public và --novelverse (trộn 50-50).")

    rng = random.Random(args.seed)
    if args.input and not (args.public and args.novelverse):
        train_rows, val_rows, test_rows, report = _prepare_single_source(args, rng)
    else:
        train_rows, val_rows, test_rows, report = _prepare_balanced_sources(args, rng)

    print(json.dumps(report, ensure_ascii=False, indent=2))
    if args.dry_run:
        return

    args.out_dir.mkdir(parents=True, exist_ok=True)
    _write_jsonl(args.out_dir / "train.jsonl", train_rows)
    _write_jsonl(args.out_dir / "val.jsonl", val_rows)
    if test_rows:
        _write_jsonl(args.out_dir / "test.jsonl", test_rows)
    print(f"Đã tạo dataset: {len(train_rows)} mẫu train, {len(val_rows)} mẫu validation tại {args.out_dir}")


if __name__ == "__main__":
    main()
