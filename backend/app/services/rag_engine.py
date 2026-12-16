"""Verified-source Grounded RAG Welfare Assistant Engine for GovAssist AI 2.0.

Strictly retrieves from verified PostgreSQL records (Central + user's selected State/UT),
indexes scheme rules, documents, steps, officer designations, and official sources,
computes personalized eligibility explanations, conservative benefits estimates, and
document readiness analysis, attaches source URLs and verification dates, supports
multilingual voice interaction, and explicitly refuses hallucination on unverified facts.
"""

import re
from typing import Any
from uuid import UUID

from sqlalchemy.orm import Session

from app.core.i18n import t
from app.models import (
    Document,
    GovernmentOffice,
    OfficerDesignation,
    OfficialSource,
    OpportunityListing,
    ScannedDocument,
    Scheme,
    SchemeApplicationStep,
    SchemeDocument,
    UserApplicationJourney,
    UserDocumentReadiness,
    UserProfile,
)
from app.services.benefits_estimator import _extract_conservative_inr
from app.services.recommender import evaluate_scheme_for_profile

_TOKEN_RE = re.compile(r"[a-zA-Z0-9\u0900-\u0DFF]+")
_STOPWORDS = {
    "about", "all", "and", "apply", "are", "can", "details", "does", "exact", "for", "free", "from",
    "get", "government", "grant", "help", "how", "india", "indian", "info", "information",
    "is", "me", "more", "my", "need", "new", "of", "on", "online", "or", "pm", "portal",
    "required", "scheme", "schemes", "should", "tell", "the", "this", "to", "what", "when",
    "where", "which", "who", "with", "yojana",
}

VOICE_LOCALE_MAP: dict[str, str] = {
    "en": "en-IN",
    "hi": "hi-IN",
    "te": "te-IN",
    "ta": "ta-IN",
    "kn": "kn-IN",
    "ml": "ml-IN",
    "mr": "mr-IN",
    "gu": "gu-IN",
    "bn": "bn-IN",
    "pa": "pa-IN",
    "or": "or-IN",
    "as": "as-IN",
    "ur": "ur-IN",
    "ne": "ne-IN",
    "kok": "kok-IN",
    "mai": "mai-IN",
    "sd": "sd-IN",
    "ks": "ks-IN",
    "doi": "doi-IN",
    "mni": "mni-IN",
    "brx": "brx-IN",
    "sat": "sat-IN",
    "sa": "sa-IN",
}

