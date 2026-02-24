import enum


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
