"""Consent-based OCR Document Parser with automatic PII/Credential Redaction.

Never stores raw Aadhaar numbers (12 digits) or bank/IFSC credentials.
Extracts structured eligibility hints (income, social category, student status, disability %, farmer status).
"""

import re
from typing import Any

# Redact 12-digit Aadhaar-like numbers and bank/IFSC patterns immediately before storage
_AADHAAR_RE = re.compile(r"\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b")
_IFSC_RE = re.compile(r"\b[A-Z]{4}0[A-Z0-9]{6}\b", re.IGNORECASE)
_BANK_ACCT_RE = re.compile(r"(?:account\s*(?:no|number|#)?\s*[:\-]?\s*)(\d{9,18})", re.IGNORECASE)
_RUPEE_AMOUNT_RE = re.compile(r"(?:rs\.?|inr|₹)\s*([0-9][0-9,]{2,10})", re.IGNORECASE)
_ANNUAL_INCOME_WORDS_RE = re.compile(r"(?:income|salary|earning)[^\d]{0,25}([0-9][0-9,]{3,9})", re.IGNORECASE)
_DISABILITY_PCT_RE = re.compile(r"(\d{1,3})\s*%\s*(?:disability|benchmark|locomotor|visual|hearing)", re.IGNORECASE)


def sanitize_ocr_text_with_count(raw_text: str) -> tuple[str, int]:
    """Strip sensitive ID numbers and banking details from OCR text, returning count of redactions."""
    count = 0
    cleaned, n1 = _AADHAAR_RE.subn("[REDACTED_SENSITIVE_ID]", raw_text or "")
    count += n1
    cleaned, n2 = _IFSC_RE.subn("[REDACTED_BANK_IFSC]", cleaned)
    count += n2
    cleaned, n3 = _BANK_ACCT_RE.subn("Account: [REDACTED_BANK_CREDENTIAL]", cleaned)
    count += n3
    return cleaned.strip(), count


def sanitize_ocr_text(raw_text: str) -> str:
    """Strip sensitive ID numbers and banking details from OCR text."""
    cleaned, _ = sanitize_ocr_text_with_count(raw_text)
    return cleaned


def parse_document_text_with_consent(doc_type: str, raw_text: str) -> dict[str, Any]:
    """Parse sanitized document text into structured welfare eligibility hints."""
    sanitized, pii_count = sanitize_ocr_text_with_count(raw_text)
    lower = sanitized.lower()
    extracted: dict[str, Any] = {
        "doc_type": doc_type,
        "redacted_sensitive_patterns": pii_count > 0,
        "pii_redacted_count": pii_count,
    }
    suggestions: dict[str, Any] = {}

    # Annual income detection
    inc_match = _ANNUAL_INCOME_WORDS_RE.search(sanitized) or _RUPEE_AMOUNT_RE.search(sanitized)
    if inc_match and ("income" in lower or doc_type == "INCOME_CERTIFICATE" or "rupees" in lower or "rs" in lower):
        raw_num = inc_match.group(1).replace(",", "")
        if raw_num.isdigit():
            val = int(raw_num)
            if 1000 <= val <= 50000000:
                extracted["detected_annual_income_inr"] = val
                suggestions["annual_income"] = val

    # Caste / Social Category detection
    for tag, patterns in [
        ("ST", [r"\bscheduled tribe\b", r"\bst\b"]),
        ("SC", [r"\bscheduled caste\b", r"\bsc\b"]),
        ("OBC", [r"\bother backward\b", r"\bobc\b", r"\bbc-[a-e]\b"]),
        ("EWS", [r"\beconomically weaker\b", r"\bews\b"]),
        ("MINORITY", [r"\bminority\b"]),
    ]:
        if any(re.search(p, lower) for p in patterns):
            extracted["detected_social_category"] = tag
            suggestions["social_category"] = tag
            break

    # Ration Card / BPL
    if "bpl" in lower or "white ration" in lower or "antyodaya" in lower or "aay" in lower or doc_type == "RATION_CARD":
        if "bpl" in lower or "white" in lower or "antyodaya" in lower:
            extracted["detected_bpl_indicator"] = True
            suggestions["is_bpl"] = True

    # Student / Bonafide
    if "bonafide" in lower or "enrolled" in lower or "student" in lower or doc_type == "BONAFIDE_STUDENT":
        extracted["detected_student_status"] = True
        suggestions["is_student"] = True

    # Disability Certificate
    dis_match = _DISABILITY_PCT_RE.search(sanitized)
    if dis_match:
        pct = int(dis_match.group(1))
        extracted["detected_disability_percent"] = pct
        if pct >= 40:
            suggestions["has_disability"] = True
    elif "udid" in lower or "disability certificate" in lower or doc_type == "DISABILITY_CERTIFICATE":
        extracted["detected_disability_flag"] = True
        suggestions["has_disability"] = True

    # Farmer / Land Records
    if "pattadar" in lower or "khatauni" in lower or "khasra" in lower or "cultivable" in lower or doc_type == "LAND_RECORD":
        extracted["detected_farmer_land_record"] = True
        suggestions["is_farmer"] = True

    summary_parts = [f"Type: {doc_type}"]
    if suggestions:
        summary_parts.append("Suggested profile fields: " + ", ".join(f"{k}={v}" for k, v in suggestions.items()))
    else:
        summary_parts.append("No structured eligibility numbers detected; confirm manually.")
    if extracted["redacted_sensitive_patterns"]:
        summary_parts.append("Sensitive ID/bank patterns were automatically redacted.")

    return {
        "extracted_fields": extracted,
        "suggested_profile_updates": suggestions,
        "redacted_summary": " | ".join(summary_parts),
        "sanitized_preview": sanitized[:400],
        "pii_redacted_count": pii_count,
    }
