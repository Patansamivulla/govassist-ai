from datetime import datetime, timezone
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.api.v1.schemes import get_scheme_detail
from app.core.config import settings
from app.core.database import get_db
from app.core.i18n import t
from app.core.security import get_current_user, get_optional_user
from app.models import (
    Department,
    GovernmentOffice,
    OfficerDesignation,
    Scheme,
    SchemeApplicationStep,
    SchemeDocument,
    UserAccount,
    UserApplicationJourney,
    UserDocumentReadiness,
    UserProfile,
    UserStepProgress,
)
from app.schemas.api_schemas import (
    ApplicationGuideOut,
    ApplicationStepOut,
    AssistantAnswerOut,
    AssistantQueryIn,
    GovernmentOfficeOut,
    JourneyProgressUpdateIn,
)
from app.services.assistant import answer_scheme_question
from app.services.office_finder import find_authorized_offices
from app.services.recommender import evaluate_scheme_for_profile

router = APIRouter(tags=["Application Guidance & Government Offices"])


def _get_or_create_journey(db: Session, user_id: UUID, scheme_id: UUID) -> UserApplicationJourney:
    journey = (
        db.query(UserApplicationJourney)
        .filter(UserApplicationJourney.user_id == user_id, UserApplicationJourney.scheme_id == scheme_id)
        .first()
    )
    if not journey:
        journey = UserApplicationJourney(
            user_id=user_id,
            scheme_id=scheme_id,
            status="NOT_STARTED",
            status_source="USER_SELF_REPORTED",
        )
        db.add(journey)
        db.commit()
        db.refresh(journey)
    return journey


def _build_steps_out(
    db: Session,
    scheme_id: UUID,
    journey_id: UUID | None,
    lang: str,
) -> list[ApplicationStepOut]:
    steps = (
        db.query(SchemeApplicationStep)
        .filter(
            SchemeApplicationStep.scheme_id == scheme_id,
            SchemeApplicationStep.verification_status == "VERIFIED",
        )
        .order_by(SchemeApplicationStep.step_number)
        .all()
    )

    completed_step_ids: set[UUID] = set()
    if journey_id:
        completed_step_ids = {
            r.step_id
            for r in db.query(UserStepProgress)
            .filter(UserStepProgress.journey_id == journey_id, UserStepProgress.is_completed.is_(True))
            .all()
        }

    out: list[ApplicationStepOut] = []
    for s in steps:
        dept = db.query(Department).filter(Department.id == s.responsible_department_id).first() if s.responsible_department_id else None
        officer = (
            db.query(OfficerDesignation).filter(OfficerDesignation.id == s.officer_designation_id).first()
            if s.officer_designation_id
            else None
        )
        if s.signature_required is True:
            sig_label = "Signature / Official Approval Required"
        elif s.signature_required is False:
            sig_label = "No Separate Official Signature Mentioned"
        else:
            sig_label = t(lang, "official_confirmation_required")

        out.append(
            ApplicationStepOut(
                id=s.id,
                step_number=s.step_number,
                title=s.title,
                instructions=s.instructions,
                required_documents_note=s.required_documents_note,
                department_name=dept.name if dept else None,
                officer_designation=officer.title if officer else t(lang, "official_confirmation_required"),
                officer_verification_responsibility=officer.verification_responsibility if officer else None,
                signature_required_label=sig_label,
                signature_requirement_note=s.signature_requirement_note,
                office_type_hint=s.office_type_hint,
                official_source_url=s.official_source_url,
                verification_status=s.verification_status,
                is_completed=s.id in completed_step_ids,
            )
        )
    return out


