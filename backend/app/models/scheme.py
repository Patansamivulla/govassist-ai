import uuid
from datetime import date, datetime, timezone
from sqlalchemy import Boolean, Date, DateTime, Float, ForeignKey, Integer, JSON, String, Text, UniqueConstraint, Uuid
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base

JSONVariant = JSON().with_variant(JSONB(), "postgresql")


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Ministry(Base):
    __tablename__ = "ministries"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(200), unique=True, nullable=False)
    level: Mapped[str] = mapped_column(String(20), default="CENTRAL", nullable=False)  # CENTRAL | STATE | UT
    official_portal_url: Mapped[str | None] = mapped_column(String(500), nullable=True)

    departments: Mapped[list["Department"]] = relationship(back_populates="ministry")


class Department(Base):
    __tablename__ = "departments"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    ministry_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("ministries.id"), nullable=True)
    state_ut_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("states_uts.id"), nullable=True, index=True)
    name: Mapped[str] = mapped_column(String(220), nullable=False, index=True)
    official_portal_url: Mapped[str | None] = mapped_column(String(500), nullable=True)

    ministry: Mapped["Ministry | None"] = relationship(back_populates="departments")


class SchemeCategory(Base):
    __tablename__ = "scheme_categories"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    slug: Mapped[str] = mapped_column(String(80), unique=True, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(120), unique=True, nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    icon_name: Mapped[str | None] = mapped_column(String(60), nullable=True)


class Scheme(Base):
    """Central, State, UT, or District government welfare scheme with strict provenance."""

    __tablename__ = "schemes"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    scheme_code: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    scheme_name: Mapped[str] = mapped_column(String(280), nullable=False, index=True)
    slug: Mapped[str] = mapped_column(String(180), unique=True, nullable=False, index=True)

    jurisdiction_level: Mapped[str] = mapped_column(String(20), nullable=False, index=True)  # CENTRAL | STATE | UT | DISTRICT
    state_ut_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("states_uts.id"), nullable=True, index=True)
    district_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("districts.id"), nullable=True, index=True)

    ministry_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("ministries.id"), nullable=True)
    department_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("departments.id"), nullable=True, index=True)
    category_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("scheme_categories.id"), nullable=True, index=True)

    description: Mapped[str] = mapped_column(Text, nullable=False)
    target_beneficiaries: Mapped[str] = mapped_column(Text, nullable=False)
    benefits_summary: Mapped[str] = mapped_column(Text, nullable=False)
    benefit_type: Mapped[str] = mapped_column(String(60), default="FINANCIAL_ASSISTANCE", nullable=False)
    application_mode: Mapped[str] = mapped_column(String(20), default="BOTH", nullable=False)  # ONLINE | OFFLINE | BOTH
    application_procedure: Mapped[str] = mapped_column(Text, nullable=False)
    where_to_apply: Mapped[str | None] = mapped_column(Text, nullable=True)
    post_submission_steps: Mapped[str | None] = mapped_column(Text, nullable=True)
    status_tracking_guide: Mapped[str | None] = mapped_column(Text, nullable=True)

    official_application_url: Mapped[str | None] = mapped_column(String(600), nullable=True)
    official_source_url: Mapped[str] = mapped_column(String(600), nullable=False)
    launch_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    application_deadline: Mapped[date | None] = mapped_column(Date, nullable=True, index=True)
    last_updated_date: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)
    last_verified_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    verification_status: Mapped[str] = mapped_column(
        String(30), default="PENDING_VERIFICATION", nullable=False, index=True
    )  # DRAFT | PENDING_VERIFICATION | VERIFIED | OUTDATED | ARCHIVED
    data_origin_note: Mapped[str] = mapped_column(
        String(120), default="OFFICIAL_REFERENCE_SEED", nullable=False
    )  # OFFICIAL_REFERENCE_SEED | ADMIN_IMPORT | API_SYNC | DEMO_TEMPLATE
    content_hash: Mapped[str | None] = mapped_column(String(64), nullable=True, index=True)
    version: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    localized_titles: Mapped[dict | None] = mapped_column(JSONVariant, nullable=True)

    eligibility_rule: Mapped["EligibilityRule | None"] = relationship(
        back_populates="scheme", uselist=False, cascade="all, delete-orphan"
    )
    required_documents: Mapped[list["SchemeDocument"]] = relationship(
        back_populates="scheme", cascade="all, delete-orphan"
    )
    official_sources: Mapped[list["OfficialSource"]] = relationship(
        back_populates="scheme", cascade="all, delete-orphan"
    )


