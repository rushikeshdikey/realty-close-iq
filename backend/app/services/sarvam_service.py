"""Sarvam AI TTS/Translation service — ported from lib/sarvam.ts"""

import httpx

from app.config import get_settings

settings = get_settings()


async def text_to_speech(text: str, language: str, speaker: str = "priya") -> str:
    async with httpx.AsyncClient() as client:
        response = await client.post(
            f"{settings.SARVAM_BASE_URL}/text-to-speech",
            headers={
                "api-subscription-key": settings.SARVAM_API_KEY,
                "Content-Type": "application/json",
            },
            json={
                "inputs": [text],
                "target_language_code": language,
                "model": "bulbul:v3",
                "speaker": speaker,
                "pace": 1.0,
                "enable_preprocessing": True,
            },
            timeout=30.0,
        )
        response.raise_for_status()
        data = response.json()
        return data["audios"][0]  # base64 audio


async def translate_text(text: str, source_language: str, target_language: str) -> str:
    async with httpx.AsyncClient() as client:
        response = await client.post(
            f"{settings.SARVAM_BASE_URL}/translate",
            headers={
                "api-subscription-key": settings.SARVAM_API_KEY,
                "Content-Type": "application/json",
            },
            json={
                "input": text,
                "source_language_code": source_language,
                "target_language_code": target_language,
                "model": "sarvam-translate",
            },
            timeout=30.0,
        )
        response.raise_for_status()
        data = response.json()
        return data["translated_text"]


def get_stt_config() -> dict:
    return {
        "url": "wss://api.sarvam.ai/speech-to-text/streaming",
        "model": "saaras:v3",
        "sampleRate": 16000,
    }
