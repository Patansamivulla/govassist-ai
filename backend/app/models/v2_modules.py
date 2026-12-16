import uuid
from datetime import date, datetime, timezone
from sqlalchemy import Boolean, Date, DateTime, Float, ForeignKey, Integer, JSON, String, Text, Uuid
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base

JSONVariant = JSON().with_variant(JSONB(), "postgresql")


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class FamilyMember(Base):
    """Consent-managed family member profile for household welfare eligibility matching."""

    __tablename__ = "family_members"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    relation: Mapped[str] = mapped_column(String(40), nullable=False)  # SPOUSE | CHILD | PARENT | DEPENDENT | SELF
    age: Mapped[int | None] = mapped_column(Integer, nullable=True)
    gender: Mapped[str | None] = mapped_column(String(20), nullable=True)
    education_level: Mapped[str | None] = mapped_column(String(100), nullable=True)
    occupation: Mapped[str | None] = mapped_column(String(100), nullable=True)
    social_category: Mapped[str | None] = mapped_column(String(40), nullable=True)
    is_bpl: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    has_disability: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    is_student: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    is_farmer: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    is_artisan: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    is_pregnant_or_lactating: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    consent_granted: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    consent_granted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class ScannedDocument(Base):
    """Consent-based OCR parsed document metadata (strictly redacts sensitive government IDs & bank credentials)."""

    __tablename__ = "scanned_documents"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    doc_type: Mapped[str] = mapped_column(String(60), nullable=False)
    file_name: Mapped[str] = mapped_column(String(180), nullable=False)
    consent_granted: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    consent_timestamp: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    extracted_fields: Mapped[dict] = mapped_column(JSONVariant, default=dict, nullable=False)
    redacted_summary: Mapped[str] = mapped_column(Text, default="", nullable=False)
    verification_status: Mapped[str] = mapped_column(String(30), default="CLIENT_PARSED", nullable=False)
    retention_expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class GrievanceTicket(Base):
    """Citizen welfare grievance and scheme issue escalation record."""

    __tablename__ = "grievance_tickets"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    scheme_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("schemes.id", ondelete="SET NULL"), nullable=True)
    category: Mapped[str] = mapped_column(String(50), nullable=False)
    subject: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    official_portal_reference: Mapped[str | None] = mapped_column(String(160), nullable=True)
    status: Mapped[str] = mapped_column(String(30), default="SUBMITTED", nullable=False, index=True)
    admin_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class UserConsentRecord(Base):
    """Explicit DPDP/privacy consent record per processing capability."""

    __tablename__ = "user_consent_records"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    consent_type: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    granted: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    purpose: Mapped[str] = mapped_column(String(300), nullable=False)
    granted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class PrivacyAuditLog(Base):
    """Citizen-facing security, consent, export, and access audit log."""

    __tablename__ = "privacy_audit_logs"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    actor_email: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    action: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    resource_type: Mapped[str] = mapped_column(String(60), nullable=False)
    resource_id: Mapped[str | None] = mapped_column(String(120), nullable=True)
    ip_hash: Mapped[str | None] = mapped_column(String(64), nullable=True)
    details: Mapped[dict | None] = mapped_column(JSONVariant, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class UserSession(Base):
    """Active/revoked authentication session record for the Security & Privacy Centre."""

    __tablename__ = "user_sessions"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    device_label: Mapped[str] = mapped_column(String(140), default="Browser / Mobile Session", nullable=False)
    platform: Mapped[str] = mapped_column(String(30), default="WEB", nullable=False)
    token_jti: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    is_revoked: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    last_seen_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class OpportunityListing(Base):
    """Verified Education, Scholarship, Skill Training, and Career Apprenticeship opportunities."""

    __tablename__ = "opportunity_listings"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    code: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(260), nullable=False)
    opportunity_type: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    jurisdiction_level: Mapped[str] = mapped_column(String(20), default="CENTRAL", nullable=False)
    state_ut_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("states_uts.id"), nullable=True, index=True)
    min_education: Mapped[str | None] = mapped_column(String(120), nullable=True)
    min_age: Mapped[int | None] = mapped_column(Integer, nullable=True)
    max_age: Mapped[int | None] = mapped_column(Integer, nullable=True)
    annual_income_limit: Mapped[float | None] = mapped_column(Float, nullable=True)
    provider_name: Mapped[str] = mapped_column(String(200), nullable=False)
    stipend_or_grant: Mapped[str] = mapped_column(String(240), nullable=False)
    official_portal_url: Mapped[str] = mapped_column(String(500), nullable=False)
    official_source_url: Mapped[str] = mapped_column(String(500), nullable=False)
    last_verified_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    verification_status: Mapped[str] = mapped_column(String(30), default="VERIFIED", nullable=False)


class SchemeFreshnessLog(Base):
    """Tracks official portal/source freshness verification checks by administrators."""

    __tablename__ = "scheme_freshness_logs"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    scheme_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("schemes.id", ondelete="CASCADE"), nullable=False, index=True)
    checked_by_email: Mapped[str] = mapped_column(String(255), nullable=False)
    source_url: Mapped[str] = mapped_column(String(600), nullable=False)
    http_status: Mapped[int | None] = mapped_column(Integer, nullable=True)
    freshness_status: Mapped[str] = mapped_column(String(30), default="FRESH", nullable=False)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    checked_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
