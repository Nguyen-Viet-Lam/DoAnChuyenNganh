"""
Script fine-tune model Seq2Seq gọn nhẹ trên Google Colab / GPU cho NovelVerse AI:
- Hướng chính: Marian/Seq2Seq Trung->Việt (~30–100M tham số) qua AutoTokenizer + AutoModelForSeq2SeqLM.
- Vẫn giữ nhánh tương thích NLLB (dùng language code và forced_bos_token_id tách biệt hoàn toàn).
- Mặc định không truyền --run-training chỉ kiểm tra rò rỉ dữ liệu và in kế hoạch, không tải model.
"""

import argparse
import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path

LANGUAGE_ALIASES = {
    "zh": "zh",
    "zho": "zh",
    "zho_hans": "zh",
    "en": "en",
    "eng": "en",
    "eng_latn": "en",
    "vi": "vi",
    "vie": "vi",
    "vie_latn": "vi",
}

DEFAULT_LANG_BY_FAMILY = {
    "marian": ("zh", "vi"),
    "nllb": ("zho_Hans", "vie_Latn"),
}


def normalize_lang_family_code(value: str) -> str:
    raw = str(value or "").strip().lower()
    return LANGUAGE_ALIASES.get(raw, raw)


def _extract_group_id(row: dict) -> str:
    metadata = row.get("metadata") if isinstance(row.get("metadata"), dict) else {}
    return str(
        metadata.get("novelId")
        or metadata.get("groupId")
        or row.get("novelId")
        or row.get("groupId")
        or ""
    ).strip()


def load_dataset_fingerprints(path: Path, expected_source_lang: str = None, expected_target_lang: str = None):
    if not path.exists():
        raise FileNotFoundError(f"Không tìm thấy dataset: {path}")

    fingerprints = set()
    group_ids = set()
    seen_pairs_lang = set()
    rows = 0

    for line_number, raw_line in enumerate(path.read_text(encoding="utf-8").splitlines(), start=1):
        line = raw_line.strip()
        if not line:
            continue
        try:
            row = json.loads(line)
        except json.JSONDecodeError as error:
            raise ValueError(f"{path}:{line_number} không phải JSON hợp lệ: {error.msg}") from error

        if not isinstance(row, dict):
            raise ValueError(f"{path}:{line_number} phải là một JSON object")
        if row.get("usedForTraining") is False:
            raise ValueError(f"{path}:{line_number} được đánh dấu usedForTraining=false, không được dùng để train/val")

        source = str(row.get("input_text") or "").strip()
        target = str(row.get("output_text") or "").strip()
        if not source or not target:
            raise ValueError(f"{path}:{line_number} thiếu input_text hoặc output_text")

        metadata = row.get("metadata") if isinstance(row.get("metadata"), dict) else {}
        src_tag = normalize_lang_family_code(metadata.get("sourceLanguage") or row.get("sourceLanguage") or "")
        tgt_tag = normalize_lang_family_code(metadata.get("targetLanguage") or row.get("targetLanguage") or "")
        if src_tag and tgt_tag:
            pair_tag = (src_tag, tgt_tag)
            seen_pairs_lang.add(pair_tag)
            if len(seen_pairs_lang) > 1:
                raise ValueError(f"{path}:{line_number} bị trộn nhiều cặp ngôn ngữ trong cùng dataset: {seen_pairs_lang}")
            if expected_source_lang and src_tag != normalize_lang_family_code(expected_source_lang):
                raise ValueError(f"{path}:{line_number} sai ngôn ngữ nguồn: {src_tag} != {expected_source_lang}")
            if expected_target_lang and tgt_tag != normalize_lang_family_code(expected_target_lang):
                raise ValueError(f"{path}:{line_number} sai ngôn ngữ đích: {tgt_tag} != {expected_target_lang}")

        fingerprint = hashlib.sha256(f"{source}\0{target}".encode("utf-8")).hexdigest()
        if fingerprint in fingerprints:
            raise ValueError(f"{path}:{line_number} bị trùng cặp dịch trong cùng split")
        fingerprints.add(fingerprint)

        group_id = _extract_group_id(row)
        if group_id:
            group_ids.add(group_id)
        rows += 1

    if rows == 0:
        raise ValueError(f"Dataset rỗng: {path}")
    return {
        "rows": rows,
        "fingerprints": fingerprints,
        "novel_ids": group_ids,
        "language_pairs": sorted(seen_pairs_lang),
    }


