from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user, log_privacy_event
from app.models import Scheme, UserAccount, UserApplicationJourney
from app.services.scheme_resolver import resolve_scheme

router = APIRouter(prefix="/applications", tags=["Application Tracking (Honest Manual & API Status)"])


class ApplicationTrackUpsertIn(BaseModel):
    status: Literal[
        "NOT_STARTED",
        "IN_PROGRESS",
        "DOCUMENTS_READY",
        "SUBMITTED",
        "AWAITING_VERIFICATION",
        "COMPLETED",
        "REJECTED",
    ]
    notes: str | None = Field(default=None, max_length=1000)
    official_reference_id: str | None = Field(default=None, max_length=120)


@router.get("")
def list_applications(
    user: Annotated[UserAccount, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
):
    journeys = (
        db.query(UserApplicationJourney)
        .filter(UserApplicationJourney.user_id == user.id)
        .order_by(UserApplicationJourney.updated_at.desc())
        .all()
    )
    items = []
    for j in journeys:
        scheme = db.query(Scheme).filter(Scheme.id == j.scheme_id).first()
        items.append(
            {
                "id": j.id,
                "scheme_id": j.scheme_id,
                "scheme_name": scheme.scheme_name if scheme else "Unknown Scheme",
                "official_application_url": scheme.official_application_url if scheme else None,
                "status_tracking_guide": scheme.status_tracking_guide if scheme else "Official confirmation required.",
                "status": j.status,
                "status_source": j.status_source,
                "official_api_connected": j.status_source == "OFFICIAL_API_SYNC",
                "notes": j.notes,
                "updated_at": j.updated_at,
            }
        )
    return {
        "status_source_notice": (
            "Manual self-reported statuses (USER_SELF_REPORTED) are separated from official portal API feeds (OFFICIAL_API_SYNC)."
        ),
        "items": items,
    }


@router.put("/{scheme_id}")
def upsert_application_status(
    scheme_id: str,
    payload: ApplicationTrackUpsertIn,
    user: Annotated[UserAccount, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
):
    scheme = resolve_scheme(db, scheme_id)
    if not scheme:
        raise HTTPException(status_code=404, detail="Scheme not found.")

    journey = (
        db.query(UserApplicationJourney)
        .filter(UserApplicationJourney.user_id == user.id, UserApplicationJourney.scheme_id == scheme.id)
        .first()
    )
    if not journey:
        journey = UserApplicationJourney(user_id=user.id, scheme_id=scheme.id)
        db.add(journey)

    journey.status = payload.status
    # Citizens cannot spoof OFFICIAL_API_SYNC status source
    journey.status_source = "USER_SELF_REPORTED"
    if payload.notes is not None:
        journey.notes = payload.notes

    log_privacy_event(
        db,
        user_id=user.id,
        actor_email=user.email,
        action="APPLICATION_TRACKER_UPDATED",
        resource_type="UserApplicationJourney",
        resource_id=str(scheme.id),
        details={"status": payload.status, "status_source": "USER_SELF_REPORTED"},
    )
    db.commit()
    db.refresh(journey)
    return {
        "id": journey.id,
        "scheme_id": journey.scheme_id,
        "scheme_name": scheme.scheme_name,
        "status": journey.status,
        "status_source": journey.status_source,
        "official_api_connected": False,
        "notes": journey.notes,
        "updated_at": journey.updated_at,
    }
