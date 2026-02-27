"""Telnyx Call Control integration for direct calling."""

import telnyx
import httpx
import base64
import time
from typing import Mapping, Optional
from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PublicKey

from app.config import get_settings

settings = get_settings()


def _get_telnyx_client() -> telnyx.AsyncTelnyx:
    return telnyx.AsyncTelnyx(api_key=settings.TELNYX_API_KEY)


def _get_call_control_app_id() -> str:
    return (settings.TELNYX_CALL_CONTROL_APP_ID or settings.TELNYX_CONNECTION_ID).strip()


def _extract_telnyx_error_detail(exc: Exception) -> tuple[str | None, str | None]:
    body = getattr(exc, "body", None)
    if not isinstance(body, dict):
        return None, None

    errors = body.get("errors")
    if not isinstance(errors, list) or not errors:
        return None, None

    first_error = errors[0]
    if not isinstance(first_error, dict):
        return None, None

    code = first_error.get("code")
    detail = first_error.get("detail")
    return (str(code) if code is not None else None, str(detail) if detail else None)


async def _validate_call_control_app(
    client: telnyx.AsyncTelnyx,
    call_control_app_id: str,
) -> None:
    try:
        response = await client.call_control_applications.retrieve(call_control_app_id)
    except telnyx.NotFoundError as exc:
        raise ValueError(
            "Invalid Telnyx Call Control App ID. Set TELNYX_CALL_CONTROL_APP_ID "
            "to a valid Call Control App from Mission Control."
        ) from exc

    app = response.data
    if not app:
        raise ValueError("Telnyx returned an empty Call Control App response.")

    webhook_event_url = (app.webhook_event_url or "").strip()
    if not webhook_event_url:
        raise ValueError(
            "Telnyx Call Control App has no webhook URL configured. "
            "Set webhook_event_url to a public HTTPS endpoint."
        )

    if not webhook_event_url.startswith("https://"):
        raise ValueError(
            "Telnyx Call Control App webhook URL must be HTTPS."
        )


async def initiate_call(
    from_number: str,
    to_number: str,
    webhook_url: str,
    client_state: str = "",
) -> dict:
    """Place an outbound call via Telnyx Call Control API."""
    call_control_app_id = _get_call_control_app_id()
    if not call_control_app_id:
        raise ValueError(
            "Missing Telnyx Call Control App ID. Set TELNYX_CALL_CONTROL_APP_ID in backend/.env."
        )

    async with _get_telnyx_client() as client:
        await _validate_call_control_app(client, call_control_app_id)

        try:
            response = await client.calls.dial(
                connection_id=call_control_app_id,
                to=to_number,
                from_=from_number,
                webhook_url=webhook_url,
                client_state=client_state,
            )
        except telnyx.UnprocessableEntityError as exc:
            code, detail = _extract_telnyx_error_detail(exc)
            if code == "10015":
                raise ValueError(
                    "Invalid Call Control App ID or webhook URL on the app. "
                    "Use a valid Call Control App ID and ensure webhook_event_url is set to a public HTTPS URL."
                ) from exc
            if detail:
                raise ValueError(f"Telnyx rejected call request: {detail}") from exc
            raise

    call = response.data
    if not call:
        raise RuntimeError("Telnyx call response was empty")

    return {
        "call_control_id": call.call_control_id,
        "call_leg_id": call.call_leg_id,
        "call_session_id": call.call_session_id,
    }


async def hangup_call(call_control_id: str) -> None:
    """Hang up an active call."""
    async with _get_telnyx_client() as client:
        await client.calls.actions.hangup(call_control_id=call_control_id)


async def start_audio_streaming(
    call_control_id: str,
    stream_url: str,
) -> None:
    """Start forking call audio to a WebSocket endpoint for STT."""
    async with _get_telnyx_client() as client:
        await client.calls.actions.start_streaming(
            call_control_id=call_control_id,
            stream_url=stream_url,
            stream_track="both_tracks",
        )


async def start_recording(call_control_id: str) -> None:
    """Start server-side call recording."""
    async with _get_telnyx_client() as client:
        await client.calls.actions.start_recording(
            call_control_id=call_control_id,
            format="mp3",
            channels="dual",
        )


async def stop_recording(call_control_id: str) -> None:
    """Stop call recording."""
    async with _get_telnyx_client() as client:
        await client.calls.actions.stop_recording(call_control_id=call_control_id)