def validate_training_files(
    train_file: Path,
    val_file: Path,
    expected_source_lang: str = None,
    expected_target_lang: str = None,
):
    train = load_dataset_fingerprints(train_file, expected_source_lang, expected_target_lang)
    validation = load_dataset_fingerprints(val_file, expected_source_lang, expected_target_lang)
    overlap = train["fingerprints"] & validation["fingerprints"]
    if overlap:
        raise ValueError(f"Train/validation bị trùng {len(overlap)} cặp dịch")
    group_overlap = train["novel_ids"] & validation["novel_ids"]
    if group_overlap:
        raise ValueError(
            f"Train/validation bị rò rỉ {len(group_overlap)} tiểu thuyết/nhóm NovelVerse giữa hai split"
        )
    return {
        "status": "FILES_VALID",
        "trainRows": train["rows"],
        "validationRows": validation["rows"],
        "overlap": 0,
        "novelOverlap": 0,
    }


def build_tokenizer_kwargs(model_family: str, src_lang: str, tgt_lang: str) -> dict:
    """Marian tokenize trực tiếp không dùng src_lang/tgt_lang; NLLB giữ mã ngôn ngữ riêng."""
    if model_family == "nllb":
        return {"src_lang": src_lang, "tgt_lang": tgt_lang}
    return {}


def configure_model_for_family(model, tokenizer, model_family: str, tgt_lang: str):
    """Chỉ gắn forced_bos_token_id cho nhánh NLLB; giữ nguyên nhánh Marian."""
    if model_family != "nllb":
        return None
    target_language_id = tokenizer.convert_tokens_to_ids(tgt_lang)
    if target_language_id == tokenizer.unk_token_id:
        raise ValueError(f"Mã ngôn ngữ đích không hợp lệ cho tokenizer NLLB: {tgt_lang}")
    model.config.forced_bos_token_id = target_language_id
    if getattr(model, "generation_config", None) is not None:
        model.generation_config.forced_bos_token_id = target_language_id
    return target_language_id


def tokenize_seq2seq_batch(batch, tokenizer, max_source_length: int = 256, max_target_length: int = 256):
    inputs = tokenizer(batch["input_text"], max_length=max_source_length, truncation=True)
    labels = tokenizer(text_target=batch["output_text"], max_length=max_target_length, truncation=True)
    inputs["labels"] = labels["input_ids"]
    return inputs


def build_training_plan(args, validation_report: dict) -> dict:
    return {
        "status": "DRY_RUN_PLAN" if not args.run_training else "TRAINING_READY",
        "modelFamily": args.model_family,
        "baseModel": args.base_model or "<chưa-chỉ-định-model-được-duyệt>",
        "sourceLanguage": args.src_lang,
        "targetLanguage": args.tgt_lang,
        "outputDir": str(args.output_dir),
        "hyperparameters": {
            "seed": args.seed,
            "epochs": args.epochs,
            "batchSize": args.batch_size,
            "gradientAccumulationSteps": args.gradient_accumulation_steps,
            "learningRate": args.learning_rate,
            "maxSourceLength": args.max_source_length,
            "maxTargetLength": args.max_target_length,
            "reportTo": "none",
            "saveTotalLimit": 2,
        },
        "dataset": validation_report,
    }


