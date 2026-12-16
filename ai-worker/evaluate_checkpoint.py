"""
Đánh giá benchmark dịch thuật cho checkpoint Marian hoặc NLLB (không tải/chạy nếu chưa gọi CLI).
"""

import argparse
import json
import re
import time
from pathlib import Path

CJK_RE = re.compile(r"[\u4e00-\u9fff]")


def load_benchmark_rows(path: Path) -> list:
    if not path.exists():
        raise FileNotFoundError(f"Không tìm thấy benchmark file: {path}")

    rows = []
    for line_number, raw_line in enumerate(path.read_text(encoding="utf-8").splitlines(), start=1):
        line = raw_line.strip()
        if not line:
            continue
        row = json.loads(line)
        if not isinstance(row, dict):
            raise ValueError(f"{path}:{line_number} phải là JSON object")
        if row.get("usedForTraining") is True:
            raise ValueError(f"{path}:{line_number} có usedForTraining=true, không hợp lệ làm benchmark độc lập")
        src = str(row.get("input_text") or "").strip()
        ref = str(row.get("output_text") or "").strip()
        if not src or not ref:
            raise ValueError(f"{path}:{line_number} thiếu input_text hoặc output_text")
        rows.append(
            {
                "id": str(row.get("id") or f"row-{line_number}"),
                "category": str(row.get("category") or "general"),
                "input_text": src,
                "output_text": ref,
                "usedForTraining": row.get("usedForTraining", False),
            }
        )
    if not rows:
        raise ValueError(f"Benchmark file rỗng: {path}")
    return rows


def has_source_script_leak(prediction: str, source_lang: str = "zh") -> bool:
    text = str(prediction or "").strip()
    if not text:
        return False
    if source_lang.startswith("zh"):
        return bool(CJK_RE.search(text))
    return False


def compute_bleu_and_chrf(predictions: list, references: list) -> tuple[float, float]:
    from sacrebleu import corpus_bleu, corpus_chrf

    bleu_score = float(corpus_bleu(predictions, [references]).score)
    chrf_score = float(corpus_chrf(predictions, [references]).score)
    return round(bleu_score, 4), round(chrf_score, 4)


def evaluate_predictions(
    rows: list,
    predictions: list,
    *,
    model_name: str,
    model_family: str = "marian",
    elapsed_seconds: float = 0.0,
    source_lang: str = "zh",
    metric_fn=None,
) -> dict:
    if len(rows) != len(predictions):
        raise ValueError("Số lượng prediction không khớp với số dòng benchmark.")

    references = [row["output_text"] for row in rows]
    cleaned_preds = [str(p or "").strip() for p in predictions]

    if metric_fn is None:
        bleu, chrf = compute_bleu_and_chrf(cleaned_preds, references)
    else:
        bleu, chrf = metric_fn(cleaned_preds, references)

    empty_rows = sum(1 for p in cleaned_preds if not p)
    leak_rows = sum(1 for p in cleaned_preds if has_source_script_leak(p, source_lang=source_lang))
    total_rows = len(rows)
    avg_ms = (elapsed_seconds * 1000.0 / total_rows) if total_rows > 0 else 0.0

    examples = [
        {
            "id": row["id"],
            "category": row["category"],
            "source": row["input_text"],
            "reference": row["output_text"],
            "prediction": pred,
        }
        for row, pred in zip(rows, cleaned_preds)
    ]

    return {
        "model": model_name,
        "modelFamily": model_family,
        "rows": total_rows,
        "bleu": bleu,
        "chrf": chrf,
        "emptyRows": empty_rows,
        "sourceScriptLeakRows": leak_rows,
        "elapsedSeconds": round(float(elapsed_seconds), 4),
        "averageMillisecondsPerSegment": round(avg_ms, 2),
        "examples": examples,
    }


def run_model_evaluation(
    model_name_or_path: str,
    model_family: str,
    benchmark_file: Path,
    batch_size: int = 8,
    source_lang: str = "zh",
    target_lang: str = "vi",
    max_new_tokens: int = 256,
    num_beams: int = 4,
) -> dict:
    import torch
    from transformers import AutoModelForSeq2SeqLM, AutoTokenizer

    rows = load_benchmark_rows(benchmark_file)
    device = "cuda" if torch.cuda.is_available() else "cpu"

    tok_kwargs = {}
    forced_bos_token_id = None
    if model_family == "nllb":
        src_nllb = "zho_Hans" if source_lang == "zh" else source_lang
        tgt_nllb = "vie_Latn" if target_lang == "vi" else target_lang
        tok_kwargs = {"src_lang": src_nllb, "tgt_lang": tgt_nllb}

    tokenizer = AutoTokenizer.from_pretrained(model_name_or_path, **tok_kwargs)
    model = AutoModelForSeq2SeqLM.from_pretrained(model_name_or_path).to(device)
    model.eval()

    if model_family == "nllb":
        tgt_nllb = "vie_Latn" if target_lang == "vi" else target_lang
        forced_bos_token_id = tokenizer.convert_tokens_to_ids(tgt_nllb)

    predictions = []
    started = time.perf_counter()
    for start in range(0, len(rows), batch_size):
        batch_texts = [row["input_text"] for row in rows[start : start + batch_size]]
        inputs = tokenizer(batch_texts, return_tensors="pt", padding=True, truncation=True, max_length=256).to(device)
        gen_kwargs = {"max_new_tokens": max_new_tokens, "num_beams": num_beams}
        if model_family == "nllb" and forced_bos_token_id is not None:
            gen_kwargs["forced_bos_token_id"] = forced_bos_token_id
        with torch.no_grad():
            output_ids = model.generate(**inputs, **gen_kwargs)
        predictions.extend(str(t).strip() for t in tokenizer.batch_decode(output_ids, skip_special_tokens=True))
    elapsed = time.perf_counter() - started

    return evaluate_predictions(
        rows,
        predictions,
        model_name=model_name_or_path,
        model_family=model_family,
        elapsed_seconds=elapsed,
        source_lang=source_lang,
    )


def main():
    parser = argparse.ArgumentParser(description="Đánh giá checkpoint Marian/NLLB trên benchmark nội bộ")
    parser.add_argument("--model", required=True, help="Đường dẫn checkpoint local hoặc HF model ID")
    parser.add_argument("--model-family", default="marian", choices=["marian", "nllb"])
    parser.add_argument("--benchmark-file", type=Path, default=Path("fixtures/benchmark.zh-vi.jsonl"))
    parser.add_argument("--output", type=Path, default=None, help="File JSON lưu kết quả đánh giá")
    parser.add_argument("--batch-size", type=int, default=8)
    parser.add_argument("--source-lang", default="zh")
    parser.add_argument("--target-lang", default="vi")
    parser.add_argument("--max-new-tokens", type=int, default=256)
    parser.add_argument("--num-beams", type=int, default=4)
    args = parser.parse_args()

    report = run_model_evaluation(
        args.model,
        args.model_family,
        args.benchmark_file,
        batch_size=args.batch_size,
        source_lang=args.source_lang,
        target_lang=args.target_lang,
        max_new_tokens=args.max_new_tokens,
        num_beams=args.num_beams,
    )
    rendered = json.dumps(report, ensure_ascii=False, indent=2)
    print(rendered)
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(rendered + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()

