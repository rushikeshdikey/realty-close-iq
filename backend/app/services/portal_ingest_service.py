"""Portal ingestion service — parses webhooks from Indian real estate portals
(99acres, MagicBricks, Housing.com, Facebook Lead Ads, JustDial) and creates
deduplicated leads for the builder."""

import asyncio
import logging
import re
import uuid
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.enums import LeadSource, LeadStatus
from app.models.lead import Lead
from app.models.portal_webhook import PortalWebhook

logger = logging.getLogger(__name__)


def _cuid() -> str:
    return "cl" + uuid.uuid4().hex[:23]


# ---------------------------------------------------------------------------
# Portal name -> LeadSource mapping
# ---------------------------------------------------------------------------

_PORTAL_SOURCE_MAP: dict[str, LeadSource] = {
    "99acres": LeadSource.NINETYNINE,
    "magicbricks": LeadSource.MAGICBRICKS,
    "housing": LeadSource.HOUSING,
    "facebook": LeadSource.META,
    "justdial": LeadSource.OTHER,
    "custom": LeadSource.OTHER,
}


def _clean_phone(raw: str | None) -> str | None:
    """Strip non-digit chars and normalise Indian numbers to 10 digits."""
    if not raw:
        return None
    digits = re.sub(r"\D", "", str(raw))
    # Drop leading country code 91 if present and result is > 10 digits
    if len(digits) > 10 and digits.startswith("91"):
        digits = digits[2:]
    return digits[-10:] if len(digits) >= 10 else digits or None


def _parse_budget(value: Any) -> float | None:
    """Best-effort numeric extraction from budget strings like '50L-1Cr'."""
    if value is None:
        return None
    if isinstance(value, (int, float)):
        return float(value)
    raw = str(value).strip().lower()
    # Try plain number first
    try:
        return float(raw)
    except ValueError:
        pass
    # Handle Indian shorthand: Cr / L / K
    multipliers = {"cr": 1_00_00_000, "crore": 1_00_00_000, "l": 1_00_000, "lac": 1_00_000, "lakh": 1_00_000, "k": 1_000}
    for suffix, mult in multipliers.items():
        match = re.search(rf"([\d.]+)\s*{suffix}", raw)
        if match:
            return float(match.group(1)) * mult
    # Last resort: grab first number
    nums = re.findall(r"[\d.]+", raw)
    if nums:
        try:
            return float(nums[0])
        except ValueError:
            pass
    return None


# ---------------------------------------------------------------------------
# Individual portal parsers
# ---------------------------------------------------------------------------

def _parse_99acres(payload: dict) -> dict:
    budget_min = _parse_budget(payload.get("budget_min"))
    budget_max = _parse_budget(payload.get("budget_max"))
    budget = budget_max or budget_min
    return {
        "name": payload.get("name", "").strip() or "Unknown",
        "phone": _clean_phone(payload.get("mobile") or payload.get("phone")),
        "email": (payload.get("email") or "").strip() or None,
        "budget": budget,
        "configPref": payload.get("property_type") or payload.get("bhk") or None,
        "source": LeadSource.NINETYNINE,
        "language": "hi-IN",
        "portalLeadId": str(payload.get("lead_id") or payload.get("id") or ""),
    }


def _parse_magicbricks(payload: dict) -> dict:
    return {
        "name": (payload.get("buyer_name") or "").strip() or "Unknown",
        "phone": _clean_phone(payload.get("buyer_phone") or payload.get("buyer_mobile")),
        "email": (payload.get("buyer_email") or "").strip() or None,
        "budget": _parse_budget(payload.get("budget_range") or payload.get("budget")),
        "configPref": payload.get("bhk_type") or payload.get("property_type") or None,
        "source": LeadSource.MAGICBRICKS,
        "language": "hi-IN",
        "portalLeadId": str(payload.get("lead_id") or payload.get("id") or ""),
    }


def _parse_housing(payload: dict) -> dict:
    return {
        "name": (payload.get("lead_name") or "").strip() or "Unknown",
        "phone": _clean_phone(payload.get("lead_phone") or payload.get("lead_mobile")),
        "email": (payload.get("lead_email") or "").strip() or None,
        "budget": _parse_budget(payload.get("budget")),
        "configPref": payload.get("configuration") or payload.get("bhk") or None,
        "source": LeadSource.HOUSING,
        "language": "hi-IN",
        "portalLeadId": str(payload.get("lead_id") or payload.get("id") or ""),
    }


def _parse_facebook(payload: dict) -> dict:
    """Facebook Lead Ads sends field_data as an array of {name, values} dicts."""
    fields: dict[str, str] = {}
    for item in payload.get("field_data", []):
        key = (item.get("name") or "").lower().strip()
        values = item.get("values", [])
        if key and values:
            fields[key] = values[0]

    return {
        "name": fields.get("full_name") or fields.get("name") or "Unknown",
        "phone": _clean_phone(fields.get("phone_number") or fields.get("phone")),
        "email": fields.get("email") or None,
        "budget": _parse_budget(fields.get("budget")),
        "configPref": fields.get("configuration") or fields.get("bhk") or None,
        "source": LeadSource.META,
        "language": "hi-IN",
        "portalLeadId": str(payload.get("id") or payload.get("leadgen_id") or ""),
    }


