"""Transparent Welfare Benefits Estimator grounded strictly in verified scheme benefit strings."""

import re
from typing import Any

from app.models import Scheme, UserProfile
from app.services.recommender import evaluate_scheme_for_profile

_MONEY_RE = re.compile(r"(?:rs\.?|₹)\s*([0-9][0-9,]*)\s*(lakh|lakhs|crore|crores)?", re.IGNORECASE)


def _extract_conservative_inr(benefits_summary: str) -> tuple[float | None, str]:
    """Parse conservative INR estimate from verified summary without fabricating figures."""
    text = benefits_summary or ""
    lower = text.lower()
    if "insurance" in lower or "cover" in lower or "hospitalization" in lower or "loan" in lower or "credit" in lower:
        # Insurance/loan ceilings are coverage or credit limits, not direct cash grant income
        return None, "COVERAGE_OR_CREDIT_LIMIT"

    m = _MONEY_RE.search(text)
    if not m:
        return None, "OFFICIAL_CONFIRMATION_REQUIRED"

    val = float(m.group(1).replace(",", ""))
    unit = (m.group(2) or "").lower()
    if "lakh" in unit:
        val *= 100000
    elif "crore" in unit:
        val *= 10000000

    if "/month" in lower or "per month" in lower or "monthly" in lower:
        return val * 12.0, "VERIFIED_RECURRING_ANNUAL"
    if "/year" in lower or "per year" in lower or "annual" in lower or "per annum" in lower:
        return val, "VERIFIED_RECURRING_ANNUAL"
    return val, "VERIFIED_ONE_TIME_OR_INSTALLMENT"


def estimate_welfare_benefits(
    schemes: list[Scheme],
    profile: UserProfile | None,
) -> dict[str, Any]:
    """Calculate transparent benefit estimate across eligible schemes in citizen's jurisdiction."""
    scoped = [
        s
        for s in schemes
        if s.verification_status == "VERIFIED"
        and (s.jurisdiction_level == "CENTRAL" or (profile and profile.state_ut_id and s.state_ut_id == profile.state_ut_id))
    ]

    itemized: list[dict[str, Any]] = []
    annual_direct_total = 0.0
    one_time_total = 0.0

    for scheme in scoped:
        ev = evaluate_scheme_for_profile(scheme, profile)
        if ev.eligibility_status not in {"LIKELY_ELIGIBLE", "MORE_INFO_REQUIRED"}:
            continue
        amount, kind = _extract_conservative_inr(scheme.benefits_summary)
        if ev.eligibility_status == "LIKELY_ELIGIBLE" and amount is not None:
            if kind == "VERIFIED_RECURRING_ANNUAL":
                annual_direct_total += amount
            elif kind == "VERIFIED_ONE_TIME_OR_INSTALLMENT":
                one_time_total += amount

        itemized.append(
            {
                "scheme_id": str(scheme.id),
                "scheme_name": scheme.scheme_name,
                "jurisdiction_level": scheme.jurisdiction_level,
                "eligibility_status": ev.eligibility_status,
                "match_score": ev.match_score,
                "benefits_summary": scheme.benefits_summary,
                "estimated_annual_inr": amount if kind == "VERIFIED_RECURRING_ANNUAL" else None,
                "estimated_onetime_inr": amount if kind == "VERIFIED_ONE_TIME_OR_INSTALLMENT" else None,
                "estimate_classification": kind,
                "official_source_url": scheme.official_source_url,
            }
        )

    return {
        "estimated_annual_direct_inr": round(annual_direct_total, 2),
        "estimated_onetime_or_milestone_inr": round(one_time_total, 2),
        "likely_eligible_count": sum(1 for i in itemized if i["eligibility_status"] == "LIKELY_ELIGIBLE"),
        "more_info_count": sum(1 for i in itemized if i["eligibility_status"] == "MORE_INFO_REQUIRED"),
        "advisory_disclaimer": (
            "Conservative estimates derived solely from verified public scheme benefit descriptions. "
            "Insurance/loan ceilings are excluded from cash totals. Official confirmation required."
        ),
        "items": itemized,
    }
