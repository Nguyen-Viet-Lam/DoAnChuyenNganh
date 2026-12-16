"""
NovelVerse AI - Python Local Worker Framework.
FastAPI worker nạp checkpoint Marian/NLLB Seq2Seq qua AutoTokenizer + AutoModelForSeq2SeqLM
(không phụ thuộc pipeline('translation')) và phục vụ backend Node.js qua LOCAL_AI_URL.
"""

import os
from dataclasses import dataclass, field
from typing import List, Optional

try:
    from fastapi import FastAPI, HTTPException
    from pydantic import BaseModel, Field
    FASTAPI_AVAILABLE = True
except ImportError:
    FastAPI = None
    HTTPException = None
    BaseModel = object
    Field = None
    FASTAPI_AVAILABLE = False


MODEL_FAMILY = os.getenv("LOCAL_MODEL_FAMILY", "marian").strip().lower() or "marian"
MODEL_PATH = os.getenv("LOCAL_MODEL_PATH", "").strip()
MODEL_NAME = os.getenv("LOCAL_MODEL_NAME", "unconfigured-model").strip() or "unconfigured-model"
DEVICE = os.getenv("LOCAL_DEVICE", "cuda" if os.getenv("CUDA_VISIBLE_DEVICES") else "cpu").strip() or "cpu"
MODEL_SOURCE_LANG = os.getenv("LOCAL_SOURCE_LANG", "zh").strip() or "zh"
MODEL_TARGET_LANG = os.getenv("LOCAL_TARGET_LANG", "vi").strip() or "vi"
MAX_NEW_TOKENS = int(os.getenv("LOCAL_MAX_NEW_TOKENS", "256"))
NUM_BEAMS = int(os.getenv("LOCAL_NUM_BEAMS", "4"))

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

NLLB_LANG_CODES = {
    "zh": "zho_Hans",
    "zho_hans": "zho_Hans",
    "en": "eng_Latn",
    "eng_latn": "eng_Latn",
    "vi": "vie_Latn",
    "vie_latn": "vie_Latn",
}

_loaded_bundle = None


class WorkerError(Exception):
    def __init__(self, status_code: int, detail: str):
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail


@dataclass
class SimpleSegmentInput:
    index: Optional[int] = None
    id: Optional[str] = None
    text: str = ""


@dataclass
class SimpleTranslateRequest:
    sourceLang: str = "zh"
    targetLang: str = "vi"
    style: str = "natural"
    glossary: list = field(default_factory=list)
    segments: list = field(default_factory=list)


def normalize_language_code(value: str) -> str:
    key = str(value or "").strip().lower()
    return LANGUAGE_ALIASES.get(key, key)


def resolve_nllb_code(value: str) -> str:
    key = str(value or "").strip().lower()
    return NLLB_LANG_CODES.get(key, str(value or "").strip())


def get_worker_config() -> dict:
    return {
        "modelFamily": (MODEL_FAMILY or "marian").strip().lower(),
        "modelPath": (MODEL_PATH or "").strip(),
        "modelName": (MODEL_NAME or "unconfigured-model").strip(),
        "device": (DEVICE or "cpu").strip(),
        "sourceLanguage": (MODEL_SOURCE_LANG or "zh").strip(),
        "targetLanguage": (MODEL_TARGET_LANG or "vi").strip(),
        "maxNewTokens": MAX_NEW_TOKENS,
        "numBeams": NUM_BEAMS,
    }


def is_checkpoint_configured(cfg: dict) -> bool:
    model_path = cfg.get("modelPath", "")
    return bool(model_path and os.path.exists(model_path))


def is_model_loaded(cfg: dict) -> bool:
    if _loaded_bundle is None:
        return False
    return _loaded_bundle.get("modelPath") == cfg.get("modelPath")


def build_health_payload() -> dict:
    cfg = get_worker_config()
    configured = is_checkpoint_configured(cfg)
    loaded = bool(configured and is_model_loaded(cfg))
    ready = configured

    if not configured:
        message = "Chưa trỏ LOCAL_MODEL_PATH tới checkpoint đã train"
    elif loaded:
        message = "Sẵn sàng (đã nạp checkpoint vào bộ nhớ)"
    else:
        message = "Đã cấu hình checkpoint; model sẽ được nạp khi nhận request /translate"

    return {
        "status": "ok",
        "configured": configured,
        "loaded": loaded,
        "ready": ready,
        "modelFamily": cfg["modelFamily"] if configured else None,
        "model": cfg["modelName"] if configured else None,
        "device": cfg["device"],
        "sourceLanguage": cfg["sourceLanguage"] if configured else None,
        "targetLanguage": cfg["targetLanguage"] if configured else None,
        "message": message,
    }