@router.get("/schemes/{scheme_id}/application-guide", response_model=ApplicationGuideOut)
def get_application_guide(
    scheme_id: UUID,
    db: Annotated[Session, Depends(get_db)],
    user: Annotated[UserAccount | None, Depends(get_optional_user)],
    lat: float | None = None,
    lng: float | None = None,
    lang: str = Query(default="en"),
):
    scheme = db.query(Scheme).filter(Scheme.id == scheme_id).first()
    if not scheme:
        raise HTTPException(status_code=404, detail="Scheme not found.")

    detail = get_scheme_detail(scheme_id, db)
    profile = db.query(UserProfile).filter(UserProfile.user_id == user.id).first() if user else None
    eval_res = evaluate_scheme_for_profile(scheme, profile)

    warning = None
    if eval_res.eligibility_status == "MORE_INFO_REQUIRED":
        warning = (
            "Eligibility information is incomplete ("
            + ", ".join(eval_res.missing_fields)
            + "). Complete your profile before submitting an application."
        )
    elif eval_res.eligibility_status == "NOT_ELIGIBLE":
        warning = "Based on known profile criteria, you appear ineligible: " + "; ".join(eval_res.failed_criteria)

    journey = _get_or_create_journey(db, user.id, scheme.id) if user else None
    steps_out = _build_steps_out(db, scheme.id, journey.id if journey else None, lang)

    doc_readiness: dict[str, bool] = {}
    if journey:
        for r in db.query(UserDocumentReadiness).filter(UserDocumentReadiness.journey_id == journey.id).all():
            doc_readiness[str(r.scheme_document_id)] = r.is_ready

    offices = find_authorized_offices(
        db=db,
        scheme=scheme,
        state_ut_id=profile.state_ut_id if profile else None,
        district_id=profile.district_id if profile else None,
        mandal_taluk_id=profile.mandal_taluk_id if profile else None,
        user_lat=lat,
        user_lng=lng,
        lang=lang,
    )

    return ApplicationGuideOut(
        scheme=detail,
        eligibility_status=eval_res.eligibility_status,
        eligibility_warning=warning,
        journey_status=journey.status if journey else "NOT_STARTED",
        journey_status_source=journey.status_source if journey else "USER_SELF_REPORTED",
        application_mode=scheme.application_mode,
        where_to_apply=scheme.where_to_apply or scheme.application_procedure,
        department_name=detail.department_name,
        official_tracking_note=(
            (scheme.status_tracking_guide or "Refer to official portal for tracking.")
            + " Note: Progress status saved in GovAssist AI is user-updated unless connected to an authorized official API."
        ),
        steps=steps_out,
        documents=detail.required_documents,
        document_readiness=doc_readiness,
        responsible_offices=[GovernmentOfficeOut(**o) for o in offices],
        maps_configured=bool(settings.google_maps_server_api_key),
    )


@router.get("/schemes/{scheme_id}/steps", response_model=list[ApplicationStepOut])
def get_scheme_steps(
    scheme_id: UUID,
    db: Annotated[Session, Depends(get_db)],
    user: Annotated[UserAccount | None, Depends(get_optional_user)],
    lang: str = "en",
):
    if not db.query(Scheme).filter(Scheme.id == scheme_id).first():
        raise HTTPException(status_code=404, detail="Scheme not found.")
    journey = (
        db.query(UserApplicationJourney)
        .filter(UserApplicationJourney.user_id == user.id, UserApplicationJourney.scheme_id == scheme_id)
        .first()
        if user
        else None
    )
    return _build_steps_out(db, scheme_id, journey.id if journey else None, lang)


@router.get("/schemes/{scheme_id}/documents")
def get_scheme_documents(scheme_id: UUID, db: Annotated[Session, Depends(get_db)]):
    return get_scheme_detail(scheme_id, db).required_documents


@router.get("/schemes/{scheme_id}/offices", response_model=list[GovernmentOfficeOut])
def get_scheme_offices(
    scheme_id: UUID,
    db: Annotated[Session, Depends(get_db)],
    state_ut_id: UUID | None = None,
    district_id: UUID | None = None,
    mandal_taluk_id: UUID | None = None,
    lat: float | None = None,
    lng: float | None = None,
):
    scheme = db.query(Scheme).filter(Scheme.id == scheme_id).first()
    if not scheme:
        raise HTTPException(status_code=404, detail="Scheme not found.")
    return [
        GovernmentOfficeOut(**o)
        for o in find_authorized_offices(
            db,
            scheme=scheme,
            state_ut_id=state_ut_id,
            district_id=district_id,
            mandal_taluk_id=mandal_taluk_id,
            user_lat=lat,
            user_lng=lng,
        )
    ]


@router.get("/offices/nearby", response_model=list[GovernmentOfficeOut])
def search_nearby_offices(
    db: Annotated[Session, Depends(get_db)],
    state_ut_id: UUID | None = None,
    district_id: UUID | None = None,
    scheme_id: UUID | None = None,
    lat: float | None = None,
    lng: float | None = None,
):
    scheme = db.query(Scheme).filter(Scheme.id == scheme_id).first() if scheme_id else None
    return [
        GovernmentOfficeOut(**o)
        for o in find_authorized_offices(
            db,
            scheme=scheme,
            state_ut_id=state_ut_id,
            district_id=district_id,
            user_lat=lat,
            user_lng=lng,
        )
    ]


