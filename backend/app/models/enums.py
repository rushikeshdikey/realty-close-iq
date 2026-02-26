import enum
from sqlalchemy import Enum as SAEnum


class Role(str, enum.Enum):
    BUILDER_ADMIN = "BUILDER_ADMIN"
    AGENT = "AGENT"


class UnitStatus(str, enum.Enum):
    AVAILABLE = "AVAILABLE"
    HOLD = "HOLD"
    BOOKED = "BOOKED"


class LeadSource(str, enum.Enum):
    MAGICBRICKS = "MAGICBRICKS"
    NINETYNINE = "NINETYNINE"
    HOUSING = "HOUSING"
    WALKIN = "WALKIN"
    REFERRAL = "REFERRAL"
    META = "META"
    OTHER = "OTHER"


class LeadStatus(str, enum.Enum):
    NEW = "NEW"
    CONTACTED = "CONTACTED"
    WARM = "WARM"
    HOT = "HOT"
    SITE_VISIT = "SITE_VISIT"
    NEGOTIATION = "NEGOTIATION"
    BOOKED = "BOOKED"
    LOST = "LOST"


class CallOutcome(str, enum.Enum):
    CONNECTED = "CONNECTED"
    NOT_REACHABLE = "NOT_REACHABLE"
    CALLBACK_REQUESTED = "CALLBACK_REQUESTED"
    SITE_VISIT_FIXED = "SITE_VISIT_FIXED"
    REJECTED = "REJECTED"
    WRONG_NUMBER = "WRONG_NUMBER"


class ScriptType(str, enum.Enum):
    OPENER = "OPENER"
    DISCOVERY = "DISCOVERY"
    PITCH = "PITCH"
    OBJECTION = "OBJECTION"
    CLOSE = "CLOSE"
    FOLLOWUP = "FOLLOWUP"


class FollowUpType(str, enum.Enum):
    CALL = "CALL"
    WHATSAPP = "WHATSAPP"
    SMS = "SMS"
    SITE_VISIT = "SITE_VISIT"


# Prisma created quoted enum types (e.g. "CallOutcome") in Postgres.
# Bind SQLAlchemy to those exact names and avoid trying to create types at runtime.
ROLE_ENUM = SAEnum(Role, name="Role", create_type=False)
UNIT_STATUS_ENUM = SAEnum(UnitStatus, name="UnitStatus", create_type=False)
LEAD_SOURCE_ENUM = SAEnum(LeadSource, name="LeadSource", create_type=False)
LEAD_STATUS_ENUM = SAEnum(LeadStatus, name="LeadStatus", create_type=False)
CALL_OUTCOME_ENUM = SAEnum(CallOutcome, name="CallOutcome", create_type=False)
SCRIPT_TYPE_ENUM = SAEnum(ScriptType, name="ScriptType", create_type=False)
FOLLOW_UP_TYPE_ENUM = SAEnum(FollowUpType, name="FollowUpType", create_type=False)
