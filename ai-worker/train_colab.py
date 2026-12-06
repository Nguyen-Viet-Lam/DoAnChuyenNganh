"""
Khung script fine-tune model dịch thuật gọn nhẹ trên Google Colab (T4 16GB):
Khuyên dùng facebook/nllb-200-distilled-600M cho tác vụ dịch trực tiếp nhẹ VRAM.
"""

import argparse
from pathlib import Path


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
    args = parser.parse_args()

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
    print(f"Huấn luyện xong, đã lưu checkpoint tại: {args.output_dir}")


if __name__ == "__main__":
    main()

