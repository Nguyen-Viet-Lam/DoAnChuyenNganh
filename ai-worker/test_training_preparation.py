import json
import random
import tempfile
import unittest
from pathlib import Path

from prepare_dataset import matches_language_pair, split_grouped
from train_colab import validate_training_files


class TrainingPreparationTests(unittest.TestCase):
    def test_language_pair_filter_rejects_mixed_novelverse_sources(self):
        chinese = {"metadata": {"sourceLanguage": "zh", "targetLanguage": "vi"}}
        english = {"metadata": {"sourceLanguage": "en", "targetLanguage": "vi"}}
        missing = {"input_text": "source", "output_text": "target"}

        self.assertTrue(matches_language_pair(chinese, "zh", "vi", require_metadata=True))
        self.assertFalse(matches_language_pair(english, "zh", "vi", require_metadata=True))
        self.assertFalse(matches_language_pair(missing, "zh", "vi", require_metadata=True))

    def test_novel_groups_do_not_cross_train_and_validation(self):
        rows = [
            {
                "input_text": f"source-{novel_id}-{index}",
                "output_text": f"target-{novel_id}-{index}",
                "metadata": {"novelId": novel_id},
            }
            for novel_id in ("novel-a", "novel-b", "novel-c")
            for index in range(4)
        ]

        train, validation = split_grouped(rows, random.Random(42), train_ratio=0.75)
        train_novels = {row["metadata"]["novelId"] for row in train}
        validation_novels = {row["metadata"]["novelId"] for row in validation}

        self.assertTrue(train)
        self.assertTrue(validation)
        self.assertFalse(train_novels & validation_novels)

    def test_training_validator_accepts_disjoint_files(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            root = Path(temp_dir)
            train = root / "train.jsonl"
            validation = root / "val.jsonl"
            train.write_text(json.dumps({
                "input_text": "nguồn train",
                "output_text": "đích train",
                "metadata": {"novelId": "novel-a"},
            }, ensure_ascii=False), encoding="utf-8")
            validation.write_text(json.dumps({
                "input_text": "nguồn validation",
                "output_text": "đích validation",
                "metadata": {"novelId": "novel-b"},
            }, ensure_ascii=False), encoding="utf-8")

            report = validate_training_files(train, validation)

            self.assertEqual(report["status"], "FILES_VALID")
            self.assertEqual(report["novelOverlap"], 0)

    def test_training_validator_rejects_novel_leakage(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            root = Path(temp_dir)
            train = root / "train.jsonl"
            validation = root / "val.jsonl"
            train.write_text(json.dumps({
                "input_text": "nguồn train",
                "output_text": "đích train",
                "metadata": {"novelId": "novel-a"},
            }, ensure_ascii=False), encoding="utf-8")
            validation.write_text(json.dumps({
                "input_text": "nguồn validation khác",
                "output_text": "đích validation khác",
                "metadata": {"novelId": "novel-a"},
            }, ensure_ascii=False), encoding="utf-8")

            with self.assertRaisesRegex(ValueError, "rò rỉ"):
                validate_training_files(train, validation)


if __name__ == "__main__":
    unittest.main()
