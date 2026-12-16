"""Idempotent seed loader for all 36 Indian States/UTs, categories, ministries, and verified official schemes."""

from datetime import date, datetime, timezone
import hashlib

from sqlalchemy.orm import Session

from app.core.database import Base, SessionLocal, engine
from app.core.security import hash_password
from app.models import (
    Department,
    District,
    Document,
    EligibilityRule,
    GovernmentOffice,
    MandalTaluk,
    Ministry,
    Notification,
    OfficeVerificationRecord,
    OfficerDesignation,
    OfficialSource,
    Scheme,
    SchemeApplicationStep,
    SchemeCategory,
    SchemeDocument,
    SchemeOfficeRequirement,
    StateUT,
    UserAccount,
    UserProfile,
)
from app.seeds.jurisdictions_36 import ALL_STATES_AND_UTS, AP_MANDALS_BY_DISTRICT, SAMPLE_DISTRICTS_BY_CODE

CATEGORIES = [
    ("education-scholarships", "Education and Scholarships", "Scholarships, tuition support, and student welfare"),
    ("agriculture-farmers", "Agriculture and Farmers", "Farmer income support, crop insurance, and input subsidies"),
    ("women-empowerment", "Women Empowerment", "Maternity, savings, and women-led welfare initiatives"),
    ("employment", "Employment and Skill Development", "Artisan training, livelihood, and employment programs"),
    ("healthcare", "Healthcare", "Health insurance, maternal care, and hospital coverage"),
    ("housing", "Housing", "Urban and rural affordable housing assistance"),
    ("business-entrepreneurship", "Business and Entrepreneurship", "Micro-enterprise loans and self-employment credit"),
    ("senior-citizens", "Senior Citizens", "Old-age pensions and elderly social security"),
    ("social-welfare", "Social Welfare", "Disability, widow, and vulnerable household support"),
    ("financial-assistance", "Financial Assistance", "Direct benefit transfers, pension savings, and credit"),
]

DOCUMENTS_CATALOG = [
    ("AADHAAR_CARD", "Aadhaar Card (Identity & e-KYC)", "UIDAI / Aadhaar Seva Kendra"),
    ("RATION_CARD", "Ration Card / White Rice Card", "State Civil Supplies / Grama Ward Sachivalayam"),
    ("INCOME_CERTIFICATE", "Income Certificate", "Tehsildar / Mandal Revenue Office (MRO) / e-Seva"),
    ("CASTE_CERTIFICATE", "Caste / Community Certificate", "Tehsildar / Mandal Revenue Office (MRO)"),
    ("DOMICILE_CERTIFICATE", "Domicile / Residence Certificate", "Tehsildar / Mandal Revenue Office (MRO)"),
    ("LAND_RECORDS", "Landholding Records (Khasra/Khatauni / Pattadar Passbook / 1B)", "State Revenue Department / MeeSeva / RBK"),
    ("BANK_PASSBOOK", "Bank / Post Office Savings Passbook (DBT/Aadhaar Linked)", "Bank Branch / India Post"),
    ("BIRTH_CERTIFICATE", "Birth Certificate", "Municipal Corporation / Gram Panchayat"),
    ("EDUCATION_MARKSHEET", "Previous Qualifying Marksheet & Bonafide Certificate", "School / College / University"),
    ("BUSINESS_PROOF", "Business Registration / Udyam / Trade Proof", "Udyam Portal / Local Municipal Authority"),
    ("DISABILITY_CERTIFICATE", "Medical / Disability Certificate (UDID / SADAREM)", "District Medical Board / SADAREM"),
    ("MCP_CARD", "Mother and Child Protection (MCP) Card", "Anganwadi Centre / PHC / ASHA Worker"),
]


