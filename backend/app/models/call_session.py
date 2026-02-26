from datetime import datetime

from sqlalchemy import String, Integer, Boolean, DateTime, ForeignKey, func, ARRAY
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base
from app.models.enums import CallOutcome, CALL_OUTCOME_ENUM


class CallSession(Base):
    __tablename__ = "CallSession"

    id: Mapped[str] = mapped_column(String, primary_key=True)
    leadId: Mapped[str] = mapped_column(String, ForeignKey("Lead.id"), nullable=False)
    agentId: Mapped[str] = mapped_column(String, ForeignKey("Agent.id"), nullable=False)
    durationSeconds: Mapped[int | None] = mapped_column(Integer, nullable=True)
    transcript: Mapped[str | None] = mapped_column(String, nullable=True)
    aiSummary: Mapped[str | None] = mapped_column(String, nullable=True)
    languageDetected: Mapped[str | None] = mapped_column(String, nullable=True)
    objectionsHit: Mapped[list[str]] = mapped_column(ARRAY(String), default=list)
    scriptsUsed: Mapped[list[str]] = mapped_column(ARRAY(String), default=list)
    outcome: Mapped[CallOutcome] = mapped_column(CALL_OUTCOME_ENUM, default=CallOutcome.CONNECTED)
    agentNotes: Mapped[str | None] = mapped_column(String, nullable=True)
    nextAction: Mapped[str | None] = mapped_column(String, nullable=True)
    recordingUrl: Mapped[str | None] = mapped_column(String, nullable=True)
    followUpCreated: Mapped[bool] = mapped_column(Boolean, default=False)
    createdAt: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    # NEW: Telephony fields
    telephonyCallId: Mapped[str | None] = mapped_column(String, nullable=True)
    callStatus: Mapped[str | None] = mapped_column(String, nullable=True, default="initiated")
    callerNumber: Mapped[str | None] = mapped_column(String, nullable=True)
    calleeNumber: Mapped[str | None] = mapped_column(String, nullable=True)
    callDirection: Mapped[str | None] = mapped_column(String, nullable=True, default="outbound")
    ringDurationSeconds: Mapped[int | None] = mapped_column(Integer, nullable=True)
    hangupCause: Mapped[str | None] = mapped_column(String, nullable=True)
    hangupSource: Mapped[str | None] = mapped_column(String, nullable=True)

    lead = relationship("Lead", back_populates="callSessions")
    agent = relationship("Agent", back_populates="callSessions")
