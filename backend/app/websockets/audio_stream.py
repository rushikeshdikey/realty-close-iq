"""WebSocket handler for receiving forked call audio and piping to ElevenLabs STT."""

import asyncio
import base64
import json
import logging

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
import websockets

from app.config import get_settings
from app.services.objection_detector import detect_objection
from app.services.ai_call_controller import get_controller
from app.websockets.call_events import call_event_manager

router = APIRouter()
settings = get_settings()
logger = logging.getLogger(__name__)

# ElevenLabs STT WebSocket endpoint (India region for lower latency)
ELEVENLABS_STT_URL = "wss://api.elevenlabs.io/v1/speech-to-text/realtime"


async def _connect_elevenlabs_stt(language_code: str = "hi") -> websockets.WebSocketClientProtocol:
    """Open a WebSocket to ElevenLabs Realtime STT.

    Auth: ``xi-api-key`` header.
    Audio format: ulaw_8000 (matches Telnyx PCMU directly — no conversion needed).
    Commit strategy: VAD (voice activity detection) for automatic utterance detection.
    """
    params = (
        f"?model_id=scribe_v1"
        f"&audio_format=ulaw_8000"
        f"&commit_strategy=vad"
        f"&vad_silence_threshold_secs=1.5"
        f"&language_code={language_code}"
    )
    url = ELEVENLABS_STT_URL + params

    logger.info(f"Connecting to ElevenLabs STT: language={language_code}")

    ws = await websockets.connect(
        url,
        additional_headers={
            "xi-api-key": settings.ELEVENLABS_API_KEY,
        },
    )

    return ws


def _resolve_language(session_id: str) -> str:
    """Get the lead's language from the AI controller, default to hi (Hindi)."""
    controller = get_controller(session_id)
    if controller:
        lang = controller.lead_info.get("language", "hi-IN")
        # ElevenLabs uses ISO 639-1 codes (e.g. "hi"), not BCP 47 (e.g. "hi-IN")
        return lang.split("-")[0] if "-" in lang else lang
    return "hi"


@router.websocket("/ws/audio/{session_id}")
async def audio_stream_ws(websocket: WebSocket, session_id: str):
    """Receive forked audio from Telnyx, pipe to ElevenLabs STT, push transcripts.

    Telnyx streaming sends JSON messages:
      - {"event": "start", ...} — stream config
      - {"event": "media", "media": {"payload": "<base64>", ...}} — audio chunk
      - {"event": "stop"} — stream ended

    Audio is PCMU (mu-law) at 8 kHz.  ElevenLabs STT accepts ulaw_8000 directly,
    so we forward the base64 payload as-is without any conversion.
    """
    await websocket.accept()
    logger.info(f"Audio stream connected for session {session_id}")

    elevenlabs_ws = None
    last_objection: str | None = None

    try:
        # Resolve language from AI controller (may be created by now)
        language = _resolve_language(session_id)
        elevenlabs_ws = await _connect_elevenlabs_stt(language_code=language)
        logger.info(f"ElevenLabs STT connected for session {session_id}, language={language}")

        # Task to read STT responses
        async def read_stt():
            nonlocal last_objection
            try:
                async for message in elevenlabs_ws:
                    try:
                        data = json.loads(message)
                    except (json.JSONDecodeError, TypeError):
                        logger.debug(f"[{session_id}] Non-JSON STT message: {str(message)[:100]}")
                        continue

                    msg_type = data.get("message_type", "")

                    if msg_type == "session_started":
                        logger.info(f"[{session_id}] ElevenLabs STT session started")
                        continue

                    if msg_type in ("error", "auth_error", "quota_exceeded", "rate_limited"):
                        logger.error(f"[{session_id}] ElevenLabs STT error: {data}")
                        continue

                    # Extract transcript from committed or partial messages
                    transcript = ""
                    if msg_type == "committed_transcript":
                        transcript = data.get("text", "")
                        logger.info(f"[{session_id}] STT committed: '{transcript[:80]}'")
                    elif msg_type == "committed_transcript_with_timestamps":
                        transcript = data.get("text", "")
                        logger.info(f"[{session_id}] STT committed (ts): '{transcript[:80]}'")
                    elif msg_type == "partial_transcript":
                        # Partial transcripts — log but only process committed ones
                        partial = data.get("text", "")
                        if partial.strip():
                            logger.debug(f"[{session_id}] STT partial: '{partial[:80]}'")
                        continue
                    else:
                        logger.debug(f"[{session_id}] STT message_type={msg_type}")
                        continue

                    if transcript.strip():
                        # Pass transcript to AI controller (if active)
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

                        # Detect objections
                        objection = detect_objection(transcript)
                        if objection and objection != last_objection:
                            last_objection = objection
                            await call_event_manager.send(session_id, {
                                "type": "objection_detected",
                                "objectionType": objection,
                            })
            except Exception as e:
                logger.error(f"STT read error: {e}")

        stt_task = asyncio.create_task(read_stt())

        # Main loop: receive Telnyx streaming JSON, extract audio, forward to ElevenLabs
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

            # Send PCMU audio directly to ElevenLabs (ulaw_8000 — no conversion needed)
            await elevenlabs_ws.send(json.dumps({
                "message_type": "input_audio_chunk",
                "audio_base_64": payload_b64,
            }))

    except WebSocketDisconnect:
        logger.info(f"Audio stream disconnected for session {session_id}")
    except Exception as e:
        logger.error(f"Audio stream error for session {session_id}: {e}")
    finally:
        if elevenlabs_ws:
            try:
                await elevenlabs_ws.close()
            except Exception:
                pass
