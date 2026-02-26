"""WebSocket handler for receiving forked call audio and piping to Sarvam STT."""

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


async def _connect_sarvam_stt(language_code: str = "hi-IN"):
    """Open a WebSocket to Sarvam STT streaming API."""
    url = "wss://api.sarvam.ai/speech-to-text/ws"
    subprotocol = f"api-subscription-key.{settings.SARVAM_API_KEY}"

    ws = await websockets.connect(
        url,
        subprotocols=[subprotocol],
        additional_headers={},
    )

    # Send config
    await ws.send(json.dumps({
        "config": {
            "language_code": language_code,
            "model": "saaras:v3",
            "sample_rate": 16000,
            "enable_vad": True,
        }
    }))

    return ws


@router.websocket("/ws/audio/{session_id}")
async def audio_stream_ws(websocket: WebSocket, session_id: str):
    """Receive forked audio from Telnyx, pipe to Sarvam STT, push transcripts."""
    await websocket.accept()
    logger.info(f"Audio stream connected for session {session_id}")

    sarvam_ws = None
    last_objection: str | None = None

    try:
        sarvam_ws = await _connect_sarvam_stt()

        # Task to read STT responses
        async def read_stt():
            nonlocal last_objection
            try:
                async for message in sarvam_ws:
                    data = json.loads(message)
                    if data.get("type") == "data":
                        transcript = data.get("data", {}).get("transcript", "")
                        language = data.get("data", {}).get("language_code", "")

                        if transcript.strip():
                            # Pass transcript to AI controller (if active)
                            controller = get_controller(session_id)
                            if controller:
                                # AI controller handles pushing to frontend
                                await controller.on_transcript(transcript)
                            else:
                                # No AI controller — push directly to frontend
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

        # Main loop: receive audio from Telnyx fork, forward to Sarvam
        while True:
            raw = await websocket.receive_bytes()

            # Telnyx sends audio in RTP-like format; extract PCM
            # The audio is raw 16-bit PCM at 8kHz from Telnyx
            # Sarvam expects 16kHz, so we may need to upsample
            audio_b64 = base64.b64encode(raw).decode()

            await sarvam_ws.send(json.dumps({
                "audio": {
                    "data": audio_b64,
                    "encoding": "audio/wav",
                    "sample_rate": 8000,
                }
            }))

    except WebSocketDisconnect:
        logger.info(f"Audio stream disconnected for session {session_id}")
    except Exception as e:
        logger.error(f"Audio stream error: {e}")
    finally:
        if sarvam_ws:
            try:
                await sarvam_ws.close()
            except Exception:
                pass