def _parse_justdial(payload: dict) -> dict:
    return {
        "name": (payload.get("leadname") or payload.get("name") or "").strip() or "Unknown",
        "phone": _clean_phone(payload.get("phone") or payload.get("mobile")),
        "email": (payload.get("email") or "").strip() or None,
        "budget": _parse_budget(payload.get("budget")),
        "configPref": payload.get("category") or None,
        "source": LeadSource.OTHER,
        "language": "hi-IN",
        "portalLeadId": str(payload.get("lead_id") or payload.get("id") or ""),
    }


def _parse_custom(payload: dict, field_mapping: dict | None) -> dict:
    """Use the configurable field_mapping stored in PortalWebhook to extract
    values from an arbitrary payload shape.

    field_mapping example:
        {"name": "contact.full_name", "phone": "contact.mobile", "email": "contact.email"}
    """
    mapping = field_mapping or {}

    def _resolve(path: str) -> Any:
        """Walk dot-separated path into nested dicts."""
        parts = path.split(".")
        obj: Any = payload
        for part in parts:
            if isinstance(obj, dict):
                obj = obj.get(part)
            else:
                return None
        return obj

    return {
        "name": str(_resolve(mapping.get("name", "name")) or "Unknown").strip(),
        "phone": _clean_phone(str(_resolve(mapping.get("phone", "phone")) or "")),
        "email": str(_resolve(mapping.get("email", "email")) or "").strip() or None,
        "budget": _parse_budget(_resolve(mapping.get("budget", "budget"))),
        "configPref": str(_resolve(mapping.get("configPref", "configPref")) or "") or None,
        "source": LeadSource.OTHER,
        "language": str(_resolve(mapping.get("language", "language")) or "hi-IN"),
        "portalLeadId": str(_resolve(mapping.get("portalLeadId", "id")) or ""),
    }


# ---------------------------------------------------------------------------
# Public parse function
# ---------------------------------------------------------------------------

_PARSERS: dict[str, Any] = {
    "99acres": _parse_99acres,
    "magicbricks": _parse_magicbricks,
    "housing": _parse_housing,
    "facebook": _parse_facebook,
    "justdial": _parse_justdial,
}


def parse_portal_payload(
    portal_name: str,
    payload: dict,
    field_mapping: dict | None = None,
) -> dict:
    """Normalise a raw portal webhook payload into a standard lead dict.

    Returns a dict with keys: name, phone, email, budget, configPref, source,
    language, portalLeadId.
    """
    key = portal_name.lower().strip()
    parser = _PARSERS.get(key)
    if parser:
        return parser(payload)
    # Fall back to custom/generic parser with field mapping
    return _parse_custom(payload, field_mapping)


# ---------------------------------------------------------------------------
# Lead creation with deduplication
# ---------------------------------------------------------------------------

async def ingest_portal_lead(
    db: AsyncSession,
    builder_id: str,
    portal_config: PortalWebhook,
    raw_payload: dict,
) -> Lead | None:
    """Parse *raw_payload* using the portal parser, deduplicate by phone within
    the builder, and create a new Lead if it does not already exist.

    Returns the created Lead, or ``None`` if the lead was a duplicate.
    """
    parsed = parse_portal_payload(
        portal_config.portalName,
        raw_payload,
        portal_config.fieldMapping,
    )

    phone = parsed.get("phone")
    if not phone:
        logger.warning("Portal %s payload missing phone — skipping", portal_config.portalName)
        return None

    # Deduplicate: same phone within the same builder
    existing = await db.execute(
        select(Lead).where(
            Lead.builderId == builder_id,
            Lead.phone == phone,
        )
    )
    if existing.scalar_one_or_none() is not None:
        logger.info("Duplicate lead phone=%s for builder=%s — skipping", phone, builder_id)
        return None

    lead = Lead(
        id=_cuid(),
        name=parsed["name"],
        phone=phone,
        email=parsed.get("email"),
        source=parsed.get("source", LeadSource.OTHER),
        budget=parsed.get("budget"),
        configPref=parsed.get("configPref"),
        language=parsed.get("language", "hi-IN"),
        status=LeadStatus.NEW,
        builderId=builder_id,
        projectId=portal_config.projectId,
        agentId=portal_config.agentId,
        portalLeadId=parsed.get("portalLeadId") or None,
        portalSource=portal_config.portalName,
    )
    db.add(lead)

    # Bump the received counter on the webhook config
    portal_config.leadsReceived = (portal_config.leadsReceived or 0) + 1

    await db.flush()

    logger.info(
        "Ingested portal lead id=%s phone=%s portal=%s builder=%s",
        lead.id, phone, portal_config.portalName, builder_id,
    )

    # Schedule auto-call if enabled
    if portal_config.autoCallEnabled:
        try:
            from app.services.auto_call_service import schedule_auto_call
            asyncio.create_task(
                schedule_auto_call(lead.id, delay_seconds=portal_config.autoCallDelaySeconds)
            )
        except ImportError:
            logger.warning("auto_call_service not available — skipping auto-call for lead %s", lead.id)

    return lead
