from datetime import datetime

from sqlalchemy import String, Float, DateTime, ForeignKey, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base
from app.models.enums import LeadSource, LeadStatus, LEAD_SOURCE_ENUM, LEAD_STATUS_ENUM


class Lead(Base):
    __tablename__ = "Lead"

    id: Mapped[str] = mapped_column(String, primary_key=True)
    name: Mapped[str] = mapped_column(String, nullable=False)
    phone: Mapped[str] = mapped_column(String, nullable=False)
    email: Mapped[str | None] = mapped_column(String, nullable=True)
    source: Mapped[LeadSource] = mapped_column(LEAD_SOURCE_ENUM, default=LeadSource.OTHER)
    budget: Mapped[float | None] = mapped_column(Float, nullable=True)
    configPref: Mapped[str | None] = mapped_column(String, nullable=True)
    language: Mapped[str] = mapped_column(String, default="hi-IN")
    notes: Mapped[str | None] = mapped_column(String, nullable=True)
    status: Mapped[LeadStatus] = mapped_column(LEAD_STATUS_ENUM, default=LeadStatus.NEW)
    builderId: Mapped[str] = mapped_column(String, ForeignKey("Builder.id"), nullable=False)
    projectId: Mapped[str | None] = mapped_column(String, ForeignKey("Project.id"), nullable=True)
    agentId: Mapped[str | None] = mapped_column(String, ForeignKey("Agent.id"), nullable=True)
    createdAt: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updatedAt: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    builder = relationship("Builder", back_populates="leads")
    project = relationship("Project", back_populates="leads")
    agent = relationship("Agent", back_populates="leads")
    callSessions = relationship("CallSession", back_populates="lead")
    followUps = relationship("FollowUp", back_populates="lead")
