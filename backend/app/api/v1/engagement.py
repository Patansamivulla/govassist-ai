from datetime import datetime, timezone
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.v1.schemes import serialize_scheme_summary
from app.core.database import get_db
from app.core.security import get_current_user, get_optional_user
from app.models import (
    FeedbackReport,
    GovernmentOffice,
    Notification,
    SavedScheme,
    Scheme,
    UserAccount,
    UserApplicationJourney,
)
from app.schemas.api_schemas import FeedbackIn

router = APIRouter(tags=["Saved Schemes, Notifications, Feedback & Sync"])


@router.get("/saved-schemes")
def list_saved_schemes(
    user: Annotated[UserAccount, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
):
    saved = db.query(SavedScheme).filter(SavedScheme.user_id == user.id).order_by(SavedScheme.created_at.desc()).all()
    results = []
    for s in saved:
        scheme = db.query(Scheme).filter(Scheme.id == s.scheme_id).first()
        if scheme:
            results.append({"saved_at": s.created_at, "scheme": serialize_scheme_summary(db, scheme)})
    return results


@router.post("/saved-schemes/{scheme_id}", status_code=201)
def save_scheme(
    scheme_id: UUID,
    user: Annotated[UserAccount, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
):
    if not db.query(Scheme).filter(Scheme.id == scheme_id).first():
        raise HTTPException(status_code=404, detail="Scheme not found.")
    existing = db.query(SavedScheme).filter(SavedScheme.user_id == user.id, SavedScheme.scheme_id == scheme_id).first()
    if not existing:
        db.add(SavedScheme(user_id=user.id, scheme_id=scheme_id))
        db.commit()
    return {"saved": True, "scheme_id": scheme_id}


@router.delete("/saved-schemes/{scheme_id}")
def unsave_scheme(
    scheme_id: UUID,
    user: Annotated[UserAccount, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
):
    db.query(SavedScheme).filter(SavedScheme.user_id == user.id, SavedScheme.scheme_id == scheme_id).delete()
    db.commit()
    return {"saved": False, "scheme_id": scheme_id}


@router.get("/notifications")
def list_notifications(
    user: Annotated[UserAccount, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
):
    return (
        db.query(Notification)
        .filter((Notification.user_id == user.id) | (Notification.user_id.is_(None)))
        .order_by(Notification.created_at.desc())
        .limit(50)
        .all()
    )


@router.patch("/notifications/{notification_id}/read")
def mark_notification_read(
    notification_id: UUID,
    user: Annotated[UserAccount, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
):
    notif = db.query(Notification).filter(Notification.id == notification_id).first()
    if not notif:
        raise HTTPException(status_code=404, detail="Notification not found.")
    notif.is_read = True
    db.commit()
    return {"id": notification_id, "is_read": True}


@router.post("/feedback", status_code=201)
def submit_feedback(
    payload: FeedbackIn,
    user: Annotated[UserAccount | None, Depends(get_optional_user)],
    db: Annotated[Session, Depends(get_db)],
):
    report = FeedbackReport(
        user_id=user.id if user else None,
        scheme_id=payload.scheme_id,
        office_id=payload.office_id,
        issue_type=payload.issue_type,
        description=payload.description,
    )
    db.add(report)
    db.commit()
    db.refresh(report)
    return {"id": report.id, "status": report.status}


@router.get("/sync/catalog")
def delta_sync_catalog(
    db: Annotated[Session, Depends(get_db)],
    state_ut_id: UUID | None = None,
    updated_since: datetime | None = None,
):
    """Web & Flutter Android synchronization endpoint returning verified updates and tombstones."""
    query = db.query(Scheme)
    if state_ut_id:
        query = query.filter((Scheme.state_ut_id == state_ut_id) | (Scheme.jurisdiction_level == "CENTRAL"))
    if updated_since:
        query = query.filter(Scheme.last_updated_date >= updated_since)

    schemes = query.all()
    active = [serialize_scheme_summary(db, s) for s in schemes if s.verification_status == "VERIFIED"]
    tombstones = [s.id for s in schemes if s.verification_status in {"OUTDATED", "ARCHIVED"}]

    offices_q = db.query(GovernmentOffice).filter(GovernmentOffice.verification_status == "VERIFIED")
    if state_ut_id:
        offices_q = offices_q.filter(
            (GovernmentOffice.state_ut_id == state_ut_id) | (GovernmentOffice.jurisdiction_level == "CENTRAL")
        )

    return {
        "server_timestamp": datetime.now(timezone.utc),
        "active_schemes": active,
        "removed_scheme_ids": tombstones,
        "verified_offices_count": offices_q.count(),
    }


@router.get("/sync/user-state")
def sync_user_state(
    user: Annotated[UserAccount, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
):
    saved_ids = [r.scheme_id for r in db.query(SavedScheme).filter(SavedScheme.user_id == user.id).all()]
    journeys = db.query(UserApplicationJourney).filter(UserApplicationJourney.user_id == user.id).all()
    return {
        "server_timestamp": datetime.now(timezone.utc),
        "saved_scheme_ids": saved_ids,
        "journeys": [
            {
                "scheme_id": j.scheme_id,
                "status": j.status,
                "status_source": j.status_source,
                "updated_at": j.updated_at,
            }
            for j in journeys
        ],
    }
