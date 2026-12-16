"""GovAssist AI 2.0 pytest suite: RBAC, RAG groundedness, OCR PII redaction, family, benefits, sync, and privacy."""

import os
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

os.environ["DATABASE_URL"] = "sqlite:///./test_govassist_v2.db"

from app.core.database import Base, get_db
from app.main import app
from app.models import StateUT, UserAccount
from app.seeds.seed_verified_data import seed_all

TEST_ENGINE = create_engine("sqlite:///./test_govassist_v2.db", connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=TEST_ENGINE)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


@pytest.fixture(scope="module", autouse=True)
def setup_v2_db():
    app.dependency_overrides[get_db] = override_get_db
    Base.metadata.drop_all(bind=TEST_ENGINE)
    Base.metadata.create_all(bind=TEST_ENGINE)
    with TestingSessionLocal() as db:
        seed_all(db)
    yield
    Base.metadata.drop_all(bind=TEST_ENGINE)


client = TestClient(app)


def _register_and_headers(email: str, name: str = "Citizen User") -> dict[str, str]:
    resp = client.post(
        "/api/v1/auth/register",
        json={"full_name": name, "email": email, "password": "SecurePassword123", "preferred_language": "en"},
    )
    assert resp.status_code == 200
    token = resp.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_rbac_blocks_citizen_on_admin_endpoints_and_allows_server_admin():
    citizen_headers = _register_and_headers("citizen_rbac@example.org", "Regular Citizen")
    assert client.get("/api/v1/admin/analytics", headers=citizen_headers).status_code == 403
    assert client.get("/api/v1/grievances/admin/all", headers=citizen_headers).status_code == 403

    admin_headers = _register_and_headers("admin_rbac@example.org", "Platform Admin")
    with TestingSessionLocal() as db:
        acc = db.query(UserAccount).filter(UserAccount.email == "admin_rbac@example.org").first()
        acc.role = "ADMIN"
        db.commit()

    assert client.get("/api/v1/admin/analytics", headers=admin_headers).status_code == 200
    assert client.get("/api/v1/admin/analytics/detailed", headers=admin_headers).status_code == 200


def test_rag_assistant_is_grounded_and_returns_fallback_when_missing():
    headers = _register_and_headers("rag_citizen@example.org")
    with TestingSessionLocal() as db:
        ap = db.query(StateUT).filter(StateUT.code == "AP").first()
        ap_id = ap.id

    client.put(
        "/api/v1/profile",
        headers=headers,
        json={"state_ut_id": ap_id, "age": 34, "is_farmer": True, "annual_income": 120000},
    )

    grounded = client.post(
        "/api/v1/ai/rag-chat",
        headers=headers,
        json={"question": "How do farmers apply for PM-KISAN?", "lang": "en", "voice_mode": True},
    )
    assert grounded.status_code == 200
    data = grounded.json()
    assert data["grounded_in_verified_data"] is True
    assert len(data["citations"]) >= 1
    assert data["citations"][0]["official_source_url"].startswith("https://")
    assert data["tts_speech_text"]

    unknown = client.post(
        "/api/v1/ai/rag-chat",
        headers=headers,
        json={"question": "xyzzynonexistentmartianscheme999", "lang": "en"},
    )
    assert unknown.status_code == 200
    assert unknown.json()["grounded_in_verified_data"] is False
    assert "Official confirmation required" in unknown.json()["answer"]


def test_ocr_requires_consent_and_scrubs_aadhaar_and_bank_pii():
    headers = _register_and_headers("ocr_citizen@example.org")

    denied = client.post(
        "/api/v1/documents/ocr-scan",
        headers=headers,
        json={
            "doc_type": "INCOME_CERTIFICATE",
            "file_name": "income.txt",
            "raw_ocr_text": "Annual Income Rs 110000",
            "consent_granted": False,
        },
    )
    assert denied.status_code in (400, 403)

    ok = client.post(
        "/api/v1/documents/ocr-scan",
        headers=headers,
        json={
            "doc_type": "INCOME_CERTIFICATE",
            "file_name": "income.txt",
            "raw_ocr_text": "Citizen Income Rs 110000 OBC Aadhaar 1234 5678 9012 Account: 9876543210123",
            "consent_granted": True,
        },
    )
    assert ok.status_code == 200
    body = ok.json()
    assert body["pii_redacted_count"] >= 2
    assert "1234 5678 9012" not in body["redacted_preview"]
    assert "9876543210123" not in body["redacted_preview"]
    assert body["suggested_profile_updates"].get("annual_income") == 110000


def test_family_benefits_grievances_sync_and_privacy_lifecycle():
    headers = _register_and_headers("v2_flow@example.org")
    with TestingSessionLocal() as db:
        ap = db.query(StateUT).filter(StateUT.code == "AP").first()
        ap_id = ap.id

    client.put(
        "/api/v1/profile",
        headers=headers,
        json={"state_ut_id": ap_id, "age": 38, "is_farmer": True, "annual_income": 90000, "is_bpl": True},
    )

    fam = client.post(
        "/api/v1/family",
        headers=headers,
        json={
            "member_label": "Mother",
            "relationship": "Parent",
            "age": 64,
            "gender": "FEMALE",
            "has_disability": False,
            "is_student": False,
            "consent_confirmed": True,
        },
    )
    assert fam.status_code == 200
    member_id = fam.json()["id"]

    fam_recs = client.get(f"/api/v1/family/{member_id}/recommendations", headers=headers)
    assert fam_recs.status_code == 200

    ben = client.get("/api/v1/benefits/estimate", headers=headers)
    assert ben.status_code == 200
    assert ben.json()["likely_eligible_count"] >= 1
    assert "advisory_disclaimer" in ben.json()

    app_upd = client.put(
        "/api/v1/applications/sch-pm-kisan",
        headers=headers,
        json={"status": "DOCUMENTS_READY", "notes": "Uploaded local checklist"},
    )
    assert app_upd.status_code == 200
    assert app_upd.json()["status_source"] == "USER_SELF_REPORTED"

    # Conflict-aware offline sync with stale client timestamp produces conflict record
    sync = client.post(
        "/api/v1/sync/reconcile",
        headers=headers,
        json={
            "saved_scheme_ids": ["sch-pm-kisan"],
            "journey_updates": [
                {
                    "scheme_id": "sch-pm-kisan",
                    "status": "SUBMITTED",
                    "client_updated_at": "2020-01-01T00:00:00Z",
                }
            ],
        },
    )
    assert sync.status_code == 200
    assert len(sync.json()["conflicts"]) == 1

    grv = client.post(
        "/api/v1/grievances",
        headers=headers,
        json={
            "category": "SCHEME_DATA_CORRECTION",
            "subject": "Verify helpline link",
            "description": "Official link needs updated helpline note.",
        },
    )
    assert grv.status_code == 200

    priv = client.get("/api/v1/privacy/overview", headers=headers)
    assert priv.status_code == 200
    assert len(priv.json()["sessions"]) >= 1

    export_resp = client.get("/api/v1/privacy/export", headers=headers)
    assert export_resp.status_code == 200
    assert export_resp.json()["user"]["email"] == "v2_flow@example.org"

    opp_resp = client.get("/api/v1/opportunities", headers=headers)
    assert opp_resp.status_code == 200
    assert opp_resp.json()["total"] >= 1
