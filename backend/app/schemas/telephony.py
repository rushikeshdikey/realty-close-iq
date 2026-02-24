from pydantic import BaseModel


class CallInitiateRequest(BaseModel):
    leadId: str


class CallInitiateResponse(BaseModel):
    sessionId: str
    telephonyCallId: str
    status: str


class CallHangupRequest(BaseModel):
    sessionId: str


class WebRTCTokenResponse(BaseModel):
    token: str
    sipUsername: str
    sipPassword: str
    callerIdNumber: str


class CallStatusResponse(BaseModel):
    sessionId: str
    status: str  # initiated, ringing, answered, completed, failed
    durationSeconds: int | None = None
    telephonyCallId: str | None = None
