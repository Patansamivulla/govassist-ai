"""Verified Indian Education, Scholarship, Apprenticeship & Skill Opportunities Seed."""

from datetime import date
from sqlalchemy.orm import Session

from app.models.v2_modules import OpportunityListing

VERIFIED_OPPORTUNITIES = [
    {
        "code": "OPP-NSP-SCHOLAR-01",
        "title": "National Scholarship Portal (NSP) Central & State Scholarships",
        "opportunity_type": "SCHOLARSHIP",
        "jurisdiction_level": "CENTRAL",
        "min_education": "Class 9+ / Post-Matric / Higher Education",
        "min_age": 14,
        "max_age": 35,
        "annual_income_limit": 250000.0,
        "provider_name": "Ministry of Electronics & IT / Social Justice / Tribal / Minority Affairs",
        "stipend_or_grant": "Tuition reimbursement & maintenance allowance (varies by scheme & course)",
        "official_portal_url": "https://scholarships.gov.in/",
        "official_source_url": "https://scholarships.gov.in/",
        "last_verified_date": date(2026, 12, 1),
    },
    {
        "code": "OPP-NATS-APPR-02",
        "title": "National Apprenticeship Training Scheme (NATS 2.0)",
        "opportunity_type": "APPRENTICESHIP",
        "jurisdiction_level": "CENTRAL",
        "min_education": "Diploma / Graduate (Engineering, General Stream, Vocational)",
        "min_age": 18,
        "max_age": 35,
        "annual_income_limit": None,
        "provider_name": "Ministry of Education, Government of India (BOATs)",
        "stipend_or_grant": "Monthly apprenticeship stipend (minimum Rs. 8,000–Rs. 9,000+ per statutory norms)",
        "official_portal_url": "https://nats.education.gov.in/",
        "official_source_url": "https://nats.education.gov.in/",
        "last_verified_date": date(2026, 12, 1),
    },
    {
        "code": "OPP-PMKVY4-SKILL-03",
        "title": "Pradhan Mantri Kaushal Vikas Yojana 4.0 (Skill India Digital Hub)",
        "opportunity_type": "SKILL_TRAINING",
        "jurisdiction_level": "CENTRAL",
        "min_education": "Class 8+ / ITI / School or College Youth",
        "min_age": 15,
        "max_age": 45,
        "annual_income_limit": None,
        "provider_name": "Ministry of Skill Development & Entrepreneurship (MSDE / NSDC)",
        "stipend_or_grant": "Free NSQF-certified industry training, assessment & certification",
        "official_portal_url": "https://www.skillindiadigital.gov.in/",
        "official_source_url": "https://www.msde.gov.in/",
        "last_verified_date": date(2026, 12, 1),
    },
    {
        "code": "OPP-AICTE-PRAGATI-04",
        "title": "AICTE Pragati Scholarship for Girl Students (Technical Degree/Diploma)",
        "opportunity_type": "SCHOLARSHIP",
        "jurisdiction_level": "CENTRAL",
        "min_education": "Admitted to 1st/2nd year AICTE-approved Degree/Diploma",
        "min_age": 16,
        "max_age": 30,
        "annual_income_limit": 800000.0,
        "provider_name": "All India Council for Technical Education (AICTE)",
        "stipend_or_grant": "Rs. 50,000 per annum per year of study (max 4 years Degree / 3 years Diploma)",
        "official_portal_url": "https://scholarships.gov.in/",
        "official_source_url": "https://www.aicte-india.org/",
        "last_verified_date": date(2026, 12, 1),
    },
    {
        "code": "OPP-NAPS-APPR-05",
        "title": "National Apprenticeship Promotion Scheme (NAPS-2)",
        "opportunity_type": "APPRENTICESHIP",
        "jurisdiction_level": "CENTRAL",
        "min_education": "Class 5 to ITI / Diploma / Graduate",
        "min_age": 14,
        "max_age": 35,
        "annual_income_limit": None,
        "provider_name": "Ministry of Skill Development & Entrepreneurship",
        "stipend_or_grant": "Up to Rs. 1,500/month central DBT stipend support to apprentice + employer stipend",
        "official_portal_url": "https://www.apprenticeshipindia.gov.in/",
        "official_source_url": "https://www.apprenticeshipindia.gov.in/",
        "last_verified_date": date(2026, 12, 1),
    },
    {
        "code": "OPP-NCS-CAREER-06",
        "title": "National Career Service (NCS) Verified Public Job & Career Portal",
        "opportunity_type": "CAREER_PORTAL",
        "jurisdiction_level": "CENTRAL",
        "min_education": "All Education Levels",
        "min_age": 18,
        "max_age": 60,
        "annual_income_limit": None,
        "provider_name": "Ministry of Labour & Employment",
        "stipend_or_grant": "Free national job matching, career counselling & Model Career Centre linkage",
        "official_portal_url": "https://www.ncs.gov.in/",
        "official_source_url": "https://www.ncs.gov.in/",
        "last_verified_date": date(2026, 12, 1),
    },
]


def seed_opportunities(db: Session) -> None:
    """Idempotently seed verified national education and career opportunities."""
    for item in VERIFIED_OPPORTUNITIES:
        existing = db.query(OpportunityListing).filter(OpportunityListing.code == item["code"]).first()
        if not existing:
            db.add(OpportunityListing(**item))
    db.commit()
