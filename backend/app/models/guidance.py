import uuid
from datetime import datetime, timezone
from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, String, Text, UniqueConstraint, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class OfficerDesignation(Base):
    """Verified government officer designation responsible for verification or approval."""

    __tablename__ = "officer_designations"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    department_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("departments.id"), nullable=True, index=True)
    title: Mapped[str] = mapped_column(String(180), nullable=False)
    jurisdiction_level: Mapped[str] = mapped_column(String(20), nullable=False)  # CENTRAL | STATE | UT | DISTRICT | MANDAL
    verification_responsibility: Mapped[str] = mapped_column(Text, nullable=False)
    official_source_url: Mapped[str | None] = mapped_column(String(600), nullable=True)
    verification_status: Mapped[str] = mapped_column(String(30), default="VERIFIED", nullable=False)


class GovernmentOffice(Base):
    """Verified physical government office or authorized citizen service centre."""

    __tablename__ = "government_offices"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(240), nullable=False, index=True)
    office_type: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    department_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("departments.id"), nullable=True, index=True)
    jurisdiction_level: Mapped[str] = mapped_column(String(20), nullable=False, index=True)  # CENTRAL | STATE | UT | DISTRICT | MANDAL

    state_ut_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("states_uts.id"), nullable=True, index=True)
    district_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("districts.id"), nullable=True, index=True)
    mandal_taluk_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("mandals_taluks.id"), nullable=True, index=True)
    city_village: Mapped[str | None] = mapped_column(String(120), nullable=True)

    address_line: Mapped[str] = mapped_column(Text, nullable=False)
    pincode: Mapped[str | None] = mapped_column(String(12), nullable=True)
    latitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    longitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    google_place_id: Mapped[str | None] = mapped_column(String(160), nullable=True)

    official_contact: Mapped[str | None] = mapped_column(String(120), nullable=True)
    official_website: Mapped[str | None] = mapped_column(String(500), nullable=True)
    working_hours: Mapped[str | None] = mapped_column(String(120), nullable=True)

    official_source_url: Mapped[str] = mapped_column(String(600), nullable=False)
    verification_status: Mapped[str] = mapped_column(String(30), default="PENDING_VERIFICATION", nullable=False, index=True)
    last_verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    verification_records: Mapped[list["OfficeVerificationRecord"]] = relationship(
        back_populates="office", cascade="all, delete-orphan"
    )


class OfficeVerificationRecord(Base):
    """Audit trail of office address, coordinate, and authorization verification."""

    __tablename__ = "office_verification_records"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    office_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("government_offices.id", ondelete="CASCADE"), nullable=False, index=True)
    verified_by_email: Mapped[str] = mapped_column(String(255), nullable=False)
    official_source_url: Mapped[str] = mapped_column(String(600), nullable=False)
    verified_coordinates: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(String(30), nullable=False)  # VERIFIED | REJECTED | OUTDATED
    verified_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    office: Mapped["GovernmentOffice"] = relationship(back_populates="verification_records")


class SchemeApplicationStep(Base):
    """Scheme-specific step in the interactive application timeline."""

    __tablename__ = "scheme_application_steps"
    __table_args__ = (UniqueConstraint("scheme_id", "step_number", name="uq_scheme_step_number"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    scheme_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("schemes.id", ondelete="CASCADE"), nullable=False, index=True)
    step_number: Mapped[int] = mapped_column(Integer, nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    instructions: Mapped[str] = mapped_column(Text, nullable=False)
    required_documents_note: Mapped[str | None] = mapped_column(Text, nullable=True)

    responsible_department_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("departments.id"), nullable=True)
    officer_designation_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("officer_designations.id"), nullable=True)
    office_type_hint: Mapped[str | None] = mapped_column(String(120), nullable=True)

    signature_required: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    signature_requirement_note: Mapped[str | None] = mapped_column(Text, nullable=True)

    official_source_url: Mapped[str] = mapped_column(String(600), nullable=False)
    verification_status: Mapped[str] = mapped_column(String(30), default="VERIFIED", nullable=False, index=True)
    last_verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    officer_designation: Mapped["OfficerDesignation | None"] = relationship()


class SchemeOfficeRequirement(Base):
    """Maps which authorized office types handle a scheme's submission/verification."""

    __tablename__ = "scheme_office_requirements"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    scheme_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("schemes.id", ondelete="CASCADE"), nullable=False, index=True)
    step_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("scheme_application_steps.id", ondelete="SET NULL"), nullable=True)
    office_type: Mapped[str] = mapped_column(String(80), nullable=False)
    jurisdiction_level: Mapped[str] = mapped_column(String(20), nullable=False)
    is_authorized_submission_office: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    official_source_url: Mapped[str] = mapped_column(String(600), nullable=False)
    verification_status: Mapped[str] = mapped_column(String(30), default="VERIFIED", nullable=False)
