import uuid
from sqlalchemy import ForeignKey, String, UniqueConstraint, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class StateUT(Base):
    """Represents all 28 Indian States and 8 Union Territories (36 jurisdictions)."""

    __tablename__ = "states_uts"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    code: Mapped[str] = mapped_column(String(10), unique=True, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(120), unique=True, nullable=False, index=True)
    jurisdiction_type: Mapped[str] = mapped_column(String(10), nullable=False)  # STATE | UT
    region: Mapped[str] = mapped_column(String(40), nullable=False)
    official_portal_url: Mapped[str | None] = mapped_column(String(500), nullable=True)

    districts: Mapped[list["District"]] = relationship(back_populates="state_ut", cascade="all, delete-orphan")


class District(Base):
    """District belonging to a State or Union Territory."""

    __tablename__ = "districts"
    __table_args__ = (UniqueConstraint("state_ut_id", "name", name="uq_district_state_name"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    state_ut_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("states_uts.id", ondelete="CASCADE"), index=True)
    lgd_code: Mapped[str | None] = mapped_column(String(20), nullable=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False, index=True)

    state_ut: Mapped["StateUT"] = relationship(back_populates="districts")
    mandals_taluks: Mapped[list["MandalTaluk"]] = relationship(back_populates="district", cascade="all, delete-orphan")


class MandalTaluk(Base):
    """Sub-district unit (Mandal / Taluk / Tehsil / Block) for granular office lookup."""

    __tablename__ = "mandals_taluks"
    __table_args__ = (UniqueConstraint("district_id", "name", name="uq_mandal_district_name"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    district_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("districts.id", ondelete="CASCADE"), index=True)
    lgd_code: Mapped[str | None] = mapped_column(String(20), nullable=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False, index=True)

    district: Mapped["District"] = relationship(back_populates="mandals_taluks")
