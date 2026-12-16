from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user, log_privacy_event, require_admin
from app.models import GrievanceTicket, UserAccount

router = APIRouter(prefix="/grievances", tags=["Grievance Management"])


class GrievanceCreateIn(BaseModel):
    scheme_id: UUID | None = None
    category: Literal[
        "ELIGIBILITY_DISPUTE",
        "MISSING_BENEFIT",
        "OFFICE_DELAY",
        "OUTDATED_INFO",
        "PORTAL_ERROR",
        "ACCESSIBILITY",
        "SCHEME_DATA_CORRECTION",
        "OFFICE_LOCATION_ISSUE",
        "PRIVACY_OR_SECURITY",
    ]
    subject: str = Field(min_length=4, max_length=200)
    description: str = Field(min_length=10, max_length=2500)
    official_portal_reference: str | None = Field(default=None, max_length=160)


class AdminGrievanceUpdateIn(BaseModel):
    status: Literal["SUBMITTED", "UNDER_REVIEW", "ESCALATED", "RESOLVED"]
    admin_notes: str | None = Field(default=None, max_length=1500)
    resolution_note: str | None = Field(default=None, max_length=1500)


@router.get("")
def list_my_grievances(
    user: Annotated[UserAccount, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
):
    return (
        db.query(GrievanceTicket)
        .filter(GrievanceTicket.user_id == user.id)
        .order_by(GrievanceTicket.created_at.desc())
        .all()
    )


@router.post("", status_code=201)
def create_grievance(
    payload: GrievanceCreateIn,
    user: Annotated[UserAccount, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
):
    ticket = GrievanceTicket(
        user_id=user.id,
        scheme_id=payload.scheme_id,
        category=payload.category,
        subject=payload.subject.strip(),
        description=payload.description.strip(),
        official_portal_reference=payload.official_portal_reference,
        status="SUBMITTED",
    )
    db.add(ticket)
    log_privacy_event(
        db,
        user_id=user.id,
        actor_email=user.email,
        action="GRIEVANCE_SUBMITTED",
        resource_type="GrievanceTicket",
        details={"category": payload.category},
    )
    db.commit()
    db.refresh(ticket)
    return ticket


@router.get("/admin/all")
def admin_list_grievances(
    admin: Annotated[UserAccount, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
):
    return db.query(GrievanceTicket).order_by(GrievanceTicket.created_at.desc()).all()


@router.patch("/admin/{ticket_id}")
def admin_update_grievance(
    ticket_id: UUID,
    payload: AdminGrievanceUpdateIn,
    admin: Annotated[UserAccount, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
):
    ticket = db.query(GrievanceTicket).filter(GrievanceTicket.id == ticket_id).first()
    if not ticket:
        raise HTTPException(status_code=404, detail="Grievance ticket not found.")
    ticket.status = payload.status
    note = payload.admin_notes if payload.admin_notes is not None else payload.resolution_note
    if note is not None:
        ticket.admin_notes = note
    log_privacy_event(
        db,
        user_id=ticket.user_id,
        actor_email=admin.email,
        action="ADMIN_GRIEVANCE_UPDATED",
        resource_type="GrievanceTicket",
        resource_id=str(ticket_id),
        details={"status": payload.status},
    )
    db.commit()
    db.refresh(ticket)
    return ticket
