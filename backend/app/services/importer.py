"""CSV/JSON bulk scheme importer, duplicate detector, and optional official API adapter stubs."""

import csv
import hashlib
import io
import json
from difflib import SequenceMatcher

from sqlalchemy.orm import Session

from app.core.config import settings
from app.models import (
    Department,
    EligibilityRule,
    ImportBatch,
    Ministry,
    OfficialSource,
    Scheme,
    SchemeCategory,
    StateUT,
)


def _slugify(value: str) -> str:
    cleaned = "".join(ch.lower() if ch.isalnum() else "-" for ch in value)
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:170]


def detect_duplicate_scheme(db: Session, scheme_name: str, official_source_url: str) -> Scheme | None:
    """Detect exact or near-duplicate schemes by hash, official URL, or high title similarity."""
    content_hash = hashlib.sha256((scheme_name.strip().lower() + official_source_url.strip().lower()).encode()).hexdigest()[:32]
    existing = db.query(Scheme).filter(
        (Scheme.content_hash == content_hash) | (Scheme.official_source_url == official_source_url)
    ).first()
    if existing:
        return existing

    for candidate in db.query(Scheme).all():
        ratio = SequenceMatcher(None, scheme_name.lower(), candidate.scheme_name.lower()).ratio()
        if ratio >= 0.90:
            return candidate
    return None


def import_schemes_payload(
    db: Session,
    raw_bytes: bytes,
    filename: str,
    source_format: str,
    actor_email: str,
) -> ImportBatch:
    """Parse CSV or JSON scheme rows into PENDING_VERIFICATION staging records."""
    rows: list[dict] = []
    if source_format.upper() == "JSON":
        parsed = json.loads(raw_bytes.decode("utf-8"))
        rows = parsed if isinstance(parsed, list) else parsed.get("schemes", [])
    else:
        text = raw_bytes.decode("utf-8-sig")
        reader = csv.DictReader(io.StringIO(text))
        rows = list(reader)

    staged = 0
    duplicates = 0
    errors: list[str] = []

    for idx, row in enumerate(rows, start=1):
        try:
            name = (row.get("scheme_name") or "").strip()
            source_url = (row.get("official_source_url") or "").strip()
            if not name or not source_url:
                errors.append(f"Row {idx}: scheme_name and official_source_url are required.")
                continue

            if detect_duplicate_scheme(db, name, source_url):
                duplicates += 1
                continue

            state_code = (row.get("state_code") or "").strip().upper()
            st = db.query(StateUT).filter(StateUT.code == state_code).first() if state_code else None
            jlevel = (row.get("jurisdiction_level") or ("STATE" if st else "CENTRAL")).upper()
            cat_slug = (row.get("category_slug") or "social-welfare").strip()
            cat = db.query(SchemeCategory).filter(SchemeCategory.slug == cat_slug).first()

            dept_name = (row.get("department_name") or "General Welfare Department").strip()
            dept = db.query(Department).filter(Department.name == dept_name).first()
            if not dept:
                min_name = (row.get("ministry_name") or "Government Portal Reference").strip()
                ministry = db.query(Ministry).filter(Ministry.name == min_name).first()
                if not ministry:
                    ministry = Ministry(name=min_name, level="CENTRAL" if jlevel == "CENTRAL" else "STATE")
                    db.add(ministry)
                    db.flush()
                dept = Department(ministry_id=ministry.id, state_ut_id=st.id if st else None, name=dept_name)
                db.add(dept)
                db.flush()

            code = (row.get("scheme_code") or f"IMP-{hashlib.md5(name.encode()).hexdigest()[:8].upper()}").strip()
            slug = _slugify(name)
            if db.query(Scheme).filter(Scheme.slug == slug).first():
                slug = f"{slug}-{code.lower()}"

            scheme = Scheme(
                scheme_code=code,
                scheme_name=name,
                slug=slug,
                jurisdiction_level=jlevel,
                state_ut_id=st.id if st else None,
                ministry_id=dept.ministry_id,
                department_id=dept.id,
                category_id=cat.id if cat else None,
                description=(row.get("description") or "Imported from official government dataset; pending verification.").strip(),
                target_beneficiaries=(row.get("target_beneficiaries") or "Refer to official guidelines").strip(),
                benefits_summary=(row.get("benefits_summary") or "Refer to official portal").strip(),
                application_mode=(row.get("application_mode") or "BOTH").upper(),
                application_procedure=(row.get("application_procedure") or "Refer to official portal").strip(),
                official_application_url=(row.get("official_application_url") or source_url).strip(),
                official_source_url=source_url,
                verification_status="PENDING_VERIFICATION",
                data_origin_note="ADMIN_IMPORT",
                content_hash=hashlib.sha256((name.lower() + source_url.lower()).encode()).hexdigest()[:32],
            )
            db.add(scheme)
            db.flush()

            db.add(
                EligibilityRule(
                    scheme_id=scheme.id,
                    min_age=int(row["min_age"]) if row.get("min_age") else None,
                    max_age=int(row["max_age"]) if row.get("max_age") else None,
                    annual_income_limit=float(row["annual_income_limit"]) if row.get("annual_income_limit") else None,
                    gender_restriction=(row.get("gender_restriction") or "ANY").upper(),
                    eligibility_summary=(row.get("eligibility_summary") or "Pending official eligibility verification.").strip(),
                )
            )
            db.add(
                OfficialSource(
                    scheme_id=scheme.id,
                    source_name=f"Imported via {filename}",
                    source_url=source_url,
                )
            )
            staged += 1
        except Exception as exc:
            errors.append(f"Row {idx}: {exc}")

    batch = ImportBatch(
        uploaded_by_email=actor_email,
        source_format=source_format.upper(),
        filename=filename,
        total_rows=len(rows),
        staged_rows=staged,
        duplicate_rows=duplicates,
        error_rows=len(errors),
        summary={"errors": errors[:25]},
    )
    db.add(batch)
    db.commit()
    db.refresh(batch)
    return batch


def get_official_api_integration_status() -> dict:
    """Report real configured status of myScheme/API Setu and data.gov.in connectors."""
    return {
        "myscheme_api_setu_configured": bool(settings.myscheme_api_key and settings.myscheme_client_id),
        "data_gov_in_configured": bool(settings.data_gov_in_api_key),
        "note": (
            "myScheme APIs via API Setu require partner approval on partners.apisetu.gov.in (x-api-key + Client ID). "
            "When unconfigured, use the Admin CSV/JSON Verified Import workflow."
        ),
    }