_LANG_LABELS: dict[str, dict[str, str]] = {
    "en": {
        "header": "Verified Government Scheme Guidance:",
        "apply": "How to Apply",
        "docs": "Required Documents",
        "eligibility": "Your Eligibility",
        "benefits": "Estimated Benefit",
        "readiness": "Document Readiness",
        "deadline_missing": "Deadline note: Official confirmation required on the concerned portal before submission.",
        "contact_missing": "Contact/Helpline note: Official confirmation required with the concerned department office.",
        "no_match": "No verified scheme record in your active jurisdiction matched that query.",
    },
    "te": {
        "header": "ధృవీకరించబడిన ప్రభుత్వ పథకం మార్గదర్శకత్వం:",
        "apply": "దరఖాస్తు విధానం",
        "docs": "అవసరమైన పత్రాలు",
        "eligibility": "మీ అర్హత స్థితి",
        "benefits": "అంచనా ప్రయోజనం",
        "readiness": "పత్రాల సిద్ధత",
        "deadline_missing": "గడువు గమనిక: దరఖాస్తు చేసే ముందు సంబంధిత పోర్టల్‌లో అధికారిక నిర్ధారణ అవసరం.",
        "contact_missing": "సంప్రదింపు గమనిక: సంబంధిత ప్రభుత్వ శాఖ కార్యాలయంలో అధికారిక నిర్ధారణ అవసరం.",
        "no_match": "మీ ఎంచుకున్న రాష్ట్రం/కేంద్రపాలిత ప్రాంతంలో ఆ ప్రశ్నకు సరిపోయే ధృవీకరించబడిన పథకం కనుగొనబడలేదు.",
    },
    "hi": {
        "header": "सत्यापित सरकारी योजना मार्गदर्शन:",
        "apply": "आवेदन प्रक्रिया",
        "docs": "आवश्यक दस्तावेज़",
        "eligibility": "आपकी पात्रता",
        "benefits": "अनुमानित लाभ",
        "readiness": "दस्तावेज़ तैयारी",
        "deadline_missing": "अंतिम तिथि सूचना: आवेदन से पहले संबंधित पोर्टल पर आधिकारिक पुष्टि आवश्यक है।",
        "contact_missing": "संपर्क सूचना: संबंधित सरकारी विभाग से आधिकारिक पुष्टि आवश्यक है।",
        "no_match": "आपके चयनित राज्य/केंद्र शासित प्रदेश में इस प्रश्न से मेल खाने वाली कोई सत्यापित योजना नहीं मिली।",
    },
    "ta": {
        "header": "சரிபார்க்கப்பட்ட அரசு திட்ட வழிகாட்டுதல்:",
        "apply": "விண்ணப்பிக்கும் முறை",
        "docs": "தேவையான ஆவணங்கள்",
        "eligibility": "உங்கள் தகுதி நிலை",
        "benefits": "மதிப்பிடப்பட்ட நன்மை",
        "readiness": "ஆவணத் தயார்நிலை",
        "deadline_missing": "கடைசி தேதி குறிப்பு: விண்ணப்பிப்பதற்கு முன் தொடர்புடைய இணையதளத்தில் அதிகாரப்பூர்வ உறுதிப்படுத்தல் தேவை.",
        "contact_missing": "தொடர்பு குறிப்பு: சம்பந்தப்பட்ட அரசு துறையில் அதிகாரப்பூர்வ உறுதிப்படுத்தல் தேவை.",
        "no_match": "உங்கள் மாநிலம்/யூனியன் பிரதேசத்தில் இந்தக் கேள்விக்குப் பொருந்தும் சரிபார்க்கப்பட்ட திட்டம் இல்லை.",
    },
}


def _l(lang: str, key: str) -> str:
    return _LANG_LABELS.get(lang, _LANG_LABELS["en"]).get(key, _LANG_LABELS["en"][key])


def get_voice_locale(lang: str) -> str:
    return VOICE_LOCALE_MAP.get(lang, "en-IN")


def _tokenize(text: str) -> set[str]:
    return {tok.lower() for tok in _TOKEN_RE.findall(text or "") if len(tok) >= 2}


def _doc_type_matches_document(scanned_doc_type: str, doc_name: str, doc_code: str | None) -> bool:
    s = scanned_doc_type.upper()
    target = f"{doc_name} {doc_code or ''}".upper()
    keyword_pairs = [
        ("INCOME", "INCOME"),
        ("CASTE", "CASTE"),
        ("RATION", "RATION"),
        ("BPL", "BPL"),
        ("BONAFIDE", "BONAFIDE"),
        ("STUDENT", "EDUCATION"),
        ("STUDENT", "MARKSHEET"),
        ("DISABILITY", "DISABILITY"),
        ("UDID", "DISABILITY"),
        ("LAND", "LAND"),
        ("FARMER", "LAND"),
    ]
    for s_key, d_key in keyword_pairs:
        if s_key in s and d_key in target:
            return True
    return False


