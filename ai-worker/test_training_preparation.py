import json
import random
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

import evaluate_checkpoint
import prepare_dataset
import server
import train_colab


class TrainingPreparationTests(unittest.TestCase):
    def setUp(self):
        self._orig_family = server.MODEL_FAMILY
        self._orig_path = server.MODEL_PATH
        self._orig_name = server.MODEL_NAME
        self._orig_src = server.MODEL_SOURCE_LANG
        self._orig_tgt = server.MODEL_TARGET_LANG
        self._orig_bundle = server._loaded_bundle

    def tearDown(self):
        server.MODEL_FAMILY = self._orig_family
        server.MODEL_PATH = self._orig_path
        server.MODEL_NAME = self._orig_name
        server.MODEL_SOURCE_LANG = self._orig_src
        server.MODEL_TARGET_LANG = self._orig_tgt
        server._loaded_bundle = self._orig_bundle

    def test_language_pair_filter_rejects_mixed_novelverse_sources(self):
        chinese = {"metadata": {"sourceLanguage": "zh", "targetLanguage": "vi"}}
        english = {"metadata": {"sourceLanguage": "en", "targetLanguage": "vi"}}
        missing = {"input_text": "source", "output_text": "target"}

        self.assertTrue(prepare_dataset.matches_language_pair(chinese, "zh", "vi", require_metadata=True))
        self.assertFalse(prepare_dataset.matches_language_pair(english, "zh", "vi", require_metadata=True))
        self.assertFalse(prepare_dataset.matches_language_pair(missing, "zh", "vi", require_metadata=True))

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

        train, validation = prepare_dataset.split_grouped(rows, random.Random(42), train_ratio=0.75)
        train_novels = {row["metadata"]["novelId"] for row in train}
        validation_novels = {row["metadata"]["novelId"] for row in validation}

        self.assertTrue(train)
        self.assertTrue(validation)
        self.assertFalse(train_novels & validation_novels)

    def test_prepare_dataset_reads_tsv_filters_mojibake_and_supports_dry_run(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            root = Path(temp_dir)
            tsv_file = root / "sample.tsv"
            tsv_file.write_text(
                "\n".join(
                    [
                        "source\ttarget\tgroupId",
                        "你好，世界。\tXin cha\u0300o thế giới.\tg1",
                        "Bad\ufffdtext\tBản dịch hỏng\tg1",
                        "   \tRỗng nguồn\tg2",
                        "风止了。\tGió đã ngừng thổi.\tg2",
                        "青山依旧在。\tNúi xanh vẫn còn đó.\tg3",
                    ]
                ),
                encoding="utf-8",
            )
            pairs = prepare_dataset.read_pairs(tsv_file)
            self.assertEqual(len(pairs), 3)
            self.assertEqual(pairs[0]["output_text"], "Xin chào thế giới.")
            self.assertEqual(pairs[0]["metadata"]["groupId"], "g1")

            out_dir = root / "out"
            result = subprocess.run(
                [
                    sys.executable,
                    str(Path(__file__).parent / "prepare_dataset.py"),
                    "--input",
                    str(tsv_file),
                    "--out-dir",
                    str(out_dir),
                    "--dry-run",
                ],
                capture_output=True,
                text=True,
                check=True,
            )
            stats = json.loads(result.stdout)
            self.assertEqual(stats["status"], "DRY_RUN")
            self.assertEqual(stats["eligibleRows"], 3)
            self.assertEqual(stats["droppedReasons"]["mojibake"], 1)
            self.assertEqual(stats["droppedReasons"]["tooShort"], 1)
            self.assertFalse(out_dir.exists())

    def test_training_validator_accepts_disjoint_files(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            root = Path(temp_dir)
            train = root / "train.jsonl"
            validation = root / "val.jsonl"
            train.write_text(
                json.dumps(
                    {
                        "input_text": "nguồn train",
                        "output_text": "đích train",
                        "metadata": {"novelId": "novel-a", "sourceLanguage": "zh", "targetLanguage": "vi"},
                    },
                    ensure_ascii=False,
                ),
                encoding="utf-8",
            )
            validation.write_text(
                json.dumps(
                    {
                        "input_text": "nguồn validation",
                        "output_text": "đích validation",
                        "metadata": {"novelId": "novel-b", "sourceLanguage": "zh", "targetLanguage": "vi"},
                    },
                    ensure_ascii=False,
                ),
                encoding="utf-8",
            )

            report = train_colab.validate_training_files(train, validation, "zh", "vi")

            self.assertEqual(report["status"], "FILES_VALID")
            self.assertEqual(report["novelOverlap"], 0)

    def test_training_validator_rejects_invalid_jsonl_and_mixed_language_pair(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            root = Path(temp_dir)
            bad_json = root / "bad.jsonl"
            bad_json.write_text("{not-valid-json", encoding="utf-8")
            good_val = root / "val.jsonl"
            good_val.write_text(
                json.dumps({"input_text": "a", "output_text": "b"}, ensure_ascii=False),
                encoding="utf-8",
            )
            with self.assertRaisesRegex(ValueError, "không phải JSON hợp lệ"):
                train_colab.validate_training_files(bad_json, good_val)

            mixed_train = root / "mixed.jsonl"
            mixed_train.write_text(
                "\n".join(
                    [
                        json.dumps(
                            {
                                "input_text": "你好",
                                "output_text": "Xin chào",
                                "metadata": {"sourceLanguage": "zh", "targetLanguage": "vi", "groupId": "g1"},
                            },
                            ensure_ascii=False,
                        ),
                        json.dumps(
                            {
                                "input_text": "Hello",
                                "output_text": "Xin chào bạn",
                                "metadata": {"sourceLanguage": "en", "targetLanguage": "vi", "groupId": "g2"},
                            },
                            ensure_ascii=False,
                        ),
                    ]
                ),
                encoding="utf-8",
            )
            with self.assertRaisesRegex(ValueError, "trộn nhiều cặp ngôn ngữ"):
                train_colab.validate_training_files(mixed_train, good_val, "zh", "vi")

    def test_training_validator_rejects_novel_and_fingerprint_leakage(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            root = Path(temp_dir)
            train = root / "train.jsonl"
            validation = root / "val.jsonl"
            train.write_text(
                json.dumps(
                    {
                        "input_text": "nguồn train",
                        "output_text": "đích train",
                        "metadata": {"novelId": "novel-a"},
                    },
                    ensure_ascii=False,
                ),
                encoding="utf-8",
            )
            validation.write_text(
                json.dumps(
                    {
                        "input_text": "nguồn validation khác",
                        "output_text": "đích validation khác",
                        "metadata": {"novelId": "novel-a"},
                    },
                    ensure_ascii=False,
                ),
                encoding="utf-8",
            )

            with self.assertRaisesRegex(ValueError, "rò rỉ"):
                train_colab.validate_training_files(train, validation)

            validation.write_text(
                json.dumps(
                    {
                        "input_text": "nguồn train",
                        "output_text": "đích train",
                        "metadata": {"novelId": "novel-b"},
                    },
                    ensure_ascii=False,
                ),
                encoding="utf-8",
            )
            with self.assertRaisesRegex(ValueError, "trùng"):
                train_colab.validate_training_files(train, validation)

    def test_marian_branch_does_not_apply_forced_bos_whereas_nllb_does(self):
        class FakeTokenizer:
            unk_token_id = 3

            @staticmethod
            def convert_tokens_to_ids(lang):
                return 256199 if lang == "vie_Latn" else 3

        fake_model_marian = SimpleNamespace(
            config=SimpleNamespace(),
            generation_config=SimpleNamespace(),
        )
        self.assertEqual(train_colab.build_tokenizer_kwargs("marian", "zh", "vi"), {})
        result_marian = train_colab.configure_model_for_family(
            fake_model_marian, FakeTokenizer(), "marian", "vi"
        )
        self.assertIsNone(result_marian)
        self.assertFalse(hasattr(fake_model_marian.config, "forced_bos_token_id"))

        fake_model_nllb = SimpleNamespace(
            config=SimpleNamespace(),
            generation_config=SimpleNamespace(),
        )
        self.assertEqual(
            train_colab.build_tokenizer_kwargs("nllb", "zho_Hans", "vie_Latn"),
            {"src_lang": "zho_Hans", "tgt_lang": "vie_Latn"},
        )
        result_nllb = train_colab.configure_model_for_family(
            fake_model_nllb, FakeTokenizer(), "nllb", "vie_Latn"
        )
        self.assertEqual(result_nllb, 256199)
        self.assertEqual(fake_model_nllb.config.forced_bos_token_id, 256199)

    def test_worker_health_and_translate_guards(self):
        server.MODEL_PATH = ""
        server.MODEL_FAMILY = "marian"
        server.MODEL_SOURCE_LANG = "zh"
        server.MODEL_TARGET_LANG = "vi"
        server._loaded_bundle = None

        health_unconfigured = server.build_health_payload()
        self.assertEqual(health_unconfigured["status"], "ok")
        self.assertFalse(health_unconfigured["configured"])
        self.assertFalse(health_unconfigured["loaded"])
        self.assertFalse(health_unconfigured["ready"])
        self.assertIsNone(health_unconfigured["model"])

        empty_req = server.SimpleTranslateRequest(sourceLang="zh", targetLang="vi", segments=[])
        self.assertEqual(server.translate_batch_core(empty_req), {"translations": []})

        wrong_lang_req = server.SimpleTranslateRequest(
            sourceLang="en",
            targetLang="vi",
            segments=[server.SimpleSegmentInput(index=0, text="Hello world")],
        )
        with self.assertRaises(server.WorkerError) as wrong_ctx:
            server.translate_batch_core(wrong_lang_req)
        self.assertEqual(wrong_ctx.exception.status_code, 400)

        missing_index_req = server.SimpleTranslateRequest(
            sourceLang="zh",
            targetLang="vi",
            segments=[server.SimpleSegmentInput(index=None, text="你好")],
        )
        with self.assertRaises(server.WorkerError) as idx_ctx:
            server.translate_batch_core(missing_index_req)
        self.assertEqual(idx_ctx.exception.status_code, 400)

        unready_req = server.SimpleTranslateRequest(
            sourceLang="zh",
            targetLang="vi",
            segments=[server.SimpleSegmentInput(index=0, id="seg-0", text="你好")],
        )
        with self.assertRaises(server.WorkerError) as unready_ctx:
            server.translate_batch_core(unready_req)
        self.assertEqual(unready_ctx.exception.status_code, 503)

    def test_worker_mocked_marian_inference_and_empty_output_guard(self):
        with tempfile.TemporaryDirectory() as ckpt_dir:
            server.MODEL_PATH = ckpt_dir
            server.MODEL_NAME = "mock-marian-zh-vi"
            server.MODEL_FAMILY = "marian"
            server.MODEL_SOURCE_LANG = "zh"
            server.MODEL_TARGET_LANG = "vi"
            server._loaded_bundle = {"modelPath": ckpt_dir, "modelFamily": "marian"}

            health_ready = server.build_health_payload()
            self.assertTrue(health_ready["configured"])
            self.assertTrue(health_ready["loaded"])
            self.assertTrue(health_ready["ready"])
            self.assertEqual(health_ready["modelFamily"], "marian")

            req = server.SimpleTranslateRequest(
                sourceLang="zh",
                targetLang="vi",
                segments=[server.SimpleSegmentInput(index=0, id="seg-1", text="你好")],
            )
            with patch.object(server, "generate_translations", return_value=["Xin chào"]):
                resp = server.translate_batch_core(req)
            self.assertEqual(
                resp,
                {"translations": [{"index": 0, "id": "seg-1", "translatedText": "Xin chào"}]},
            )

            with patch.object(server, "generate_translations", return_value=["   "]):
                with self.assertRaises(server.WorkerError) as empty_ctx:
                    server.translate_batch_core(req)
                self.assertEqual(empty_ctx.exception.status_code, 502)

    def test_benchmark_fixture_and_evaluator_contract(self):
        benchmark_path = Path(__file__).parent / "fixtures" / "benchmark.zh-vi.jsonl"
        rows = evaluate_checkpoint.load_benchmark_rows(benchmark_path)
        self.assertGreaterEqual(len(rows), 10)
        self.assertLessEqual(len(rows), 15)
        self.assertTrue(all(row["usedForTraining"] is False for row in rows))

        fake_preds = ["Bản dịch mẫu." for _ in rows]
        fake_preds[0] = ""
        fake_preds[1] = "Có chữ 剑 sót lại"
        report = evaluate_checkpoint.evaluate_predictions(
            rows,
            fake_preds,
            model_name="mock-marian",
            model_family="marian",
            elapsed_seconds=1.2,
            metric_fn=lambda preds, refs: (25.5, 52.3),
        )
        self.assertEqual(report["model"], "mock-marian")
        self.assertEqual(report["rows"], len(rows))
        self.assertEqual(report["bleu"], 25.5)
        self.assertEqual(report["chrf"], 52.3)
        self.assertEqual(report["emptyRows"], 1)
        self.assertEqual(report["sourceScriptLeakRows"], 1)
        self.assertEqual(len(report["examples"]), len(rows))


if __name__ == "__main__":
    unittest.main()
