from datetime import datetime
from pydantic import BaseModel


class AgentCreate(BaseModel):
    name: str
    email: str
    password: str
    phone: str
    language: str = "hi-IN"
    role: str = "AGENT"


class AgentResponse(BaseModel):
    id: str
    name: str
    email: str
    phone: str
    language: str
    role: str
    builderId: str
    createdAt: datetime
    model_config = {"from_attributes": True}
