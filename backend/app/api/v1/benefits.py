from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models import FamilyMember, Scheme, UserAccount, UserProfile
from app.services.benefits_estimator import estimate_welfare_benefits

router = APIRouter(prefix="/benefits", tags=["Welfare Benefits Estimator"])


@router.get("/estimate")
def estimate_benefits(
    user: Annotated[UserAccount, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
):
    profile = db.query(UserProfile).filter(UserProfile.user_id == user.id).first()
    schemes = db.query(Scheme).filter(Scheme.verification_status == "VERIFIED").all()
    citizen_estimate = estimate_welfare_benefits(schemes, profile)

    family_members = (
        db.query(FamilyMember)
        .filter(FamilyMember.user_id == user.id, FamilyMember.consent_granted.is_(True))
        .all()
    )
    family_estimates = []
    for member in family_members:
        virtual_profile = UserProfile(
            user_id=user.id,
            state_ut_id=profile.state_ut_id if profile else None,
            residence_type=profile.residence_type if profile else "RURAL",
            annual_income=profile.annual_income if profile else None,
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
        m_est = estimate_welfare_benefits(schemes, virtual_profile)
        family_estimates.append(
            {
                "member_id": str(member.id),
                "full_name": member.full_name,
                "relation": member.relation,
                "estimated_annual_direct_inr": m_est["estimated_annual_direct_inr"],
                "estimated_onetime_or_milestone_inr": m_est["estimated_onetime_or_milestone_inr"],
                "likely_eligible_count": m_est["likely_eligible_count"],
            }
        )

    citizen_estimate["family_member_estimates"] = family_estimates
    return citizen_estimate
