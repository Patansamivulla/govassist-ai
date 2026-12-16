"""Automated AI Groundedness, Anti-Hallucination, Multilingual & Document Readiness tests."""

import os
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

os.environ["DATABASE_URL"] = "sqlite:///./test_ai_groundedness.db"

from app.core.database import Base, get_db
from app.main import app
from app.models import EligibilityRule, Scheme, StateUT
from app.seeds.seed_verified_data import seed_all

TEST_ENGINE = create_engine("sqlite:///./test_ai_groundedness.db", connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=TEST_ENGINE)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


@pytest.fixture(scope="module", autouse=True)
def setup_grounded_db():
    prev = app.dependency_overrides.get(get_db)
    app.dependency_overrides[get_db] = override_get_db
    Base.metadata.drop_all(bind=TEST_ENGINE)
    Base.metadata.create_all(bind=TEST_ENGINE)
    with TestingSessionLocal() as db:
        seed_all(db)
    yield
    Base.metadata.drop_all(bind=TEST_ENGINE)
    if prev is not None:
        app.dependency_overrides[get_db] = prev


client = TestClient(app)


def _register_citizen(email: str) -> dict[str, str]:
    resp = client.post(
        "/api/v1/auth/register",
        json={"full_name": "Groundedness QA Citizen", "email": email, "password": "CitizenPass123", "preferred_language": "en"},
    )
    assert resp.status_code in (200, 201)
    return {"Authorization": f"Bearer {resp.json()['access_token']}"}


def test_rag_refuses_fabricated_schemes_and_returns_explicit_missing_info():
    headers = _register_citizen("hallucination_guard@example.org")

    resp = client.post(
        "/api/v1/ai/rag-chat",
        headers=headers,
        json={"question": "Tell me about PM Free Lunar Laptop Crorepati Grant 2099", "lang": "en"},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["grounded_in_verified_data"] is False
    assert body["missing_information_fallback"] is True
    assert "Official confirmation required" in body["answer"]
    assert "Crorepati Grant 2099" not in body["answer"]
    assert len(body["citations"]) == 1
    assert body["citations"][0]["official_source_url"] == "https://www.myscheme.gov.in/"


def test_rag_never_fabricates_deadlines_or_helpline_numbers():
    headers = _register_citizen("deadline_guard@example.org")
    with TestingSessionLocal() as db:
        ap = db.query(StateUT).filter(StateUT.code == "AP").first()
        ap_id = str(ap.id)

    client.put("/api/v1/profile", headers=headers, json={"state_ut_id": ap_id, "age": 35, "is_farmer": True})

    resp = client.post(
        "/api/v1/ai/rag-chat",
        headers=headers,
        json={"question": "What is the exact deadline and officer phone number for PM-KISAN?", "lang": "en"},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["grounded_in_verified_data"] is True
    assert body["missing_information_fallback"] is True
    assert "Official confirmation required" in body["answer"]
    assert all(c["official_source_url"].startswith("https://") for c in body["citations"])


def test_rag_enforces_strict_state_jurisdiction_isolation():
    headers = _register_citizen("jurisdiction_rag@example.org")
    with TestingSessionLocal() as db:
        ap = db.query(StateUT).filter(StateUT.code == "AP").first()
        tn = db.query(StateUT).filter(StateUT.code == "TN").first()
        ap_id = str(ap.id)
        tn_scheme = Scheme(
            scheme_code="TN-RAG-ISO-01",
            scheme_name="Kalaignar Magalir Thittam TN Unique",
            slug="tn-rag-iso-01",
            jurisdiction_level="STATE",
            state_ut_id=tn.id,
            description="Tamil Nadu exclusive women monthly assistance",
            target_beneficiaries="Women in Tamil Nadu",
            benefits_summary="Rs 1000 per month",
            application_mode="OFFLINE",
            application_procedure="Apply via Tamil Nadu ration camp",
            official_source_url="https://www.tn.gov.in/",
            verification_status="VERIFIED",
        )
        db.add(tn_scheme)
        db.flush()
        db.add(EligibilityRule(scheme_id=tn_scheme.id, min_age=21, residence_type="BOTH", eligibility_summary="TN women aged 21+"))
        db.commit()
        tn_scheme_id = str(tn_scheme.id)

    client.put("/api/v1/profile", headers=headers, json={"state_ut_id": ap_id, "age": 28, "gender": "FEMALE"})

    global_resp = client.post(
        "/api/v1/ai/rag-chat",
        headers=headers,
        json={"question": "Kalaignar Magalir Thittam TN Unique", "lang": "en"},
    )
    assert global_resp.status_code == 200
    data = global_resp.json()
    assert all("Kalaignar Magalir Thittam TN Unique" not in c["scheme_name"] for c in data["citations"])

    direct_resp = client.post(
        "/api/v1/ai/rag-chat",
        headers=headers,
        json={"question": "How to apply?", "scheme_id": tn_scheme_id, "lang": "en"},
    )
    assert direct_resp.status_code == 403


def test_eligibility_benefits_document_readiness_and_multilingual_voice_outputs():
    headers = _register_citizen("full_intel_citizen@example.org")
    with TestingSessionLocal() as db:
        ap = db.query(StateUT).filter(StateUT.code == "AP").first()
        ap_id = str(ap.id)

    client.put(
        "/api/v1/profile",
        headers=headers,
        json={"state_ut_id": ap_id, "age": 36, "annual_income": 95000, "is_farmer": True, "residence_type": "RURAL"},
    )

    # Scan consented land record document and verify readiness reacts cleanly
    client.post(
        "/api/v1/documents/ocr-scan",
        headers=headers,
        json={
            "doc_type": "LAND_RECORD",
            "file_name": "pattadar.txt",
            "raw_ocr_text": "Pattadar Passbook cultivable agricultural land 2 acres",
            "consent_granted": True,
        },
    )

    for lang, expected_locale in [("en", "en-IN"), ("te", "te-IN"), ("hi", "hi-IN"), ("ta", "ta-IN"), ("kn", "kn-IN")]:
        resp = client.post(
            "/api/v1/ai/rag-chat",
            headers=headers,
            json={"question": "Where should a farmer apply for PM-KISAN and what documents are needed?", "lang": lang, "voice_mode": True},
        )
        assert resp.status_code == 200
        body = resp.json()
        assert body["grounded_in_verified_data"] is True
        assert body["voice_locale"] == expected_locale
        assert isinstance(body["tts_speech_text"], str) and len(body["tts_speech_text"]) > 20
        assert body["eligibility_summary"] is not None
        assert body["eligibility_summary"]["eligibility_status"] == "LIKELY_ELIGIBLE"
        assert body["benefits_estimate"] is not None
        assert body["document_readiness"] is not None

    readiness_resp = client.get("/api/v1/ai/document-readiness/sch-pm-kisan", headers=headers)
    assert readiness_resp.status_code == 200
    r_data = readiness_resp.json()
    assert r_data["mandatory_ready"] >= 1
    assert any("Land" in doc or "land" in doc for doc in r_data["ready_documents"])

    brief_resp = client.get("/api/v1/ai/welfare-brief/sch-pm-kisan?lang=te", headers=headers)
    assert brief_resp.status_code == 200
    b_data = brief_resp.json()
    assert b_data["voice_locale"] == "te-IN"
    assert b_data["eligibility"]["eligibility_status"] == "LIKELY_ELIGIBLE"
    assert len(b_data["citations"]) == 1
