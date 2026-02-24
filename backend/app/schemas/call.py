from datetime import datetime
from pydantic import BaseModel
from app.models.enums import CallOutcome


class CallCreate(BaseModel):
    leadId: str


class CallUpdate(BaseModel):
    durationSeconds: int | None = None
    transcript: str | None = None
    aiSummary: str | None = None
    languageDetected: str | None = None
    objectionsHit: list[str] | None = None
    scriptsUsed: list[str] | None = None
    outcome: CallOutcome | None = None
    agentNotes: str | None = None
    nextAction: str | None = None
    recordingUrl: str | None = None
    followUpCreated: bool | None = None


class CallResponse(BaseModel):
    id: str
    leadId: str
    agentId: str
    durationSeconds: int | None
    transcript: str | None
    aiSummary: str | None
    languageDetected: str | None
    objectionsHit: list[str]
    scriptsUsed: list[str]
    outcome: CallOutcome
    agentNotes: str | None
    nextAction: str | None
    recordingUrl: str | None
    followUpCreated: bool
    createdAt: datetime
    # Telephony fields
    telephonyCallId: str | None = None
    callStatus: str | None = None
    callerNumber: str | None = None
    calleeNumber: str | None = None
    model_config = {"from_attributes": True}
