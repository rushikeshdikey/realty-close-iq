"""Telnyx Call Control integration for direct calling."""

import telnyx
import httpx

from app.config import get_settings

settings = get_settings()


def _configure_telnyx():
    telnyx.api_key = settings.TELNYX_API_KEY


async def initiate_call(
    from_number: str,
    to_number: str,
    webhook_url: str,
    client_state: str = "",
) -> dict:
    """Place an outbound call via Telnyx Call Control API."""
    _configure_telnyx()

    call = telnyx.Call.create(
        connection_id=settings.TELNYX_CONNECTION_ID,
        to=to_number,
        from_=from_number,
        webhook_url=webhook_url,
        client_state=client_state,
    )

    return {
        "call_control_id": call.call_control_id,
        "call_leg_id": call.call_leg_id,
        "call_session_id": call.call_session_id,
    }


async def hangup_call(call_control_id: str) -> None:
    """Hang up an active call."""
    _configure_telnyx()
    call = telnyx.Call()
    call.call_control_id = call_control_id
    call.hangup()


async def start_audio_streaming(
    call_control_id: str,
    stream_url: str,
) -> None:
    """Start forking call audio to a WebSocket endpoint for STT."""
    _configure_telnyx()
    call = telnyx.Call()
    call.call_control_id = call_control_id
    call.streaming_start(
        stream_url=stream_url,
        stream_track="both_tracks",
    )


async def start_recording(call_control_id: str) -> None:
    """Start server-side call recording."""
    _configure_telnyx()
    call = telnyx.Call()
    call.call_control_id = call_control_id
    call.record_start(
        format="mp3",
        channels="dual",
    )


async def stop_recording(call_control_id: str) -> None:
    """Stop call recording."""
    _configure_telnyx()
    call = telnyx.Call()
    call.call_control_id = call_control_id
    call.record_stop()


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
