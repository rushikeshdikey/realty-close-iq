"""Portal webhook configuration — stores API keys and field mappings per portal."""

from datetime import datetime

from sqlalchemy import String, Boolean, Integer, DateTime, ForeignKey, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class PortalWebhook(Base):
    __tablename__ = "PortalWebhook"

    id: Mapped[str] = mapped_column(String, primary_key=True)
    builderId: Mapped[str] = mapped_column(String, ForeignKey("Builder.id"), nullable=False)
    portalName: Mapped[str] = mapped_column(String, nullable=False)  # e.g. "99acres", "magicbricks"
    webhookSecret: Mapped[str] = mapped_column(String, nullable=False)  # API key for webhook verification
    projectId: Mapped[str | None] = mapped_column(String, ForeignKey("Project.id"), nullable=True)
    agentId: Mapped[str | None] = mapped_column(String, ForeignKey("Agent.id"), nullable=True)
    autoCallEnabled: Mapped[bool] = mapped_column(Boolean, default=True)
    autoCallDelaySeconds: Mapped[int] = mapped_column(Integer, default=30)
    isActive: Mapped[bool] = mapped_column(Boolean, default=True)
    # Field mapping: maps portal field names to our field names
    fieldMapping: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    leadsReceived: Mapped[int] = mapped_column(Integer, default=0)
    createdAt: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    builder = relationship("Builder")
    project = relationship("Project")
    agent = relationship("Agent")
