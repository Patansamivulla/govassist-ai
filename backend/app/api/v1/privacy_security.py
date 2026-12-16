from datetime import datetime, timezone
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user, log_privacy_event
from app.models import (
    FamilyMember,
    GrievanceTicket,
    PrivacyAuditLog,
    SavedScheme,
    ScannedDocument,
    UserAccount,
    UserApplicationJourney,
    UserConsentRecord,
    UserProfile,
    UserSession,
)

router = APIRouter(prefix="/privacy", tags=["Security & Privacy Centre"])

DEFAULT_CONSENTS = [
    ("PROFILE_MATCHING", "Evaluate eligibility across Central and State/UT schemes"),
    ("OCR_SCAN", "Consent-based OCR parsing with automatic credential redaction"),
    ("FAMILY_SHARING", "Store household welfare profiles for multi-member matching"),
    ("VOICE_ASSIST", "Enable regional voice search and Read Aloud TTS"),
    ("OFFLINE_CACHE", "Cache saved schemes and guides locally for offline usage"),
    ("NOTIFICATIONS", "Send scheme updates, deadline alerts, and sync notifications"),
]


class ConsentToggleIn(BaseModel):
    consent_type: Literal["PROFILE_MATCHING", "OCR_SCAN", "FAMILY_SHARING", "VOICE_ASSIST", "OFFLINE_CACHE", "NOTIFICATIONS"] | None = None
    granted: bool | None = None
    consents: dict[str, bool] | None = None


def _ensure_default_consents(db: Session, user_id: UUID):
    existing = {c.consent_type for c in db.query(UserConsentRecord).filter(UserConsentRecord.user_id == user_id).all()}
    added = False
    for c_type, purpose in DEFAULT_CONSENTS:
        if c_type not in existing:
            db.add(UserConsentRecord(user_id=user_id, consent_type=c_type, granted=True, purpose=purpose))
            added = True
    if added:
        db.commit()


@router.get("/overview")
def privacy_overview(
    user: Annotated[UserAccount, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    request: Request,
):
    _ensure_default_consents(db, user.id)
    consents = db.query(UserConsentRecord).filter(UserConsentRecord.user_id == user.id).all()
    sessions = (
        db.query(UserSession)
        .filter(UserSession.user_id == user.id)
        .order_by(UserSession.last_seen_at.desc())
        .limit(20)
        .all()
    )
    audit_logs = (
        db.query(PrivacyAuditLog)
        .filter(PrivacyAuditLog.user_id == user.id)
        .order_by(PrivacyAuditLog.created_at.desc())
        .limit(50)
        .all()
    )
    current_jti = getattr(request.state, "token_jti", None)
    return {
        "account": {
            "user_id": user.id,
            "email": user.email,
            "full_name": user.full_name,
            "role": user.role,
            "aadhaar_collected": False,
            "bank_credentials_collected": False,
        },
        "consents": consents,
        "sessions": [
            {
                "id": s.id,
                "device_label": s.device_label,
                "platform": s.platform,
                "is_revoked": s.is_revoked,
                "is_current": current_jti is not None and s.token_jti == current_jti,
                "last_seen_at": s.last_seen_at,
                "created_at": s.created_at,
            }
            for s in sessions
        ],
        "audit_logs": audit_logs,
    }


@router.put("/consents")
def update_consent(
    payload: ConsentToggleIn,
    user: Annotated[UserAccount, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
):
    _ensure_default_consents(db, user.id)
    updates: dict[str, bool] = {}
    if payload.consents:
        updates.update(payload.consents)
    if payload.consent_type is not None and payload.granted is not None:
        updates[payload.consent_type] = payload.granted
    if not updates:
        raise HTTPException(status_code=400, detail="Provide consent_type+granted or consents map.")

    updated_records = []
    for c_type, granted in updates.items():
        rec = (
            db.query(UserConsentRecord)
            .filter(UserConsentRecord.user_id == user.id, UserConsentRecord.consent_type == c_type)
            .first()
        )
        if not rec:
            rec = UserConsentRecord(
                user_id=user.id,
                consent_type=c_type,
                granted=granted,
                purpose=f"Citizen consent for {c_type}",
            )
            db.add(rec)
        rec.granted = granted
        if granted:
            rec.granted_at = datetime.now(timezone.utc)
            rec.revoked_at = None
        else:
            rec.revoked_at = datetime.now(timezone.utc)
        log_privacy_event(
            db,
            user_id=user.id,
            actor_email=user.email,
            action="CONSENT_UPDATED",
            resource_type="UserConsentRecord",
            details={"consent_type": c_type, "granted": granted},
        )
        updated_records.append(rec)

    db.commit()
    for rec in updated_records:
        db.refresh(rec)
    return updated_records[0] if len(updated_records) == 1 else {"updated": len(updated_records), "consents": updated_records}


@router.post("/sessions/{session_id}/revoke")
def revoke_session(
    session_id: UUID,
    user: Annotated[UserAccount, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
):
    sess = db.query(UserSession).filter(UserSession.id == session_id, UserSession.user_id == user.id).first()
    if not sess:
        raise HTTPException(status_code=404, detail="Session not found.")
    sess.is_revoked = True
    log_privacy_event(
        db,
        user_id=user.id,
        actor_email=user.email,
        action="SESSION_REVOKED",
        resource_type="UserSession",
        resource_id=str(session_id),
    )
    db.commit()
    return {"revoked": True, "session_id": session_id}


@router.get("/export")
def export_my_data(
    user: Annotated[UserAccount, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
):
    profile = db.query(UserProfile).filter(UserProfile.user_id == user.id).first()
    family = db.query(FamilyMember).filter(FamilyMember.user_id == user.id).all()
    saved = db.query(SavedScheme).filter(SavedScheme.user_id == user.id).all()
    journeys = db.query(UserApplicationJourney).filter(UserApplicationJourney.user_id == user.id).all()
    docs = db.query(ScannedDocument).filter(ScannedDocument.user_id == user.id).all()
    grievances = db.query(GrievanceTicket).filter(GrievanceTicket.user_id == user.id).all()
    consents = db.query(UserConsentRecord).filter(UserConsentRecord.user_id == user.id).all()

    log_privacy_event(
        db,
        user_id=user.id,
        actor_email=user.email,
        action="USER_DATA_EXPORTED",
        resource_type="UserAccount",
        resource_id=str(user.id),
    )
    db.commit()

    acct_obj = {"id": user.id, "email": user.email, "full_name": user.full_name, "role": user.role}
    return {
        "exported_at": datetime.now(timezone.utc),
        "account": acct_obj,
        "user": acct_obj,
        "profile": profile,
        "family_members": family,
        "saved_schemes": saved,
        "application_journeys": journeys,
        "scanned_documents": docs,
        "grievances": grievances,
        "consents": consents,
    }


@router.delete("/delete-account")
def delete_my_account(
    user: Annotated[UserAccount, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
):
    if user.role == "ADMIN":
        raise HTTPException(status_code=400, detail="Primary ADMIN account cannot be self-deleted via citizen portal.")
    user_email = user.email
    uid = user.id
    db.delete(user)
    log_privacy_event(
        db,
        user_id=None,
        actor_email=user_email,
        action="ACCOUNT_DELETED_BY_OWNER",
        resource_type="UserAccount",
        resource_id=str(uid),
    )
    db.commit()
    return {"deleted": True, "message": "Account and associated personal profile data erased cleanly."}