def main():
    parser = argparse.ArgumentParser(description="Fine-tune Marian/NLLB Seq2Seq cho NovelVerse AI")
    parser.add_argument("--model-family", default="marian", choices=["marian", "nllb"])
    parser.add_argument("--base-model", default="", help="Model ID hoặc đường dẫn checkpoint nền đã duyệt")
    parser.add_argument("--train-file", type=Path, default=Path("data/train.jsonl"))
    parser.add_argument("--val-file", type=Path, default=Path("data/val.jsonl"))
    parser.add_argument("--output-dir", type=Path, default=None)
    parser.add_argument("--src-lang", default="", help="Ví dụ zh (Marian) hoặc zho_Hans (NLLB)")
    parser.add_argument("--tgt-lang", default="", help="Ví dụ vi (Marian) hoặc vie_Latn (NLLB)")
    parser.add_argument("--epochs", type=int, default=3)
    parser.add_argument("--batch-size", type=int, default=8)
    parser.add_argument("--gradient-accumulation-steps", type=int, default=2)
    parser.add_argument("--learning-rate", type=float, default=2e-5)
    parser.add_argument("--max-source-length", type=int, default=256)
    parser.add_argument("--max-target-length", type=int, default=256)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument(
        "--run-training",
        action="store_true",
        help="Xác nhận bắt đầu tải model và fine-tune. Thiếu cờ này chỉ kiểm tra dataset và in kế hoạch.",
    )
    args = parser.parse_args()

    default_src, default_tgt = DEFAULT_LANG_BY_FAMILY[args.model_family]
    if not args.src_lang:
        args.src_lang = default_src
    if not args.tgt_lang:
        args.tgt_lang = default_tgt
    if args.output_dir is None:
        args.output_dir = Path(f"checkpoints/novelverse-{args.model_family}")

    validation_report = validate_training_files(
        args.train_file,
        args.val_file,
        expected_source_lang=args.src_lang,
        expected_target_lang=args.tgt_lang,
    )
    plan = build_training_plan(args, validation_report)
    print(json.dumps(plan, ensure_ascii=False, indent=2))

    if not args.run_training:
        print("Chỉ kiểm tra dữ liệu và kế hoạch; chưa tải model và chưa chạy train. Dùng --run-training khi đã duyệt.")
        return

    if not args.base_model.strip():
        raise ValueError("Phải truyền --base-model được duyệt khi bật --run-training.")

    import torch
    from datasets import load_dataset
    from transformers import (
        AutoModelForSeq2SeqLM,
        AutoTokenizer,
        DataCollatorForSeq2Seq,
        Seq2SeqTrainer,
        Seq2SeqTrainingArguments,
        set_seed,
    )

    set_seed(args.seed)
    started_at = datetime.now(timezone.utc).isoformat()
    device_name = "cuda" if torch.cuda.is_available() else "cpu"

    dataset = load_dataset(
        "json",
        data_files={"train": str(args.train_file), "validation": str(args.val_file)},
    )
    tok_kwargs = build_tokenizer_kwargs(args.model_family, args.src_lang, args.tgt_lang)
    tokenizer = AutoTokenizer.from_pretrained(args.base_model, **tok_kwargs)
    model = AutoModelForSeq2SeqLM.from_pretrained(args.base_model)
    configure_model_for_family(model, tokenizer, args.model_family, args.tgt_lang)

    tokenized = dataset.map(
        lambda batch: tokenize_seq2seq_batch(
            batch,
            tokenizer,
            max_source_length=args.max_source_length,
            max_target_length=args.max_target_length,
        ),
        batched=True,
        remove_columns=dataset["train"].column_names,
    )

    args.output_dir.mkdir(parents=True, exist_ok=True)
    training_args = Seq2SeqTrainingArguments(
        output_dir=str(args.output_dir),
        eval_strategy="epoch",
        save_strategy="epoch",
        learning_rate=args.learning_rate,
        per_device_train_batch_size=args.batch_size,
        per_device_eval_batch_size=args.batch_size,
        gradient_accumulation_steps=args.gradient_accumulation_steps,
        num_train_epochs=args.epochs,
        fp16=bool(torch.cuda.is_available()),
        seed=args.seed,
        logging_steps=25,
        save_total_limit=2,
        load_best_model_at_end=True,
        predict_with_generate=True,
        report_to="none",
    )

    trainer = Seq2SeqTrainer(
        model=model,
        args=training_args,
        train_dataset=tokenized["train"],
        eval_dataset=tokenized["validation"],
        processing_class=tokenizer,
        data_collator=DataCollatorForSeq2Seq(tokenizer, model=model),
    )
    train_result = trainer.train()
    eval_metrics = trainer.evaluate()

    trainer.save_model(str(args.output_dir))
    tokenizer.save_pretrained(str(args.output_dir))
    trainer.save_state()

    (args.output_dir / "train_results.json").write_text(
        json.dumps(train_result.metrics, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    (args.output_dir / "eval_results.json").write_text(
        json.dumps(eval_metrics, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    finished_at = datetime.now(timezone.utc).isoformat()
    (args.output_dir / "novelverse-training.json").write_text(
        json.dumps(
            {
                "purpose": "proof-of-concept",
                "modelFamily": args.model_family,
                "baseModel": args.base_model,
                "sourceLanguage": args.src_lang,
                "targetLanguage": args.tgt_lang,
                "seed": args.seed,
                "hyperparameters": plan["hyperparameters"],
                "trainRows": validation_report["trainRows"],
                "validationRows": validation_report["validationRows"],
                "device": device_name,
                "startedAt": started_at,
                "finishedAt": finished_at,
            },
            ensure_ascii=False,
            indent=2,
        ),
        encoding="utf-8",
    )
    print(f"Huấn luyện xong, đã lưu checkpoint tại: {args.output_dir}")


if __name__ == "__main__":
    main()
