"""WhatsApp Business API integration service.

Sends templated messages after calls — brochure, site visit confirmation,
follow-up, EMI calculator.  Supports both Interakt API and direct Meta
WhatsApp Cloud API.
"""

import httpx
import logging
import uuid
from typing import Any

from app.config import get_settings

settings = get_settings()
logger = logging.getLogger(__name__)


def _cuid() -> str:
    return "cl" + uuid.uuid4().hex[:23]


def _normalize_phone(phone_number: str) -> str:
    """Normalize an Indian phone number to +91XXXXXXXXXX format."""
    phone = phone_number.strip().replace(" ", "").replace("-", "")
    # Strip leading zeros
    if phone.startswith("0"):
        phone = phone.lstrip("0")
    if not phone.startswith("+"):
        phone = f"+91{phone}" if not phone.startswith("91") else f"+{phone}"
    return phone


def _not_configured() -> dict[str, Any]:
    return {"success": False, "error": "WhatsApp not configured"}


# ---------------------------------------------------------------------------
# Low-level send via Interakt or Meta Cloud API
# ---------------------------------------------------------------------------

async def send_whatsapp_message(
    phone_number: str,
    template_name: str,
    template_params: dict,
) -> dict[str, Any]:
    """Send a WhatsApp template message via Interakt or Meta Cloud API.

    Returns ``{"success": True, "messageId": "..."}`` on success, or
    ``{"success": False, "error": "..."}`` on failure.
    """
    phone = _normalize_phone(phone_number)

    if not settings.WHATSAPP_API_KEY:
        logger.warning("WhatsApp API key not configured, skipping message")
        return _not_configured()

    # Decide which provider to call based on the configured URL.
    is_meta = "graph.facebook.com" in settings.WHATSAPP_API_URL

    try:
        async with httpx.AsyncClient() as client:
            if is_meta:
                response = await _send_via_meta(client, phone, template_name, template_params)
            else:
                response = await _send_via_interakt(client, phone, template_name, template_params)

        return response

    except httpx.TimeoutException:
        logger.error("WhatsApp API timeout for %s template=%s", phone, template_name)
        return {"success": False, "error": "WhatsApp API request timed out"}
    except Exception as exc:
        logger.exception("WhatsApp API error for %s template=%s", phone, template_name)
        return {"success": False, "error": str(exc)}


async def _send_via_interakt(
    client: httpx.AsyncClient,
    phone: str,
    template_name: str,
    template_params: dict,
) -> dict[str, Any]:
    """Send via Interakt API (https://api.interakt.ai)."""
    phone_local = phone.replace("+91", "")

    payload = {
        "countryCode": "+91",
        "phoneNumber": phone_local,
        "callbackData": template_params.get("callback_data", ""),
        "type": "Template",
        "template": {
            "name": template_name,
            "languageCode": template_params.get("language", "en"),
            "bodyValues": template_params.get("body_values", []),
        },
    }

    # Attach header values (image / document) if present
    if template_params.get("header_values"):
        payload["template"]["headerValues"] = template_params["header_values"]

    # Attach button values if present
    if template_params.get("button_values"):
        payload["template"]["buttonValues"] = template_params["button_values"]

    response = await client.post(
        f"{settings.WHATSAPP_API_URL}/public/message/",
        headers={
            "Authorization": f"Basic {settings.WHATSAPP_API_KEY}",
            "Content-Type": "application/json",
        },
        json=payload,
        timeout=15.0,
    )

    if response.status_code in (200, 201, 202):
        data = response.json()
        message_id = data.get("id") or data.get("messageId") or data.get("result", {}).get("messageId")
        logger.info("WhatsApp message sent via Interakt: %s -> %s", template_name, phone)
        return {"success": True, "messageId": message_id, "provider": "interakt"}

    logger.error(
        "Interakt API error %s: %s",
        response.status_code,
        response.text[:500],
    )
    return {
        "success": False,
        "error": f"Interakt API returned {response.status_code}: {response.text[:300]}",
    }


async def _send_via_meta(
    client: httpx.AsyncClient,
    phone: str,
    template_name: str,
    template_params: dict,
) -> dict[str, Any]:
    """Send via Meta WhatsApp Cloud API (graph.facebook.com)."""
    if not settings.WHATSAPP_PHONE_NUMBER_ID:
        return {"success": False, "error": "WHATSAPP_PHONE_NUMBER_ID not configured for Meta API"}

    components: list[dict] = []

    # Body parameters
    body_values = template_params.get("body_values", [])
    if body_values:
        components.append({
            "type": "body",
            "parameters": [
                {"type": "text", "text": str(v)} for v in body_values
            ],
        })

    # Header image / document
    header_values = template_params.get("header_values")
    if header_values:
        header_type = template_params.get("header_type", "image")
        if header_type == "image":
            components.append({
                "type": "header",
                "parameters": [{"type": "image", "image": {"link": header_values[0]}}],
            })
        elif header_type == "document":
            components.append({
                "type": "header",
                "parameters": [{"type": "document", "document": {"link": header_values[0]}}],
            })

    payload = {
        "messaging_product": "whatsapp",
        "to": phone.replace("+", ""),
        "type": "template",
        "template": {
            "name": template_name,
            "language": {"code": template_params.get("language", "en")},
            "components": components,
        },
    }

    response = await client.post(
        f"{settings.WHATSAPP_API_URL}/{settings.WHATSAPP_PHONE_NUMBER_ID}/messages",
        headers={
            "Authorization": f"Bearer {settings.WHATSAPP_API_KEY}",
            "Content-Type": "application/json",
        },
        json=payload,
        timeout=15.0,
    )

    if response.status_code in (200, 201, 202):
        data = response.json()
        message_id = (data.get("messages") or [{}])[0].get("id")
        logger.info("WhatsApp message sent via Meta: %s -> %s", template_name, phone)
        return {"success": True, "messageId": message_id, "provider": "meta"}

    logger.error(
        "Meta WhatsApp API error %s: %s",
        response.status_code,
        response.text[:500],
    )
    return {
        "success": False,
        "error": f"Meta API returned {response.status_code}: {response.text[:300]}",
    }


