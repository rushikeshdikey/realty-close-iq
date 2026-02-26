from pydantic import BaseModel


class BriefRequest(BaseModel):
    leadId: str


class BriefResponse(BaseModel):
    points: list[str]
    suggestedOpener: str


class ObjectionScriptRequest(BaseModel):
    objectionType: str
    leadId: str
    projectId: str | None = None


class ObjectionScriptItem(BaseModel):
    angle: str
    script: str
    followupQuestion: str


class ObjectionScriptResponse(BaseModel):
    scripts: list[ObjectionScriptItem]


class SummaryRequest(BaseModel):
    sessionId: str
    transcript: str
    outcome: str
    agentNotes: str = ""


class SummaryResponse(BaseModel):
    summary: str
    buyerSentiment: str
    keyInsights: list[str]
    objectionsRaised: list[str]
    nextAction: str
    suggestedFollowUpMessage: str


class WhatsAppDraftRequest(BaseModel):
    leadName: str
    callSummary: str
    nextAction: str


class AiDemoInitRequest(BaseModel):
    leadId: str


class AiDemoTurnRequest(BaseModel):
    sessionId: str
    conversationHistory: list[dict]
    turnNumber: int
    speaker: str  # "agent" or "lead"
    leadPersona: dict
    projectContext: dict


class AiDemoTurnResponse(BaseModel):
    text: str
    audio: str | None = None
    detectedObjection: str | None = None
    isConversationOver: bool = False
    suggestedOutcome: str | None = None
