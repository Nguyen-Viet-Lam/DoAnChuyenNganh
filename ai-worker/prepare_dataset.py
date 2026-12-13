"""
Trộn và làm sạch bộ dữ liệu 50-50 cho NovelVerse AI:
- 50% cặp câu song ngữ nền tảng từ bộ dữ liệu công khai (TSV hoặc JSONL)
- 50% cặp câu văn phong tiểu thuyết đã qua QA & export từ NovelVerse (/api/ai/dataset/export)
"""

import argparse
import hashlib
import json
import random
from pathlib import Path


def read_pairs(path: Path, min_chars: int = 20, max_chars: int = 1800):
    pairs = []
    if not path.exists():
        raise FileNotFoundError(f"Không tìm thấy file dữ liệu: {path}")

    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line:
            continue
        if path.suffix.lower() == ".tsv":
            parts = line.split("\t")
            if len(parts) < 2:
                continue
            src, tgt = parts[0].strip(), parts[1].strip()
        else:
            row = json.loads(line)
            if not isinstance(row, dict):
                raise ValueError(f"Mỗi dòng JSONL phải là một object: {path}")
            src = str(row.get("input_text") or row.get("source") or "").strip()
            tgt = str(row.get("output_text") or row.get("target") or "").strip()

        if len(src) < min_chars or len(tgt) < min_chars:
            continue
        if len(src) > max_chars or len(tgt) > max_chars:
            continue
        pair = {"input_text": src, "output_text": tgt}
        if path.suffix.lower() != ".tsv" and isinstance(row.get("metadata"), dict):
            pair["metadata"] = row["metadata"]
        pairs.append(pair)
    return pairs


def pair_fingerprint(row):
    return hashlib.sha256(f"{row['input_text']}\0{row['output_text']}".encode("utf-8")).hexdigest()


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
    metadata = row.get("metadata") if isinstance(row.get("metadata"), dict) else {}
    novel_id = str(metadata.get("novelId") or "").strip()
    if novel_id:
        return f"novel:{novel_id}"
    return f"row:{pair_fingerprint(row)}"


def matches_language_pair(row, source_lang, target_lang, require_metadata=False):
    metadata = row.get("metadata") if isinstance(row.get("metadata"), dict) else {}
    row_source = str(metadata.get("sourceLanguage") or "").strip()
    row_target = str(metadata.get("targetLanguage") or "").strip()
    if not row_source or not row_target:
        return not require_metadata
    return row_source == source_lang and row_target == target_lang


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


def main():
    parser = argparse.ArgumentParser(description="Trộn dataset 50-50 cho fine-tune dịch tiểu thuyết")
    parser.add_argument("--public", type=Path, required=True, help="File .tsv hoặc .jsonl nguồn công khai")
    parser.add_argument("--novelverse", type=Path, required=True, help="File .jsonl xuất từ NovelVerse")
    parser.add_argument("--out-dir", type=Path, default=Path("data"), help="Thư mục lưu train.jsonl & val.jsonl")
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--source-lang", default="zh", choices=["zh", "en"], help="Ngôn ngữ nguồn cần chuẩn bị")
    parser.add_argument("--target-lang", default="vi", choices=["vi"], help="Ngôn ngữ đích cần chuẩn bị")
    parser.add_argument("--dry-run", action="store_true", help="Chỉ kiểm tra và thống kê, không ghi file")
    args = parser.parse_args()

    public_rows = deduplicate(read_pairs(args.public))
    novel_rows = deduplicate(read_pairs(args.novelverse))
    public_rows = [
        row for row in public_rows
        if matches_language_pair(row, args.source_lang, args.target_lang)
    ]
    novel_rows = [
        row for row in novel_rows
        if matches_language_pair(row, args.source_lang, args.target_lang, require_metadata=True)
    ]
    novel_fingerprints = {pair_fingerprint(row) for row in novel_rows}
    public_rows = [row for row in public_rows if pair_fingerprint(row) not in novel_fingerprints]

    target_each = min(len(public_rows), len(novel_rows))
    if target_each == 0:
        raise RuntimeError("Một trong hai nguồn dữ liệu rỗng sau khi lọc.")

    rng = random.Random(args.seed)
    rng.shuffle(public_rows)
    rng.shuffle(novel_rows)

    selected_public = public_rows[:target_each]
    selected_novel = novel_rows[:target_each]
    public_train, public_val = split_grouped(selected_public, rng)
    novel_train, novel_val = split_grouped(selected_novel, rng)
    if not novel_val:
        raise RuntimeError(
            "Không thể tạo validation NovelVerse độc lập. Cần dữ liệu hợp lệ từ ít nhất 2 tiểu thuyết."
        )
    train_rows = deduplicate(public_train + novel_train)
    val_rows = deduplicate(public_val + novel_val)
    rng.shuffle(train_rows)
    rng.shuffle(val_rows)

    if not val_rows:
        raise RuntimeError("Không thể tạo validation độc lập. Cần thêm dữ liệu, ưu tiên từ ít nhất 2 tiểu thuyết.")

    report = {
        "status": "DRY_RUN" if args.dry_run else "WRITTEN",
        "publicEligible": len(public_rows),
        "novelverseEligible": len(novel_rows),
        "selectedPerSource": target_each,
        "trainRows": len(train_rows),
        "validationRows": len(val_rows),
        "trainPublicRows": len(public_train),
        "trainNovelverseRows": len(novel_train),
        "validationPublicRows": len(public_val),
        "validationNovelverseRows": len(novel_val),
        "seed": args.seed,
        "sourceLanguage": args.source_lang,
        "targetLanguage": args.target_lang,
    }
    print(json.dumps(report, ensure_ascii=False, indent=2))
    if args.dry_run:
        return

    args.out_dir.mkdir(parents=True, exist_ok=True)
    (args.out_dir / "train.jsonl").write_text(
        "\n".join(json.dumps(r, ensure_ascii=False) for r in train_rows), encoding="utf-8"
    )
    (args.out_dir / "val.jsonl").write_text(
        "\n".join(json.dumps(r, ensure_ascii=False) for r in val_rows), encoding="utf-8"
    )
    print(f"Đã tạo dataset cân bằng: {len(train_rows)} mẫu train, {len(val_rows)} mẫu validation tại {args.out_dir}")


if __name__ == "__main__":
    main()

