"""Comprehensive pytest suite for GovAssist AI backend (jurisdictions, recommender, guidance, and admin)."""

import os
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

os.environ["DATABASE_URL"] = "sqlite:///./test_govassist.db"

from app.core.database import Base, get_db
from app.main import app
from app.models import EligibilityRule, Scheme, StateUT
from app.seeds.seed_verified_data import seed_all

TEST_ENGINE = create_engine("sqlite:///./test_govassist.db", connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=TEST_ENGINE)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


@pytest.fixture(scope="module", autouse=True)
def setup_db():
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


def test_all_36_states_and_uts_present():
    resp = client.get("/api/v1/jurisdictions/states-uts")
    assert resp.status_code == 200
    data = resp.json()
    assert len(data) == 36
    states = [x for x in data if x["jurisdiction_type"] == "STATE"]
    uts = [x for x in data if x["jurisdiction_type"] == "UT"]
    assert len(states) == 28
    assert len(uts) == 8


def test_register_profile_recommendations_and_jurisdiction_isolation():
    # Add a Tamil Nadu-only scheme directly in DB to verify AP user never receives it
    with TestingSessionLocal() as db:
        tn = db.query(StateUT).filter(StateUT.code == "TN").first()
        ap = db.query(StateUT).filter(StateUT.code == "AP").first()
        tn_scheme = Scheme(
            scheme_code="TN-TEST-999",
            scheme_name="Tamil Nadu Test Welfare Scheme",
            slug="tn-test-welfare",
            jurisdiction_level="STATE",
            state_ut_id=tn.id,
            description="TN only test scheme",
            target_beneficiaries="TN citizens",
            benefits_summary="Test",
            application_mode="ONLINE",
            application_procedure="Apply via TN portal",
            official_source_url="https://www.tn.gov.in/",
            verification_status="VERIFIED",
        )
        db.add(tn_scheme)
        db.flush()
        db.add(EligibilityRule(scheme_id=tn_scheme.id, eligibility_summary="TN residents only"))
        db.commit()
        ap_id = str(ap.id)

    reg = client.post(
        "/api/v1/auth/register",
        json={"email": "test.ap@example.com", "full_name": "Test AP User", "password": "Password123"},
    )
    assert reg.status_code == 201
    token = reg.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Update profile for AP rural farmer
    prof = client.put(
        "/api/v1/profile",
        headers=headers,
        json={
            "state_ut_id": ap_id,
            "residence_type": "RURAL",
            "age": 35,
            "gender": "MALE",
            "annual_income": 100000,
            "is_bpl": True,
            "is_farmer": True,
            "owns_pucca_house": False,
        },
    )
    assert prof.status_code == 200

    recs = client.get("/api/v1/recommendations", headers=headers)
    assert recs.status_code == 200
    body = recs.json()
    assert "do not guarantee government approval" in body["advisory_notice"].lower()
    codes = [item["scheme"]["scheme_code"] for item in body["recommendations"]]
    assert "TN-TEST-999" not in codes
    assert "CENT-PMKISAN-001" in codes
    assert "AP-RYTHUBHAROSA-013" in codes


def test_application_guide_steps_checklist_and_assistant():
    reg = client.post(
        "/api/v1/auth/register",
        json={"email": "fresh.citizen@example.com", "full_name": "Fresh Citizen", "password": "Password123"},
    )
    assert reg.status_code == 201
    headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}

    schemes = client.get("/api/v1/schemes?q=PM-KISAN").json()["items"]
    assert len(schemes) >= 1
    pm_kisan_id = schemes[0]["id"]

    guide = client.get(f"/api/v1/schemes/{pm_kisan_id}/application-guide", headers=headers)
    assert guide.status_code == 200
    g = guide.json()
    assert len(g["steps"]) >= 1
    assert len(g["documents"]) >= 1

    step_id = g["steps"][0]["id"]
    toggle = client.patch(f"/api/v1/journeys/{pm_kisan_id}/steps/{step_id}?is_completed=true", headers=headers)
    assert toggle.status_code == 200
    assert toggle.json()["is_completed"] is True

    qa = client.post(
        f"/api/v1/schemes/{pm_kisan_id}/assistant",
        json={"question": "Which documents should I carry and which officer verifies?", "language": "en"},
    )
    assert qa.status_code == 200
    assert qa.json()["grounded_in_verified_data"] is True
    assert len(qa.json()["citations"]) >= 1


def test_exclusive_admin_role_assignment():
    adm = client.post(
        "/api/v1/auth/register",
        json={"email": "samivullasami02@gmail.com", "full_name": "Samivulla Sami", "password": "StrongAdminPass123"},
    )
    assert adm.status_code == 201
    assert adm.json()["role"] == "ADMIN"

    cit = client.post(
        "/api/v1/auth/register",
        json={"email": "other.user@example.com", "full_name": "Other User", "password": "Password123"},
    )
    assert cit.status_code == 201
    assert cit.json()["role"] == "CITIZEN"
