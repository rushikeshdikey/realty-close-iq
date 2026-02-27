"""WebSocket handler for receiving forked call audio and piping to Sarvam STT."""

import asyncio
import audioop
import base64
import json
import logging

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from sarvamai import AsyncSarvamAI

from app.config import get_settings
from app.services.objection_detector import detect_objection
from app.services.ai_call_controller import get_controller
from app.websockets.call_events import call_event_manager

router = APIRouter()
settings = get_settings()
logger = logging.getLogger(__name__)


def _resolve_language(session_id: str) -> str:
    """Get the lead's language from the AI controller, default to hi-IN."""
    controller = get_controller(session_id)
    if controller:
        return controller.lead_info.get("language", "hi-IN")
    return "hi-IN"


@router.websocket("/ws/audio/{session_id}")
async def audio_stream_ws(websocket: WebSocket, session_id: str):
    """Receive forked audio from Telnyx, pipe to Sarvam STT, push transcripts.

    Telnyx streaming sends JSON messages:
      - {"event": "start", ...} — stream config
      - {"event": "media", "media": {"payload": "<base64>", ...}} — audio chunk
      - {"event": "stop"} — stream ended

    Audio is PCMU (mu-law) at 8 kHz.  Sarvam expects linear PCM s16le at 8 kHz,
    so we decode mu-law → linear PCM before forwarding.
    """
    await websocket.accept()
    logger.info(f"Audio stream connected for session {session_id}")

    sarvam_ws = None
    last_objection: str | None = None

    try:
        # Resolve language from AI controller (may be created by now)
        language = _resolve_language(session_id)
        logger.info(f"Connecting Sarvam STT for session {session_id}, language={language}")

        # Use Sarvam SDK to connect
        client = AsyncSarvamAI(api_subscription_key=settings.SARVAM_API_KEY)

        sarvam_ctx = client.speech_to_text_streaming.connect(
            model="saaras:v3",
            language_code=language,
            sample_rate=8000,
        )
        sarvam_ws = await sarvam_ctx.__aenter__()
        logger.info(f"Sarvam STT connected for session {session_id}")

        # Task to read STT responses
        async def read_stt():
            nonlocal last_objection
            try:
                while True:
                    try:
                        response = await sarvam_ws.recv()
                    except Exception as e:
                        logger.error(f"[{session_id}] Sarvam recv error: {e}")
                        break

                    # Response can be a string (JSON) or an object
                    if isinstance(response, str):
                        try:
                            data = json.loads(response)
                        except json.JSONDecodeError:
                            continue
                    elif hasattr(response, 'transcript'):
                        # SDK response object
                        transcript = response.transcript or ""
                        lang = getattr(response, 'language_code', language)
                        if transcript.strip():
                            logger.info(f"[{session_id}] STT transcript: '{transcript[:80]}'")
                            await _handle_transcript(session_id, transcript, lang, last_objection)
                            if hasattr(response, 'type') and response.type == 'final':
                                last_objection = _check_objection(session_id, transcript, last_objection)
                        continue
                    else:
                        data = response if isinstance(response, dict) else {}

                    # Handle JSON response format
                    transcript = ""
                    lang = language
                    if data.get("type") == "data":
                        transcript = data.get("data", {}).get("transcript", "")
                        lang = data.get("data", {}).get("language_code", language)
                    elif "transcript" in data:
                        transcript = data.get("transcript", "")
                        lang = data.get("language_code", language)

                    if transcript.strip():
                        logger.info(f"[{session_id}] STT transcript: '{transcript[:80]}'")
                        await _handle_transcript(session_id, transcript, lang, last_objection)
                        last_objection = _check_objection(session_id, transcript, last_objection)

            except Exception as e:
                logger.error(f"STT read error: {e}")

        stt_task = asyncio.create_task(read_stt())

        # Main loop: receive Telnyx streaming JSON, extract audio, forward to Sarvam
        while True:
            # Telnyx sends JSON text frames (not binary)
            raw = await websocket.receive_text()

            try:
                msg = json.loads(raw)
            except json.JSONDecodeError:
                logger.warning(f"[{session_id}] Non-JSON message from Telnyx stream")
                continue

            event = msg.get("event")

            if event == "start":
                media_format = msg.get("start", {}).get("media_format", {})
                logger.info(f"[{session_id}] Telnyx stream started: {media_format}")
                continue

            if event == "stop":
                logger.info(f"[{session_id}] Telnyx stream stopped")
                break

            if event != "media":
                continue

            # Extract base64 audio payload from Telnyx media event
            payload_b64 = msg.get("media", {}).get("payload")
            if not payload_b64:
                continue

            # Decode base64 → raw PCMU bytes
            pcmu_bytes = base64.b64decode(payload_b64)

            # Convert PCMU (mu-law) → linear PCM s16le
            pcm_bytes = audioop.ulaw2lin(pcmu_bytes, 2)  # 2 = 16-bit samples

            # Re-encode as base64 for Sarvam
            pcm_b64 = base64.b64encode(pcm_bytes).decode()

            # Send via Sarvam SDK
            await sarvam_ws.transcribe(
                audio=pcm_b64,
                encoding="pcm_s16le",
                sample_rate=8000,
            )

    except WebSocketDisconnect:
        logger.info(f"Audio stream disconnected for session {session_id}")
    except Exception as e:
        logger.error(f"Audio stream error for session {session_id}: {e}")
    finally:
        if sarvam_ws:
            try:
                await sarvam_ctx.__aexit__(None, None, None)
            except Exception:
                pass


async def _handle_transcript(
    session_id: str, transcript: str, language: str, last_objection: str | None
):
    """Route transcript to AI controller or directly to frontend."""
    controller = get_controller(session_id)
    if controller:
        await controller.on_transcript(transcript)
    else:
        await call_event_manager.send(session_id, {
            "type": "transcript",
            "text": transcript,
            "speaker": "lead",
            "language": language,
        })


def _check_objection(
    session_id: str, transcript: str, last_objection: str | None
) -> str | None:
    """Detect and broadcast objections, return new last_objection."""
    objection = detect_objection(transcript)
    if objection and objection != last_objection:
        asyncio.create_task(
            call_event_manager.send(session_id, {
                "type": "objection_detected",
                "objectionType": objection,
            })
        )
        return objection
    return last_objection
