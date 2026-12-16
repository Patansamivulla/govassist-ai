from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user, log_privacy_event
from app.models import Scheme, UserAccount, UserProfile
from app.services.assistant import answer_scheme_question
from app.services.rag_engine import answer_welfare_rag
from app.services.recommender import evaluate_scheme_for_profile
from app.services.scheme_resolver import resolve_scheme

router = APIRouter(prefix="/ai", tags=["AI Welfare RAG & Voice Assistant"])


class RagQueryIn(BaseModel):
    question: str = Field(min_length=2, max_length=600)
    lang: str = "en"
    scheme_id: str | None = None
    voice_mode: bool = False


@router.post("/rag-chat")
def rag_welfare_chat(
    payload: RagQueryIn,
    user: Annotated[UserAccount, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
):
    profile = db.query(UserProfile).filter(UserProfile.user_id == user.id).first()
    if payload.scheme_id:
        scheme = resolve_scheme(db, payload.scheme_id)
        if not scheme:
            raise HTTPException(status_code=404, detail="Scheme not found.")
        res = answer_scheme_question(db, scheme, payload.question, payload.lang)
        res["mode"] = "SCHEME_GUIDANCE_RAG"
    else:
        res = answer_welfare_rag(db, payload.question, profile, payload.lang)
        res["mode"] = "GLOBAL_WELFARE_RAG"

    if payload.voice_mode:
        res["tts_speech_text"] = res["answer"].replace("•", "").replace("\n", " ")[:700]

    log_privacy_event(
        db,
        user_id=user.id,
        actor_email=user.email,
        action="AI_RAG_QUERY",
        resource_type="RAGEngine",
        resource_id=str(payload.scheme_id) if payload.scheme_id else None,
        details={"voice_mode": payload.voice_mode, "lang": payload.lang},
    )
    db.commit()
    return res


@router.get("/eligibility-explain/{scheme_id}")
def explain_eligibility(
    scheme_id: str,
    user: Annotated[UserAccount, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    lang: str = "en",
):
    scheme = resolve_scheme(db, scheme_id)
    if not scheme or scheme.verification_status != "VERIFIED":
        raise HTTPException(status_code=404, detail="Verified scheme not found.")
    profile = db.query(UserProfile).filter(UserProfile.user_id == user.id).first()
    if scheme.jurisdiction_level != "CENTRAL" and (not profile or profile.state_ut_id != scheme.state_ut_id):
        raise HTTPException(status_code=403, detail="Scheme belongs to a different State/UT jurisdiction.")

    ev = evaluate_scheme_for_profile(scheme, profile)
    return {
        "scheme_id": scheme.id,
        "scheme_name": scheme.scheme_name,
        "eligibility_status": ev.eligibility_status,
        "match_score": ev.match_score,
        "explanation_reasons": ev.explanation_reasons,
        "missing_fields": ev.missing_fields,
        "failed_criteria": ev.failed_criteria,
        "official_source_url": scheme.official_source_url,
        "last_verified_date": scheme.last_verified_date,
        "advisory_notice": "AI match evaluates deterministic guidelines only and does not guarantee government approval.",
    }