def analyze_document_readiness(
    db: Session,
    scheme: Scheme,
    user_id: UUID | None = None,
) -> dict[str, Any]:
    """Compare scheme document requirements against user checklist & consented OCR scans."""
    reqs = (
        db.query(SchemeDocument, Document)
        .join(Document, SchemeDocument.document_id == Document.id)
        .filter(SchemeDocument.scheme_id == scheme.id)
        .all()
    )
    if not reqs:
        return {
            "scheme_id": str(scheme.id),
            "total_required": 0,
            "mandatory_total": 0,
            "mandatory_ready": 0,
            "readiness_percent": 0,
            "ready_documents": [],
            "missing_mandatory_documents": [],
            "optional_documents": [],
            "missing_information": "Official confirmation required.",
        }

    checklist_ready_ids: set[UUID] = set()
    scanned_types: list[str] = []
    if user_id is not None:
        journey = (
            db.query(UserApplicationJourney)
            .filter(UserApplicationJourney.user_id == user_id, UserApplicationJourney.scheme_id == scheme.id)
            .first()
        )
        if journey:
            rows = (
                db.query(UserDocumentReadiness)
                .filter(UserDocumentReadiness.journey_id == journey.id, UserDocumentReadiness.is_ready.is_(True))
                .all()
            )
            checklist_ready_ids = {r.scheme_document_id for r in rows}

        scanned_rows = (
            db.query(ScannedDocument)
            .filter(ScannedDocument.user_id == user_id, ScannedDocument.consent_granted.is_(True))
            .all()
        )
        scanned_types = [sr.doc_type for sr in scanned_rows]

    ready_docs: list[str] = []
    missing_mandatory: list[str] = []
    optional_docs: list[str] = []
    mandatory_total = 0
    mandatory_ready = 0

    for sd, doc in reqs:
        is_ready = sd.id in checklist_ready_ids or any(
            _doc_type_matches_document(st, doc.name, getattr(doc, "code", None)) for st in scanned_types
        )
        if sd.is_mandatory:
            mandatory_total += 1
            if is_ready:
                mandatory_ready += 1
                ready_docs.append(doc.name)
            else:
                missing_mandatory.append(doc.name)
        else:
            optional_docs.append(doc.name)
            if is_ready:
                ready_docs.append(doc.name)

    denom = mandatory_total if mandatory_total > 0 else len(reqs)
    numer = mandatory_ready if mandatory_total > 0 else len(ready_docs)
    readiness_pct = int(round((numer / denom) * 100)) if denom > 0 else 0

    return {
        "scheme_id": str(scheme.id),
        "total_required": len(reqs),
        "mandatory_total": mandatory_total,
        "mandatory_ready": mandatory_ready,
        "readiness_percent": readiness_pct,
        "ready_documents": ready_docs,
        "missing_mandatory_documents": missing_mandatory,
        "optional_documents": optional_docs,
        "missing_information": None,
    }


