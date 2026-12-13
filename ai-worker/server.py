"""
NovelVerse AI - Python Local Worker Framework.
Khung FastAPI tối giản để cắm model dịch tự train (NLLB-200 / Qwen2.5 LoRA)
vào backend Node.js qua LOCAL_AI_URL (mặc định http://127.0.0.1:8000).
"""

import os
from typing import List, Optional

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

app = FastAPI(title="NovelVerse Local AI Worker", version="1.0.0")

MODEL_PATH = os.getenv("LOCAL_MODEL_PATH", "").strip()
MODEL_NAME = os.getenv("LOCAL_MODEL_NAME", "unconfigured-model")
DEVICE = os.getenv("LOCAL_DEVICE", "cuda" if os.getenv("CUDA_VISIBLE_DEVICES") else "cpu")
MODEL_SOURCE_LANG = os.getenv("LOCAL_SOURCE_LANG", "zho_Hans").strip()
MODEL_TARGET_LANG = os.getenv("LOCAL_TARGET_LANG", "vie_Latn").strip()

LANGUAGE_CODES = {
    "zh": "zho_Hans",
    "en": "eng_Latn",
    "vi": "vie_Latn",
    "zho_Hans": "zho_Hans",
    "eng_Latn": "eng_Latn",
    "vie_Latn": "vie_Latn",
}

_loaded_translator = None


class GlossaryItem(BaseModel):
    originalTerm: str
    vietnameseTerm: str


class SegmentInput(BaseModel):
    index: int
    id: Optional[str] = None
    text: str


class TranslateBatchRequest(BaseModel):
    sourceLang: str = "zh"
    targetLang: str = "vi"
    style: str = "natural"
    glossary: List[GlossaryItem] = Field(default_factory=list)
    segments: List[SegmentInput] = Field(default_factory=list)


def get_translator():
    """
    Nạp pipeline dịch thật khi người dùng trỏ LOCAL_MODEL_PATH tới checkpoint đã train.
    Trả về None nếu chưa gắn weights để Node.js fallback sang Gemini Batch.
    """
    global _loaded_translator
    if _loaded_translator is not None:
        return _loaded_translator
    if not MODEL_PATH or not os.path.exists(MODEL_PATH):
        return None

    from transformers import pipeline  # lazy import để chạy nhẹ khi chưa gắn model

    _loaded_translator = pipeline(
        "translation",
        model=MODEL_PATH,
        src_lang=MODEL_SOURCE_LANG,
        tgt_lang=MODEL_TARGET_LANG,
        device=0 if DEVICE == "cuda" else -1,
    )
    return _loaded_translator


@app.get("/health")
def health():
    ready = bool(MODEL_PATH and os.path.exists(MODEL_PATH))
    return {
        "status": "ok",
        "ready": ready,
        "model": MODEL_NAME if ready else None,
        "device": DEVICE,
        "sourceLanguage": MODEL_SOURCE_LANG if ready else None,
        "targetLanguage": MODEL_TARGET_LANG if ready else None,
        "message": "Sẵn sàng" if ready else "Chưa trỏ LOCAL_MODEL_PATH tới checkpoint đã train",
    }


@app.post("/translate")
def translate_batch(payload: TranslateBatchRequest):
    if not payload.segments:
        return {"translations": []}

    translator = get_translator()
    if translator is None:
        raise HTTPException(
            status_code=503,
            detail="Model local chưa được nạp (thiếu LOCAL_MODEL_PATH). Hãy bật chế độ Hybrid để tự chuyển sang Gemini.",
        )

    source_lang = LANGUAGE_CODES.get(payload.sourceLang)
    target_lang = LANGUAGE_CODES.get(payload.targetLang)
    if source_lang != MODEL_SOURCE_LANG or target_lang != MODEL_TARGET_LANG:
        raise HTTPException(
            status_code=400,
            detail=(
                f"Checkpoint hiện tại chỉ hỗ trợ {MODEL_SOURCE_LANG} -> {MODEL_TARGET_LANG}; "
                f"request là {payload.sourceLang} -> {payload.targetLang}."
            ),
        )

    texts = [seg.text for seg in payload.segments]
    outputs = translator(
        texts,
        max_length=1024,
        src_lang=source_lang,
        tgt_lang=target_lang,
    )
    results = []
    for seg, out in zip(payload.segments, outputs):
        results.append(
            {
                "index": seg.index,
                "id": seg.id,
                "translatedText": str(out.get("translation_text", "")).strip(),
            }
        )
    return {"translations": results}