def _hash(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()[:32]


def seed_all(db: Session) -> None:
    now = datetime.now(timezone.utc)

    # 1. Seed all 28 States + 8 UTs
    state_map: dict[str, StateUT] = {}
    for code, name, jtype, region, portal in ALL_STATES_AND_UTS:
        obj = db.query(StateUT).filter(StateUT.code == code).first()
        if not obj:
            obj = StateUT(code=code, name=name, jurisdiction_type=jtype, region=region, official_portal_url=portal)
            db.add(obj)
            db.flush()
        state_map[code] = obj

    # Districts & AP Mandals
    district_map: dict[str, District] = {}
    for code, districts in SAMPLE_DISTRICTS_BY_CODE.items():
        st = state_map[code]
        for dname in districts:
            d = db.query(District).filter(District.state_ut_id == st.id, District.name == dname).first()
            if not d:
                d = District(state_ut_id=st.id, name=dname)
                db.add(d)
                db.flush()
            district_map[f"{code}:{dname}"] = d
            if code == "AP" and dname in AP_MANDALS_BY_DISTRICT:
                for mname in AP_MANDALS_BY_DISTRICT[dname]:
                    m = db.query(MandalTaluk).filter(MandalTaluk.district_id == d.id, MandalTaluk.name == mname).first()
                    if not m:
                        db.add(MandalTaluk(district_id=d.id, name=mname))
    db.flush()

    # 2. Seed Categories
    cat_map: dict[str, SchemeCategory] = {}
    for slug, name, desc in CATEGORIES:
        c = db.query(SchemeCategory).filter(SchemeCategory.slug == slug).first()
        if not c:
            c = SchemeCategory(slug=slug, name=name, description=desc)
            db.add(c)
            db.flush()
        cat_map[slug] = c

    # 3. Seed Documents
    doc_map: dict[str, Document] = {}
    for code, name, auth in DOCUMENTS_CATALOG:
        doc = db.query(Document).filter(Document.code == code).first()
        if not doc:
            doc = Document(code=code, name=name, default_issuing_authority=auth)
            db.add(doc)
            db.flush()
        doc_map[code] = doc

    # 4. Remove old demo/duplicate accounts so user state starts fresh; grant ADMIN to samivullasami02@gmail.com
    db.query(UserAccount).filter(UserAccount.email.in_(["admin@govassist.in", "citizen.ap@govassist.in"])).delete(
        synchronize_session=False
    )
    seen_emails: set[str] = set()
    for acc in db.query(UserAccount).order_by(UserAccount.created_at.asc()).all():
        norm = acc.email.strip().lower()
        if norm in seen_emails:
            db.delete(acc)
            continue
        seen_emails.add(norm)
        if norm == "samivullasami02@gmail.com" and acc.role != "ADMIN":
            acc.role = "ADMIN"
    db.flush()

    def get_or_create_ministry_dept(min_name: str, dept_name: str, level: str, state_code: str | None, portal: str):
        m = db.query(Ministry).filter(Ministry.name == min_name).first()
        if not m:
            m = Ministry(name=min_name, level=level, official_portal_url=portal)
            db.add(m)
            db.flush()
        st_id = state_map[state_code].id if state_code else None
        d = db.query(Department).filter(Department.name == dept_name, Department.state_ut_id == st_id).first()
        if not d:
            d = Department(ministry_id=m.id, state_ut_id=st_id, name=dept_name, official_portal_url=portal)
            db.add(d)
            db.flush()
        return m, d

    def get_or_create_officer(dept: Department, title: str, jlevel: str, resp: str, source_url: str):
        off = db.query(OfficerDesignation).filter(OfficerDesignation.title == title, OfficerDesignation.department_id == dept.id).first()
        if not off:
            off = OfficerDesignation(
                department_id=dept.id,
                title=title,
                jurisdiction_level=jlevel,
                verification_responsibility=resp,
                official_source_url=source_url,
                verification_status="VERIFIED",
            )
            db.add(off)
            db.flush()
        return off

    # 5. Verified Official Reference Schemes (Central + Andhra Pradesh)
    schemes_seed = [
        {
            "scheme_code": "CENT-PMKISAN-001",
            "scheme_name": "Pradhan Mantri Kisan Samman Nidhi (PM-KISAN)",
            "slug": "pm-kisan",
            "jurisdiction_level": "CENTRAL",
            "state_code": None,
            "category_slug": "agriculture-farmers",
            "ministry": "Ministry of Agriculture & Farmers Welfare",
            "department": "Department of Agriculture & Farmers Welfare",
            "portal": "https://pmkisan.gov.in/",
            "source_url": "https://www.myscheme.gov.in/schemes/pm-kisan",
            "description": "Central Sector scheme providing income support to all landholding farmer families across India having cultivable land in their names, subject to exclusion criteria.",
            "target_beneficiaries": "Landholding farmer families with cultivable land",
            "benefits_summary": "Financial support of Rs. 6,000 per year in three equal installments of Rs. 2,000 each via Direct Benefit Transfer (DBT).",
            "benefit_type": "DIRECT_INCOME_SUPPORT",
            "application_mode": "BOTH",
            "application_procedure": "Register online via pmkisan.gov.in (New Farmer Registration) with e-KYC, or apply through local Common Service Centre (CSC) / Village Agriculture Assistant / State Nodal Officer with landholding records.",
            "where_to_apply": "Online at pmkisan.gov.in or offline via nearest CSC / State Agriculture Office / Grama Sachivalayam (RBK in AP).",
            "post_submission_steps": "Complete Aadhaar e-KYC and verify land seeding status with the District/Mandal Revenue & Agriculture Nodal Officer.",
            "status_tracking_guide": "Check 'Know Your Status' on pmkisan.gov.in using your Registration Number.",
            "rules": {
                "min_age": 18,
                "max_age": None,
                "annual_income_limit": None,
                "gender_restriction": "ANY",
                "residence_type": "BOTH",
                "requires_farmer": True,
                "eligibility_summary": "Indian farmer family holding cultivable land; excludes constitutional post holders, government employees (except Group D/MTS), income tax payers, and registered professionals (doctors, engineers, lawyers, CAs).",
                "exclusions_text": "Institutional landholders, serving/retired govt employees (excluding Group D/MTS), and income-tax payers are excluded.",
            },
            "docs": [
                ("AADHAAR_CARD", True, "ORIGINAL", "UIDAI / Aadhaar Seva Kendra", "Mandatory for e-KYC authentication."),
                ("LAND_RECORDS", True, "BOTH", "Mandal Revenue Office (MRO) / MeeSeva", "Khasra/Khatauni or Pattadar Passbook proving cultivable land ownership."),
                ("BANK_PASSBOOK", True, "PHOTOCOPY", "Bank Branch", "Aadhaar-seeded savings bank account for DBT credit."),
            ],
            "steps": [
                (1, "Verify Land & e-KYC Readiness", "Ensure land ownership records are mutated in your name and mobile number is linked for OTP e-KYC.", "Landholding papers & Aadhaar for e-KYC", "Mandal Revenue / Village Agriculture Officer", True, "Land verification and seeding endorsement by State Nodal / Revenue Officer is required before disbursement.", "Mandal Revenue Office / CSC / RBK"),
                (2, "Submit Farmer Registration", "Apply online at pmkisan.gov.in ('New Farmer Registration') or visit an authorized CSC / Village Agriculture Office to enter state, district, block, village, and land details.", "Registration acknowledgment slip", "Common Service Centre (CSC) / State Nodal Officer", None, None, "CSC / pmkisan.gov.in"),
                (3, "State Nodal Verification & Status Tracking", "Wait for State/District Nodal verification of land records and track installment status on pmkisan.gov.in ('Know Your Status').", "Registration ID for tracking", "State Nodal Officer (PM-KISAN)", None, None, "Online Portal"),
            ],
        },
        {
            "scheme_code": "CENT-PMAYU-002",
            "scheme_name": "Pradhan Mantri Awas Yojana - Urban (PMAY-U)",
            "slug": "pradhan-mantri-awas-yojana-urban",
            "jurisdiction_level": "CENTRAL",
            "state_code": None,
            "category_slug": "housing",
            "ministry": "Ministry of Housing and Urban Affairs",
            "department": "Department of Housing and Urban Affairs",
            "portal": "https://pmaymis.gov.in/",
            "source_url": "https://www.myscheme.gov.in/schemes/pradhan-mantri-awas-yojana-urban",
            "description": "Housing for All mission supporting eligible urban families who do not own a pucca house anywhere in India.",
            "target_beneficiaries": "EWS, LIG, and MIG urban households without a pucca house",
            "benefits_summary": "Central assistance / interest subsidy for construction, enhancement, or purchase of an affordable pucca house.",
            "benefit_type": "HOUSING_SUBSIDY",
            "application_mode": "BOTH",
            "application_procedure": "Apply online at pmaymis.gov.in ('Citizen Assessment') or visit your Urban Local Body (ULB) / Municipal Office or CSC.",
            "where_to_apply": "pmaymis.gov.in or Municipal Corporation / ULB / CSC.",
            "post_submission_steps": "Print the Citizen Assessment acknowledgement and cooperate with ULB geo-tagging and household verification.",
            "status_tracking_guide": "Track Assessment Status at pmaymis.gov.in using Assessment ID or Name & Mobile.",
            "rules": {
                "min_age": 18,
                "max_age": None,
                "annual_income_limit": 600000.0,
                "gender_restriction": "ANY",
                "residence_type": "URBAN",
                "must_not_own_pucca_house": True,
                "eligibility_summary": "Urban family must not own a pucca house anywhere in India; EWS (annual income up to Rs. 3L), LIG (Rs. 3L-6L), MIG tiers per PMAY-U norms.",
                "exclusions_text": "Beneficiary family owning a pucca house anywhere in India or having already availed central housing assistance is excluded.",
            },
            "docs": [
                ("AADHAAR_CARD", True, "PHOTOCOPY", "UIDAI", "Aadhaar of applicant and family members."),
                ("INCOME_CERTIFICATE", True, "ORIGINAL", "MRO / Tehsildar / Municipal e-Seva", "Valid household annual income proof."),
                ("BANK_PASSBOOK", True, "PHOTOCOPY", "Bank Branch", "Savings account details."),
            ],
            "steps": [
                (1, "Complete Citizen Assessment", "Visit pmaymis.gov.in -> Citizen Assessment or an authorized ULB/CSC desk and fill household and income details.", "Aadhaar & Income Certificate", "Urban Local Body (ULB) Municipal Commissioner / Housing Cell", None, None, "Municipal Office / CSC"),
                (2, "Field Verification & Geo-Tagging", "Municipal/ULB officials verify residence and non-ownership of a pucca house and attach geo-tagged photos.", "Self-declaration / Affidavit of no pucca house", "ULB Verification Officer / Ward Planner", True, "ULB approval and state SLSMC sanctioning required before fund release.", "Urban Local Body (ULB)"),
            ],
        },
        {
            "scheme_code": "CENT-PMJAY-003",
            "scheme_name": "Ayushman Bharat - Pradhan Mantri Jan Arogya Yojana (PM-JAY)",
            "slug": "ayushman-bharat-pm-jay",
            "jurisdiction_level": "CENTRAL",
            "state_code": None,
            "category_slug": "healthcare",
            "ministry": "Ministry of Health and Family Welfare",
            "department": "National Health Authority (NHA)",
            "portal": "https://beneficiary.nha.gov.in/",
            "source_url": "https://www.myscheme.gov.in/schemes/ayushman-bharat-pm-jay",
            "description": "World's largest health assurance scheme providing cashless secondary and tertiary hospitalization cover to vulnerable families listed under SECC 2011 / state convergence criteria.",
            "target_beneficiaries": "Deprived rural/urban families under SECC 2011 and eligible senior/vulnerable groups",
            "benefits_summary": "Health cover up to Rs. 5,00,000 per family per year for secondary and tertiary care hospitalization across empanelled public and private hospitals.",
            "benefit_type": "HEALTH_INSURANCE",
            "application_mode": "BOTH",
            "application_procedure": "Check eligibility at beneficiary.nha.gov.in, complete Aadhaar e-KYC to generate the Ayushman Card, or visit an Ayushman Mitra desk at any empanelled hospital / CSC.",
            "where_to_apply": "beneficiary.nha.gov.in, Ayushman App, CSC, or Ayushman Mitra at empanelled hospitals.",
            "post_submission_steps": "Download Ayushman Card after e-KYC approval and present it at empanelled hospitals for cashless treatment.",
            "status_tracking_guide": "Log in to beneficiary.nha.gov.in to view Card Status ('Approved' / 'Pending').",
            "rules": {
                "min_age": None,
                "max_age": None,
                "annual_income_limit": 250000.0,
                "gender_restriction": "ANY",
                "residence_type": "BOTH",
                "requires_bpl": True,
                "eligibility_summary": "Included based on SECC 2011 deprivation/occupational criteria (rural kutcha/landless/SC-ST/disabled households and specified urban worker categories) and eligible BPL/state convergence lists.",
                "exclusions_text": "Formal sector / affluent households outside SECC 2011 or state convergence categories are excluded unless eligible under senior citizen Vaya Vandana norms.",
            },
            "docs": [
                ("AADHAAR_CARD", True, "ORIGINAL", "UIDAI", "Mandatory for biometric/OTP e-KYC."),
                ("RATION_CARD", True, "ORIGINAL", "State Civil Supplies", "Family identity verification against SECC/State database."),
            ],
            "steps": [
                (1, "Verify Family Eligibility & Complete e-KYC", "Search your family on beneficiary.nha.gov.in or at an Ayushman Mitra kiosk using Ration Card / Aadhaar.", "Aadhaar & Ration Card", "Ayushman Mitra / State Health Agency Verifier", None, None, "Empanelled Hospital Kiosk / CSC"),
                (2, "Download Approved Ayushman Card", "Once State Health Agency approves e-KYC, download your Ayushman Card from beneficiary.nha.gov.in.", "Approved e-KYC reference", "State Health Agency (SHA)", None, None, "Online Portal"),
            ],
        },
        {
            "scheme_code": "CENT-PMS-004",
            "scheme_name": "Post Matric Scholarship Scheme (Central / NSP)",
            "slug": "post-matric-scholarship-nsp",
            "jurisdiction_level": "CENTRAL",
            "state_code": None,
            "category_slug": "education-scholarships",
            "ministry": "Ministry of Social Justice and Empowerment",
            "department": "Department of Social Justice and Empowerment",
            "portal": "https://scholarships.gov.in/",
            "source_url": "https://scholarships.gov.in/",
            "description": "Financial support to eligible students from SC, ST, OBC, EBC, and Minority backgrounds pursuing recognized post-matriculation or higher education courses.",
            "target_beneficiaries": "Students studying Class 11, Class 12, UG, PG, or professional courses",
            "benefits_summary": "Reimbursement of compulsory non-refundable fees and academic maintenance allowance credited via DBT.",
            "benefit_type": "SCHOLARSHIP",
            "application_mode": "ONLINE",
            "application_procedure": "Register for OTR (One Time Registration) on scholarships.gov.in or your State Scholarship Portal, fill the academic application, upload certificates, and submit for Institute Nodal verification.",
            "where_to_apply": "National Scholarship Portal (scholarships.gov.in) or respective State Scholarship Portal.",
            "post_submission_steps": "Submit printed application & documents to your College/Institute Nodal Officer for Level-1 verification.",
            "status_tracking_guide": "Track verification levels (Institute -> District -> State -> PFMS DBT) on scholarships.gov.in.",
            "rules": {
                "min_age": 15,
                "max_age": 35,
                "annual_income_limit": 250000.0,
                "gender_restriction": "ANY",
                "education_requirement": "Passed Class 10 / Enrolled in Post-Matric Course",
                "residence_type": "BOTH",
                "requires_student": True,
                "social_category_tags": ["SC", "ST", "OBC", "EWS", "MINORITY"],
                "eligibility_summary": "Must have passed Class 10, be enrolled in a recognized post-matric course, belong to eligible SC/ST/OBC/EBC/Minority category, and meet annual family income limits (generally up to Rs. 2.50 Lakh for SC/ST).",
                "exclusions_text": "Students pursuing courses through unapproved institutions or exceeding income ceilings are ineligible.",
            },
            "docs": [
                ("AADHAAR_CARD", True, "PHOTOCOPY", "UIDAI", "Required for OTR authentication."),
                ("INCOME_CERTIFICATE", True, "ORIGINAL", "Tehsildar / MRO", "Issued by competent state revenue authority."),
                ("CASTE_CERTIFICATE", True, "ORIGINAL", "Tehsildar / MRO", "Community/Caste proof."),
                ("EDUCATION_MARKSHEET", True, "BOTH", "School / College", "Previous marksheet, fee receipt & Bonafide certificate."),
                ("BANK_PASSBOOK", True, "PHOTOCOPY", "Bank Branch", "Student Aadhaar-seeded bank account."),
            ],
            "steps": [
                (1, "Complete OTR & Online Application", "Register on scholarships.gov.in, complete Aadhaar face/OTP OTR, and fill academic & income details.", "Marksheet, Income & Caste Certificates", "Institute Nodal Officer (School/College)", True, "Institute Nodal Officer verification and Bonafide attestation are mandatory before district/state scrutiny.", "College / School Scholarship Cell"),
                (2, "District & State Welfare Verification", "District/State Welfare department verifies income, caste, and bank seeding for DBT sanction.", "Submitted online application ID", "District Social Welfare Officer", None, None, "District Welfare Office"),
            ],
        },
        {
            "scheme_code": "CENT-SSY-005",
            "scheme_name": "Sukanya Samriddhi Yojana (SSY)",
            "slug": "sukanya-samriddhi-yojana",
            "jurisdiction_level": "CENTRAL",
            "state_code": None,
            "category_slug": "women-empowerment",
            "ministry": "Ministry of Finance",
            "department": "Department of Economic Affairs / National Savings Institute",
            "portal": "https://www.nsiindia.gov.in/",
            "source_url": "https://www.nsiindia.gov.in/",
            "description": "Small-savings scheme under Beti Bachao, Beti Padhao designed for long-term education and marriage savings of a girl child.",
            "target_beneficiaries": "Parents or legal guardians of a girl child below 10 years of age",
            "benefits_summary": "Government-backed high-interest savings account with tax benefits under Section 80C and tax-free maturity proceeds.",
            "benefit_type": "SAVINGS_SCHEME",
            "application_mode": "OFFLINE",
            "application_procedure": "Obtain SSY Form-1 at any India Post Office or authorized Public/Private Bank branch, attach girl child's birth certificate and guardian KYC, and deposit initial amount (minimum Rs. 250).",
            "where_to_apply": "Any authorized India Post Office branch or participating Commercial Bank branch.",
            "post_submission_steps": "Collect the official SSY Passbook and make annual deposits (Rs. 250 to Rs. 1,50,000 per financial year).",
            "status_tracking_guide": "Track balance via Post Office / Bank passbook or official India Post / Bank net-banking portal.",
            "rules": {
                "min_age": 0,
                "max_age": 9,
                "annual_income_limit": None,
                "gender_restriction": "FEMALE",
                "residence_type": "BOTH",
                "eligibility_summary": "Account opened by parent/legal guardian in the name of a resident Indian girl child strictly under 10 years of age (max 2 accounts per family, except twins/triplets).",
                "exclusions_text": "Girl child aged 10 years or above at opening, or NRI children, are not eligible.",
            },
            "docs": [
                ("BIRTH_CERTIFICATE", True, "BOTH", "Municipal Corporation / Gram Panchayat", "Mandatory age proof of girl child."),
                ("AADHAAR_CARD", True, "PHOTOCOPY", "UIDAI", "Guardian identity & address KYC."),
            ],
            "steps": [
                (1, "Visit Post Office or Authorized Bank", "Request SSY Account Opening Form-1 at nearest India Post Office or participating bank branch.", "Girl child's Birth Certificate & Guardian KYC", "Postmaster / Authorized Bank Branch Officer", True, "Parent/Guardian signature on Form-1 and branch officer KYC verification are required.", "India Post Office / Authorized Bank"),
            ],
        },
        {
            "scheme_code": "CENT-PMMY-006",
            "scheme_name": "Pradhan Mantri MUDRA Yojana (PMMY)",
            "slug": "pradhan-mantri-mudra-yojana",
            "jurisdiction_level": "CENTRAL",
            "state_code": None,
            "category_slug": "business-entrepreneurship",
            "ministry": "Ministry of Finance",
            "department": "Department of Financial Services",
            "portal": "https://www.jansamarth.in/",
            "source_url": "https://www.myscheme.gov.in/schemes/pmmy",
            "description": "Collateral-free institutional micro-credit for non-corporate, non-farm small and micro enterprises across Shishu, Kishore, Tarun, and Tarun Plus tiers.",
            "target_beneficiaries": "Small business owners, shopkeepers, artisans, service & manufacturing entrepreneurs",
            "benefits_summary": "Collateral-free business loans up to Rs. 20 Lakhs (Shishu <= 50k, Kishore 50k-5L, Tarun 5L-10L, Tarun Plus up to 20L for repeat borrowers).",
            "benefit_type": "CREDIT_LOAN",
            "application_mode": "BOTH",
            "application_procedure": "Apply online via JanSamarth (jansamarth.in) or UdyamiMitra (udyamimitra.in), or submit the Mudra Loan Form directly at a Public/Private Bank, RRB, or MFI.",
            "where_to_apply": "JanSamarth / UdyamiMitra online portals or any Scheduled Commercial Bank / RRB branch.",
            "post_submission_steps": "Compare lender offers on JanSamarth, visit selected bank branch with business proof for appraisal, and execute loan agreement.",
            "status_tracking_guide": "Track application status directly on jansamarth.in or udyamimitra.in dashboard.",
            "rules": {
                "min_age": 18,
                "max_age": 65,
                "annual_income_limit": None,
                "gender_restriction": "ANY",
                "residence_type": "BOTH",
                "eligibility_summary": "Any Indian citizen or micro-enterprise with a viable non-farm income-generating business plan and no bank loan default history.",
                "exclusions_text": "Applicants who have defaulted with any bank or financial institution are ineligible.",
            },
            "docs": [
                ("AADHAAR_CARD", True, "PHOTOCOPY", "UIDAI", "KYC Identity & Address proof."),
                ("BUSINESS_PROOF", True, "BOTH", "Udyam Registration Portal / Municipality", "Business registration, trade license, or Udyam certificate."),
                ("BANK_PASSBOOK", True, "PHOTOCOPY", "Bank Branch", "Last 6-12 months bank statement."),
            ],
            "steps": [
                (1, "Submit Loan Application on JanSamarth / Bank", "Register on jansamarth.in, select Business Activity Loan (PMMY), enter project cost & business details.", "Identity KYC & Business Proof", "Bank Branch Credit Manager", True, "Bank branch credit appraisal and sanction approval required.", "Commercial Bank / JanSamarth Portal"),
            ],
        },
        {
            "scheme_code": "CENT-PMV-007",
            "scheme_name": "PM Vishwakarma Scheme",
            "slug": "pm-vishwakarma",
            "jurisdiction_level": "CENTRAL",
            "state_code": None,
            "category_slug": "employment",
            "ministry": "Ministry of Micro, Small and Medium Enterprises",
            "department": "Office of Development Commissioner (MSME)",
            "portal": "https://pmvishwakarma.gov.in/",
            "source_url": "https://www.myscheme.gov.in/schemes/pm-vishwakarma",
            "description": "End-to-end support for traditional artisans and craftspeople working with hands and tools across 18 designated traditional trades.",
            "target_beneficiaries": "Self-employed traditional artisans (carpenter, blacksmith, potter, tailor, mason, goldsmith, etc.)",
            "benefits_summary": "PM Vishwakarma Certificate & ID, Rs. 15,000 toolkit e-voucher, Rs. 500/day training stipend, and collateral-free enterprise loan up to Rs. 3 Lakhs at 5% interest.",
            "benefit_type": "SKILL_AND_CREDIT",
            "application_mode": "BOTH",
            "application_procedure": "Register through the nearest Common Service Centre (CSC) with Aadhaar biometric e-KYC on pmvishwakarma.gov.in.",
            "where_to_apply": "Nearest Common Service Centre (CSC) via pmvishwakarma.gov.in.",
            "post_submission_steps": "Undergo 3-tier verification (Gram Panchayat/ULB -> District Implementation Committee -> Screening Committee) before skill training.",
            "status_tracking_guide": "Check verification stage on pmvishwakarma.gov.in using Mobile OTP.",
            "rules": {
                "min_age": 18,
                "max_age": None,
                "annual_income_limit": None,
                "gender_restriction": "ANY",
                "residence_type": "BOTH",
                "requires_artisan": True,
                "eligibility_summary": "Self-employed artisan working with hands and tools in one of 18 designated trades; max 1 member per family; government employees and family members excluded.",
                "exclusions_text": "Government employees and their family members, or more than one member per family, are excluded.",
            },
            "docs": [
                ("AADHAAR_CARD", True, "ORIGINAL", "UIDAI", "Biometric e-KYC at CSC."),
                ("RATION_CARD", True, "PHOTOCOPY", "State Civil Supplies", "Family unit verification."),
                ("BANK_PASSBOOK", True, "PHOTOCOPY", "Bank Branch", "Aadhaar-linked bank account."),
            ],
            "steps": [
                (1, "CSC Biometric Registration", "Visit nearest CSC with Aadhaar, Ration Card, and Bank Passbook to submit PM Vishwakarma trade registration.", "Aadhaar, Ration Card & Bank Passbook", "Gram Panchayat / ULB Verification Officer", True, "3-stage verification by Gram Panchayat/ULB, District Implementation Committee, and Screening Committee is required.", "Common Service Centre (CSC) / Gram Panchayat"),
            ],
        },
        {
            "scheme_code": "CENT-PMMVY-008",
            "scheme_name": "Pradhan Mantri Matru Vandana Yojana (PMMVY)",
            "slug": "pmmvy",
            "jurisdiction_level": "CENTRAL",
            "state_code": None,
            "category_slug": "women-empowerment",
            "ministry": "Ministry of Women and Child Development",
            "department": "Department of Women and Child Development",
            "portal": "https://pmmvy.wcd.gov.in/",
            "source_url": "https://www.myscheme.gov.in/schemes/pmmvy",
            "description": "Maternity benefit programme providing partial wage-loss compensation and health-seeking incentives to pregnant women and lactating mothers.",
            "target_beneficiaries": "Pregnant women and lactating mothers aged 19+ from disadvantaged/eligible sections",
            "benefits_summary": "Rs. 5,000 in installments for the first living child and Rs. 6,000 for the second child if it is a girl child (under Mission Shakti).",
            "benefit_type": "MATERNITY_BENEFIT",
            "application_mode": "BOTH",
            "application_procedure": "Register via nearest Anganwadi Centre (AWC) / ASHA worker or online through the PMMVY citizen portal (pmmvy.wcd.gov.in).",
            "where_to_apply": "Anganwadi Centre (AWC), ASHA / ANM health facility, or pmmvy.wcd.gov.in.",
            "post_submission_steps": "Complete timely antenatal check-ups (ANC) and child immunization recorded in the MCP Card.",
            "status_tracking_guide": "Track installment release on pmmvy.wcd.gov.in or through your Anganwadi Worker.",
            "rules": {
                "min_age": 19,
                "max_age": 50,
                "annual_income_limit": 800000.0,
                "gender_restriction": "FEMALE",
                "residence_type": "BOTH",
                "requires_pregnant_or_lactating": True,
                "eligibility_summary": "Pregnant women & lactating mothers aged 19+ meeting disadvantaged/income norms (e.g., BPL, SC/ST, e-Shram, PM-JAY, or family income below Rs. 8L); excludes regular govt/PSU employees.",
                "exclusions_text": "Regular Central/State Govt or PSU employees receiving paid maternity leave are excluded.",
            },
            "docs": [
                ("AADHAAR_CARD", True, "PHOTOCOPY", "UIDAI", "Beneficiary Aadhaar."),
                ("MCP_CARD", True, "BOTH", "Anganwadi Centre / PHC", "Mother & Child Protection Card showing LMP and ANC dates."),
                ("INCOME_CERTIFICATE", False, "PHOTOCOPY", "MRO / Tehsildar", "Required if claiming under Rs. 8L income criteria."),
                ("BANK_PASSBOOK", True, "PHOTOCOPY", "Bank Branch", "Aadhaar-linked personal bank/post office account."),
            ],
            "steps": [
                (1, "Register Pregnancy at Anganwadi / PMMVY Portal", "Submit MCP Card details and eligibility proof through your Anganwadi Worker or pmmvy.wcd.gov.in.", "Aadhaar, MCP Card & Bank Passbook", "Child Development Project Officer (CDPO) / AWC Supervisor", True, "CDPO / Sector Supervisor verification of MCP Card and ANC milestones is required.", "Anganwadi Centre / ICDS CDPO Office"),
            ],
        },
        {
            "scheme_code": "CENT-APY-009",
            "scheme_name": "Atal Pension Yojana (APY)",
            "slug": "atal-pension-yojana",
            "jurisdiction_level": "CENTRAL",
            "state_code": None,
            "category_slug": "financial-assistance",
            "ministry": "Ministry of Finance",
            "department": "Department of Financial Services / PFRDA",
            "portal": "https://www.jansuraksha.gov.in/",
            "source_url": "https://www.myscheme.gov.in/schemes/apy",
            "description": "Guaranteed minimum monthly pension scheme targeted at unorganized sector workers ensuring old-age financial security from age 60.",
            "target_beneficiaries": "Unorganized sector Indian citizens aged 18 to 40 years (non-income-tax payers)",
            "benefits_summary": "Guaranteed minimum monthly pension of Rs. 1,000 to Rs. 5,000 starting at age 60 based on contribution tier.",
            "benefit_type": "PENSION_SAVINGS",
            "application_mode": "BOTH",
            "application_procedure": "Enroll via your Savings Bank Branch, Post Office, or Bank Net-Banking / e-APY portal using Aadhaar-linked savings account.",
            "where_to_apply": "Any Bank Branch / Post Office holding your savings account or e-APY digital onboarding.",
            "post_submission_steps": "Maintain monthly/quarterly auto-debit balance and download your PRAN (Permanent Retirement Account Number).",
            "status_tracking_guide": "Check APY statement and PRAN details via PFRDA APY mobile app or NSDL CRA portal.",
            "rules": {
                "min_age": 18,
                "max_age": 40,
                "annual_income_limit": None,
                "gender_restriction": "ANY",
                "residence_type": "BOTH",
                "eligibility_summary": "Indian citizen aged 18–40 years with an Aadhaar-linked savings bank/post office account; must not be an income-tax payer.",
                "exclusions_text": "Income-tax payers (from Oct 2022 onwards) and individuals outside 18-40 years are ineligible.",
            },
            "docs": [
                ("AADHAAR_CARD", True, "PHOTOCOPY", "UIDAI", "Primary KYC document."),
                ("BANK_PASSBOOK", True, "ORIGINAL", "Bank / Post Office", "Active savings account for auto-debit."),
            ],
            "steps": [
                (1, "Submit APY Enrollment Form at Bank", "Visit your bank branch or use net banking to opt for Rs. 1,000–5,000 pension slab and nominate beneficiary.", "Aadhaar & Savings Bank Account", "Bank Branch Officer / Business Correspondent", True, "Subscriber auto-debit mandate signature required.", "Bank Branch / India Post"),
            ],
        },
        {
            "scheme_code": "CENT-IGNOAPS-010",
            "scheme_name": "Indira Gandhi National Old Age Pension Scheme (IGNOAPS)",
            "slug": "ignoaps",
            "jurisdiction_level": "CENTRAL",
            "state_code": None,
            "category_slug": "senior-citizens",
            "ministry": "Ministry of Rural Development",
            "department": "Department of Rural Development (NSAP)",
            "portal": "https://nsap.nic.in/",
            "source_url": "https://www.myscheme.gov.in/schemes/ignoaps",
            "description": "Non-contributory social assistance pension scheme for elderly citizens aged 60+ belonging to Below Poverty Line (BPL) households.",
            "target_beneficiaries": "Senior citizens aged 60 years and above belonging to BPL households",
            "benefits_summary": "Monthly financial pension grant (central NSAP share augmented by respective State/UT government top-ups).",
            "benefit_type": "MONTHLY_PENSION",
            "application_mode": "BOTH",
            "application_procedure": "Apply through your Gram Panchayat / Block / Municipal Office or State Social Welfare / GSWS portal with age and BPL proof.",
            "where_to_apply": "Gram Panchayat / Block Development Office / Urban Local Body / State Welfare Portal.",
            "post_submission_steps": "Undergo physical/doorstep verification by local Welfare Officer and await sanction order.",
            "status_tracking_guide": "Track beneficiary status on nsap.nic.in or your respective State Pension Portal.",
            "rules": {
                "min_age": 60,
                "max_age": None,
                "annual_income_limit": 120000.0,
                "gender_restriction": "ANY",
                "residence_type": "BOTH",
                "requires_bpl": True,
                "eligibility_summary": "Indian citizen aged 60 years or above living in a household classified as Below Poverty Line (BPL).",
                "exclusions_text": "Citizens under age 60 or outside BPL criteria are ineligible.",
            },
            "docs": [
                ("AADHAAR_CARD", True, "BOTH", "UIDAI", "Age & Identity verification."),
                ("RATION_CARD", True, "BOTH", "State Civil Supplies", "BPL household verification."),
                ("BANK_PASSBOOK", True, "PHOTOCOPY", "Bank / Post Office", "For DBT pension credit."),
            ],
            "steps": [
                (1, "Submit Pension Application at Panchayat / ULB", "Submit NSAP/State pension form with age proof and BPL ration card.", "Aadhaar, BPL Ration Card & Bank Passbook", "Block Development Officer / Municipal Commissioner", True, "Sanction order by District Social Welfare / BDO is required.", "Gram Panchayat / Block Office / ULB"),
            ],
        },
        # Andhra Pradesh State Schemes
        {
            "scheme_code": "AP-NTRBHAROSA-011",
            "scheme_name": "NTR Bharosa Social Security Pension Scheme (Andhra Pradesh)",
            "slug": "ap-ntr-bharosa-pension",
            "jurisdiction_level": "STATE",
            "state_code": "AP",
            "category_slug": "social-welfare",
            "ministry": "Government of Andhra Pradesh",
            "department": "Society for Elimination of Rural Poverty (SERP) / GSWS AP",
            "portal": "https://abdg.aptonline.in/SSP/",
            "source_url": "https://abdg.aptonline.in/SSP/",
            "description": "Flagship Andhra Pradesh state social security pension scheme supporting elderly citizens, widows, persons with disabilities, toddy tappers, weavers, and fishermen.",
            "target_beneficiaries": "Permanent residents of Andhra Pradesh in vulnerable social security categories with Rice Card",
            "benefits_summary": "Monthly social security pension distributed to eligible senior citizens, widows, and persons with disabilities as per AP Government norms.",
            "benefit_type": "MONTHLY_PENSION",
            "application_mode": "OFFLINE",
            "application_procedure": "Visit your nearest Grama / Ward Sachivalayam (Village/Ward Secretariat) in Andhra Pradesh with Aadhaar, White Rice Card, and category certificate (e.g., SADAREM for disability).",
            "where_to_apply": "Grama Sachivalayam / Ward Sachivalayam in Andhra Pradesh (GSWS).",
            "post_submission_steps": "Digital Assistant / Welfare & Education Assistant captures biometrics and forwards to MPDO / Municipal Commissioner for sanction.",
            "status_tracking_guide": "Track beneficiary status on bm-sgsw.ap.gov.in or abdg.aptonline.in/SSP/.",
            "rules": {
                "min_age": 18,
                "max_age": None,
                "annual_income_limit": 144000.0,
                "gender_restriction": "ANY",
                "residence_type": "BOTH",
                "requires_bpl": True,
                "eligibility_summary": "Permanent resident of Andhra Pradesh holding a valid White Rice Card and meeting monthly family income, landholding, and vulnerability criteria (Age 60+ for Old Age Pension, or eligible widow/disability).",
                "exclusions_text": "Families with government employees, income-tax payers, or exceeding AP Rice Card/land/electricity limits are excluded.",
            },
            "docs": [
                ("AADHAAR_CARD", True, "ORIGINAL", "UIDAI", "Biometric verification at Sachivalayam."),
                ("RATION_CARD", True, "ORIGINAL", "AP Civil Supplies", "Valid AP White Rice Card."),
                ("DISABILITY_CERTIFICATE", False, "ORIGINAL", "AP SADAREM Portal", "Mandatory if applying under Divyangjan pension."),
            ],
            "steps": [
                (1, "Apply at Grama / Ward Sachivalayam", "Submit pension application at your local AP Village/Ward Secretariat with White Rice Card and Aadhaar.", "Aadhaar, White Rice Card & Category Proof", "Welfare and Education Assistant / MPDO (AP GSWS)", True, "MPDO / Municipal Commissioner sanction approval is required.", "Grama / Ward Sachivalayam (AP)"),
                (2, "Field Verification & Sanction", "Welfare Assistant conducts household verification and uploads recommendation to SSP portal.", "Field verification receipt", "Mandal Parishad Development Officer (MPDO)", None, None, "Mandal Parishad Office"),
            ],
        },
        {
            "scheme_code": "AP-TALLIKI-012",
            "scheme_name": "Talliki Vandanam Education Assistance (Andhra Pradesh)",
            "slug": "ap-talliki-vandanam",
            "jurisdiction_level": "STATE",
            "state_code": "AP",
            "category_slug": "education-scholarships",
            "ministry": "Government of Andhra Pradesh",
            "department": "Department of School Education / GSWS AP",
            "portal": "https://bm-sgsw.ap.gov.in/",
            "source_url": "https://bm-sgsw.ap.gov.in/",
            "description": "Andhra Pradesh education support initiative providing direct financial assistance to mothers/guardians of school-going children from Class 1 to Class 12.",
            "target_beneficiaries": "Mothers/guardians in Andhra Pradesh with children enrolled in Class 1–12 with >=75% attendance",
            "benefits_summary": "Annual financial assistance credited via DBT to the mother's/guardian's bank account to encourage school retention.",
            "benefit_type": "EDUCATION_DBT",
            "application_mode": "BOTH",
            "application_procedure": "Verify student enrollment and 75% attendance with your school Headmaster and ensure mother's Aadhaar-bank NPCI seeding at Grama/Ward Sachivalayam.",
            "where_to_apply": "Recognized School/Junior College & Grama / Ward Sachivalayam (AP GSWS).",
            "post_submission_steps": "Check eligibility list published at Grama/Ward Sachivalayam and Navasakam portal.",
            "status_tracking_guide": "Check status on Navasakam Beneficiary Management Portal (bm-sgsw.ap.gov.in).",
            "rules": {
                "min_age": 5,
                "max_age": 20,
                "annual_income_limit": 144000.0,
                "gender_restriction": "ANY",
                "education_requirement": "Enrolled in Class 1 to 12 in AP",
                "residence_type": "BOTH",
                "requires_student": True,
                "requires_bpl": True,
                "eligibility_summary": "Student enrolled in Class 1–12 in recognized AP institution with >=75% attendance, valid White Rice Card, monthly income < Rs. 10,000 (rural) / < Rs. 12,000 (urban), electricity < 300 units/month, and no 4-wheeler.",
                "exclusions_text": "Families owning a 4-wheeler, paying income tax, having govt employees, or exceeding land/electricity thresholds are excluded.",
            },
            "docs": [
                ("AADHAAR_CARD", True, "PHOTOCOPY", "UIDAI", "Student and Mother/Guardian Aadhaar."),
                ("RATION_CARD", True, "PHOTOCOPY", "AP Civil Supplies", "Valid AP White Rice Card."),
                ("EDUCATION_MARKSHEET", True, "PHOTOCOPY", "School / Junior College", "School Admission / Student ID confirming Class 1–12 enrollment."),
                ("BANK_PASSBOOK", True, "PHOTOCOPY", "Bank Branch", "Mother's NPCI-mapped bank account."),
            ],
            "steps": [
                (1, "Confirm School Attendance & GSWS Mapping", "Ensure school updates child's attendance (>=75%) and mother's Aadhaar-linked bank mapping at Grama/Ward Sachivalayam.", "Student/Mother Aadhaar, Rice Card & School ID", "Welfare and Education Assistant / School Headmaster", True, "School Headmaster attendance certification and Sachivalayam six-step validation required.", "School & Grama/Ward Sachivalayam"),
            ],
        },
        {
            "scheme_code": "AP-RYTHUBHAROSA-013",
            "scheme_name": "Andhra Pradesh Farmer Investment Support (RBK / State Portal)",
            "slug": "ap-farmer-investment-support",
            "jurisdiction_level": "STATE",
            "state_code": "AP",
            "category_slug": "agriculture-farmers",
            "ministry": "Government of Andhra Pradesh",
            "department": "Department of Agriculture, Andhra Pradesh",
            "portal": "https://bm-sgsw.ap.gov.in/",
            "source_url": "https://www.ap.gov.in/",
            "description": "State-level agricultural investment support scheme in Andhra Pradesh assisting landholding and eligible tenant farmers through local Rythu Bharosa Kendras (RBKs) / Rythu Seva Kendras.",
            "target_beneficiaries": "Permanent resident farmers in Andhra Pradesh holding cultivable land or eligible CCRC tenant cards",
            "benefits_summary": "Annual crop investment financial assistance credited via DBT in conjunction with central farmer support norms.",
            "benefit_type": "FARMER_INVESTMENT_SUPPORT",
            "application_mode": "OFFLINE",
            "application_procedure": "Visit your local Village Agriculture Assistant at the Rythu Seva Kendra (RBK) / Grama Sachivalayam with Pattadar Passbook and Aadhaar.",
            "where_to_apply": "Rythu Seva Kendra (RBK) / Grama Sachivalayam in Andhra Pradesh.",
            "post_submission_steps": "Verify e-Crop booking and Webland land records with the Village Agriculture Assistant.",
            "status_tracking_guide": "Check status via AP Beneficiary Management Portal (bm-sgsw.ap.gov.in) or RBK kiosk.",
            "rules": {
                "min_age": 18,
                "max_age": None,
                "annual_income_limit": None,
                "gender_restriction": "ANY",
                "residence_type": "BOTH",
                "requires_farmer": True,
                "eligibility_summary": "Permanent resident farmer in Andhra Pradesh with valid cultivable land records (Pattadar Passbook / Adangal / 1B) or eligible CCRC card.",
                "exclusions_text": "Income-tax payers, regular government employees, and non-agricultural landholders are excluded.",
            },
            "docs": [
                ("AADHAAR_CARD", True, "ORIGINAL", "UIDAI", "Farmer Aadhaar for e-KYC."),
                ("LAND_RECORDS", True, "BOTH", "AP Revenue / MeeSeva", "Pattadar Passbook / Adangal / 1B."),
                ("BANK_PASSBOOK", True, "PHOTOCOPY", "Bank Branch", "NPCI-seeded bank account."),
            ],
            "steps": [
                (1, "Land Verification & e-Crop Registration at RBK", "Meet Village Agriculture Assistant at your local RBK / Rythu Seva Kendra to verify Webland records and complete e-KYC.", "Pattadar Passbook, Aadhaar & Bank Passbook", "Village Agriculture Assistant / Mandal Agriculture Officer (MAO)", True, "MAO and Mandal Revenue Officer (MRO) land record verification required.", "Rythu Seva Kendra (RBK) / MRO Office"),
            ],
        },
    ]

    from app.seeds.all_india_schemes_data import ALL_INDIA_ADDITIONAL_BACKEND_SCHEMES
    schemes_seed.extend(ALL_INDIA_ADDITIONAL_BACKEND_SCHEMES)

    for item in schemes_seed:
        if db.query(Scheme).filter(Scheme.scheme_code == item["scheme_code"]).first():
            continue

        ministry, dept = get_or_create_ministry_dept(
            item["ministry"],
            item["department"],
            "CENTRAL" if item["jurisdiction_level"] == "CENTRAL" else "STATE",
            item["state_code"],
            item["portal"],
        )
        cat = cat_map[item["category_slug"]]
        st_id = state_map[item["state_code"]].id if item["state_code"] else None

        scheme = Scheme(
            scheme_code=item["scheme_code"],
            scheme_name=item["scheme_name"],
            slug=item["slug"],
            jurisdiction_level=item["jurisdiction_level"],
            state_ut_id=st_id,
            ministry_id=ministry.id,
            department_id=dept.id,
            category_id=cat.id,
            description=item["description"],
            target_beneficiaries=item["target_beneficiaries"],
            benefits_summary=item["benefits_summary"],
            benefit_type=item["benefit_type"],
            application_mode=item["application_mode"],
            application_procedure=item["application_procedure"],
            where_to_apply=item["where_to_apply"],
            post_submission_steps=item["post_submission_steps"],
            status_tracking_guide=item["status_tracking_guide"],
            official_application_url=item["portal"],
            official_source_url=item["source_url"],
            last_verified_date=date(2026, 12, 1),
            verification_status="VERIFIED",
            data_origin_note="OFFICIAL_REFERENCE_SEED",
            content_hash=_hash(item["scheme_name"] + item["source_url"]),
        )
        db.add(scheme)
        db.flush()

        r = item["rules"]
        db.add(
            EligibilityRule(
                scheme_id=scheme.id,
                min_age=r.get("min_age"),
                max_age=r.get("max_age"),
                annual_income_limit=r.get("annual_income_limit"),
                gender_restriction=r.get("gender_restriction", "ANY"),
                education_requirement=r.get("education_requirement"),
                residence_type=r.get("residence_type", "BOTH"),
                social_category_tags=r.get("social_category_tags"),
                requires_bpl=r.get("requires_bpl"),
                requires_student=r.get("requires_student"),
                requires_farmer=r.get("requires_farmer"),
                requires_artisan=r.get("requires_artisan"),
                requires_pregnant_or_lactating=r.get("requires_pregnant_or_lactating"),
                must_not_own_pucca_house=r.get("must_not_own_pucca_house"),
                eligibility_summary=r["eligibility_summary"],
                exclusions_text=r.get("exclusions_text"),
            )
        )

        db.add(
            OfficialSource(
                scheme_id=scheme.id,
                source_name="Official Government Portal",
                source_url=item["source_url"],
                verified_by_email="samivullasami02@gmail.com",
                verified_at=now,
            )
        )

        for idx, (doc_code, mand, copy_req, where_obt, instr) in enumerate(item["docs"], start=1):
            db.add(
                SchemeDocument(
                    scheme_id=scheme.id,
                    document_id=doc_map[doc_code].id,
                    step_number=1,
                    is_mandatory=mand,
                    copy_requirement=copy_req,
                    where_to_obtain=where_obt,
                    official_instructions=instr,
                    official_source_url=item["source_url"],
                    verification_status="VERIFIED",
                )
            )

        for step_num, st_title, st_instr, doc_note, officer_title, sig_req, sig_note, office_hint in item["steps"]:
            officer = get_or_create_officer(
                dept,
                officer_title,
                item["jurisdiction_level"],
                f"Authorized verification authority for {item['scheme_name']} per official portal guidelines.",
                item["source_url"],
            )
            step = SchemeApplicationStep(
                scheme_id=scheme.id,
                step_number=step_num,
                title=st_title,
                instructions=st_instr,
                required_documents_note=doc_note,
                responsible_department_id=dept.id,
                officer_designation_id=officer.id,
                office_type_hint=office_hint,
                signature_required=sig_req,
                signature_requirement_note=sig_note,
                official_source_url=item["source_url"],
                verification_status="VERIFIED",
                last_verified_at=now,
            )
            db.add(step)
            db.flush()
            db.add(
                SchemeOfficeRequirement(
                    scheme_id=scheme.id,
                    step_id=step.id,
                    office_type=office_hint,
                    jurisdiction_level=item["jurisdiction_level"],
                    is_authorized_submission_office=True,
                    notes=f"Authorized facilitation/verification centre for Step {step_num}.",
                    official_source_url=item["source_url"],
                    verification_status="VERIFIED",
                )
            )

    # 6. Seed Verified Public Government Office References (never invent private numbers or unverified addresses)
    offices_seed = [
        {
            "name": "Grama / Ward Sachivalayam & Citizen Facilitation Portal (AP GSWS)",
            "office_type": "Grama / Ward Sachivalayam (AP)",
            "jurisdiction_level": "STATE",
            "state_code": "AP",
            "district_key": "AP:Guntur",
            "city_village": "Mangalagiri",
            "address_line": "Grama / Ward Sachivalayam Network, Andhra Pradesh (Locate local Ward/Village Secretariat via AP GSWS Portal)",
            "pincode": None,
            "lat": None,
            "lng": None,
            "official_contact": None,
            "official_website": "https://gramawardsachivalayam.ap.gov.in/",
            "working_hours": "Mon–Sat, 10:00 AM – 5:00 PM (Govt Working Days)",
            "source_url": "https://gramawardsachivalayam.ap.gov.in/",
            "status": "VERIFIED",
        },
        {
            "name": "Common Service Centre (CSC Digital Seva) Locator",
            "office_type": "Common Service Centre (CSC)",
            "jurisdiction_level": "CENTRAL",
            "state_code": None,
            "district_key": None,
            "city_village": "All India",
            "address_line": "Authorized CSC e-Governance Service India Kendra (Use official CSC Locator or Google Maps Search for nearest verified kiosk)",
            "pincode": None,
            "lat": None,
            "lng": None,
            "official_contact": None,
            "official_website": "https://locator.csccloud.in/",
            "working_hours": "Mon–Sat, 9:30 AM – 6:00 PM",
            "source_url": "https://locator.csccloud.in/",
            "status": "VERIFIED",
        },
        {
            "name": "India Post Office Network (Sukanya Samriddhi / DBT Banking)",
            "office_type": "India Post Office",
            "jurisdiction_level": "CENTRAL",
            "state_code": None,
            "district_key": None,
            "city_village": "All India",
            "address_line": "Authorized India Post Office Branch (Verify nearest Head/Sub Post Office via indiapost.gov.in)",
            "pincode": None,
            "lat": None,
            "lng": None,
            "official_contact": None,
            "official_website": "https://www.indiapost.gov.in/",
            "working_hours": "Mon–Sat, 9:00 AM – 5:00 PM",
            "source_url": "https://www.indiapost.gov.in/",
            "status": "VERIFIED",
        },
        {
            "name": "Andhra Pradesh Rythu Seva Kendra (RBK) Network",
            "office_type": "Rythu Seva Kendra (RBK)",
            "jurisdiction_level": "STATE",
            "state_code": "AP",
            "district_key": "AP:NTR",
            "city_village": "Vijayawada",
            "address_line": "Department of Agriculture RBK / Rythu Seva Kendra, Andhra Pradesh",
            "pincode": None,
            "lat": None,
            "lng": None,
            "official_contact": None,
            "official_website": "https://www.ap.gov.in/",
            "working_hours": "Mon–Sat, 10:00 AM – 5:00 PM",
            "source_url": "https://www.ap.gov.in/",
            "status": "VERIFIED",
        },
        {
            "name": "Ayushman Mitra Helpdesk / Empanelled Hospital Network (NHA)",
            "office_type": "Empanelled Hospital Kiosk / CSC",
            "jurisdiction_level": "CENTRAL",
            "state_code": None,
            "district_key": None,
            "city_village": "All India",
            "address_line": "Ayushman Mitra Desk at nearest PM-JAY Empanelled Hospital (Verify hospital list at hospitals.pmjay.gov.in)",
            "pincode": None,
            "lat": None,
            "lng": None,
            "official_contact": "14555 (National PM-JAY Toll-Free Helpline)",
            "official_website": "https://beneficiary.nha.gov.in/",
            "working_hours": "Hospital Helpdesk Working Hours",
            "source_url": "https://pmjay.gov.in/",
            "status": "VERIFIED",
        },
    ]

    for off in offices_seed:
        if not db.query(GovernmentOffice).filter(GovernmentOffice.name == off["name"]).first():
            st_id = state_map[off["state_code"]].id if off["state_code"] else None
            dist_id = district_map[off["district_key"]].id if off["district_key"] in district_map else None
            office = GovernmentOffice(
                name=off["name"],
                office_type=off["office_type"],
                jurisdiction_level=off["jurisdiction_level"],
                state_ut_id=st_id,
                district_id=dist_id,
                city_village=off["city_village"],
                address_line=off["address_line"],
                pincode=off["pincode"],
                latitude=off["lat"],
                longitude=off["lng"],
                official_contact=off["official_contact"],
                official_website=off["official_website"],
                working_hours=off["working_hours"],
                official_source_url=off["source_url"],
                verification_status=off["status"],
                last_verified_at=now,
            )
            db.add(office)
            db.flush()
            db.add(
                OfficeVerificationRecord(
                    office_id=office.id,
                    verified_by_email="samivullasami02@gmail.com",
                    official_source_url=off["source_url"],
                    verified_coordinates=False,
                    notes="Verified official office network reference; exact local branch coordinates should be added per district by verified admin.",
                    status="VERIFIED",
                )
            )

    # 7. Seed Initial Global Platform Notification
    if db.query(Notification).count() == 0:
        db.add(
            Notification(
                user_id=None,
                state_ut_id=None,
                category="NEW_SCHEME",
                title="Welcome to GovAssist AI National Platform",
                message="All 28 States and 8 Union Territories are now supported. Complete your profile to view verified Central and State/UT scheme matches.",
            )
        )

    from app.services.opportunities_seed import seed_opportunities

    db.commit()
    seed_opportunities(db)


if __name__ == "__main__":
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as session:
        seed_all(session)
        print("GovAssist AI database seeded successfully across 36 States/UTs.")