def retrieve_verified_chunks(
    db: Session,
    query: str,
    state_ut_id: UUID | None = None,
    limit: int = 4,
) -> list[dict[str, Any]]:
    """Rank verified schemes, documents, steps, officers, and opportunities strictly within jurisdiction."""
    raw_tokens = _tokenize(query)
    q_tokens = raw_tokens - _STOPWORDS
    if raw_tokens and not q_tokens:
        return []
    schemes_q = db.query(Scheme).filter(Scheme.verification_status == "VERIFIED")
    if state_ut_id:
        schemes_q = schemes_q.filter(
            (Scheme.jurisdiction_level == "CENTRAL") | (Scheme.state_ut_id == state_ut_id)
        )
    else:
        schemes_q = schemes_q.filter(Scheme.jurisdiction_level == "CENTRAL")

    scored: list[tuple[float, dict[str, Any]]] = []
    for s in schemes_q.all():
        doc_names = [
            row[0]
            for row in db.query(Document.name)
            .join(SchemeDocument, SchemeDocument.document_id == Document.id)
            .filter(SchemeDocument.scheme_id == s.id)
            .all()
        ]
        steps = (
            db.query(SchemeApplicationStep)
            .filter(SchemeApplicationStep.scheme_id == s.id, SchemeApplicationStep.verification_status == "VERIFIED")
            .all()
        )
        officer_titles: list[str] = []
        for st in steps:
            if st.officer_designation_id:
                off = db.query(OfficerDesignation).filter(OfficerDesignation.id == st.officer_designation_id).first()
                if off:
                    officer_titles.append(f"{off.title} {off.verification_responsibility}")
        sources = db.query(OfficialSource).filter(OfficialSource.scheme_id == s.id).all()
        source_text = " ".join(f"{src.source_name} {src.source_url}" for src in sources)
        step_text = " ".join(f"{st.title} {st.instructions}" for st in steps)

        corpus = (
            f"{s.scheme_name} {s.scheme_code} {s.benefits_summary} {s.description} "
            f"{s.target_beneficiaries} {s.application_procedure} {' '.join(doc_names)} "
            f"{step_text} {' '.join(officer_titles)} {source_text}"
        )
        c_tokens = _tokenize(corpus)
        overlap = len(q_tokens & c_tokens)
        name_boost = sum(2.5 for qt in q_tokens if qt in s.scheme_name.lower() or qt in s.scheme_code.lower())
        score = overlap + name_boost
        if (overlap > 0 or name_boost > 0) or not q_tokens:
            scored.append(
                (
                    score,
                    {
                        "kind": "SCHEME",
                        "id": str(s.id),
                        "title": s.scheme_name,
                        "jurisdiction_level": s.jurisdiction_level,
                        "benefits": s.benefits_summary,
                        "procedure": s.application_procedure,
                        "where_to_apply": s.where_to_apply or s.official_application_url or "Official confirmation required.",
                        "official_source_url": s.official_source_url,
                        "official_application_url": s.official_application_url,
                        "last_verified_date": s.last_verified_date.isoformat() if s.last_verified_date else "Official confirmation required.",
                        "doc_names": doc_names,
                        "verified_steps_count": len(steps),
                        "officer_titles": list(dict.fromkeys(officer_titles)),
                        "scheme_obj": s,
                    },
                )
            )

    opps_q = db.query(OpportunityListing).filter(OpportunityListing.verification_status == "VERIFIED")
    if state_ut_id:
        opps_q = opps_q.filter(
            (OpportunityListing.jurisdiction_level == "CENTRAL") | (OpportunityListing.state_ut_id == state_ut_id)
        )
    else:
        opps_q = opps_q.filter(OpportunityListing.jurisdiction_level == "CENTRAL")

    for op in opps_q.all():
        corpus = f"{op.title} {op.opportunity_type} {op.provider_name} {op.stipend_or_grant}"
        overlap = len(q_tokens & _tokenize(corpus))
        if overlap > 0:
            scored.append(
                (
                    float(overlap) + 0.5,
                    {
                        "kind": "OPPORTUNITY",
                        "id": str(op.id),
                        "title": op.title,
                        "jurisdiction_level": op.jurisdiction_level,
                        "benefits": op.stipend_or_grant,
                        "procedure": f"Apply through official portal ({op.official_portal_url}).",
                        "where_to_apply": op.official_portal_url,
                        "official_source_url": op.official_source_url,
                        "official_application_url": op.official_portal_url,
                        "last_verified_date": op.last_verified_date.isoformat() if op.last_verified_date else "Official confirmation required.",
                        "doc_names": [],
                        "verified_steps_count": 1,
                        "officer_titles": [],
                    },
                )
            )

    scored.sort(key=lambda pair: pair[0], reverse=True)
    return [item for _, item in scored[:limit]]


