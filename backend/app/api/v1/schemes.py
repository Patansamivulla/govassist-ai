from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.models import (
    Department,
    District,
    Document,
    MandalTaluk,
    Ministry,
    Scheme,
    SchemeCategory,
    SchemeDocument,
    StateUT,
)
from app.schemas.api_schemas import (
    DistrictOut,
    MandalTalukOut,
    SchemeDetailOut,
    SchemeDocumentOut,
    SchemeSummaryOut,
    StateUTOut,
)

router = APIRouter(tags=["Jurisdictions & Schemes"])


def serialize_scheme_summary(db: Session, scheme: Scheme) -> SchemeSummaryOut:
    st = db.query(StateUT).filter(StateUT.id == scheme.state_ut_id).first() if scheme.state_ut_id else None
    cat = db.query(SchemeCategory).filter(SchemeCategory.id == scheme.category_id).first() if scheme.category_id else None
    dept = db.query(Department).filter(Department.id == scheme.department_id).first() if scheme.department_id else None
    ministry = db.query(Ministry).filter(Ministry.id == scheme.ministry_id).first() if scheme.ministry_id else None
    return SchemeSummaryOut(
        id=scheme.id,
        scheme_code=scheme.scheme_code,
        scheme_name=scheme.scheme_name,
        slug=scheme.slug,
        jurisdiction_level=scheme.jurisdiction_level,
        state_ut_id=scheme.state_ut_id,
        state_ut_name=st.name if st else "All India (Central)",
        category_name=cat.name if cat else None,
        department_name=dept.name if dept else None,
        ministry_name=ministry.name if ministry else None,
        benefits_summary=scheme.benefits_summary,
        application_mode=scheme.application_mode,
        official_application_url=scheme.official_application_url,
        official_source_url=scheme.official_source_url,
        last_verified_date=scheme.last_verified_date,
        verification_status=scheme.verification_status,
        data_origin_note=scheme.data_origin_note,
    )


@router.get("/jurisdictions/states-uts", response_model=list[StateUTOut])
def list_states_uts(db: Annotated[Session, Depends(get_db)]):
    return db.query(StateUT).order_by(StateUT.jurisdiction_type, StateUT.name).all()


@router.get("/jurisdictions/coverage")
def jurisdiction_coverage(db: Annotated[Session, Depends(get_db)]):
    """Return scheme coverage metrics across all 28 States and 8 Union Territories."""
    states = db.query(StateUT).order_by(StateUT.name).all()
    central_count = (
        db.query(func.count(Scheme.id))
        .filter(Scheme.jurisdiction_level == "CENTRAL", Scheme.verification_status == "VERIFIED")
        .scalar()
        or 0
    )
    rows = []
    for st in states:
        st_count = (
            db.query(func.count(Scheme.id))
            .filter(Scheme.state_ut_id == st.id, Scheme.verification_status == "VERIFIED")
            .scalar()
            or 0
        )
        rows.append(
            {
                "id": st.id,
                "code": st.code,
                "name": st.name,
                "jurisdiction_type": st.jurisdiction_type,
                "region": st.region,
                "state_scheme_count": st_count,
                "central_applicable_count": central_count,
                "total_available_count": st_count + central_count,
            }
        )
    return {"total_jurisdictions": len(states), "central_schemes": central_count, "jurisdictions": rows}


@router.get("/jurisdictions/states-uts/{state_ut_id}/districts", response_model=list[DistrictOut])
def list_districts(state_ut_id: UUID, db: Annotated[Session, Depends(get_db)]):
    return db.query(District).filter(District.state_ut_id == state_ut_id).order_by(District.name).all()


@router.get("/jurisdictions/districts/{district_id}/mandals", response_model=list[MandalTalukOut])
def list_mandals(district_id: UUID, db: Annotated[Session, Depends(get_db)]):
    return db.query(MandalTaluk).filter(MandalTaluk.district_id == district_id).order_by(MandalTaluk.name).all()


@router.get("/categories")
def list_categories(db: Annotated[Session, Depends(get_db)]):
    return db.query(SchemeCategory).order_by(SchemeCategory.name).all()


