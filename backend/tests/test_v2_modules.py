"""GovAssist AI 2.0 pytest suite: RBAC, RAG groundedness, OCR PII redaction, family, benefits, sync, and privacy."""

import os
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

os.environ["DATABASE_URL"] = "sqlite:///./test_govassist_v2.db"

from app.core.database import Base, get_db
from app.core.i18n import SUPPORTED_LANGUAGES, t
from app.main import app
from app.models import EligibilityRule, Scheme, StateUT, UserAccount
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


def _register_and_headers(email: str, name: str = "Citizen User") -> dict[str, str]:
    resp = client.post(
        "/api/v1/auth/register",
        json={"full_name": name, "email": email, "password": "SecurePassword123", "preferred_language": "en"},
    )
    assert resp.status_code in (200, 201)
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
        ap_id = str(ap.id)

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
    assert ok.status_code in (200, 201)
    body = ok.json()
    assert body["pii_redacted_count"] >= 2
    assert "1234 5678 9012" not in body["redacted_preview"]
    assert "9876543210123" not in body["redacted_preview"]
    assert body["suggested_profile_updates"].get("annual_income") == 110000


def test_family_benefits_grievances_sync_and_privacy_lifecycle():
    headers = _register_and_headers("v2_flow@example.org")
    with TestingSessionLocal() as db:
        ap = db.query(StateUT).filter(StateUT.code == "AP").first()
        ap_id = str(ap.id)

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
    assert fam.status_code in (200, 201)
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
    assert grv.status_code in (200, 201)

    priv = client.get("/api/v1/privacy/overview", headers=headers)
    assert priv.status_code == 200
    assert len(priv.json()["sessions"]) >= 1

    export_resp = client.get("/api/v1/privacy/export", headers=headers)
    assert export_resp.status_code == 200
    assert export_resp.json()["user"]["email"] == "v2_flow@example.org"

    opp_resp = client.get("/api/v1/opportunities", headers=headers)
    assert opp_resp.status_code == 200
    assert opp_resp.json()["total"] >= 1