def answer_welfare_rag(
    db: Session,
    question: str,
    profile: UserProfile | None,
    lang: str = "en",
) -> dict[str, Any]:
    """Answer open-ended citizen welfare questions strictly grounded in verified DB sources."""
    state_id = profile.state_ut_id if profile else None
    user_id = profile.user_id if profile else None
    voice_locale = get_voice_locale(lang)
    chunks = retrieve_verified_chunks(db, question, state_ut_id=state_id, limit=4)

    if not chunks:
        no_match_answer = (
            f"{t(lang, 'disclaimer')} {_l(lang, 'no_match')} "
            f"{t(lang, 'official_confirmation_required')} {t(lang, 'assistant_missing')} "
            "(https://www.myscheme.gov.in/)"
        )
        return {
            "answer": no_match_answer,
            "citations": [
                {
                    "title": "myScheme Official Portal",
                    "scheme_name": "myScheme Official Portal",
                    "url": "https://www.myscheme.gov.in/",
                    "official_source_url": "https://www.myscheme.gov.in/",
                    "last_verified_date": "Official confirmation required.",
                }
            ],
            "grounded_in_verified_data": False,
            "missing_information_fallback": True,
            "matched_records": [],
            "eligibility_summary": None,
            "benefits_estimate": None,
            "document_readiness": None,
            "language": lang,
            "voice_locale": voice_locale,
            "tts_speech_text": no_match_answer,
        }

    citations = []
    answer_segments = [_l(lang, "header")]
    missing_fallback = False

    for chunk in chunks:
        source_url = chunk["official_source_url"] or "https://www.myscheme.gov.in/"
        citations.append(
            {
                "scheme_id": chunk["id"],
                "title": chunk["title"],
                "scheme_name": chunk["title"],
                "jurisdiction_level": chunk["jurisdiction_level"],
                "url": source_url,
                "official_source_url": source_url,
                "application_url": chunk["official_application_url"],
                "last_verified_date": chunk["last_verified_date"],
            }
        )
        line = f"• {chunk['title']} ({chunk['jurisdiction_level']}): {chunk['benefits']} | {_l(lang, 'apply')}: {chunk['where_to_apply']}."
        if chunk["doc_names"]:
            line += f" {_l(lang, 'docs')}: " + ", ".join(chunk["doc_names"][:4]) + "."
        if chunk.get("scheme_obj") is not None and chunk["verified_steps_count"] == 0:
            missing_fallback = True
        answer_segments.append(line)

    # Personalized intelligence brief for top verified scheme match
    eligibility_summary = None
    benefits_estimate = None
    document_readiness = None
    top_scheme: Scheme | None = chunks[0].get("scheme_obj")

    if top_scheme is not None:
        ev = evaluate_scheme_for_profile(top_scheme, profile)
        status_key = {
            "LIKELY_ELIGIBLE": "likely_eligible",
            "MORE_INFO_REQUIRED": "more_info_required",
            "NOT_ELIGIBLE": "not_eligible",
        }.get(ev.eligibility_status, "more_info_required")
        eligibility_summary = {
            "scheme_id": str(top_scheme.id),
            "scheme_name": top_scheme.scheme_name,
            "eligibility_status": ev.eligibility_status,
            "localized_status": t(lang, status_key),
            "match_score": ev.match_score,
            "explanation_reasons": ev.explanation_reasons,
            "missing_fields": ev.missing_fields,
            "failed_criteria": ev.failed_criteria,
        }
        est_val, est_kind = _extract_conservative_inr(top_scheme.benefits_summary)
        benefits_estimate = {
            "scheme_id": str(top_scheme.id),
            "estimated_inr": est_val,
            "estimate_classification": est_kind,
            "benefits_summary": top_scheme.benefits_summary,
        }
        document_readiness = analyze_document_readiness(db, top_scheme, user_id=user_id)

        answer_segments.append(
            f"{_l(lang, 'eligibility')}: {t(lang, status_key)} ({ev.match_score}%)"
            + (f" — Missing fields: {', '.join(ev.missing_fields)}." if ev.missing_fields else ".")
        )
        if document_readiness["total_required"] > 0:
            answer_segments.append(
                f"{_l(lang, 'readiness')}: {document_readiness['readiness_percent']}% "
                f"({document_readiness['mandatory_ready']}/{document_readiness['mandatory_total']} mandatory ready)."
            )
        else:
            missing_fallback = True

    q_lower = question.lower()
    if ("deadline" in q_lower or "last date" in q_lower) and (top_scheme is None or top_scheme.application_deadline is None):
        answer_segments.append(_l(lang, "deadline_missing"))
        missing_fallback = True
    if any(k in q_lower for k in ("phone", "helpline", "toll free", "email", "contact number", "officer name")):
        answer_segments.append(_l(lang, "contact_missing"))
        missing_fallback = True

    office_count = db.query(GovernmentOffice).filter(GovernmentOffice.verification_status == "VERIFIED").count()
    answer_segments.append(
        f"({t(lang, 'disclaimer')} Grounded in {len(citations)} verified source records and {office_count} verified office facilitation types.)"
    )
    full_answer = "\n".join(answer_segments)
    tts_text = full_answer.replace("•", "").replace("\n", " ")[:700]

    return {
        "answer": full_answer,
        "citations": citations,
        "grounded_in_verified_data": True,
        "missing_information_fallback": missing_fallback,
        "matched_records": [
            {"id": c["id"], "kind": c["kind"], "title": c["title"], "last_verified_date": c["last_verified_date"]}
            for c in chunks
        ],
        "eligibility_summary": eligibility_summary,
        "benefits_estimate": benefits_estimate,
        "document_readiness": document_readiness,
        "language": lang,
        "voice_locale": voice_locale,
        "tts_speech_text": tts_text,
    }
