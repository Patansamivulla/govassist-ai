import uuid
from datetime import datetime, timezone
from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, JSON, String, Uuid
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base

JSONVariant = JSON().with_variant(JSONB(), "postgresql")


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class UserAccount(Base):
    """Authenticated user or admin account linked with Firebase UID."""

    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    firebase_uid: Mapped[str | None] = mapped_column(String(128), unique=True, nullable=True, index=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    full_name: Mapped[str] = mapped_column(String(150), nullable=False)
    password_hash: Mapped[str | None] = mapped_column(String(255), nullable=True)
    role: Mapped[str] = mapped_column(String(20), default="CITIZEN", nullable=False, index=True)  # CITIZEN | ADMIN | VERIFIER
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    profile: Mapped["UserProfile | None"] = relationship(back_populates="user", uselist=False, cascade="all, delete-orphan")


class UserProfile(Base):
    """Citizen eligibility profile. Intentionally excludes Aadhaar numbers and bank credentials."""

    __tablename__ = "user_profiles"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)

    state_ut_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("states_uts.id"), nullable=True, index=True)
    district_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("districts.id"), nullable=True, index=True)
    mandal_taluk_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("mandals_taluks.id"), nullable=True)
    city_village: Mapped[str | None] = mapped_column(String(120), nullable=True)
    residence_type: Mapped[str | None] = mapped_column(String(20), nullable=True)  # RURAL | URBAN

    age: Mapped[int | None] = mapped_column(Integer, nullable=True)
    gender: Mapped[str | None] = mapped_column(String(30), nullable=True)  # MALE | FEMALE | OTHER
    annual_income: Mapped[float | None] = mapped_column(Float, nullable=True)
    occupation: Mapped[str | None] = mapped_column(String(100), nullable=True)
    education_level: Mapped[str | None] = mapped_column(String(100), nullable=True)
    family_size: Mapped[int | None] = mapped_column(Integer, nullable=True)
    social_category: Mapped[str | None] = mapped_column(String(40), nullable=True)  # GENERAL | OBC | SC | ST | EWS | MINORITY

    is_bpl: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    has_disability: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    is_student: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    is_farmer: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    is_artisan: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    is_pregnant_or_lactating: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    owns_pucca_house: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    landholding_acres: Mapped[float | None] = mapped_column(Float, nullable=True)

    family_details: Mapped[dict | None] = mapped_column(JSONVariant, nullable=True)
    eligibility_attributes: Mapped[dict | None] = mapped_column(JSONVariant, nullable=True)
    preferred_language: Mapped[str] = mapped_column(String(10), default="en", nullable=False)  # en | te | hi | ta
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    user: Mapped["UserAccount"] = relationship(back_populates="profile")
