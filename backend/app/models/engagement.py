import uuid
from datetime import datetime, timezone
from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, JSON, String, Text, UniqueConstraint, Uuid
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base

JSONVariant = JSON().with_variant(JSONB(), "postgresql")


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Recommendation(Base):
    """Persisted AI recommendation snapshot with explainable scoring."""

    __tablename__ = "recommendations"
    __table_args__ = (UniqueConstraint("user_id", "scheme_id", name="uq_user_scheme_recommendation"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    scheme_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("schemes.id", ondelete="CASCADE"), nullable=False, index=True)

    eligibility_status: Mapped[str] = mapped_column(String(30), nullable=False, index=True)  # LIKELY_ELIGIBLE | MORE_INFO_REQUIRED | NOT_ELIGIBLE
    match_score: Mapped[float] = mapped_column(Float, nullable=False)
    explanation_reasons: Mapped[list] = mapped_column(JSONVariant, default=list, nullable=False)
    missing_fields: Mapped[list] = mapped_column(JSONVariant, default=list, nullable=False)
    failed_criteria: Mapped[list] = mapped_column(JSONVariant, default=list, nullable=False)
    calculated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class SavedScheme(Base):
    """Bookmarked scheme per user (synchronized across Web and Flutter Android)."""

    __tablename__ = "saved_schemes"
    __table_args__ = (UniqueConstraint("user_id", "scheme_id", name="uq_user_saved_scheme"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    scheme_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("schemes.id", ondelete="CASCADE"), nullable=False, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class UserApplicationJourney(Base):
    """Tracks citizen progress on a specific scheme application."""

    __tablename__ = "user_application_journeys"
    __table_args__ = (UniqueConstraint("user_id", "scheme_id", name="uq_user_scheme_journey"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    scheme_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("schemes.id", ondelete="CASCADE"), nullable=False, index=True)

    status: Mapped[str] = mapped_column(
        String(30), default="NOT_STARTED", nullable=False
    )  # NOT_STARTED | IN_PROGRESS | DOCUMENTS_READY | SUBMITTED | AWAITING_VERIFICATION | COMPLETED | REJECTED
    status_source: Mapped[str] = mapped_column(
        String(30), default="USER_SELF_REPORTED", nullable=False
    )  # USER_SELF_REPORTED | OFFICIAL_API_SYNC
    selected_office_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("government_offices.id"), nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class UserStepProgress(Base):
    __tablename__ = "user_step_progress"
    __table_args__ = (UniqueConstraint("journey_id", "step_id", name="uq_journey_step"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    journey_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("user_application_journeys.id", ondelete="CASCADE"), nullable=False, index=True)
    step_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("scheme_application_steps.id", ondelete="CASCADE"), nullable=False)
    is_completed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class UserDocumentReadiness(Base):
    __tablename__ = "user_document_readiness"
    __table_args__ = (UniqueConstraint("journey_id", "scheme_document_id", name="uq_journey_doc"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    journey_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("user_application_journeys.id", ondelete="CASCADE"), nullable=False, index=True)
    scheme_document_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("scheme_documents.id", ondelete="CASCADE"), nullable=False)
    is_ready: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class Notification(Base):
    """Scheme deadline, new scheme, and update alerts."""

    __tablename__ = "notifications"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True)
    state_ut_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("states_uts.id"), nullable=True, index=True)
    scheme_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("schemes.id", ondelete="SET NULL"), nullable=True)

    category: Mapped[str] = mapped_column(String(40), nullable=False)  # NEW_SCHEME | DEADLINE_ALERT | SCHEME_UPDATE | SYSTEM
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    is_read: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class FeedbackReport(Base):
    """Citizen reports for outdated URLs, incorrect eligibility, or office changes."""

    __tablename__ = "feedback_reports"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    scheme_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("schemes.id", ondelete="SET NULL"), nullable=True)
    office_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("government_offices.id", ondelete="SET NULL"), nullable=True)
    issue_type: Mapped[str] = mapped_column(String(60), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(String(30), default="OPEN", nullable=False)  # OPEN | REVIEWED | RESOLVED
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class ImportBatch(Base):
    """Tracks admin CSV/JSON bulk imports and duplicate detections."""

    __tablename__ = "import_batches"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    uploaded_by_email: Mapped[str] = mapped_column(String(255), nullable=False)
    source_format: Mapped[str] = mapped_column(String(20), nullable=False)  # CSV | JSON | API
    filename: Mapped[str] = mapped_column(String(255), nullable=False)
    total_rows: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    staged_rows: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    duplicate_rows: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    error_rows: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    summary: Mapped[dict | None] = mapped_column(JSONVariant, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class AdminAuditLog(Base):
    """Immutable administrator verification and change audit log."""

    __tablename__ = "admin_audit_logs"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    actor_email: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    action: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    entity_type: Mapped[str] = mapped_column(String(60), nullable=False)
    entity_id: Mapped[str] = mapped_column(String(80), nullable=False)
    before_state: Mapped[dict | None] = mapped_column(JSONVariant, nullable=True)
    after_state: Mapped[dict | None] = mapped_column(JSONVariant, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