class EligibilityRule(Base):
    """Structured eligibility constraints evaluated deterministically by the AI engine."""

    __tablename__ = "eligibility_rules"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    scheme_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("schemes.id", ondelete="CASCADE"), unique=True, nullable=False)

    min_age: Mapped[int | None] = mapped_column(Integer, nullable=True)
    max_age: Mapped[int | None] = mapped_column(Integer, nullable=True)
    annual_income_limit: Mapped[float | None] = mapped_column(Float, nullable=True)
    gender_restriction: Mapped[str | None] = mapped_column(String(30), nullable=True)  # ANY | FEMALE | MALE | OTHER
    education_requirement: Mapped[str | None] = mapped_column(String(120), nullable=True)
    residence_type: Mapped[str] = mapped_column(String(20), default="BOTH", nullable=False)  # RURAL | URBAN | BOTH
    occupation_tags: Mapped[list | None] = mapped_column(JSONVariant, nullable=True)
    social_category_tags: Mapped[list | None] = mapped_column(JSONVariant, nullable=True)
    requires_bpl: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    requires_disability: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    requires_student: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    requires_farmer: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    requires_artisan: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    requires_pregnant_or_lactating: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    must_not_own_pucca_house: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    max_landholding_acres: Mapped[float | None] = mapped_column(Float, nullable=True)
    eligibility_summary: Mapped[str] = mapped_column(Text, nullable=False)
    exclusions_text: Mapped[str | None] = mapped_column(Text, nullable=True)
    custom_rules: Mapped[dict | None] = mapped_column(JSONVariant, nullable=True)

    scheme: Mapped["Scheme"] = relationship(back_populates="eligibility_rule")


class Document(Base):
    """Canonical catalog of citizen documents."""

    __tablename__ = "documents"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    code: Mapped[str] = mapped_column(String(60), unique=True, nullable=False)
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    default_issuing_authority: Mapped[str | None] = mapped_column(String(220), nullable=True)


class SchemeDocument(Base):
    """Scheme-specific document requirement with copy type & verified instructions."""

    __tablename__ = "scheme_documents"
    __table_args__ = (UniqueConstraint("scheme_id", "document_id", name="uq_scheme_document"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    scheme_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("schemes.id", ondelete="CASCADE"), nullable=False, index=True)
    document_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("documents.id", ondelete="CASCADE"), nullable=False)
    step_number: Mapped[int | None] = mapped_column(Integer, nullable=True)

    is_mandatory: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    copy_requirement: Mapped[str] = mapped_column(String(30), default="UNSPECIFIED", nullable=False)  # ORIGINAL | PHOTOCOPY | BOTH | UNSPECIFIED
    where_to_obtain: Mapped[str | None] = mapped_column(String(300), nullable=True)
    official_instructions: Mapped[str | None] = mapped_column(Text, nullable=True)
    official_source_url: Mapped[str | None] = mapped_column(String(600), nullable=True)
    verification_status: Mapped[str] = mapped_column(String(30), default="VERIFIED", nullable=False)

    scheme: Mapped["Scheme"] = relationship(back_populates="required_documents")
    document: Mapped["Document"] = relationship()


class OfficialSource(Base):
    """Official portal or government notification supporting a scheme."""

    __tablename__ = "official_sources"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    scheme_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("schemes.id", ondelete="CASCADE"), nullable=False, index=True)
    source_name: Mapped[str] = mapped_column(String(200), nullable=False)
    source_url: Mapped[str] = mapped_column(String(600), nullable=False)
    circular_number: Mapped[str | None] = mapped_column(String(120), nullable=True)
    verified_by_email: Mapped[str | None] = mapped_column(String(255), nullable=True)
    verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    scheme: Mapped["Scheme"] = relationship(back_populates="official_sources")
