"""Automated follow-up sequence model — multi-touch outreach per lead."""

from datetime import datetime

from sqlalchemy import String, Integer, Boolean, DateTime, ForeignKey, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base
from app.models.enums import FollowUpSequenceStatus, FOLLOW_UP_SEQUENCE_STATUS_ENUM


class FollowUpSequence(Base):
    __tablename__ = "FollowUpSequence"

    id: Mapped[str] = mapped_column(String, primary_key=True)
    leadId: Mapped[str] = mapped_column(String, ForeignKey("Lead.id"), nullable=False, unique=True)
    builderId: Mapped[str] = mapped_column(String, ForeignKey("Builder.id"), nullable=False)
    status: Mapped[FollowUpSequenceStatus] = mapped_column(
        FOLLOW_UP_SEQUENCE_STATUS_ENUM, default=FollowUpSequenceStatus.ACTIVE
    )
    currentStep: Mapped[int] = mapped_column(Integer, default=0)
    totalSteps: Mapped[int] = mapped_column(Integer, default=5)
    # JSON array: [{"step":1,"type":"CALL","delayHours":0}, {"step":2,"type":"WHATSAPP","delayHours":1}, ...]
    steps: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    nextActionAt: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    lastActionAt: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    lastActionType: Mapped[str | None] = mapped_column(String, nullable=True)
    createdAt: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    lead = relationship("Lead", back_populates="followUpSequence")
