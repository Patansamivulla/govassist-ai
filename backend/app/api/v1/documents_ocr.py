from datetime import datetime, timedelta, timezone
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user, log_privacy_event
from app.models import ScannedDocument, UserAccount
from app.services.ocr_service import parse_document_text_with_consent

router = APIRouter(prefix="/documents", tags=["Consent-Based OCR Document Scanner"])


class OcrScanRequestIn(BaseModel):
    doc_type: Literal[
        "INCOME_CERTIFICATE",
        "CASTE_CERTIFICATE",
        "CASTE_CATEGORY_CERTIFICATE",
        "BONAFIDE_STUDENT",
        "STUDENT_BONAFIDE_ID",
        "DISABILITY_CERTIFICATE",
        "DISABILITY_UDID_CERTIFICATE",
        "RATION_CARD",
        "RATION_BPL_CARD",
        "LAND_RECORD",
        "FARMER_LAND_RECORD",
        "OTHER",
    ]
    file_name: str = Field(min_length=1, max_length=180)
    raw_ocr_text: str = Field(min_length=3, max_length=12000)
    consent_granted: bool


@router.post("/ocr-scan", status_code=201)
def scan_document_ocr(
    payload: OcrScanRequestIn,
    user: Annotated[UserAccount, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
):
    if not payload.consent_granted:
        raise HTTPException(
            status_code=400,
            detail="Explicit citizen consent (consent_granted=true) is required before OCR parsing.",
        )

    parsed = parse_document_text_with_consent(payload.doc_type, payload.raw_ocr_text)
    now = datetime.now(timezone.utc)
    doc = ScannedDocument(
        user_id=user.id,
        doc_type=payload.doc_type,
        file_name=payload.file_name,
        consent_granted=True,
        consent_timestamp=now,
        extracted_fields=parsed["extracted_fields"],
        redacted_summary=parsed["redacted_summary"],
        verification_status="CLIENT_PARSED",
        retention_expires_at=now + timedelta(days=90),
    )
    db.add(doc)
    log_privacy_event(
        db,
        user_id=user.id,
        actor_email=user.email,
        action="OCR_DOCUMENT_SCANNED",
        resource_type="ScannedDocument",
        details={"doc_type": payload.doc_type, "redacted": parsed["extracted_fields"].get("redacted_sensitive_patterns")},
    )
    db.commit()
    db.refresh(doc)
    return {
        "id": doc.id,
        "doc_type": doc.doc_type,
        "file_name": doc.file_name,
        "extracted_fields": doc.extracted_fields,
        "extracted_summary": doc.extracted_fields,
        "suggested_profile_updates": parsed["suggested_profile_updates"],
        "redacted_summary": doc.redacted_summary,
        "sanitized_preview": parsed["sanitized_preview"],
        "redacted_preview": parsed["sanitized_preview"],
        "pii_redacted_count": parsed["pii_redacted_count"],
        "consent_granted": True,
        "verification_status": doc.verification_status,
        "retention_expires_at": doc.retention_expires_at,
        "created_at": doc.created_at,
    }


@router.get("")
def list_scanned_documents(
    user: Annotated[UserAccount, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
):
    return (
        db.query(ScannedDocument)
        .filter(ScannedDocument.user_id == user.id)
        .order_by(ScannedDocument.created_at.desc())
        .all()
    )


@router.delete("/{doc_id}")
def delete_scanned_document(
    doc_id: UUID,
    user: Annotated[UserAccount, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
):
    doc = db.query(ScannedDocument).filter(ScannedDocument.id == doc_id, ScannedDocument.user_id == user.id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")
    db.delete(doc)
    log_privacy_event(
        db,
        user_id=user.id,
        actor_email=user.email,
        action="OCR_DOCUMENT_DELETED",
        resource_type="ScannedDocument",
        resource_id=str(doc_id),
    )
    db.commit()
    return {"deleted": True, "id": doc_id}
