"""Transparent, deterministic rule-based + weighted AI scheme recommendation engine."""

from dataclasses import dataclass

from sqlalchemy.orm import Session, joinedload

from app.core.i18n import t
from app.models import EligibilityRule, Scheme, StateUT, UserProfile


@dataclass
class EvaluationResult:
    scheme: Scheme
    eligibility_status: str  # LIKELY_ELIGIBLE | MORE_INFO_REQUIRED | NOT_ELIGIBLE
    match_score: float
    explanation_reasons: list[str]
    missing_fields: list[str]
    failed_criteria: list[str]


def _jurisdiction_filter(query, profile: UserProfile | None):
    """Enforce strict state/UT/district isolation for personalized recommendations."""
    query = query.filter(Scheme.verification_status == "VERIFIED")
    if profile and profile.state_ut_id:
        return query.filter(
            (Scheme.jurisdiction_level == "CENTRAL")
            | (
                (Scheme.state_ut_id == profile.state_ut_id)
                & ((Scheme.district_id.is_(None)) | (Scheme.district_id == profile.district_id))
            )
        )
    return query.filter(Scheme.jurisdiction_level == "CENTRAL")


def evaluate_scheme_for_profile(scheme: Scheme, profile: UserProfile | None) -> EvaluationResult:
    """Evaluate a single scheme deterministically against a citizen profile."""
    rule: EligibilityRule | None = scheme.eligibility_rule
    reasons: list[str] = []
    missing: list[str] = []
    failed: list[str] = []
    checks_total = 0
    checks_passed = 0

    # Jurisdiction check (defensive guard)
    if scheme.jurisdiction_level == "CENTRAL":
        reasons.append("Central Government scheme available across all 28 States and 8 Union Territories.")
    elif profile and profile.state_ut_id and scheme.state_ut_id == profile.state_ut_id:
        reasons.append("Applicable to your registered State/UT jurisdiction.")
    else:
        failed.append("Scheme belongs to a different State/UT jurisdiction.")

    if rule is not None:
        # 1. Age
        if rule.min_age is not None or rule.max_age is not None:
            checks_total += 1
            if profile is None or profile.age is None:
                missing.append("age")
            else:
                age_ok = True
                if rule.min_age is not None and profile.age < rule.min_age:
                    age_ok = False
                    failed.append(f"Age {profile.age} is below minimum required age of {rule.min_age}.")
                if rule.max_age is not None and profile.age > rule.max_age:
                    age_ok = False
                    failed.append(f"Age {profile.age} exceeds maximum allowed age of {rule.max_age}.")
                if age_ok:
                    checks_passed += 1
                    reasons.append(f"Age ({profile.age}) satisfies scheme age criteria.")

        # 2. Annual Income
        if rule.annual_income_limit is not None:
            checks_total += 1
            if profile is None or profile.annual_income is None:
                missing.append("annual_income")
            elif profile.annual_income > rule.annual_income_limit:
                failed.append(
                    f"Annual family income Rs. {profile.annual_income:,.0f} exceeds ceiling Rs. {rule.annual_income_limit:,.0f}."
                )
            else:
                checks_passed += 1
                reasons.append(
                    f"Annual income Rs. {profile.annual_income:,.0f} is within Rs. {rule.annual_income_limit:,.0f} limit."
                )

        # 3. Gender
        if rule.gender_restriction and rule.gender_restriction != "ANY":
            checks_total += 1
            if profile is None or not profile.gender:
                missing.append("gender")
            elif profile.gender.upper() != rule.gender_restriction.upper():
                failed.append(f"Scheme is restricted to {rule.gender_restriction} beneficiaries.")
            else:
                checks_passed += 1
                reasons.append(f"Gender criteria ({rule.gender_restriction}) matched.")

        # 4. Residence Type (Rural/Urban)
        if rule.residence_type and rule.residence_type != "BOTH":
            checks_total += 1
            if profile is None or not profile.residence_type:
                missing.append("residence_type")
            elif profile.residence_type.upper() != rule.residence_type.upper():
                failed.append(f"Scheme applies only to {rule.residence_type} areas.")
            else:
                checks_passed += 1
                reasons.append(f"{rule.residence_type.title()} residence criteria matched.")

        # 5. Social Category
        if rule.social_category_tags:
            checks_total += 1
            if profile is None or not profile.social_category:
                missing.append("social_category")
            elif profile.social_category.upper() not in [c.upper() for c in rule.social_category_tags]:
                failed.append(
                    f"Requires social category in {', '.join(rule.social_category_tags)}."
                )
            else:
                checks_passed += 1
                reasons.append(f"Social category ({profile.social_category}) is eligible.")

        # 6. Boolean Specific Flags
        flag_checks = [
            (rule.requires_bpl, "is_bpl", "BPL / White Ration Card household"),
            (rule.requires_student, "is_student", "enrolled student status"),
            (rule.requires_farmer, "is_farmer", "cultivating farmer status"),
            (rule.requires_artisan, "is_artisan", "traditional artisan trade"),
            (rule.requires_pregnant_or_lactating, "is_pregnant_or_lactating", "pregnant/lactating mother status"),
            (rule.requires_disability, "has_disability", "disability certification"),
        ]
        for rule_req, profile_attr, label in flag_checks:
            if rule_req is True:
                checks_total += 1
                val = getattr(profile, profile_attr, None) if profile else None
                if val is None:
                    missing.append(profile_attr)
                elif val is False:
                    failed.append(f"Requires {label}.")
                else:
                    checks_passed += 1
                    reasons.append(f"Matches {label} requirement.")

        # 7. Education Requirement
        if rule.education_requirement:
            checks_total += 1
            if profile is None or not profile.education_level:
                missing.append("education_level")
            else:
                checks_passed += 1
                reasons.append(
                    f"Education qualification ({profile.education_level}) recorded for requirement: {rule.education_requirement}."
                )

        # 8. Occupation Relevance
        if profile and profile.occupation:
            occ_lower = profile.occupation.lower()
            if rule.occupation_tags and any(tag.lower() in occ_lower or occ_lower in tag.lower() for tag in rule.occupation_tags):
                checks_passed += 1
                checks_total += 1
                reasons.append(f"Occupation ({profile.occupation}) directly matches target beneficiary group.")

        # 9. Pucca House Exclusion
        if rule.must_not_own_pucca_house is True:
            checks_total += 1
            if profile is None or profile.owns_pucca_house is None:
                missing.append("owns_pucca_house")
            elif profile.owns_pucca_house is True:
                failed.append("Households already owning a pucca house are excluded.")
            else:
                checks_passed += 1
                reasons.append("Meets non-ownership of pucca house requirement.")

    # Determine status
    if failed:
        status = "NOT_ELIGIBLE"
    elif missing:
        status = "MORE_INFO_REQUIRED"
    else:
        status = "LIKELY_ELIGIBLE"

    # Weighted transparent match score (never presented as approval probability)
    if checks_total == 0:
        base_score = 75.0 if not failed else 15.0
    else:
        base_score = (checks_passed / checks_total) * 80.0

    jurisdiction_bonus = 15.0 if scheme.jurisdiction_level != "CENTRAL" and not failed else 10.0
    completeness_penalty = min(len(missing) * 8.0, 35.0)
    if status == "NOT_ELIGIBLE":
        score = max(5.0, round(base_score * 0.35, 1))
    else:
        score = max(10.0, min(98.0, round(base_score + jurisdiction_bonus - completeness_penalty + (5.0 if not missing else 0.0), 1)))

    return EvaluationResult(
        scheme=scheme,
        eligibility_status=status,
        match_score=score,
        explanation_reasons=reasons,
        missing_fields=sorted(set(missing)),
        failed_criteria=failed,
    )


