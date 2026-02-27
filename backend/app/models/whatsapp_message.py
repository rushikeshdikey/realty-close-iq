"""WhatsApp message log — tracks all outbound WhatsApp messages."""

from datetime import datetime

from sqlalchemy import String, DateTime, ForeignKey, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class WhatsAppMessage(Base):
    __tablename__ = "WhatsAppMessage"

    id: Mapped[str] = mapped_column(String, primary_key=True)
    leadId: Mapped[str] = mapped_column(String, ForeignKey("Lead.id"), nullable=False)
    builderId: Mapped[str] = mapped_column(String, ForeignKey("Builder.id"), nullable=False)
    templateName: Mapped[str] = mapped_column(String, nullable=False)  # e.g. "post_call_brochure"
    phoneNumber: Mapped[str] = mapped_column(String, nullable=False)
    status: Mapped[str] = mapped_column(String, default="sent")  # sent, delivered, read, failed
    providerMessageId: Mapped[str | None] = mapped_column(String, nullable=True)
    errorMessage: Mapped[str | None] = mapped_column(String, nullable=True)
    callSessionId: Mapped[str | None] = mapped_column(String, ForeignKey("CallSession.id"), nullable=True)
    createdAt: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    lead = relationship("Lead")
