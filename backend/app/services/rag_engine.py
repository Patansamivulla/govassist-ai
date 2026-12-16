"""Verified-source Grounded RAG Welfare Assistant Engine for GovAssist AI 2.0.

Strictly retrieves from verified PostgreSQL records (Central + user's selected State/UT),
attaches source URLs and verification dates, and never invents deadlines, officer names,
or approval promises.
"""

import re
from typing import Any
from uuid import UUID

from sqlalchemy.orm import Session

from app.core.i18n import t
from app.models import (
    Document,
    GovernmentOffice,
    OpportunityListing,
    Scheme,
    SchemeApplicationStep,
    SchemeDocument,
    UserProfile,
)

_TOKEN_RE = re.compile(r"[a-zA-Z0-9\u0900-\u0DFF]+")


def _tokenize(text: str) -> set[str]:
    return {tok.lower() for tok in _TOKEN_RE.findall(text or "") if len(tok) >= 2}


def retrieve_verified_chunks(
    db: Session,
    query: str,
    state_ut_id: UUID | None = None,
    limit: int = 4,
) -> list[dict[str, Any]]:
    """Rank verified schemes and opportunities against the user's query with strict state isolation."""
    q_tokens = _tokenize(query)
    schemes_q = db.query(Scheme).filter(Scheme.verification_status == "VERIFIED")
    if state_ut_id:
        schemes_q = schemes_q.filter(
            (Scheme.jurisdiction_level == "CENTRAL") | (Scheme.state_ut_id == state_ut_id)
        )
    else:
        schemes_q = schemes_q.filter(Scheme.jurisdiction_level == "CENTRAL")

    scored: list[tuple[float, dict[str, Any]]] = []
    for s in schemes_q.all():
        corpus = f"{s.scheme_name} {s.scheme_code} {s.benefits_summary} {s.description} {s.target_beneficiaries} {s.application_procedure}"
        c_tokens = _tokenize(corpus)
        overlap = len(q_tokens & c_tokens)
        name_boost = sum(2.5 for qt in q_tokens if qt in s.scheme_name.lower())
        score = overlap + name_boost
        if score > 0 or not q_tokens:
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
                        "scheme_obj": s,
                    },
                )
            )

    opps_q = db.query(OpportunityListing).filter(OpportunityListing.verification_status == "VERIFIED")
    if state_ut_id:
        opps_q = opps_q.filter(
            (OpportunityListing.jurisdiction_level == "CENTRAL") | (OpportunityListing.state_ut_id == state_ut_id)
        )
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
    chunks = retrieve_verified_chunks(db, question, state_ut_id=state_id, limit=4)

    if not chunks:
        return {
            "answer": (
                f"{t(lang, 'disclaimer')} No verified scheme record in your active jurisdiction matched that query. "
                "Official confirmation required — please verify directly on https://www.myscheme.gov.in/ or with your concerned government department."
            ),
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
        }

    citations = []
    answer_segments = []
    missing_fallback = False

    for chunk in chunks:
        citations.append(
            {
                "scheme_id": chunk["id"],
                "title": chunk["title"],
                "scheme_name": chunk["title"],
                "jurisdiction_level": chunk["jurisdiction_level"],
                "url": chunk["official_source_url"],
                "official_source_url": chunk["official_source_url"],
                "application_url": chunk["official_application_url"],
                "last_verified_date": chunk["last_verified_date"],
            }
        )
        line = f"• {chunk['title']} ({chunk['jurisdiction_level']}): {chunk['benefits']} How to apply: {chunk['where_to_apply']}."
        if chunk.get("scheme_obj") is not None:
            scheme_obj: Scheme = chunk["scheme_obj"]
            docs = (
                db.query(Document.name)
                .join(SchemeDocument, SchemeDocument.document_id == Document.id)
                .filter(SchemeDocument.scheme_id == scheme_obj.id)
                .all()
            )
            if docs:
                line += " Documents: " + ", ".join(d[0] for d in docs[:4]) + "."
            steps = (
                db.query(SchemeApplicationStep)
                .filter(SchemeApplicationStep.scheme_id == scheme_obj.id, SchemeApplicationStep.verification_status == "VERIFIED")
                .count()
            )
            if steps == 0:
                missing_fallback = True
        answer_segments.append(line)

    if "deadline" in question.lower() or "last date" in question.lower():
        answer_segments.append("Deadline note: Official confirmation required on the concerned portal before submission.")
        missing_fallback = True

    office_count = db.query(GovernmentOffice).filter(GovernmentOffice.verification_status == "VERIFIED").count()
    answer_segments.append(
        f"({t(lang, 'disclaimer')} Grounded in verified database records with {office_count} verified office facilitation types.)"
    )

    return {
        "answer": "\n".join(answer_segments),
        "citations": citations,
        "grounded_in_verified_data": True,
        "missing_information_fallback": missing_fallback,
        "matched_records": [
            {"id": c["id"], "kind": c["kind"], "title": c["title"], "last_verified_date": c["last_verified_date"]}
            for c in chunks
        ],
    }
