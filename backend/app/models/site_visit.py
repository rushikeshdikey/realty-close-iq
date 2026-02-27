from datetime import datetime

from sqlalchemy import String, DateTime, ForeignKey, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base
from app.models.enums import SiteVisitStatus, SITE_VISIT_STATUS_ENUM


class SiteVisit(Base):
    __tablename__ = "SiteVisit"

    id: Mapped[str] = mapped_column(String, primary_key=True)
    leadId: Mapped[str] = mapped_column(String, ForeignKey("Lead.id"), nullable=False)
    projectId: Mapped[str] = mapped_column(String, ForeignKey("Project.id"), nullable=False)
    agentId: Mapped[str | None] = mapped_column(String, ForeignKey("Agent.id"), nullable=True)
    scheduledAt: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    status: Mapped[SiteVisitStatus] = mapped_column(SITE_VISIT_STATUS_ENUM, default=SiteVisitStatus.SCHEDULED)
    notes: Mapped[str | None] = mapped_column(String, nullable=True)
    feedback: Mapped[str | None] = mapped_column(String, nullable=True)  # post-visit feedback
    callSessionId: Mapped[str | None] = mapped_column(String, ForeignKey("CallSession.id"), nullable=True)
    reminderSent: Mapped[bool] = mapped_column(default=False)
    createdAt: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    lead = relationship("Lead", back_populates="siteVisits")
    project = relationship("Project")
    agent = relationship("Agent")
