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
            src = str(row.get("input_text") or row.get("source") or "").strip()
            tgt = str(row.get("output_text") or row.get("target") or "").strip()

        if len(src) < min_chars or len(tgt) < min_chars:
            continue
        if len(src) > max_chars or len(tgt) > max_chars:
            continue
        pairs.append({"input_text": src, "output_text": tgt})
    return pairs


def deduplicate(rows):
    seen = set()
    clean = []
    for row in rows:
        key = hashlib.sha256(f"{row['input_text']}\0{row['output_text']}".encode("utf-8")).hexdigest()
        if key in seen:
            continue
        seen.add(key)
        clean.append(row)
    return clean


def main():
    parser = argparse.ArgumentParser(description="Trộn dataset 50-50 cho fine-tune dịch tiểu thuyết")
    parser.add_argument("--public", type=Path, required=True, help="File .tsv hoặc .jsonl nguồn công khai")
    parser.add_argument("--novelverse", type=Path, required=True, help="File .jsonl xuất từ NovelVerse")
    parser.add_argument("--out-dir", type=Path, default=Path("data"), help="Thư mục lưu train.jsonl & val.jsonl")
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()

    public_rows = deduplicate(read_pairs(args.public))
    novel_rows = deduplicate(read_pairs(args.novelverse))

    target_each = min(len(public_rows), len(novel_rows))
    if target_each == 0:
        raise RuntimeError("Một trong hai nguồn dữ liệu rỗng sau khi lọc.")

    rng = random.Random(args.seed)
    rng.shuffle(public_rows)
    rng.shuffle(novel_rows)

    merged = deduplicate(public_rows[:target_each] + novel_rows[:target_each])
    rng.shuffle(merged)

    split_idx = max(1, int(len(merged) * 0.9))
    train_rows = merged[:split_idx]
    val_rows = merged[split_idx:]

    args.out_dir.mkdir(parents=True, exist_ok=True)
    (args.out_dir / "train.jsonl").write_text(
        "\n".join(json.dumps(r, ensure_ascii=False) for r in train_rows), encoding="utf-8"
    )
    (args.out_dir / "val.jsonl").write_text(
        "\n".join(json.dumps(r, ensure_ascii=False) for r in val_rows), encoding="utf-8"
    )
    print(f"Đã tạo dataset 50-50: {len(train_rows)} mẫu train, {len(val_rows)} mẫu val tại {args.out_dir}")


if __name__ == "__main__":
    main()