def load_model_bundle():
    global _loaded_bundle
    cfg = get_worker_config()
    if is_model_loaded(cfg):
        return _loaded_bundle
    if not is_checkpoint_configured(cfg):
        return None

    model_family = cfg["modelFamily"]
    if model_family not in {"marian", "nllb"}:
        raise WorkerError(500, f"LOCAL_MODEL_FAMILY không hợp lệ: {model_family}")

    import torch
    from transformers import AutoModelForSeq2SeqLM, AutoTokenizer

    tokenizer_kwargs = {}
    forced_bos_token_id = None
    if model_family == "nllb":
        src_nllb = resolve_nllb_code(cfg["sourceLanguage"])
        tgt_nllb = resolve_nllb_code(cfg["targetLanguage"])
        tokenizer_kwargs = {"src_lang": src_nllb, "tgt_lang": tgt_nllb}

    tokenizer = AutoTokenizer.from_pretrained(cfg["modelPath"], **tokenizer_kwargs)
    model = AutoModelForSeq2SeqLM.from_pretrained(cfg["modelPath"])

    if model_family == "nllb":
        tgt_nllb = resolve_nllb_code(cfg["targetLanguage"])
        forced_bos_token_id = tokenizer.convert_tokens_to_ids(tgt_nllb)
        if forced_bos_token_id == tokenizer.unk_token_id:
            raise WorkerError(500, f"Không tìm thấy token ngôn ngữ đích NLLB: {tgt_nllb}")

    use_cuda = cfg["device"].startswith("cuda") and torch.cuda.is_available()
    runtime_device = cfg["device"] if use_cuda else "cpu"
    model = model.to(runtime_device)
    model.eval()

    _loaded_bundle = {
        "modelPath": cfg["modelPath"],
        "modelFamily": model_family,
        "tokenizer": tokenizer,
        "model": model,
        "device": runtime_device,
        "forcedBosTokenId": forced_bos_token_id,
    }
    return _loaded_bundle


def generate_translations(bundle: dict, texts: List[str], max_new_tokens: int = 256, num_beams: int = 4) -> List[str]:
    import torch

    tokenizer = bundle["tokenizer"]
    model = bundle["model"]
    runtime_device = bundle.get("device", "cpu")
    inputs = tokenizer(texts, return_tensors="pt", padding=True, truncation=True, max_length=256)
    if hasattr(inputs, "to"):
        inputs = inputs.to(runtime_device)

    generate_kwargs = {
        "max_new_tokens": max_new_tokens,
        "num_beams": num_beams,
    }
    if bundle.get("modelFamily") == "nllb" and bundle.get("forcedBosTokenId") is not None:
        generate_kwargs["forced_bos_token_id"] = bundle["forcedBosTokenId"]

    with torch.no_grad():
        output_ids = model.generate(**inputs, **generate_kwargs)
    return [str(text).strip() for text in tokenizer.batch_decode(output_ids, skip_special_tokens=True)]


def validate_segments_input(segments) -> None:
    seen_indices = set()
    for seg in segments:
        idx = getattr(seg, "index", None) if not isinstance(seg, dict) else seg.get("index")
        if idx is None or isinstance(idx, bool) or not isinstance(idx, int) or idx < 0:
            raise WorkerError(400, "Thiếu hoặc sai định dạng chỉ số segment (index).")
        if idx in seen_indices:
            raise WorkerError(400, f"Bị trùng chỉ số segment index={idx}.")
        seen_indices.add(idx)


def translate_batch_core(payload) -> dict:
    segments = getattr(payload, "segments", None) or []
    if not segments:
        return {"translations": []}

    validate_segments_input(segments)

    cfg = get_worker_config()
    req_src = normalize_language_code(getattr(payload, "sourceLang", ""))
    req_tgt = normalize_language_code(getattr(payload, "targetLang", ""))
    cfg_src = normalize_language_code(cfg["sourceLanguage"])
    cfg_tgt = normalize_language_code(cfg["targetLanguage"])

    if req_src != cfg_src or req_tgt != cfg_tgt:
        raise WorkerError(
            400,
            f"Worker hiện cấu hình cặp {cfg['sourceLanguage']} -> {cfg['targetLanguage']}; "
            f"request gửi {getattr(payload, 'sourceLang', '')} -> {getattr(payload, 'targetLang', '')}.",
        )

    bundle = load_model_bundle()
    if bundle is None:
        raise WorkerError(
            503,
            "Model local chưa được nạp (thiếu LOCAL_MODEL_PATH). Hãy bật chế độ Hybrid để tự chuyển sang Gemini.",
        )

    texts = [str(seg.text if not isinstance(seg, dict) else seg.get("text", "")) for seg in segments]
    outputs = generate_translations(
        bundle,
        texts,
        max_new_tokens=cfg["maxNewTokens"],
        num_beams=cfg["numBeams"],
    )

    if len(outputs) != len(segments):
        raise WorkerError(502, "Số đoạn output của model không khớp với số segment đầu vào.")

    results = []
    for seg, out_text in zip(segments, outputs):
        seg_index = seg.index if not isinstance(seg, dict) else seg["index"]
        seg_id = seg.id if not isinstance(seg, dict) else seg.get("id")
        cleaned = str(out_text or "").strip()
        if not cleaned:
            raise WorkerError(502, f"Model local trả về bản dịch rỗng tại segment index={seg_index}.")
        results.append(
            {
                "index": seg_index,
                "id": seg_id,
                "translatedText": cleaned,
            }
        )
    return {"translations": results}


if FASTAPI_AVAILABLE:
    app = FastAPI(title="NovelVerse Local AI Worker", version="1.1.0")

    class GlossaryItem(BaseModel):
        originalTerm: str
        vietnameseTerm: str

    class SegmentInput(BaseModel):
        index: Optional[int] = None
        id: Optional[str] = None
        text: str

    class TranslateBatchRequest(BaseModel):
        sourceLang: str = "zh"
        targetLang: str = "vi"
        style: str = "natural"
        glossary: List[GlossaryItem] = Field(default_factory=list)
        segments: List[SegmentInput] = Field(default_factory=list)

    @app.get("/health")
    def health():
        return build_health_payload()

    @app.post("/translate")
    def translate_batch(payload: TranslateBatchRequest):
        try:
            return translate_batch_core(payload)
        except WorkerError as error:
            raise HTTPException(status_code=error.status_code, detail=error.detail) from error
else:
    app = None

    def health():
        return build_health_payload()

    def translate_batch(payload):
        return translate_batch_core(payload)
