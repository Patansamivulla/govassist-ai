# AI Recommendation & Grounded RAG Guide — GovAssist AI 2.0

## 1. Deterministic Eligibility Engine
All eligibility checks use shared explicit criteria (`min_age`, `max_age`, `annual_income_limit`, `gender`, `social_category`, `is_bpl`, `is_student`, `is_farmer`, `is_artisan`, `has_disability`, `residence_type`, `education_level`):
- **`LIKELY_ELIGIBLE`**: All required criteria match within jurisdiction (`CENTRAL` or matching `state_ut_id`).
- **`MORE_INFO_REQUIRED`**: No disqualifying criterion failed, but profile attributes needed by the rule are missing.
- **`NOT_ELIGIBLE`**: At least one explicit requirement fails (lists failed criteria & alternative schemes).
- **Mandatory Advisory:** Every output warns that AI matching is informational and never guarantees government approval.

## 2. Verified-Source RAG Assistant (`backend/app/services/rag_engine.py`)
1. Queries strictly verified schemes (`verification_status == "VERIFIED"`) and offices inside the citizen's selected jurisdiction (`CENTRAL` + user's `state_ut_id`).
2. Scores keyword overlap across title, benefits, department, application steps, officer designations, and required documents.
3. Emits structured **citations** containing `scheme_name`, `jurisdiction_level`, `official_source_url`, and `last_verified_date`.
4. When no verified match exists, returns `grounded_in_verified_data: false` and:
   > `"Official confirmation required. No verified scheme or office record in your selected jurisdiction matched those terms."`

## 3. OCR Attribute Extraction & PII Guardrail
- `ocr_service.py` enforces `consent_granted == True` before parsing.
- Scrubs 12-digit Aadhaar-like sequences (`\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b`) and account/IFSC strings with `[REDACTED-12DIGIT-ID]` and `[REDACTED-BANK-DETAIL]`.
- Only extracts safe profile hints (`annual_income`, `social_category`, `is_bpl`, `is_student`, `has_disability`, `is_farmer`).
