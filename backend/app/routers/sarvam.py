"""Sarvam AI routes — TTS, translate, STT token"""

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from app.config import get_settings
from app.dependencies import get_current_user
from app.models.agent import Agent
from app.services.sarvam_service import text_to_speech, translate_text, get_stt_config

router = APIRouter()
settings = get_settings()


class TTSRequest(BaseModel):
    text: str
    language: str = "hi-IN"
    speaker: str = "priya"


class TranslateRequest(BaseModel):
    text: str
    sourceLanguage: str
    targetLanguage: str


@router.get("/stt-token")
async def stt_token(current_user: Agent = Depends(get_current_user)):
    config = get_stt_config()
    return {
        "apiKey": settings.SARVAM_API_KEY,
        **config,
    }


@router.post("/tts")
async def tts(body: TTSRequest, current_user: Agent = Depends(get_current_user)):
    audio = await text_to_speech(body.text, body.language, body.speaker)
    return {"audio": audio}


@router.post("/translate")
async def translate(body: TranslateRequest, current_user: Agent = Depends(get_current_user)):
    translated = await translate_text(body.text, body.sourceLanguage, body.targetLanguage)
    return {"translatedText": translated}
