from datetime import datetime, timezone
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user, log_privacy_event
from app.models import FamilyMember, Scheme, UserAccount, UserProfile
from app.services.recommender import evaluate_scheme_for_profile

router = APIRouter(prefix="/family", tags=["Family Welfare Profiles"])


class FamilyMemberIn(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    relation: Literal["SELF", "SPOUSE", "CHILD", "PARENT", "DEPENDENT"]
    age: int | None = Field(default=None, ge=0, le=120)
    gender: Literal["MALE", "FEMALE", "OTHER"] | None = None
    education_level: str | None = Field(default=None, max_length=100)
    occupation: str | None = Field(default=None, max_length=100)
    social_category: Literal["GENERAL", "OBC", "SC", "ST", "EWS", "MINORITY"] | None = None
    is_bpl: bool | None = None
    has_disability: bool | None = None
    is_student: bool | None = None
    is_farmer: bool | None = None
    is_artisan: bool | None = None
    is_pregnant_or_lactating: bool | None = None
    consent_granted: bool = True


@router.get("")
def list_family_members(
    user: Annotated[UserAccount, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
):
    return (
        db.query(FamilyMember)
        .filter(FamilyMember.user_id == user.id)
        .order_by(FamilyMember.consent_granted_at.desc())
        .all()
    )


@router.post("", status_code=201)
def add_family_member(
    payload: FamilyMemberIn,
    user: Annotated[UserAccount, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
):
    if not payload.consent_granted:
        raise HTTPException(
            status_code=400,
            detail="Member/guardian consent (consent_granted=true) is required to add a family welfare profile.",
        )

    member = FamilyMember(
        user_id=user.id,
        full_name=payload.full_name.strip(),
        relation=payload.relation,
        age=payload.age,
        gender=payload.gender,
        education_level=payload.education_level,
        occupation=payload.occupation,
        social_category=payload.social_category,
        is_bpl=payload.is_bpl,
        has_disability=payload.has_disability,
        is_student=payload.is_student,
        is_farmer=payload.is_farmer,
        is_artisan=payload.is_artisan,
        is_pregnant_or_lactating=payload.is_pregnant_or_lactating,
        consent_granted=True,
        consent_granted_at=datetime.now(timezone.utc),
    )
    db.add(member)
    log_privacy_event(
        db,
        user_id=user.id,
        actor_email=user.email,
        action="FAMILY_MEMBER_ADDED",
        resource_type="FamilyMember",
        details={"relation": payload.relation},
    )
    db.commit()
    db.refresh(member)
    return member


@router.delete("/{member_id}")
def remove_family_member(
    member_id: UUID,
    user: Annotated[UserAccount, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
):
    member = db.query(FamilyMember).filter(FamilyMember.id == member_id, FamilyMember.user_id == user.id).first()
    if not member:
        raise HTTPException(status_code=404, detail="Family member not found.")
    db.delete(member)
    log_privacy_event(
        db,
        user_id=user.id,
        actor_email=user.email,
        action="FAMILY_MEMBER_REMOVED",
        resource_type="FamilyMember",
        resource_id=str(member_id),
    )
    db.commit()
    return {"deleted": True, "id": member_id}


@router.get("/{member_id}/recommendations")
def family_member_recommendations(
    member_id: UUID,
    user: Annotated[UserAccount, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
):
    member = db.query(FamilyMember).filter(FamilyMember.id == member_id, FamilyMember.user_id == user.id).first()
    if not member:
        raise HTTPException(status_code=404, detail="Family member not found.")
    if not member.consent_granted:
        raise HTTPException(status_code=403, detail="Consent revoked for this family member.")

    head_profile = db.query(UserProfile).filter(UserProfile.user_id == user.id).first()
    virtual_profile = UserProfile(
        user_id=user.id,
        state_ut_id=head_profile.state_ut_id if head_profile else None,
        residence_type=head_profile.residence_type if head_profile else "RURAL",
        annual_income=head_profile.annual_income if head_profile else None,
        age=member.age,
        gender=member.gender,
        education_level=member.education_level,
        occupation=member.occupation,
        social_category=member.social_category,
        is_bpl=member.is_bpl,
        has_disability=member.has_disability,
        is_student=member.is_student,
        is_farmer=member.is_farmer,
        is_artisan=member.is_artisan,
        is_pregnant_or_lactating=member.is_pregnant_or_lactating,
    )
    schemes = db.query(Scheme).filter(Scheme.verification_status == "VERIFIED").all()
    scoped = [
        s
        for s in schemes
        if s.jurisdiction_level == "CENTRAL"
        or (virtual_profile.state_ut_id and s.state_ut_id == virtual_profile.state_ut_id)
    ]

    matches = []
    for s in scoped:
        ev = evaluate_scheme_for_profile(s, virtual_profile)
        matches.append(
            {
                "scheme_id": s.id,
                "scheme_name": s.scheme_name,
                "jurisdiction_level": s.jurisdiction_level,
                "eligibility_status": ev.eligibility_status,
                "match_score": ev.match_score,
                "explanation_reasons": ev.explanation_reasons,
                "missing_fields": ev.missing_fields,
                "failed_criteria": ev.failed_criteria,
            }
        )
    order = {"LIKELY_ELIGIBLE": 0, "MORE_INFO_REQUIRED": 1, "NOT_ELIGIBLE": 2}
    matches.sort(key=lambda m: (order.get(m["eligibility_status"], 9), -m["match_score"]))
    return {"member": member, "recommendations": matches}
