from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.v1.schemes import serialize_scheme_summary
from app.core.database import get_db
from app.core.i18n import SUPPORTED_LANGUAGES
from app.core.security import get_current_user
from app.models import Document, Recommendation, SchemeCategory, SchemeDocument, UserAccount, UserProfile
from app.schemas.api_schemas import RecommendationItemOut, RecommendationResponseOut
from app.services.recommender import generate_recommendations

router = APIRouter(tags=["AI Recommendations"])


@router.get("/recommendations", response_model=RecommendationResponseOut)
def get_personalized_recommendations(
    user: Annotated[UserAccount, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    lang: str = Query(default="en"),
):
    if lang not in SUPPORTED_LANGUAGES:
        lang = "en"
    profile = db.query(UserProfile).filter(UserProfile.user_id == user.id).first()
    effective_lang = lang or (profile.preferred_language if profile else "en")
    result = generate_recommendations(db, profile, lang=effective_lang)

    out_items: list[RecommendationItemOut] = []
    cat_names: list[str] = []

    for entry in result["items"]:
        ev = entry["evaluation"]
        scheme = ev.scheme

        # Persist recommendation snapshot for analytics
        rec = (
            db.query(Recommendation)
            .filter(Recommendation.user_id == user.id, Recommendation.scheme_id == scheme.id)
            .first()
        )
        if not rec:
            rec = Recommendation(
                user_id=user.id,
                scheme_id=scheme.id,
                eligibility_status=ev.eligibility_status,
                match_score=ev.match_score,
                explanation_reasons=ev.explanation_reasons,
                missing_fields=ev.missing_fields,
                failed_criteria=ev.failed_criteria,
            )
            db.add(rec)
        else:
            rec.eligibility_status = ev.eligibility_status
            rec.match_score = ev.match_score
            rec.explanation_reasons = ev.explanation_reasons
            rec.missing_fields = ev.missing_fields
            rec.failed_criteria = ev.failed_criteria

        if ev.eligibility_status == "LIKELY_ELIGIBLE" and scheme.category_id:
            cat = db.query(SchemeCategory).filter(SchemeCategory.id == scheme.category_id).first()
            if cat and cat.name not in cat_names:
                cat_names.append(cat.name)

        doc_names = [
            row[0]
            for row in db.query(Document.name)
            .join(SchemeDocument, SchemeDocument.document_id == Document.id)
            .filter(SchemeDocument.scheme_id == scheme.id)
            .all()
        ]

        out_items.append(
            RecommendationItemOut(
                scheme=serialize_scheme_summary(db, scheme),
                eligibility_status=ev.eligibility_status,
                status_label=entry["status_label"],
                match_score=ev.match_score,
                explanation_reasons=ev.explanation_reasons,
                missing_fields=ev.missing_fields,
                failed_criteria=ev.failed_criteria,
                alternative_schemes=[serialize_scheme_summary(db, a) for a in entry["alternatives"]],
                required_documents=doc_names,
            )
        )

    db.commit()

    return RecommendationResponseOut(
        advisory_notice=result["advisory_notice"],
        jurisdiction_scope=result["jurisdiction_scope"],
        total_evaluated=result["total_evaluated"],
        likely_eligible_count=result["likely_eligible_count"],
        more_info_required_count=result["more_info_required_count"],
        not_eligible_count=result["not_eligible_count"],
        recommendations=out_items,
        recommended_categories=cat_names,
    )
