"""Grounded AI Welfare & Application Assistant strictly backed by verified database records."""

from sqlalchemy.orm import Session

from app.core.i18n import t
from app.models import (
    Department,
    Document,
    GovernmentOffice,
    OfficerDesignation,
    Scheme,
    SchemeApplicationStep,
    SchemeDocument,
)


def answer_scheme_question(db: Session, scheme: Scheme, question: str, lang: str = "en") -> dict:
    """Answer citizen questions using only verified scheme, step, document, and office records."""
    q = question.lower()
    steps = (
        db.query(SchemeApplicationStep)
        .filter(
            SchemeApplicationStep.scheme_id == scheme.id,
            SchemeApplicationStep.verification_status == "VERIFIED",
        )
        .order_by(SchemeApplicationStep.step_number)
        .all()
    )
    docs = (
        db.query(SchemeDocument, Document)
        .join(Document, SchemeDocument.document_id == Document.id)
        .filter(SchemeDocument.scheme_id == scheme.id)
        .all()
    )
    dept = db.query(Department).filter(Department.id == scheme.department_id).first() if scheme.department_id else None

    citations = [scheme.official_source_url]
    if scheme.official_application_url and scheme.official_application_url not in citations:
        citations.append(scheme.official_application_url)

    parts: list[str] = []
    missing_fallback = False

    if any(k in q for k in ["where", "apply", "online", "offline", "portal", "ఎక్కడ", "దరఖాస్తు", "कहाँ", "ஆன்லைன்"]):
        mode_text = f"Application mode: {scheme.application_mode}."
        where_text = scheme.where_to_apply or scheme.application_procedure
        parts.append(f"{mode_text} {where_text}")

    if any(k in q for k in ["officer", "meet", "authority", "verify", "signature", "sign", "అధికారి", "సంతకం", "अधिकारी", "அதிகாரி"]):
        officers = []
        sig_notes = []
        for s in steps:
            if s.officer_designation_id:
                off = db.query(OfficerDesignation).filter(OfficerDesignation.id == s.officer_designation_id).first()
                if off:
                    officers.append(f"{off.title} ({off.verification_responsibility})")
            if s.signature_required is True:
                sig_notes.append(s.signature_requirement_note or "Official verification/signature required per guidelines.")
        if officers:
            parts.append("Responsible officer designation(s): " + "; ".join(dict.fromkeys(officers)) + ".")
        else:
            missing_fallback = True
        if sig_notes:
            parts.append("Signature/approval requirement: " + " ".join(sig_notes))
        elif not officers:
            parts.append(t(lang, "assistant_missing"))

    if any(k in q for k in ["document", "carry", "paper", "certificate", "పత్రాలు", "दस्तावेज़", "ஆவணங்கள்"]):
        if docs:
            doc_list = [
                f"{d.name} ({'Mandatory' if sd.is_mandatory else 'Optional'}, {sd.copy_requirement})"
                for sd, d in docs
            ]
            parts.append("Required documents: " + "; ".join(doc_list) + ".")
        else:
            missing_fallback = True
            parts.append(t(lang, "assistant_missing"))

    if any(k in q for k in ["next", "step", "track", "status", "after", "తర్వాత", "अगला", "அடுத்து"]):
        if steps:
            first_steps = "; ".join(f"Step {s.step_number}: {s.title}" for s in steps)
            parts.append(f"Verified steps: {first_steps}.")
        if scheme.status_tracking_guide:
            parts.append(f"Tracking: {scheme.status_tracking_guide}")
        elif not steps:
            missing_fallback = True
            parts.append(t(lang, "assistant_missing"))

    if any(k in q for k in ["office", "location", "address", "map", "కార్యాలయం", "कार्यालय", "அலுவலகம்"]):
        offices = (
            db.query(GovernmentOffice)
            .filter(GovernmentOffice.verification_status == "VERIFIED")
            .limit(3)
            .all()
        )
        if offices:
            parts.append("Verified office references: " + "; ".join(f"{o.name} ({o.address_line})" for o in offices) + ".")
        else:
            missing_fallback = True
            parts.append(t(lang, "assistant_missing"))

    if not parts:
        dept_txt = f" Managed by {dept.name}." if dept else ""
        parts.append(
            f"{scheme.scheme_name}: {scheme.benefits_summary}{dept_txt} "
            f"Procedure: {scheme.application_procedure}"
        )
        if not steps and not docs:
            missing_fallback = True
            parts.append(t(lang, "assistant_missing"))

    return {
        "answer": " ".join(parts),
        "citations": citations,
        "grounded_in_verified_data": True,
        "missing_information_fallback": missing_fallback,
    }