def generate_recommendations(db: Session, profile: UserProfile | None, lang: str = "en") -> dict:
    """Evaluate all jurisdiction-eligible verified schemes and rank with alternatives."""
    query = (
        db.query(Scheme)
        .options(
            joinedload(Scheme.eligibility_rule),
            joinedload(Scheme.required_documents),
        )
    )
    schemes = _jurisdiction_filter(query, profile).all()

    evaluations = [evaluate_scheme_for_profile(s, profile) for s in schemes]

    # Sort: LIKELY_ELIGIBLE first, then MORE_INFO_REQUIRED, then NOT_ELIGIBLE; highest score first
    priority = {"LIKELY_ELIGIBLE": 0, "MORE_INFO_REQUIRED": 1, "NOT_ELIGIBLE": 2}
    evaluations.sort(key=lambda e: (priority[e.eligibility_status], -e.match_score))

    eligible_by_cat: dict = {}
    for ev in evaluations:
        if ev.eligibility_status == "LIKELY_ELIGIBLE":
            eligible_by_cat.setdefault(ev.scheme.category_id, []).append(ev.scheme)

    state_name = "All India (Central Schemes Only)"
    if profile and profile.state_ut_id:
        st = db.query(StateUT).filter(StateUT.id == profile.state_ut_id).first()
        if st:
            state_name = f"Central + {st.name} ({st.jurisdiction_type})"

    status_key_map = {
        "LIKELY_ELIGIBLE": "likely_eligible",
        "MORE_INFO_REQUIRED": "more_info_required",
        "NOT_ELIGIBLE": "not_eligible",
    }

    items = []
    recommended_cats: list[str] = []
    for ev in evaluations:
        alternatives = []
        if ev.eligibility_status == "NOT_ELIGIBLE":
            alternatives = [
                alt for alt in eligible_by_cat.get(ev.scheme.category_id, []) if alt.id != ev.scheme.id
            ][:2]
        elif ev.eligibility_status == "LIKELY_ELIGIBLE" and ev.scheme.category_id:
            cat_name = ev.scheme.category_id
            recommended_cats.append(str(cat_name))

        items.append(
            {
                "evaluation": ev,
                "status_label": t(lang, status_key_map[ev.eligibility_status]),
                "alternatives": alternatives,
            }
        )

    return {
        "advisory_notice": t(lang, "disclaimer"),
        "jurisdiction_scope": state_name,
        "total_evaluated": len(evaluations),
        "likely_eligible_count": sum(1 for e in evaluations if e.eligibility_status == "LIKELY_ELIGIBLE"),
        "more_info_required_count": sum(1 for e in evaluations if e.eligibility_status == "MORE_INFO_REQUIRED"),
        "not_eligible_count": sum(1 for e in evaluations if e.eligibility_status == "NOT_ELIGIBLE"),
        "items": items,
    }
