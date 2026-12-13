"""
Khung script fine-tune model dịch thuật gọn nhẹ trên Google Colab (T4 16GB):
Khuyên dùng facebook/nllb-200-distilled-600M cho tác vụ dịch trực tiếp nhẹ VRAM.
"""

import argparse
import hashlib
import json
from pathlib import Path


def load_dataset_fingerprints(path: Path):
    if not path.exists():
        raise FileNotFoundError(f"Không tìm thấy dataset: {path}")

    fingerprints = set()
    novel_ids = set()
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
        source = str(row.get("input_text") or "").strip()
        target = str(row.get("output_text") or "").strip()
        if not source or not target:
            raise ValueError(f"{path}:{line_number} thiếu input_text hoặc output_text")
        fingerprint = hashlib.sha256(f"{source}\0{target}".encode("utf-8")).hexdigest()
        if fingerprint in fingerprints:
            raise ValueError(f"{path}:{line_number} bị trùng cặp dịch trong cùng split")
        fingerprints.add(fingerprint)
        metadata = row.get("metadata") if isinstance(row.get("metadata"), dict) else {}
        novel_id = str(metadata.get("novelId") or "").strip()
        if novel_id:
            novel_ids.add(novel_id)
        rows += 1

    if rows == 0:
        raise ValueError(f"Dataset rỗng: {path}")
    return {"rows": rows, "fingerprints": fingerprints, "novel_ids": novel_ids}


def validate_training_files(train_file: Path, val_file: Path):
    train = load_dataset_fingerprints(train_file)
    validation = load_dataset_fingerprints(val_file)
    overlap = train["fingerprints"] & validation["fingerprints"]
    if overlap:
        raise ValueError(f"Train/validation bị trùng {len(overlap)} cặp dịch")
    novel_overlap = train["novel_ids"] & validation["novel_ids"]
    if novel_overlap:
        raise ValueError(
            f"Train/validation bị rò rỉ {len(novel_overlap)} tiểu thuyết NovelVerse giữa hai split"
        )
    return {
        "status": "FILES_VALID",
        "trainRows": train["rows"],
        "validationRows": validation["rows"],
        "overlap": 0,
        "novelOverlap": 0,
    }


def main():
    parser = argparse.ArgumentParser(description="Fine-tune NLLB-200 cho NovelVerse AI (Colab T4)")
    parser.add_argument("--base-model", default="facebook/nllb-200-distilled-600M")
    parser.add_argument("--train-file", type=Path, default=Path("data/train.jsonl"))
    parser.add_argument("--val-file", type=Path, default=Path("data/val.jsonl"))
    parser.add_argument("--output-dir", type=Path, default=Path("checkpoints/novelverse-nllb"))
    parser.add_argument("--src-lang", default="zho_Hans", help="zho_Hans (Trung) hoặc eng_Latn (Anh)")
    parser.add_argument("--tgt-lang", default="vie_Latn", help="vie_Latn (Việt)")
    parser.add_argument("--epochs", type=int, default=3)
    parser.add_argument("--batch-size", type=int, default=8)
    parser.add_argument(
        "--run-training",
        action="store_true",
        help="Xác nhận bắt đầu tải model và fine-tune. Nếu thiếu cờ này, script chỉ kiểm tra dataset.",
    )
    args = parser.parse_args()

    report = validate_training_files(args.train_file, args.val_file)
    print(json.dumps(report, ensure_ascii=False, indent=2))
    if not args.run_training:
        print("Chỉ kiểm tra dữ liệu; chưa tải model và chưa chạy train. Dùng --run-training khi đã sẵn sàng.")
        return

    from datasets import load_dataset
    from transformers import (
        AutoModelForSeq2SeqLM,
        AutoTokenizer,
        DataCollatorForSeq2Seq,
        Seq2SeqTrainer,
        Seq2SeqTrainingArguments,
    )

    dataset = load_dataset(
        "json",
        data_files={"train": str(args.train_file), "validation": str(args.val_file)},
    )
    tokenizer = AutoTokenizer.from_pretrained(args.base_model, src_lang=args.src_lang, tgt_lang=args.tgt_lang)
    model = AutoModelForSeq2SeqLM.from_pretrained(args.base_model)
    target_language_id = tokenizer.convert_tokens_to_ids(args.tgt_lang)
    if target_language_id == tokenizer.unk_token_id:
        raise ValueError(f"Mã ngôn ngữ đích không hợp lệ cho tokenizer: {args.tgt_lang}")
    model.config.forced_bos_token_id = target_language_id
    model.generation_config.forced_bos_token_id = target_language_id

    def preprocess(batch):
        inputs = tokenizer(batch["input_text"], max_length=512, truncation=True)
        labels = tokenizer(text_target=batch["output_text"], max_length=512, truncation=True)
        inputs["labels"] = labels["input_ids"]
        return inputs

    tokenized = dataset.map(preprocess, batched=True, remove_columns=dataset["train"].column_names)
    training_args = Seq2SeqTrainingArguments(
        output_dir=str(args.output_dir),
        eval_strategy="epoch",
        save_strategy="epoch",
        learning_rate=3e-5,
        per_device_train_batch_size=args.batch_size,
        per_device_eval_batch_size=args.batch_size,
        num_train_epochs=args.epochs,
        fp16=True,
        logging_steps=25,
        save_total_limit=2,
        load_best_model_at_end=True,
    )

    trainer = Seq2SeqTrainer(
        model=model,
        args=training_args,
        train_dataset=tokenized["train"],
        eval_dataset=tokenized["validation"],
        processing_class=tokenizer,
        data_collator=DataCollatorForSeq2Seq(tokenizer, model=model),
    )
    trainer.train()
    trainer.save_model(str(args.output_dir))
    tokenizer.save_pretrained(str(args.output_dir))
    (args.output_dir / "novelverse-training.json").write_text(
        json.dumps({
            "baseModel": args.base_model,
            "sourceLanguage": args.src_lang,
            "targetLanguage": args.tgt_lang,
            "epochs": args.epochs,
            "batchSize": args.batch_size,
            "trainRows": report["trainRows"],
            "validationRows": report["validationRows"],
        }, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print(f"Huấn luyện xong, đã lưu checkpoint tại: {args.output_dir}")


if __name__ == "__main__":
    main()

