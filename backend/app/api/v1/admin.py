from datetime import date, datetime, timezone
import hashlib
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import require_admin
from app.models import (
    AdminAuditLog,
    Department,
    EligibilityRule,
    FamilyMember,
    FeedbackReport,
    GovernmentOffice,
    GrievanceTicket,
    ImportBatch,
    Ministry,
    OfficeVerificationRecord,
    OfficerDesignation,
    Recommendation,
    ScannedDocument,
    Scheme,
    SchemeApplicationStep,
    SchemeCategory,
    SchemeFreshnessLog,
    StateUT,
    UserAccount,
    UserApplicationJourney,
)
from app.schemas.api_schemas import AdminOfficeCreateIn, AdminSchemeCreateIn, AdminStepCreateIn
from app.services.importer import get_official_api_integration_status, import_schemes_payload

router = APIRouter(prefix="/admin", tags=["Admin Governance & Verification"])


def _log_audit(db: Session, actor_email: str, action: str, entity_type: str, entity_id: str, before: dict | None, after: dict | None):
    db.add(
        AdminAuditLog(
            actor_email=actor_email,
            action=action,
            entity_type=entity_type,
            entity_id=entity_id,
            before_state=before,
            after_state=after,
        )
    )


@router.get("/analytics")
def admin_analytics(
    admin: Annotated[UserAccount, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
):
    return {
        "total_users": db.query(func.count(UserAccount.id)).scalar() or 0,
        "total_schemes": db.query(func.count(Scheme.id)).scalar() or 0,
        "verified_schemes": db.query(func.count(Scheme.id)).filter(Scheme.verification_status == "VERIFIED").scalar() or 0,
        "pending_schemes": db.query(func.count(Scheme.id)).filter(Scheme.verification_status == "PENDING_VERIFICATION").scalar() or 0,
        "outdated_schemes": db.query(func.count(Scheme.id)).filter(Scheme.verification_status == "OUTDATED").scalar() or 0,
        "total_recommendations": db.query(func.count(Recommendation.id)).scalar() or 0,
        "total_journeys": db.query(func.count(UserApplicationJourney.id)).scalar() or 0,
        "verified_offices": db.query(func.count(GovernmentOffice.id)).filter(GovernmentOffice.verification_status == "VERIFIED").scalar() or 0,
        "open_feedback_reports": db.query(func.count(FeedbackReport.id)).filter(FeedbackReport.status == "OPEN").scalar() or 0,
    }


@router.get("/coverage-quality")
def coverage_and_quality(
    admin: Annotated[UserAccount, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
):
    states = db.query(StateUT).order_by(StateUT.name).all()
    missing_states = []
    coverage = []
    for st in states:
        cnt = db.query(func.count(Scheme.id)).filter(Scheme.state_ut_id == st.id, Scheme.verification_status == "VERIFIED").scalar() or 0
        coverage.append({"code": st.code, "name": st.name, "type": st.jurisdiction_type, "verified_state_schemes": cnt})
        if cnt == 0:
            missing_states.append(st.name)
    return {
        "total_jurisdictions": len(states),
        "states_without_state_specific_schemes": len(missing_states),
        "missing_state_names": missing_states,
        "coverage_matrix": coverage,
    }


@router.post("/schemes", status_code=201)
def create_scheme(
    payload: AdminSchemeCreateIn,
    admin: Annotated[UserAccount, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
):
    cat = db.query(SchemeCategory).filter(SchemeCategory.slug == payload.category_slug).first()
    ministry = None
    if payload.ministry_name:
        ministry = db.query(Ministry).filter(Ministry.name == payload.ministry_name).first()
        if not ministry:
            ministry = Ministry(name=payload.ministry_name, level="CENTRAL" if payload.jurisdiction_level == "CENTRAL" else "STATE")
            db.add(ministry)
            db.flush()

    dept = db.query(Department).filter(Department.name == payload.department_name).first()
    if not dept:
        dept = Department(ministry_id=ministry.id if ministry else None, state_ut_id=payload.state_ut_id, name=payload.department_name)
        db.add(dept)
        db.flush()

    slug = payload.scheme_name.lower().replace(" ", "-")[:150]
    if db.query(Scheme).filter(Scheme.slug == slug).first():
        slug = f"{slug}-{payload.scheme_code.lower()}"

    scheme = Scheme(
        scheme_code=payload.scheme_code,
        scheme_name=payload.scheme_name,
        slug=slug,
        jurisdiction_level=payload.jurisdiction_level,
        state_ut_id=payload.state_ut_id,
        ministry_id=ministry.id if ministry else None,
        department_id=dept.id,
        category_id=cat.id if cat else None,
        description=payload.description,
        target_beneficiaries=payload.target_beneficiaries,
        benefits_summary=payload.benefits_summary,
        application_mode=payload.application_mode,
        application_procedure=payload.application_procedure,
        where_to_apply=payload.where_to_apply,
        official_application_url=payload.official_application_url,
        official_source_url=payload.official_source_url,
        verification_status=payload.verification_status,
        last_verified_date=date.today() if payload.verification_status == "VERIFIED" else None,
        data_origin_note="ADMIN_VERIFIED_ENTRY",
        content_hash=hashlib.sha256((payload.scheme_name + payload.official_source_url).encode()).hexdigest()[:32],
    )
    db.add(scheme)
    db.flush()

    db.add(
        EligibilityRule(
            scheme_id=scheme.id,
            min_age=payload.min_age,
            max_age=payload.max_age,
            annual_income_limit=payload.annual_income_limit,
            gender_restriction=payload.gender_restriction or "ANY",
            education_requirement=payload.education_requirement,
            residence_type=payload.residence_type,
            eligibility_summary=payload.eligibility_summary,
        )
    )
    _log_audit(db, admin.email, "CREATE_SCHEME", "Scheme", str(scheme.id), None, {"scheme_name": scheme.scheme_name})
    db.commit()
    db.refresh(scheme)
    return {"id": scheme.id, "scheme_code": scheme.scheme_code, "verification_status": scheme.verification_status}


@router.put("/schemes/{scheme_id}")
def update_scheme(
    scheme_id: UUID,
    payload: AdminSchemeCreateIn,
    admin: Annotated[UserAccount, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
):
    scheme = db.query(Scheme).filter(Scheme.id == scheme_id).first()
    if not scheme:
        raise HTTPException(status_code=404, detail="Scheme not found.")
    before = {"scheme_name": scheme.scheme_name, "verification_status": scheme.verification_status}
    cat = db.query(SchemeCategory).filter(SchemeCategory.slug == payload.category_slug).first()
    scheme.scheme_name = payload.scheme_name
    scheme.jurisdiction_level = payload.jurisdiction_level
    scheme.state_ut_id = payload.state_ut_id
    if cat:
        scheme.category_id = cat.id
    scheme.description = payload.description
    scheme.target_beneficiaries = payload.target_beneficiaries
    scheme.benefits_summary = payload.benefits_summary
    scheme.application_mode = payload.application_mode
    scheme.application_procedure = payload.application_procedure
    scheme.where_to_apply = payload.where_to_apply
    scheme.official_application_url = payload.official_application_url
    scheme.official_source_url = payload.official_source_url
    scheme.verification_status = payload.verification_status
    scheme.version += 1

    rule = db.query(EligibilityRule).filter(EligibilityRule.scheme_id == scheme.id).first()
    if rule:
        rule.min_age = payload.min_age
        rule.max_age = payload.max_age
        rule.annual_income_limit = payload.annual_income_limit
        rule.gender_restriction = payload.gender_restriction or "ANY"
        rule.education_requirement = payload.education_requirement
        rule.residence_type = payload.residence_type
        rule.eligibility_summary = payload.eligibility_summary

    _log_audit(db, admin.email, "UPDATE_SCHEME", "Scheme", str(scheme.id), before, {"scheme_name": scheme.scheme_name, "verification_status": scheme.verification_status})
    db.commit()
    return {"id": scheme.id, "scheme_name": scheme.scheme_name, "version": scheme.version}


@router.post("/categories", status_code=201)
def create_category(
    name: str,
    slug: str,
    admin: Annotated[UserAccount, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
    description: str | None = None,
):
    if db.query(SchemeCategory).filter(SchemeCategory.slug == slug).first():
        raise HTTPException(status_code=400, detail="Category slug already exists.")
    cat = SchemeCategory(name=name.strip(), slug=slug.strip().lower(), description=description)
    db.add(cat)
    _log_audit(db, admin.email, "CREATE_CATEGORY", "SchemeCategory", slug, None, {"name": name})
    db.commit()
    db.refresh(cat)
    return cat


@router.patch("/users/{user_id}")
def update_user_account(
    user_id: UUID,
    admin: Annotated[UserAccount, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
    role: str | None = None,
    is_active: bool | None = None,
):
    target = db.query(UserAccount).filter(UserAccount.id == user_id).first()
    if not target:
        raise HTTPException(status_code=404, detail="User not found.")
    before = {"role": target.role, "is_active": target.is_active}
    if role and role in {"CITIZEN", "ADMIN", "VERIFIER"}:
        target.role = role
    if is_active is not None:
        target.is_active = is_active
    _log_audit(db, admin.email, "UPDATE_USER_ACCOUNT", "UserAccount", str(target.id), before, {"role": target.role, "is_active": target.is_active})
    db.commit()
    return {"id": target.id, "email": target.email, "role": target.role, "is_active": target.is_active}


@router.post("/schemes/{scheme_id}/verify")
def verify_scheme(
    scheme_id: UUID,
    admin: Annotated[UserAccount, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
    official_source_url: str | None = None,
):
    scheme = db.query(Scheme).filter(Scheme.id == scheme_id).first()
    if not scheme:
        raise HTTPException(status_code=404, detail="Scheme not found.")
    before = {"verification_status": scheme.verification_status}
    scheme.verification_status = "VERIFIED"
    scheme.last_verified_date = date.today()
    if official_source_url:
        scheme.official_source_url = official_source_url
    _log_audit(db, admin.email, "VERIFY_SCHEME", "Scheme", str(scheme.id), before, {"verification_status": "VERIFIED"})
    db.commit()
    return {"id": scheme.id, "verification_status": scheme.verification_status, "last_verified_date": scheme.last_verified_date}


@router.post("/schemes/{scheme_id}/outdated")
def mark_scheme_outdated(
    scheme_id: UUID,
    admin: Annotated[UserAccount, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
):
    scheme = db.query(Scheme).filter(Scheme.id == scheme_id).first()
    if not scheme:
        raise HTTPException(status_code=404, detail="Scheme not found.")
    before = {"verification_status": scheme.verification_status}
    scheme.verification_status = "OUTDATED"
    _log_audit(db, admin.email, "MARK_OUTDATED", "Scheme", str(scheme.id), before, {"verification_status": "OUTDATED"})
    db.commit()
    return {"id": scheme.id, "verification_status": scheme.verification_status}


@router.delete("/schemes/{scheme_id}")
def delete_scheme(
    scheme_id: UUID,
    admin: Annotated[UserAccount, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
):
    scheme = db.query(Scheme).filter(Scheme.id == scheme_id).first()
    if not scheme:
        raise HTTPException(status_code=404, detail="Scheme not found.")
    _log_audit(db, admin.email, "DELETE_SCHEME", "Scheme", str(scheme.id), {"scheme_name": scheme.scheme_name}, None)
    db.delete(scheme)
    db.commit()
    return {"deleted": True, "id": scheme_id}


@router.post("/schemes/{scheme_id}/steps", status_code=201)
def add_scheme_step(
    scheme_id: UUID,
    payload: AdminStepCreateIn,
    admin: Annotated[UserAccount, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
):
    scheme = db.query(Scheme).filter(Scheme.id == scheme_id).first()
    if not scheme:
        raise HTTPException(status_code=404, detail="Scheme not found.")

    officer_id = None
    if payload.officer_designation_title:
        off = db.query(OfficerDesignation).filter(OfficerDesignation.title == payload.officer_designation_title).first()
        if not off:
            off = OfficerDesignation(
                department_id=scheme.department_id,
                title=payload.officer_designation_title,
                jurisdiction_level=scheme.jurisdiction_level,
                verification_responsibility=f"Verified authority for Step {payload.step_number}",
                official_source_url=payload.official_source_url,
                verification_status="VERIFIED",
            )
            db.add(off)
            db.flush()
        officer_id = off.id

    step = SchemeApplicationStep(
        scheme_id=scheme.id,
        step_number=payload.step_number,
        title=payload.title,
        instructions=payload.instructions,
        required_documents_note=payload.required_documents_note,
        responsible_department_id=scheme.department_id,
        officer_designation_id=officer_id,
        office_type_hint=payload.office_type_hint,
        signature_required=payload.signature_required,
        signature_requirement_note=payload.signature_requirement_note,
        official_source_url=payload.official_source_url,
        verification_status="VERIFIED",
        last_verified_at=datetime.now(timezone.utc),
    )
    db.add(step)
    _log_audit(db, admin.email, "ADD_APPLICATION_STEP", "SchemeApplicationStep", str(scheme.id), None, {"step": payload.step_number, "title": payload.title})
    db.commit()
    db.refresh(step)
    return {"id": step.id, "step_number": step.step_number}


@router.post("/offices", status_code=201)
def create_office(
    payload: AdminOfficeCreateIn,
    admin: Annotated[UserAccount, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
):
    office = GovernmentOffice(**payload.model_dump(), verification_status="PENDING_VERIFICATION")
    db.add(office)
    db.flush()
    _log_audit(db, admin.email, "CREATE_OFFICE", "GovernmentOffice", str(office.id), None, {"name": office.name})
    db.commit()
    db.refresh(office)
    return {"id": office.id, "verification_status": office.verification_status}


@router.post("/offices/{office_id}/verify")
def verify_office(
    office_id: UUID,
    admin: Annotated[UserAccount, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
    verified_coordinates: bool = False,
    notes: str | None = None,
):
    office = db.query(GovernmentOffice).filter(GovernmentOffice.id == office_id).first()
    if not office:
        raise HTTPException(status_code=404, detail="Office not found.")
    before = {"verification_status": office.verification_status}
    office.verification_status = "VERIFIED"
    office.last_verified_at = datetime.now(timezone.utc)
    db.add(
        OfficeVerificationRecord(
            office_id=office.id,
            verified_by_email=admin.email,
            official_source_url=office.official_source_url,
            verified_coordinates=verified_coordinates,
            notes=notes,
            status="VERIFIED",
        )
    )
    _log_audit(db, admin.email, "VERIFY_OFFICE", "GovernmentOffice", str(office.id), before, {"verification_status": "VERIFIED"})
    db.commit()
    return {"id": office.id, "verification_status": "VERIFIED"}


@router.post("/import")
async def upload_scheme_dataset(
    admin: Annotated[UserAccount, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
    file: UploadFile = File(...),
    source_format: str = Form("CSV"),
):
    raw = await file.read()
    batch = import_schemes_payload(db, raw, file.filename or "upload", source_format, admin.email)
    _log_audit(db, admin.email, "BULK_IMPORT", "ImportBatch", str(batch.id), None, {"staged": batch.staged_rows, "duplicates": batch.duplicate_rows})
    db.commit()
    return batch


@router.get("/imports")
def list_import_batches(
    admin: Annotated[UserAccount, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
):
    return db.query(ImportBatch).order_by(ImportBatch.created_at.desc()).limit(30).all()


@router.get("/official-apis/status")
def official_api_status(admin: Annotated[UserAccount, Depends(require_admin)]):
    return get_official_api_integration_status()


@router.get("/users")
def list_users(
    admin: Annotated[UserAccount, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
):
    users = db.query(UserAccount).order_by(UserAccount.created_at.desc()).limit(100).all()
    return [{"id": u.id, "email": u.email, "full_name": u.full_name, "role": u.role, "is_active": u.is_active} for u in users]


@router.get("/audit-logs")
def list_audit_logs(
    admin: Annotated[UserAccount, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
):
    return db.query(AdminAuditLog).order_by(AdminAuditLog.created_at.desc()).limit(100).all()


@router.get("/schemes-all")
def admin_list_all_schemes(
    admin: Annotated[UserAccount, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
):
    return db.query(Scheme).order_by(Scheme.last_updated_date.desc()).all()


@router.post("/schemes/{scheme_id}/verify-freshness")
def verify_scheme_freshness(
    scheme_id: UUID,
    admin: Annotated[UserAccount, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
    freshness_status: str = "FRESH",
    notes: str = "Verified against official government portal.",
):
    scheme = db.query(Scheme).filter(Scheme.id == scheme_id).first()
    if not scheme:
        raise HTTPException(status_code=404, detail="Scheme not found.")
    today = date.today()
    scheme.last_verified_date = today
    if freshness_status == "OUTDATED":
        scheme.verification_status = "OUTDATED"
    log = SchemeFreshnessLog(
        scheme_id=scheme.id,
        checked_by_email=admin.email,
        source_url=scheme.official_source_url,
        http_status=200,
        freshness_status=freshness_status,
        notes=notes,
    )
    db.add(log)
    _log_audit(db, admin.email, "VERIFY_SOURCE_FRESHNESS", "Scheme", str(scheme.id), None, {"freshness_status": freshness_status, "date": today.isoformat()})
    db.commit()
    return {"scheme_id": scheme.id, "last_verified_date": today, "freshness_status": freshness_status}


@router.get("/analytics/detailed")
def admin_detailed_analytics(
    admin: Annotated[UserAccount, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
):
    return {
        "total_users": db.query(func.count(UserAccount.id)).scalar() or 0,
        "total_schemes": db.query(func.count(Scheme.id)).scalar() or 0,
        "verified_schemes": db.query(func.count(Scheme.id)).filter(Scheme.verification_status == "VERIFIED").scalar() or 0,
        "family_profiles_count": db.query(func.count(FamilyMember.id)).scalar() or 0,
        "scanned_docs_count": db.query(func.count(ScannedDocument.id)).scalar() or 0,
        "open_grievances": db.query(func.count(GrievanceTicket.id)).filter(GrievanceTicket.status != "RESOLVED").scalar() or 0,
        "freshness_checks_count": db.query(func.count(SchemeFreshnessLog.id)).scalar() or 0,
        "recent_freshness_logs": db.query(SchemeFreshnessLog).order_by(SchemeFreshnessLog.checked_at.desc()).limit(15).all(),
    }