async def play_audio(call_control_id: str, audio_base64: str, audio_type: str = "wav") -> None:
    """Play base64-encoded audio into a live call.

    target_legs='both' ensures audio is heard on both sides of the call.
    """
    async with _get_telnyx_client() as client:
        await client.calls.actions.start_playback(
            call_control_id=call_control_id,
            playback_content=audio_base64,
            audio_type=audio_type,
            target_legs="both",
        )


async def speak_text(call_control_id: str, text: str, language: str = "en-US", voice: str = "female") -> None:
    """Use Telnyx built-in TTS to speak text into a call.

    Telnyx speak natively supports: hi-IN, en-IN, en-US, etc.
    Uses premium service level for better voice quality.
    """
    # Map to Telnyx-supported language codes
    telnyx_lang_map = {
        "hi-IN": "hi-IN",
        "en-IN": "en-IN",
        "mr-IN": "hi-IN",   # Fallback to Hindi for Marathi
        "ta-IN": "en-IN",   # Fallback to English for South Indian
        "te-IN": "en-IN",
        "kn-IN": "en-IN",
        "gu-IN": "hi-IN",   # Fallback to Hindi for Gujarati
    }
    telnyx_language = telnyx_lang_map.get(language, "en-US")

    async with _get_telnyx_client() as client:
        await client.calls.actions.speak(
            call_control_id=call_control_id,
            payload=text,
            language=telnyx_language,
            voice=voice,
            service_level="premium",
            target_legs="both",
        )


async def stop_playback(call_control_id: str) -> None:
    """Stop audio playback on a call."""
    async with _get_telnyx_client() as client:
        await client.calls.actions.stop_playback(call_control_id=call_control_id)


async def generate_webrtc_token(connection_id: str | None = None) -> dict:
    """Generate a WebRTC token for the agent's browser to connect."""
    conn_id = connection_id or settings.TELNYX_CONNECTION_ID

    async with httpx.AsyncClient() as client:
        response = await client.post(
            "https://api.telnyx.com/v2/telephony_credentials",
            headers={
                "Authorization": f"Bearer {settings.TELNYX_API_KEY}",
                "Content-Type": "application/json",
            },
            json={
                "connection_id": conn_id,
            },
            timeout=15.0,
        )
        response.raise_for_status()
        data = response.json()
        cred = data["data"]

        # Generate SIP token
        token_resp = await client.post(
            f"https://api.telnyx.com/v2/telephony_credentials/{cred['id']}/token",
            headers={
                "Authorization": f"Bearer {settings.TELNYX_API_KEY}",
                "Content-Type": "application/json",
            },
            timeout=15.0,
        )
        token_resp.raise_for_status()

        return {
            "token": token_resp.text,
            "sip_username": cred.get("sip_username", ""),
            "sip_password": cred.get("sip_password", ""),
            "credential_id": cred["id"],
        }


def _get_header_case_insensitive(headers: Mapping[str, str], key: str) -> str | None:
    key_lower = key.lower()
    for header_key, header_value in headers.items():
        if header_key.lower() == key_lower:
            return header_value
    return None


def verify_webhook_signature(request_body: str, headers: Mapping[str, str]) -> bool:
    """Verify Telnyx webhook signature using Ed25519 and timestamp."""
    if not settings.TELNYX_PUBLIC_KEY:
        # If no public key configured, accept webhooks (dev mode)
        return True

    try:
        signature_header = _get_header_case_insensitive(headers, "telnyx-signature-ed25519")
        timestamp_header = _get_header_case_insensitive(headers, "telnyx-timestamp")

        if not signature_header or not timestamp_header:
            return False

        # Reject stale/future payloads outside 5-minute tolerance.
        webhook_time = int(timestamp_header)
        if abs(int(time.time()) - webhook_time) > 300:
            return False

        public_key_bytes = base64.b64decode(settings.TELNYX_PUBLIC_KEY)
        signature_bytes = base64.b64decode(signature_header)
        signed_payload = f"{timestamp_header}|{request_body}".encode("utf-8")

        verify_key = Ed25519PublicKey.from_public_bytes(public_key_bytes)
        verify_key.verify(signature_bytes, signed_payload)
        return True
    except (ValueError, TypeError, InvalidSignature):
        return False
    except Exception:
        return False


async def get_recording(recording_url: str) -> Optional[bytes]:
    """Download call recording from Telnyx."""
    if not recording_url:
        return None
    
    try:
        async with httpx.AsyncClient() as client:
            response = await client.get(
                recording_url,
                headers={
                    "Authorization": f"Bearer {settings.TELNYX_API_KEY}",
                },
                timeout=30.0,
            )
            response.raise_for_status()
            return response.content
    except Exception as e:
        print(f"Failed to download recording: {e}")
        return None