# ---------------------------------------------------------------------------
# High-level convenience functions
# ---------------------------------------------------------------------------

async def send_post_call_brochure(
    phone_number: str,
    lead_name: str,
    project_name: str,
    agent_name: str,
    brochure_url: str | None = None,
) -> dict[str, Any]:
    """Send brochure + summary after a call.

    Template: ``post_call_brochure``
    Body values: [lead_name, project_name, agent_name]
    Header: brochure PDF / image (optional)
    """
    if not settings.WHATSAPP_API_KEY:
        return _not_configured()

    params: dict[str, Any] = {
        "body_values": [lead_name, project_name, agent_name],
        "language": "en",
        "callback_data": f"brochure_{project_name}",
    }

    if brochure_url:
        params["header_values"] = [brochure_url]
        params["header_type"] = "document"

    try:
        result = await send_whatsapp_message(phone_number, "post_call_brochure", params)
        return result
    except Exception as exc:
        logger.exception("Failed to send post-call brochure to %s", phone_number)
        return {"success": False, "error": str(exc)}


async def send_site_visit_confirmation(
    phone_number: str,
    lead_name: str,
    project_name: str,
    visit_date: str,
    visit_time: str,
    location: str,
    google_maps_link: str | None = None,
) -> dict[str, Any]:
    """Send site visit confirmation with Google Maps link.

    Template: ``site_visit_confirmation``
    Body values: [lead_name, project_name, visit_date, visit_time, location, maps_link]
    """
    if not settings.WHATSAPP_API_KEY:
        return _not_configured()

    maps_text = google_maps_link or location

    params: dict[str, Any] = {
        "body_values": [
            lead_name,
            project_name,
            visit_date,
            visit_time,
            location,
            maps_text,
        ],
        "language": "en",
        "callback_data": f"site_visit_{project_name}",
    }

    # If a maps link is supplied, include it as a button URL suffix
    if google_maps_link:
        params["button_values"] = {"0": [google_maps_link]}

    try:
        result = await send_whatsapp_message(phone_number, "site_visit_confirmation", params)
        return result
    except Exception as exc:
        logger.exception("Failed to send site visit confirmation to %s", phone_number)
        return {"success": False, "error": str(exc)}


async def send_follow_up_message(
    phone_number: str,
    lead_name: str,
    message: str,
) -> dict[str, Any]:
    """Send a generic follow-up WhatsApp message.

    Template: ``follow_up_message``
    Body values: [lead_name, message]
    """
    if not settings.WHATSAPP_API_KEY:
        return _not_configured()

    params: dict[str, Any] = {
        "body_values": [lead_name, message],
        "language": "en",
        "callback_data": "follow_up",
    }

    try:
        result = await send_whatsapp_message(phone_number, "follow_up_message", params)
        return result
    except Exception as exc:
        logger.exception("Failed to send follow-up to %s", phone_number)
        return {"success": False, "error": str(exc)}


async def send_emi_calculator(
    phone_number: str,
    lead_name: str,
    project_name: str,
    price: float,
    emi_amount: float,
) -> dict[str, Any]:
    """Send EMI breakdown after price objection.

    Template: ``emi_calculator``
    Body values: [lead_name, project_name, formatted_price, formatted_emi]
    """
    if not settings.WHATSAPP_API_KEY:
        return _not_configured()

    # Format Indian currency (lakhs / crores)
    def _fmt_inr(amount: float) -> str:
        if amount >= 1_00_00_000:
            return f"{amount / 1_00_00_000:.2f} Cr"
        if amount >= 1_00_000:
            return f"{amount / 1_00_000:.2f} L"
        return f"{amount:,.0f}"

    formatted_price = _fmt_inr(price)
    formatted_emi = _fmt_inr(emi_amount)

    params: dict[str, Any] = {
        "body_values": [lead_name, project_name, formatted_price, formatted_emi],
        "language": "en",
        "callback_data": f"emi_{project_name}",
    }

    try:
        result = await send_whatsapp_message(phone_number, "emi_calculator", params)
        return result
    except Exception as exc:
        logger.exception("Failed to send EMI calculator to %s", phone_number)
        return {"success": False, "error": str(exc)}