@router.get("/schemes")
def list_schemes(
    db: Annotated[Session, Depends(get_db)],
    q: str | None = None,
    state_ut_id: UUID | None = None,
    include_central: bool = True,
    jurisdiction_level: str | None = None,
    category_slug: str | None = None,
    department: str | None = None,
    beneficiary: str | None = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
):
    """National Scheme Explorer search & faceted filter with strict state scoping."""
    query = db.query(Scheme).filter(Scheme.verification_status == "VERIFIED")

    if state_ut_id:
        if include_central:
            query = query.filter((Scheme.state_ut_id == state_ut_id) | (Scheme.jurisdiction_level == "CENTRAL"))
        else:
            query = query.filter(Scheme.state_ut_id == state_ut_id)

    if jurisdiction_level:
        query = query.filter(Scheme.jurisdiction_level == jurisdiction_level.upper())

    if category_slug:
        cat = db.query(SchemeCategory).filter(SchemeCategory.slug == category_slug).first()
        if cat:
            query = query.filter(Scheme.category_id == cat.id)

    if department:
        dept_ids = [d.id for d in db.query(Department).filter(Department.name.ilike(f"%{department}%")).all()]
        if dept_ids:
            query = query.filter(Scheme.department_id.in_(dept_ids))

    if beneficiary:
        query = query.filter(Scheme.target_beneficiaries.ilike(f"%{beneficiary}%"))

    if q:
        term = f"%{q.strip()}%"
        query = query.filter(
            Scheme.scheme_name.ilike(term)
            | Scheme.benefits_summary.ilike(term)
            | Scheme.description.ilike(term)
            | Scheme.target_beneficiaries.ilike(term)
        )

    total = query.count()
    items = (
        query.order_by(Scheme.jurisdiction_level, Scheme.scheme_name)
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )
    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "items": [serialize_scheme_summary(db, s) for s in items],
    }


@router.get("/schemes/compare")
def compare_schemes(
    ids: Annotated[list[UUID], Query(...)],
    db: Annotated[Session, Depends(get_db)],
):
    schemes = (
        db.query(Scheme)
        .options(joinedload(Scheme.eligibility_rule), joinedload(Scheme.required_documents))
        .filter(Scheme.id.in_(ids))
        .all()
    )
    return [get_scheme_detail(s.id, db) for s in schemes]


@router.get("/schemes/{scheme_id}", response_model=SchemeDetailOut)
def get_scheme_detail(scheme_id: UUID, db: Annotated[Session, Depends(get_db)]):
    scheme = (
        db.query(Scheme)
        .options(joinedload(Scheme.eligibility_rule))
        .filter(Scheme.id == scheme_id)
        .first()
    )
    if not scheme:
        raise HTTPException(status_code=404, detail="Scheme not found.")

    summary = serialize_scheme_summary(db, scheme)
    doc_rows = (
        db.query(SchemeDocument, Document)
        .join(Document, SchemeDocument.document_id == Document.id)
        .filter(SchemeDocument.scheme_id == scheme.id)
        .all()
    )
    docs_out = [
        SchemeDocumentOut(
            id=sd.id,
            document_name=doc.name,
            step_number=sd.step_number,
            is_mandatory=sd.is_mandatory,
            copy_requirement=sd.copy_requirement,
            where_to_obtain=sd.where_to_obtain or doc.default_issuing_authority,
            official_instructions=sd.official_instructions,
            official_source_url=sd.official_source_url,
            verification_status=sd.verification_status,
        )
        for sd, doc in doc_rows
    ]

    return SchemeDetailOut(
        **summary.model_dump(),
        description=scheme.description,
        target_beneficiaries=scheme.target_beneficiaries,
        application_procedure=scheme.application_procedure,
        where_to_apply=scheme.where_to_apply,
        post_submission_steps=scheme.post_submission_steps,
        status_tracking_guide=scheme.status_tracking_guide,
        launch_date=scheme.launch_date,
        application_deadline=scheme.application_deadline,
        last_updated_date=scheme.last_updated_date,
        eligibility_rule=scheme.eligibility_rule,
        required_documents=docs_out,
    )