def test_i18n_all_23_languages_notifications_explain_session_revoke_and_admin_triage():
    for lang in SUPPORTED_LANGUAGES:
        assert t(lang, "disclaimer")

    citizen_headers = _register_and_headers("full_v2_citizen@example.org", "V2 Citizen")
    admin_headers = _register_and_headers("full_v2_admin@example.org", "V2 Admin")
    with TestingSessionLocal() as db:
        acc = db.query(UserAccount).filter(UserAccount.email == "full_v2_admin@example.org").first()
        acc.role = "ADMIN"
        ap = db.query(StateUT).filter(StateUT.code == "AP").first()
        tn = db.query(StateUT).filter(StateUT.code == "TN").first()
        ap_id = str(ap.id)
        tn_scheme = Scheme(
            scheme_code="TN-ONLY-EXPLAIN-1",
            scheme_name="TN Exclusive Grant",
            slug="tn-only-explain-1",
            jurisdiction_level="STATE",
            state_ut_id=tn.id,
            description="TN restricted scheme",
            target_beneficiaries="TN residents",
            benefits_summary="Rs 12000 per year",
            application_mode="ONLINE",
            application_procedure="TN portal",
            official_source_url="https://www.tn.gov.in/",
            verification_status="VERIFIED",
        )
        db.add(tn_scheme)
        db.flush()
        db.add(EligibilityRule(scheme_id=tn_scheme.id, min_age=18, residence_type="BOTH", eligibility_summary="Tamil Nadu residents aged 18+"))
        db.commit()
        tn_scheme_id = str(tn_scheme.id)

    client.put("/api/v1/profile", headers=citizen_headers, json={"state_ut_id": ap_id, "age": 25})
    assert client.get(f"/api/v1/ai/eligibility-explain/{tn_scheme_id}", headers=citizen_headers).status_code == 403

    apps = client.get("/api/v1/applications", headers=citizen_headers)
    assert apps.status_code == 200
    assert "USER_SELF_REPORTED" in apps.json()["status_source_notice"]

    notifs = client.get("/api/v1/notifications", headers=citizen_headers)
    assert notifs.status_code == 200
    reminders = client.get("/api/v1/notifications/reminders", headers=citizen_headers)
    assert reminders.status_code == 200

    grv = client.post(
        "/api/v1/grievances",
        headers=citizen_headers,
        json={"category": "ELIGIBILITY_DISPUTE", "subject": "Check eligibility rule", "description": "Please verify income rule ceiling."},
    )
    assert grv.status_code == 201
    ticket_id = grv.json()["id"]

    triage = client.patch(
        f"/api/v1/grievances/admin/{ticket_id}",
        headers=admin_headers,
        json={"status": "RESOLVED", "resolution_note": "Confirmed against official portal."},
    )
    assert triage.status_code == 200
    assert triage.json()["status"] == "RESOLVED"

    fresh = client.post(f"/api/v1/admin/schemes/{tn_scheme_id}/verify-freshness", headers=admin_headers)
    assert fresh.status_code == 200
    assert fresh.json()["freshness_status"] == "FRESH"

    consent_upd = client.put(
        "/api/v1/privacy/consents",
        headers=citizen_headers,
        json={"consents": {"OCR_SCAN": False, "PROFILE_MATCHING": True}},
    )
    assert consent_upd.status_code == 200

    priv = client.get("/api/v1/privacy/overview", headers=citizen_headers)
    session_id = priv.json()["sessions"][0]["id"]
    rev = client.post(f"/api/v1/privacy/sessions/{session_id}/revoke", headers=citizen_headers)
    assert rev.status_code == 200
    assert client.get("/api/v1/privacy/overview", headers=citizen_headers).status_code == 401

    citizen2 = _register_and_headers("delete_me_v2@example.org", "Delete Citizen")
    assert client.delete("/api/v1/privacy/delete-account", headers=citizen2).status_code == 200
    assert client.get("/api/v1/privacy/overview", headers=citizen2).status_code == 401


def test_web_android_delta_sync_user_state_and_36_state_isolation():
    states = client.get("/api/v1/jurisdictions/states-uts").json()
    assert len(states) == 36
    ap_state = next(s for s in states if s["code"] == "AP")

    sync_ap = client.get(f"/api/v1/sync/catalog?state_ut_id={ap_state['id']}")
    assert sync_ap.status_code == 200
    ap_payload = sync_ap.json()
    assert len(ap_payload["active_schemes"]) >= 1
    assert all(
        s["jurisdiction_level"] == "CENTRAL" or s["state_ut_id"] == ap_state["id"]
        for s in ap_payload["active_schemes"]
    )

    headers = _register_and_headers("sync_qa@example.org", "Sync Citizen")
    first_id = ap_payload["active_schemes"][0]["id"]
    assert client.post(f"/api/v1/saved-schemes/{first_id}", headers=headers).status_code in (200, 201)
    assert client.put(f"/api/v1/applications/{first_id}", headers=headers, json={"status": "SUBMITTED"}).status_code == 200

    state_resp = client.get("/api/v1/sync/user-state", headers=headers)
    assert state_resp.status_code == 200
    s_data = state_resp.json()
    assert first_id in [str(x) for x in s_data["saved_scheme_ids"]]
    assert any(str(j["scheme_id"]) == first_id and j["status"] == "SUBMITTED" for j in s_data["journeys"])

    # Citizen cannot call admin freshness, grievance resolution, or detailed analytics
    assert client.post(f"/api/v1/admin/schemes/{first_id}/verify-freshness", headers=headers).status_code == 403
    assert client.get("/api/v1/admin/analytics/detailed", headers=headers).status_code == 403
    assert client.get("/api/v1/admin/users", headers=headers).status_code == 403