@router.get("/offices/{office_id}", response_model=GovernmentOfficeOut)
def get_office_details(office_id: UUID, db: Annotated[Session, Depends(get_db)]):
    off = db.query(GovernmentOffice).filter(GovernmentOffice.id == office_id).first()
    if not off:
        raise HTTPException(status_code=404, detail="Government office not found.")
    return GovernmentOfficeOut(
        id=off.id,
        name=off.name,
        office_type=off.office_type,
        jurisdiction_level=off.jurisdiction_level,
        state_ut_id=off.state_ut_id,
        district_id=off.district_id,
        mandal_taluk_id=off.mandal_taluk_id,
        city_village=off.city_village,
        address_line=off.address_line,
        pincode=off.pincode,
        latitude=off.latitude,
        longitude=off.longitude,
        official_contact=off.official_contact or "Official confirmation required.",
        official_website=off.official_website,
        working_hours=off.working_hours,
        official_source_url=off.official_source_url,
        verification_status=off.verification_status,
    )


@router.get("/journeys")
def list_user_journeys(
    user: Annotated[UserAccount, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
):
    journeys = db.query(UserApplicationJourney).filter(UserApplicationJourney.user_id == user.id).all()
    out = []
    for j in journeys:
        scheme = db.query(Scheme).filter(Scheme.id == j.scheme_id).first()
        out.append(
            {
                "id": j.id,
                "scheme_id": j.scheme_id,
                "scheme_name": scheme.scheme_name if scheme else "Unknown Scheme",
                "status": j.status,
                "status_source": j.status_source,
                "selected_office_id": j.selected_office_id,
                "notes": j.notes,
                "updated_at": j.updated_at,
            }
        )
    return out


@router.put("/journeys/{scheme_id}/progress")
def update_journey_progress(
    scheme_id: UUID,
    payload: JourneyProgressUpdateIn,
    user: Annotated[UserAccount, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
):
    if not db.query(Scheme).filter(Scheme.id == scheme_id).first():
        raise HTTPException(status_code=404, detail="Scheme not found.")
    journey = _get_or_create_journey(db, user.id, scheme_id)
    journey.status = payload.status
    journey.status_source = "USER_SELF_REPORTED"
    journey.selected_office_id = payload.selected_office_id
    journey.notes = payload.notes
    db.commit()
    db.refresh(journey)
    return {
        "scheme_id": journey.scheme_id,
        "status": journey.status,
        "status_source": journey.status_source,
        "updated_at": journey.updated_at,
    }


@router.patch("/journeys/{scheme_id}/steps/{step_id}")
def toggle_step_progress(
    scheme_id: UUID,
    step_id: UUID,
    is_completed: bool,
    user: Annotated[UserAccount, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
):
    journey = _get_or_create_journey(db, user.id, scheme_id)
    row = (
        db.query(UserStepProgress)
        .filter(UserStepProgress.journey_id == journey.id, UserStepProgress.step_id == step_id)
        .first()
    )
    if not row:
        row = UserStepProgress(journey_id=journey.id, step_id=step_id, is_completed=is_completed)
        db.add(row)
    else:
        row.is_completed = is_completed
    row.completed_at = datetime.now(timezone.utc) if is_completed else None
    if is_completed and journey.status == "NOT_STARTED":
        journey.status = "IN_PROGRESS"
    db.commit()
    return {"step_id": step_id, "is_completed": row.is_completed, "journey_status": journey.status}


@router.patch("/journeys/{scheme_id}/documents/{scheme_doc_id}")
def toggle_document_readiness(
    scheme_id: UUID,
    scheme_doc_id: UUID,
    is_ready: bool,
    user: Annotated[UserAccount, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
):
    if not db.query(SchemeDocument).filter(SchemeDocument.id == scheme_doc_id, SchemeDocument.scheme_id == scheme_id).first():
        raise HTTPException(status_code=404, detail="Scheme document requirement not found.")
    journey = _get_or_create_journey(db, user.id, scheme_id)
    row = (
        db.query(UserDocumentReadiness)
        .filter(UserDocumentReadiness.journey_id == journey.id, UserDocumentReadiness.scheme_document_id == scheme_doc_id)
        .first()
    )
    if not row:
        row = UserDocumentReadiness(journey_id=journey.id, scheme_document_id=scheme_doc_id, is_ready=is_ready)
        db.add(row)
    else:
        row.is_ready = is_ready
    db.commit()
    return {"scheme_document_id": scheme_doc_id, "is_ready": row.is_ready}


@router.post("/schemes/{scheme_id}/assistant", response_model=AssistantAnswerOut)
def ask_application_assistant(
    scheme_id: UUID,
    payload: AssistantQueryIn,
    db: Annotated[Session, Depends(get_db)],
):
    scheme = db.query(Scheme).filter(Scheme.id == scheme_id).first()
    if not scheme:
        raise HTTPException(status_code=404, detail="Scheme not found.")
    return AssistantAnswerOut(**answer_scheme_question(db, scheme, payload.question, payload.language))
