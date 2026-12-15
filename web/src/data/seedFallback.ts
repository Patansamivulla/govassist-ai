import { ALL_INDIA_ADDITIONAL_SCHEMES, ALL_INDIA_OFFICE_IDS } from "./allIndiaSchemes";
import { DISTRICTS_BY_STATE } from "./districts36";
import { getCentralSchemeReason, localizeJurisdictionLabel } from "../i18n/localizedContent";
import {
  ApplicationGuide,
  EligibilityStatus,
  GovernmentOffice,
  NotificationItem,
  RecommendationItem,
  RecommendationResponse,
  SchemeDetail,
  StateUT,
  SupportedLanguage,
  UserProfile,
} from "../types";
import { UI_TEXT } from "../i18n/translations";

export { DISTRICTS_BY_STATE };

export const ALL_36_STATES_UTS: StateUT[] = [
  // 28 States
  { id: "st-ap", code: "AP", name: "Andhra Pradesh", jurisdiction_type: "STATE", region: "South", official_portal_url: "https://www.ap.gov.in/" },
  { id: "st-ar", code: "AR", name: "Arunachal Pradesh", jurisdiction_type: "STATE", region: "North-East", official_portal_url: "https://arunachalpradesh.gov.in/" },
  { id: "st-as", code: "AS", name: "Assam", jurisdiction_type: "STATE", region: "North-East", official_portal_url: "https://assam.gov.in/" },
  { id: "st-br", code: "BR", name: "Bihar", jurisdiction_type: "STATE", region: "East", official_portal_url: "https://state.bihar.gov.in/" },
  { id: "st-cg", code: "CG", name: "Chhattisgarh", jurisdiction_type: "STATE", region: "Central", official_portal_url: "https://cgstate.gov.in/" },
  { id: "st-ga", code: "GA", name: "Goa", jurisdiction_type: "STATE", region: "West", official_portal_url: "https://www.goa.gov.in/" },
  { id: "st-gj", code: "GJ", name: "Gujarat", jurisdiction_type: "STATE", region: "West", official_portal_url: "https://gujaratindia.gov.in/" },
  { id: "st-hr", code: "HR", name: "Haryana", jurisdiction_type: "STATE", region: "North", official_portal_url: "https://haryana.gov.in/" },
  { id: "st-hp", code: "HP", name: "Himachal Pradesh", jurisdiction_type: "STATE", region: "North", official_portal_url: "https://himachal.nic.in/" },
  { id: "st-jh", code: "JH", name: "Jharkhand", jurisdiction_type: "STATE", region: "East", official_portal_url: "https://www.jharkhand.gov.in/" },
  { id: "st-ka", code: "KA", name: "Karnataka", jurisdiction_type: "STATE", region: "South", official_portal_url: "https://www.karnataka.gov.in/" },
  { id: "st-kl", code: "KL", name: "Kerala", jurisdiction_type: "STATE", region: "South", official_portal_url: "https://kerala.gov.in/" },
  { id: "st-mp", code: "MP", name: "Madhya Pradesh", jurisdiction_type: "STATE", region: "Central", official_portal_url: "https://mp.gov.in/" },
  { id: "st-mh", code: "MH", name: "Maharashtra", jurisdiction_type: "STATE", region: "West", official_portal_url: "https://www.maharashtra.gov.in/" },
  { id: "st-mn", code: "MN", name: "Manipur", jurisdiction_type: "STATE", region: "North-East", official_portal_url: "https://manipur.gov.in/" },
  { id: "st-ml", code: "ML", name: "Meghalaya", jurisdiction_type: "STATE", region: "North-East", official_portal_url: "https://meghalaya.gov.in/" },
  { id: "st-mz", code: "MZ", name: "Mizoram", jurisdiction_type: "STATE", region: "North-East", official_portal_url: "https://mizoram.gov.in/" },
  { id: "st-nl", code: "NL", name: "Nagaland", jurisdiction_type: "STATE", region: "North-East", official_portal_url: "https://nagaland.gov.in/" },
  { id: "st-od", code: "OD", name: "Odisha", jurisdiction_type: "STATE", region: "East", official_portal_url: "https://odisha.gov.in/" },
  { id: "st-pb", code: "PB", name: "Punjab", jurisdiction_type: "STATE", region: "North", official_portal_url: "https://punjab.gov.in/" },
  { id: "st-rj", code: "RJ", name: "Rajasthan", jurisdiction_type: "STATE", region: "North", official_portal_url: "https://rajasthan.gov.in/" },
  { id: "st-sk", code: "SK", name: "Sikkim", jurisdiction_type: "STATE", region: "North-East", official_portal_url: "https://sikkim.gov.in/" },
  { id: "st-tn", code: "TN", name: "Tamil Nadu", jurisdiction_type: "STATE", region: "South", official_portal_url: "https://www.tn.gov.in/" },
  { id: "st-tg", code: "TG", name: "Telangana", jurisdiction_type: "STATE", region: "South", official_portal_url: "https://www.telangana.gov.in/" },
  { id: "st-tr", code: "TR", name: "Tripura", jurisdiction_type: "STATE", region: "North-East", official_portal_url: "https://tripura.gov.in/" },
  { id: "st-up", code: "UP", name: "Uttar Pradesh", jurisdiction_type: "STATE", region: "North", official_portal_url: "https://up.gov.in/" },
  { id: "st-uk", code: "UK", name: "Uttarakhand", jurisdiction_type: "STATE", region: "North", official_portal_url: "https://uk.gov.in/" },
  { id: "st-wb", code: "WB", name: "West Bengal", jurisdiction_type: "STATE", region: "East", official_portal_url: "https://wb.gov.in/" },
  // 8 Union Territories
  { id: "ut-an", code: "AN", name: "Andaman and Nicobar Islands", jurisdiction_type: "UT", region: "Islands", official_portal_url: "https://www.andaman.gov.in/" },
  { id: "ut-ch", code: "CH", name: "Chandigarh", jurisdiction_type: "UT", region: "North", official_portal_url: "https://chandigarh.gov.in/" },
  { id: "ut-dh", code: "DH", name: "Dadra and Nagar Haveli and Daman and Diu", jurisdiction_type: "UT", region: "West", official_portal_url: "https://ddd.gov.in/" },
  { id: "ut-dl", code: "DL", name: "Delhi", jurisdiction_type: "UT", region: "North", official_portal_url: "https://delhi.gov.in/" },
  { id: "ut-jk", code: "JK", name: "Jammu and Kashmir", jurisdiction_type: "UT", region: "North", official_portal_url: "https://jk.gov.in/" },
  { id: "ut-la", code: "LA", name: "Ladakh", jurisdiction_type: "UT", region: "North", official_portal_url: "https://ladakh.nic.in/" },
  { id: "ut-ld", code: "LD", name: "Lakshadweep", jurisdiction_type: "UT", region: "Islands", official_portal_url: "https://lakshadweep.gov.in/" },
  { id: "ut-py", code: "PY", name: "Puducherry", jurisdiction_type: "UT", region: "South", official_portal_url: "https://www.py.gov.in/" },
];

// Districts for all 36 States & UTs are imported from ./districts36.ts

export const CATEGORIES = [
  { slug: "education-scholarships", name: "Education and Scholarships" },
  { slug: "agriculture-farmers", name: "Agriculture and Farmers" },
  { slug: "women-empowerment", name: "Women Empowerment" },
  { slug: "employment", name: "Employment and Skill Development" },
  { slug: "healthcare", name: "Healthcare" },
  { slug: "housing", name: "Housing" },
  { slug: "business-entrepreneurship", name: "Business and Entrepreneurship" },
  { slug: "senior-citizens", name: "Senior Citizens" },
  { slug: "social-welfare", name: "Social Welfare" },
  { slug: "financial-assistance", name: "Financial Assistance" },
];

const CORE_VERIFIED_SCHEMES: SchemeDetail[] = [
  {
    id: "sch-pm-kisan",
    scheme_code: "CENT-PMKISAN-001",
    scheme_name: "Pradhan Mantri Kisan Samman Nidhi (PM-KISAN)",
    slug: "pm-kisan",
    jurisdiction_level: "CENTRAL",
    state_ut_id: null,
    state_ut_name: "All India (Central)",
    category_name: "Agriculture and Farmers",
    category_slug: "agriculture-farmers",
    department_name: "Department of Agriculture & Farmers Welfare",
    ministry_name: "Ministry of Agriculture & Farmers Welfare",
    benefits_summary: "Rs. 6,000 per year in three equal installments of Rs. 2,000 via Direct Benefit Transfer (DBT).",
    application_mode: "BOTH",
    official_application_url: "https://pmkisan.gov.in/",
    official_source_url: "https://www.myscheme.gov.in/schemes/pm-kisan",
    last_verified_date: "2026-12-01",
    verification_status: "VERIFIED",
    data_origin_note: "OFFICIAL_REFERENCE_SEED",
    description: "Central Sector scheme providing income support to all landholding farmer families across India having cultivable land in their names, subject to exclusion rules.",
    target_beneficiaries: "Landholding farmer families with cultivable land",
    application_procedure: "Register on pmkisan.gov.in ('New Farmer Registration') or apply via local Common Service Centre (CSC) / Village Agriculture Office with land ownership records.",
    where_to_apply: "pmkisan.gov.in or nearest CSC / State Agriculture Office / Grama Sachivalayam (RBK in AP).",
    post_submission_steps: "Complete Aadhaar e-KYC and verify land seeding status with the District/Mandal Revenue & Agriculture Nodal Officer.",
    status_tracking_guide: "Check 'Know Your Status' on pmkisan.gov.in using your Registration Number.",
    eligibility_rule: {
      min_age: 18,
      residence_type: "BOTH",
      requires_farmer: true,
      eligibility_summary: "Landholding farmer family with cultivable land; excludes constitutional post holders, govt employees (except Group D/MTS), income tax payers, and professionals.",
      exclusions_text: "Institutional landholders, serving/retired govt employees (excluding Group D/MTS), and income-tax payers are excluded.",
    },
    required_documents: [
      { id: "doc-pmk-1", document_name: "Aadhaar Card (Identity & e-KYC)", is_mandatory: true, copy_requirement: "ORIGINAL", where_to_obtain: "UIDAI / Aadhaar Seva Kendra", official_instructions: "Mandatory for e-KYC.", verification_status: "VERIFIED" },
      { id: "doc-pmk-2", document_name: "Landholding Records (Khasra/Khatauni / Pattadar Passbook)", is_mandatory: true, copy_requirement: "BOTH", where_to_obtain: "Mandal Revenue Office (MRO) / MeeSeva", official_instructions: "Proof of cultivable land ownership.", verification_status: "VERIFIED" },
      { id: "doc-pmk-3", document_name: "Bank Passbook (DBT/Aadhaar Linked)", is_mandatory: true, copy_requirement: "PHOTOCOPY", where_to_obtain: "Bank Branch", official_instructions: "Account seeded with Aadhaar for DBT.", verification_status: "VERIFIED" },
    ],
  },
  {
    id: "sch-pmay-u",
    scheme_code: "CENT-PMAYU-002",
    scheme_name: "Pradhan Mantri Awas Yojana - Urban (PMAY-U)",
    slug: "pradhan-mantri-awas-yojana-urban",
    jurisdiction_level: "CENTRAL",
    state_ut_id: null,
    state_ut_name: "All India (Central)",
    category_name: "Housing",
    category_slug: "housing",
    department_name: "Department of Housing and Urban Affairs",
    ministry_name: "Ministry of Housing and Urban Affairs",
    benefits_summary: "Central housing assistance / interest subsidy for construction, enhancement, or acquisition of an affordable pucca house.",
    application_mode: "BOTH",
    official_application_url: "https://pmaymis.gov.in/",
    official_source_url: "https://www.myscheme.gov.in/schemes/pradhan-mantri-awas-yojana-urban",
    last_verified_date: "2026-12-01",
    verification_status: "VERIFIED",
    data_origin_note: "OFFICIAL_REFERENCE_SEED",
    description: "Housing for All mission supporting eligible urban families who do not own a pucca house anywhere in India.",
    target_beneficiaries: "EWS, LIG, and MIG urban households without a pucca house",
    application_procedure: "Apply online at pmaymis.gov.in ('Citizen Assessment') or visit your Urban Local Body (ULB) / Municipal Office / CSC.",
    where_to_apply: "pmaymis.gov.in or Municipal Corporation / ULB / CSC.",
    post_submission_steps: "Cooperate with ULB geo-tagging and household verification.",
    status_tracking_guide: "Track Assessment Status at pmaymis.gov.in.",
    eligibility_rule: {
      min_age: 18,
      annual_income_limit: 600000,
      residence_type: "URBAN",
      must_not_own_pucca_house: true,
      eligibility_summary: "Urban family must not own a pucca house anywhere in India; EWS <= Rs. 3L, LIG Rs. 3L–6L.",
      exclusions_text: "Families already owning a pucca house in India are excluded.",
    },
    required_documents: [
      { id: "doc-pmay-1", document_name: "Aadhaar Card (Identity & e-KYC)", is_mandatory: true, copy_requirement: "PHOTOCOPY", where_to_obtain: "UIDAI", verification_status: "VERIFIED" },
      { id: "doc-pmay-2", document_name: "Income Certificate", is_mandatory: true, copy_requirement: "ORIGINAL", where_to_obtain: "Tehsildar / MRO / Municipal e-Seva", verification_status: "VERIFIED" },
      { id: "doc-pmay-3", document_name: "Bank Passbook", is_mandatory: true, copy_requirement: "PHOTOCOPY", where_to_obtain: "Bank Branch", verification_status: "VERIFIED" },
    ],
  },
  {
    id: "sch-pm-jay",
    scheme_code: "CENT-PMJAY-003",
    scheme_name: "Ayushman Bharat - Pradhan Mantri Jan Arogya Yojana (PM-JAY)",
    slug: "ayushman-bharat-pm-jay",
    jurisdiction_level: "CENTRAL",
    state_ut_id: null,
    state_ut_name: "All India (Central)",
    category_name: "Healthcare",
    category_slug: "healthcare",
    department_name: "National Health Authority (NHA)",
    ministry_name: "Ministry of Health and Family Welfare",
    benefits_summary: "Health insurance cover up to Rs. 5,00,000 per family per year for secondary and tertiary hospitalization.",
    application_mode: "BOTH",
    official_application_url: "https://beneficiary.nha.gov.in/",
    official_source_url: "https://www.myscheme.gov.in/schemes/ayushman-bharat-pm-jay",
    last_verified_date: "2026-12-01",
    verification_status: "VERIFIED",
    data_origin_note: "OFFICIAL_REFERENCE_SEED",
    description: "Cashless secondary and tertiary hospitalization cover for eligible rural/urban families under SECC 2011 and state convergence.",
    target_beneficiaries: "Deprived rural/urban families under SECC 2011 / BPL / eligible seniors",
    application_procedure: "Verify family eligibility at beneficiary.nha.gov.in and complete Aadhaar e-KYC via Ayushman App or Ayushman Mitra at an empanelled hospital.",
    where_to_apply: "beneficiary.nha.gov.in, CSC, or Ayushman Mitra kiosk at empanelled hospitals.",
    post_submission_steps: "Download Ayushman Card upon State Health Agency approval.",
    status_tracking_guide: "Check Card Status on beneficiary.nha.gov.in.",
    eligibility_rule: {
      annual_income_limit: 250000,
      residence_type: "BOTH",
      requires_bpl: true,
      eligibility_summary: "Families covered under SECC 2011 deprivation/occupational criteria or eligible BPL / state convergence databases.",
    },
    required_documents: [
      { id: "doc-pmj-1", document_name: "Aadhaar Card (Identity & e-KYC)", is_mandatory: true, copy_requirement: "ORIGINAL", where_to_obtain: "UIDAI", verification_status: "VERIFIED" },
      { id: "doc-pmj-2", document_name: "Ration Card / White Rice Card", is_mandatory: true, copy_requirement: "ORIGINAL", where_to_obtain: "State Civil Supplies", verification_status: "VERIFIED" },
    ],
  },
  {
    id: "sch-pms-nsp",
    scheme_code: "CENT-PMS-004",
    scheme_name: "Post Matric Scholarship Scheme (Central / NSP)",
    slug: "post-matric-scholarship-nsp",
    jurisdiction_level: "CENTRAL",
    state_ut_id: null,
    state_ut_name: "All India (Central)",
    category_name: "Education and Scholarships",
    category_slug: "education-scholarships",
    department_name: "Department of Social Justice and Empowerment",
    ministry_name: "Ministry of Social Justice and Empowerment",
    benefits_summary: "Reimbursement of compulsory non-refundable fees and maintenance allowance via DBT for post-matric students.",
    application_mode: "ONLINE",
    official_application_url: "https://scholarships.gov.in/",
    official_source_url: "https://scholarships.gov.in/",
    last_verified_date: "2026-12-01",
    verification_status: "VERIFIED",
    data_origin_note: "OFFICIAL_REFERENCE_SEED",
    description: "Scholarship assistance for SC, ST, OBC, EBC, and Minority students studying Class 11, Class 12, UG, PG, or technical/professional courses.",
    target_beneficiaries: "Eligible post-matric students from SC/ST/OBC/EBC/Minority categories",
    application_procedure: "Complete OTR on scholarships.gov.in, fill application, upload certificates, and submit to Institute Nodal Officer for verification.",
    where_to_apply: "National Scholarship Portal (scholarships.gov.in) or State Scholarship Portal.",
    post_submission_steps: "Submit physical/scanned bonafide proof to College Nodal Officer.",
    status_tracking_guide: "Track Institute -> District -> State -> PFMS status on scholarships.gov.in.",
    eligibility_rule: {
      min_age: 15,
      max_age: 35,
      annual_income_limit: 250000,
      education_requirement: "Passed Class 10 / Enrolled in Post-Matric Course",
      residence_type: "BOTH",
      requires_student: true,
      social_category_tags: ["SC", "ST", "OBC", "EWS", "MINORITY"],
      eligibility_summary: "Passed Class 10, enrolled in post-matric course, belonging to eligible SC/ST/OBC/EWS/Minority category within Rs. 2.5L income limit.",
    },
    required_documents: [
      { id: "doc-pms-1", document_name: "Aadhaar Card", is_mandatory: true, copy_requirement: "PHOTOCOPY", where_to_obtain: "UIDAI", verification_status: "VERIFIED" },
      { id: "doc-pms-2", document_name: "Income Certificate", is_mandatory: true, copy_requirement: "ORIGINAL", where_to_obtain: "Tehsildar / MRO", verification_status: "VERIFIED" },
      { id: "doc-pms-3", document_name: "Caste / Community Certificate", is_mandatory: true, copy_requirement: "ORIGINAL", where_to_obtain: "Tehsildar / MRO", verification_status: "VERIFIED" },
      { id: "doc-pms-4", document_name: "Marksheet & Bonafide Certificate", is_mandatory: true, copy_requirement: "BOTH", where_to_obtain: "School / College", verification_status: "VERIFIED" },
    ],
  },
  {
    id: "sch-ssy",
    scheme_code: "CENT-SSY-005",
    scheme_name: "Sukanya Samriddhi Yojana (SSY)",
    slug: "sukanya-samriddhi-yojana",
    jurisdiction_level: "CENTRAL",
    state_ut_id: null,
    state_ut_name: "All India (Central)",
    category_name: "Women Empowerment",
    category_slug: "women-empowerment",
    department_name: "National Savings Institute",
    ministry_name: "Ministry of Finance",
    benefits_summary: "High-interest sovereign-backed savings account for girl child with Section 80C tax benefits and tax-free maturity.",
    application_mode: "OFFLINE",
    official_application_url: "https://www.nsiindia.gov.in/",
    official_source_url: "https://www.nsiindia.gov.in/",
    last_verified_date: "2026-12-01",
    verification_status: "VERIFIED",
    data_origin_note: "OFFICIAL_REFERENCE_SEED",
    description: "Small-savings scheme under Beti Bachao, Beti Padhao for parents/guardians of a girl child under 10 years.",
    target_beneficiaries: "Parents/guardians of a resident Indian girl child below age 10",
    application_procedure: "Submit SSY Form-1 with girl child's Birth Certificate and guardian KYC at any India Post Office or participating bank.",
    where_to_apply: "India Post Office branch or authorized Commercial Bank branch.",
    eligibility_rule: {
      min_age: 0,
      max_age: 9,
      gender_restriction: "FEMALE",
      residence_type: "BOTH",
      eligibility_summary: "Girl child strictly below 10 years of age at account opening (max 2 accounts per family).",
    },
    required_documents: [
      { id: "doc-ssy-1", document_name: "Birth Certificate of Girl Child", is_mandatory: true, copy_requirement: "BOTH", where_to_obtain: "Municipality / Gram Panchayat", verification_status: "VERIFIED" },
      { id: "doc-ssy-2", document_name: "Parent / Guardian Aadhaar & KYC", is_mandatory: true, copy_requirement: "PHOTOCOPY", where_to_obtain: "UIDAI", verification_status: "VERIFIED" },
    ],
  },
  {
    id: "sch-pmmy",
    scheme_code: "CENT-PMMY-006",
    scheme_name: "Pradhan Mantri MUDRA Yojana (PMMY)",
    slug: "pradhan-mantri-mudra-yojana",
    jurisdiction_level: "CENTRAL",
    state_ut_id: null,
    state_ut_name: "All India (Central)",
    category_name: "Business and Entrepreneurship",
    category_slug: "business-entrepreneurship",
    department_name: "Department of Financial Services",
    ministry_name: "Ministry of Finance",
    benefits_summary: "Collateral-free micro-enterprise loans up to Rs. 20 Lakhs (Shishu, Kishore, Tarun, Tarun Plus).",
    application_mode: "BOTH",
    official_application_url: "https://www.jansamarth.in/",
    official_source_url: "https://www.myscheme.gov.in/schemes/pmmy",
    last_verified_date: "2026-12-01",
    verification_status: "VERIFIED",
    data_origin_note: "OFFICIAL_REFERENCE_SEED",
    description: "Institutional collateral-free business loans for micro and small non-farm enterprises.",
    target_beneficiaries: "Entrepreneurs, shopkeepers, small manufacturers & service providers",
    application_procedure: "Apply digitally via jansamarth.in / udyamimitra.in or directly at a Scheduled Commercial Bank / RRB.",
    where_to_apply: "JanSamarth Portal (jansamarth.in) or Scheduled Bank Branch.",
    eligibility_rule: {
      min_age: 18,
      max_age: 65,
      residence_type: "BOTH",
      eligibility_summary: "Indian citizen aged 18+ with non-farm business plan and clean credit history (no bank default).",
    },
    required_documents: [
      { id: "doc-pmmy-1", document_name: "Aadhaar & PAN Card (KYC)", is_mandatory: true, copy_requirement: "PHOTOCOPY", where_to_obtain: "UIDAI / Income Tax Dept", verification_status: "VERIFIED" },
      { id: "doc-pmmy-2", document_name: "Business Registration / Udyam Certificate", is_mandatory: true, copy_requirement: "BOTH", where_to_obtain: "Udyam Portal / Municipality", verification_status: "VERIFIED" },
    ],
  },
  {
    id: "sch-pm-vishwakarma",
    scheme_code: "CENT-PMV-007",
    scheme_name: "PM Vishwakarma Scheme",
    slug: "pm-vishwakarma",
    jurisdiction_level: "CENTRAL",
    state_ut_id: null,
    state_ut_name: "All India (Central)",
    category_name: "Employment and Skill Development",
    category_slug: "employment",
    department_name: "Office of Development Commissioner (MSME)",
    ministry_name: "Ministry of Micro, Small and Medium Enterprises",
    benefits_summary: "PM Vishwakarma ID, Rs. 15,000 toolkit e-voucher, Rs. 500/day training stipend, and up to Rs. 3L loan at 5% interest.",
    application_mode: "BOTH",
    official_application_url: "https://pmvishwakarma.gov.in/",
    official_source_url: "https://www.myscheme.gov.in/schemes/pm-vishwakarma",
    last_verified_date: "2026-12-01",
    verification_status: "VERIFIED",
    data_origin_note: "OFFICIAL_REFERENCE_SEED",
    description: "Holistic recognition, skilling, toolkit, and credit support for artisans in 18 traditional trades.",
    target_beneficiaries: "Self-employed traditional artisans (carpenter, potter, tailor, mason, blacksmith, etc.)",
    application_procedure: "Complete biometric registration at nearest CSC on pmvishwakarma.gov.in followed by Gram Panchayat / ULB verification.",
    where_to_apply: "Nearest Common Service Centre (CSC) via pmvishwakarma.gov.in.",
    eligibility_rule: {
      min_age: 18,
      residence_type: "BOTH",
      requires_artisan: true,
      eligibility_summary: "Self-employed artisan in 18 designated traditional trades; max 1 member per family; excludes govt employees.",
    },
    required_documents: [
      { id: "doc-pmv-1", document_name: "Aadhaar Card", is_mandatory: true, copy_requirement: "ORIGINAL", where_to_obtain: "UIDAI", verification_status: "VERIFIED" },
      { id: "doc-pmv-2", document_name: "Ration Card", is_mandatory: true, copy_requirement: "PHOTOCOPY", where_to_obtain: "State Civil Supplies", verification_status: "VERIFIED" },
    ],
  },
  {
    id: "sch-apy",
    scheme_code: "CENT-APY-009",
    scheme_name: "Atal Pension Yojana (APY)",
    slug: "atal-pension-yojana",
    jurisdiction_level: "CENTRAL",
    state_ut_id: null,
    state_ut_name: "All India (Central)",
    category_name: "Financial Assistance",
    category_slug: "financial-assistance",
    department_name: "Department of Financial Services / PFRDA",
    ministry_name: "Ministry of Finance",
    benefits_summary: "Guaranteed minimum monthly pension of Rs. 1,000 to Rs. 5,000 starting at age 60.",
    application_mode: "BOTH",
    official_application_url: "https://www.jansuraksha.gov.in/",
    official_source_url: "https://www.myscheme.gov.in/schemes/apy",
    last_verified_date: "2026-12-01",
    verification_status: "VERIFIED",
    data_origin_note: "OFFICIAL_REFERENCE_SEED",
    description: "Contributory pension scheme focused on unorganized sector workers aged 18 to 40 years.",
    target_beneficiaries: "Unorganized sector Indian citizens aged 18–40 years (non-taxpayers)",
    application_procedure: "Enroll via Bank Branch, Post Office, or Bank Net-Banking e-APY using Aadhaar-linked savings account.",
    where_to_apply: "Bank Branch / India Post Office / Bank Net-Banking.",
    eligibility_rule: {
      min_age: 18,
      max_age: 40,
      residence_type: "BOTH",
      eligibility_summary: "Citizen aged 18–40 years with savings bank/post office account; must not be an income-tax payer.",
    },
    required_documents: [
      { id: "doc-apy-1", document_name: "Aadhaar Card", is_mandatory: true, copy_requirement: "PHOTOCOPY", where_to_obtain: "UIDAI", verification_status: "VERIFIED" },
      { id: "doc-apy-2", document_name: "Savings Bank / Post Office Passbook", is_mandatory: true, copy_requirement: "ORIGINAL", where_to_obtain: "Bank / Post Office", verification_status: "VERIFIED" },
    ],
  },
  {
    id: "sch-ignoaps",
    scheme_code: "CENT-IGNOAPS-010",
    scheme_name: "Indira Gandhi National Old Age Pension Scheme (IGNOAPS)",
    slug: "ignoaps",
    jurisdiction_level: "CENTRAL",
    state_ut_id: null,
    state_ut_name: "All India (Central)",
    category_name: "Senior Citizens",
    category_slug: "senior-citizens",
    department_name: "Department of Rural Development (NSAP)",
    ministry_name: "Ministry of Rural Development",
    benefits_summary: "Monthly old-age pension (central NSAP component supplemented by State/UT government shares).",
    application_mode: "BOTH",
    official_application_url: "https://nsap.nic.in/",
    official_source_url: "https://www.myscheme.gov.in/schemes/ignoaps",
    last_verified_date: "2026-12-01",
    verification_status: "VERIFIED",
    data_origin_note: "OFFICIAL_REFERENCE_SEED",
    description: "Social security monthly pension for senior citizens aged 60+ belonging to Below Poverty Line (BPL) households.",
    target_beneficiaries: "Senior citizens aged 60+ in BPL households",
    application_procedure: "Apply via Gram Panchayat / Block Office / ULB or State Social Welfare Portal with age and BPL ration card.",
    where_to_apply: "Gram Panchayat / Block Office / Municipal Office.",
    eligibility_rule: {
      min_age: 60,
      annual_income_limit: 120000,
      residence_type: "BOTH",
      requires_bpl: true,
      eligibility_summary: "Age 60 years or above and belonging to a Below Poverty Line (BPL) household.",
    },
    required_documents: [
      { id: "doc-ign-1", document_name: "Aadhaar Card (Age & ID)", is_mandatory: true, copy_requirement: "BOTH", where_to_obtain: "UIDAI", verification_status: "VERIFIED" },
      { id: "doc-ign-2", document_name: "BPL Ration Card", is_mandatory: true, copy_requirement: "BOTH", where_to_obtain: "State Civil Supplies", verification_status: "VERIFIED" },
    ],
  },
  // Andhra Pradesh State Schemes
  {
    id: "sch-ap-ntr-bharosa",
    scheme_code: "AP-NTRBHAROSA-011",
    scheme_name: "NTR Bharosa Social Security Pension Scheme (Andhra Pradesh)",
    slug: "ap-ntr-bharosa-pension",
    jurisdiction_level: "STATE",
    state_ut_id: "st-ap",
    state_ut_name: "Andhra Pradesh",
    category_name: "Social Welfare",
    category_slug: "social-welfare",
    department_name: "SERP / Grama & Ward Sachivalayam (GSWS AP)",
    ministry_name: "Government of Andhra Pradesh",
    benefits_summary: "Monthly social security pension for senior citizens, widows, persons with disabilities, and vulnerable occupational groups in AP.",
    application_mode: "OFFLINE",
    official_application_url: "https://abdg.aptonline.in/SSP/",
    official_source_url: "https://abdg.aptonline.in/SSP/",
    last_verified_date: "2026-12-01",
    verification_status: "VERIFIED",
    data_origin_note: "OFFICIAL_REFERENCE_SEED",
    description: "Andhra Pradesh flagship state social security pension scheme distributed via Grama and Ward Sachivalayams.",
    target_beneficiaries: "Permanent AP residents in vulnerable senior/widow/disability categories with White Rice Card",
    application_procedure: "Visit your nearest Grama or Ward Sachivalayam in Andhra Pradesh with Aadhaar, White Rice Card, and applicable category/SADAREM certificate.",
    where_to_apply: "Grama Sachivalayam / Ward Sachivalayam (Andhra Pradesh).",
    status_tracking_guide: "Check beneficiary status on bm-sgsw.ap.gov.in or abdg.aptonline.in/SSP/.",
    eligibility_rule: {
      min_age: 18,
      annual_income_limit: 144000,
      residence_type: "BOTH",
      requires_bpl: true,
      eligibility_summary: "Permanent AP resident holding White Rice Card within AP monthly income and landholding norms.",
    },
    required_documents: [
      { id: "doc-apn-1", document_name: "Aadhaar Card", is_mandatory: true, copy_requirement: "ORIGINAL", where_to_obtain: "UIDAI", verification_status: "VERIFIED" },
      { id: "doc-apn-2", document_name: "AP White Rice Card (Ration Card)", is_mandatory: true, copy_requirement: "ORIGINAL", where_to_obtain: "AP Civil Supplies / GSWS", verification_status: "VERIFIED" },
    ],
  },
  {
    id: "sch-ap-talliki",
    scheme_code: "AP-TALLIKI-012",
    scheme_name: "Talliki Vandanam Education Assistance (Andhra Pradesh)",
    slug: "ap-talliki-vandanam",
    jurisdiction_level: "STATE",
    state_ut_id: "st-ap",
    state_ut_name: "Andhra Pradesh",
    category_name: "Education and Scholarships",
    category_slug: "education-scholarships",
    department_name: "Department of School Education / GSWS AP",
    ministry_name: "Government of Andhra Pradesh",
    benefits_summary: "Annual financial assistance via DBT to mothers/guardians for children studying Class 1 to Class 12 in AP.",
    application_mode: "BOTH",
    official_application_url: "https://bm-sgsw.ap.gov.in/",
    official_source_url: "https://bm-sgsw.ap.gov.in/",
    last_verified_date: "2026-12-01",
    verification_status: "VERIFIED",
    data_origin_note: "OFFICIAL_REFERENCE_SEED",
    description: "Andhra Pradesh educational assistance encouraging school attendance (>=75%) from Class 1 through Intermediate.",
    target_beneficiaries: "Mothers/guardians of Class 1–12 students in Andhra Pradesh",
    application_procedure: "Confirm student enrollment & 75% attendance with School Headmaster and verify Rice Card & mother's NPCI bank mapping at Grama/Ward Sachivalayam.",
    where_to_apply: "Recognized School/College & Grama/Ward Sachivalayam (AP).",
    status_tracking_guide: "Check status on Navasakam Beneficiary Management Portal (bm-sgsw.ap.gov.in).",
    eligibility_rule: {
      min_age: 5,
      max_age: 20,
      annual_income_limit: 144000,
      education_requirement: "Enrolled in Class 1 to 12 in AP",
      residence_type: "BOTH",
      requires_student: true,
      requires_bpl: true,
      eligibility_summary: "Class 1–12 student in AP with >=75% attendance, White Rice Card, income < Rs. 10k/mo (rural) or < Rs. 12k/mo (urban), electricity < 300 units.",
    },
    required_documents: [
      { id: "doc-apt-1", document_name: "Student & Mother Aadhaar Cards", is_mandatory: true, copy_requirement: "PHOTOCOPY", where_to_obtain: "UIDAI", verification_status: "VERIFIED" },
      { id: "doc-apt-2", document_name: "AP White Rice Card", is_mandatory: true, copy_requirement: "PHOTOCOPY", where_to_obtain: "AP GSWS", verification_status: "VERIFIED" },
    ],
  },
  {
    id: "sch-ap-rbk",
    scheme_code: "AP-RYTHUBHAROSA-013",
    scheme_name: "Andhra Pradesh Farmer Investment Support (RBK / State Portal)",
    slug: "ap-farmer-investment-support",
    jurisdiction_level: "STATE",
    state_ut_id: "st-ap",
    state_ut_name: "Andhra Pradesh",
    category_name: "Agriculture and Farmers",
    category_slug: "agriculture-farmers",
    department_name: "Department of Agriculture, Andhra Pradesh",
    ministry_name: "Government of Andhra Pradesh",
    benefits_summary: "Annual agricultural investment assistance for eligible landholding and tenant farmers in Andhra Pradesh.",
    application_mode: "OFFLINE",
    official_application_url: "https://bm-sgsw.ap.gov.in/",
    official_source_url: "https://www.ap.gov.in/",
    last_verified_date: "2026-12-01",
    verification_status: "VERIFIED",
    data_origin_note: "OFFICIAL_REFERENCE_SEED",
    description: "Farmer crop investment support administered via Rythu Seva Kendras (RBKs) and Grama Sachivalayams across Andhra Pradesh.",
    target_beneficiaries: "Permanent resident farmers in Andhra Pradesh with cultivable land / CCRC card",
    application_procedure: "Visit Village Agriculture Assistant at your local Rythu Seva Kendra (RBK) with Pattadar Passbook and Aadhaar for e-Crop & Webland verification.",
    where_to_apply: "Rythu Seva Kendra (RBK) / Grama Sachivalayam (AP).",
    eligibility_rule: {
      min_age: 18,
      residence_type: "BOTH",
      requires_farmer: true,
      eligibility_summary: "Permanent resident farmer in Andhra Pradesh with valid Pattadar Passbook / Adangal / 1B or CCRC card.",
    },
    required_documents: [
      { id: "doc-apr-1", document_name: "Aadhaar Card", is_mandatory: true, copy_requirement: "ORIGINAL", where_to_obtain: "UIDAI", verification_status: "VERIFIED" },
      { id: "doc-apr-2", document_name: "Pattadar Passbook / Adangal / 1B", is_mandatory: true, copy_requirement: "BOTH", where_to_obtain: "MRO / MeeSeva", verification_status: "VERIFIED" },
    ],
  },
];

export const VERIFIED_SCHEMES: SchemeDetail[] = [
  ...CORE_VERIFIED_SCHEMES,
  ...ALL_INDIA_ADDITIONAL_SCHEMES,
];

export const VERIFIED_OFFICES: GovernmentOffice[] = [
  {
    id: "off-ap-gsws",
    name: "Grama / Ward Sachivalayam & Citizen Facilitation Network (AP GSWS)",
    office_type: "Grama / Ward Sachivalayam (AP)",
    jurisdiction_level: "STATE",
    state_ut_id: "st-ap",
    district_id: "d-ap-1",
    city_village: "Mangalagiri / Statewide AP",
    address_line: "Local Grama / Ward Sachivalayam Secretariat, Andhra Pradesh (Verify your exact Ward/Village Secretariat on GSWS Portal)",
    pincode: null,
    latitude: null,
    longitude: null,
    official_contact: "Official confirmation required.",
    official_website: "https://gramawardsachivalayam.ap.gov.in/",
    working_hours: "Mon–Sat, 10:00 AM – 5:00 PM (Govt Working Days)",
    official_source_url: "https://gramawardsachivalayam.ap.gov.in/",
    verification_status: "VERIFIED",
  },
  {
    id: "off-csc-all",
    name: "Common Service Centre (CSC Digital Seva) Authorized Kiosk Network",
    office_type: "Common Service Centre (CSC)",
    jurisdiction_level: "CENTRAL",
    state_ut_id: null,
    district_id: null,
    city_village: "All India (28 States & 8 UTs)",
    address_line: "Authorized CSC Digital Seva Kendra (Locate your nearest verified village/urban CSC via locator.csccloud.in)",
    pincode: null,
    latitude: null,
    longitude: null,
    official_contact: "Official confirmation required.",
    official_website: "https://locator.csccloud.in/",
    working_hours: "Mon–Sat, 9:30 AM – 6:00 PM",
    official_source_url: "https://locator.csccloud.in/",
    verification_status: "VERIFIED",
  },
  {
    id: "off-indiapost",
    name: "India Post Office Branch Network (SSY / APY / DBT Banking)",
    office_type: "India Post Office",
    jurisdiction_level: "CENTRAL",
    state_ut_id: null,
    district_id: null,
    city_village: "All India",
    address_line: "Nearest Head or Sub Post Office (Confirm branch PIN code & timings on indiapost.gov.in)",
    pincode: null,
    latitude: null,
    longitude: null,
    official_contact: "Official confirmation required.",
    official_website: "https://www.indiapost.gov.in/",
    working_hours: "Mon–Sat, 9:00 AM – 5:00 PM",
    official_source_url: "https://www.indiapost.gov.in/",
    verification_status: "VERIFIED",
  },
  {
    id: "off-ayushman-mitra",
    name: "Ayushman Mitra Helpdesk / Empanelled Hospital Network (NHA)",
    office_type: "Ayushman Mitra / Empanelled Hospital",
    jurisdiction_level: "CENTRAL",
    state_ut_id: null,
    district_id: null,
    city_village: "All India (Empanelled Public & Private Hospitals)",
    address_line: "Ayushman Mitra Desk at nearest PM-JAY Empanelled Hospital (Verify hospital list at hospitals.pmjay.gov.in)",
    pincode: null,
    latitude: null,
    longitude: null,
    official_contact: "14555 (National PM-JAY Toll-Free Helpline)",
    official_website: "https://beneficiary.nha.gov.in/",
    working_hours: "Hospital Helpdesk Working Hours",
    official_source_url: "https://pmjay.gov.in/",
    verification_status: "VERIFIED",
  },
  {
    id: "off-ulb-housing",
    name: "Urban Local Body (ULB) / Municipal Corporation Housing Cell",
    office_type: "Municipal Corporation / ULB",
    jurisdiction_level: "CENTRAL",
    state_ut_id: null,
    district_id: null,
    city_village: "Urban Municipal Jurisdictions",
    address_line: "Respective Municipal Corporation / Municipality PMAY-U Cell",
    pincode: null,
    latitude: null,
    longitude: null,
    official_contact: "Official confirmation required.",
    official_website: "https://pmaymis.gov.in/",
    working_hours: "Mon–Sat, 10:00 AM – 5:00 PM",
    official_source_url: "https://pmaymis.gov.in/",
    verification_status: "VERIFIED",
  },
  {
    id: "off-bank-branch",
    name: "Scheduled Commercial Bank / RRB Branch (JanSamarth / APY / SSY)",
    office_type: "Scheduled Commercial Bank",
    jurisdiction_level: "CENTRAL",
    state_ut_id: null,
    district_id: null,
    city_village: "All India",
    address_line: "Nearest Public/Private Sector Bank or Regional Rural Bank Branch",
    pincode: null,
    latitude: null,
    longitude: null,
    official_contact: "Official confirmation required.",
    official_website: "https://www.jansamarth.in/",
    working_hours: "Bank Working Hours (10:00 AM – 4:00 PM)",
    official_source_url: "https://www.jansamarth.in/",
    verification_status: "VERIFIED",
  },
  {
    id: "off-panchayat-bdo",
    name: "Gram Panchayat / Block Development Office (BDO) / District Welfare Office",
    office_type: "Gram Panchayat / Block Office",
    jurisdiction_level: "CENTRAL",
    state_ut_id: null,
    district_id: null,
    city_village: "Rural & Block Jurisdictions",
    address_line: "Local Gram Panchayat / Mandal Parishad / Block Development Office",
    pincode: null,
    latitude: null,
    longitude: null,
    official_contact: "Official confirmation required.",
    official_website: "https://nsap.nic.in/",
    working_hours: "Mon–Sat, 10:00 AM – 5:00 PM",
    official_source_url: "https://nsap.nic.in/",
    verification_status: "VERIFIED",
  },
  {
    id: "off-ap-rbk",
    name: "Rythu Seva Kendra (RBK) / Department of Agriculture (AP)",
    office_type: "Rythu Seva Kendra (RBK)",
    jurisdiction_level: "STATE",
    state_ut_id: "st-ap",
    district_id: "d-ap-1",
    city_village: "Andhra Pradesh Village / Mandal Level",
    address_line: "Nearest Rythu Seva Kendra (RBK) / Grama Sachivalayam Agriculture Desk, Andhra Pradesh",
    pincode: null,
    latitude: null,
    longitude: null,
    official_contact: "Official confirmation required.",
    official_website: "https://www.ap.gov.in/",
    working_hours: "Mon–Sat, 10:00 AM – 5:00 PM",
    official_source_url: "https://www.ap.gov.in/",
    verification_status: "VERIFIED",
  },
];

const SCHEME_AUTHORIZED_OFFICE_IDS: Record<string, string[]> = {
  "sch-pm-kisan": ["off-csc-all", "off-panchayat-bdo", "off-ap-rbk", "off-ap-gsws"],
  "sch-pmay-u": ["off-ulb-housing", "off-csc-all"],
  "sch-pm-jay": ["off-ayushman-mitra", "off-csc-all"],
  "sch-pms-nsp": ["off-panchayat-bdo", "off-csc-all"],
  "sch-ssy": ["off-indiapost", "off-bank-branch"],
  "sch-pmmy": ["off-bank-branch", "off-csc-all"],
  "sch-pm-vishwakarma": ["off-csc-all", "off-panchayat-bdo"],
  "sch-apy": ["off-bank-branch", "off-indiapost"],
  "sch-ignoaps": ["off-panchayat-bdo", "off-ap-gsws"],
  "sch-ap-ntr-bharosa": ["off-ap-gsws"],
  "sch-ap-talliki": ["off-ap-gsws"],
  "sch-ap-rbk": ["off-ap-rbk", "off-ap-gsws"],
  ...ALL_INDIA_OFFICE_IDS,
};

export const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    id: "notif-1",
    category: "NEW_SCHEME",
    title: "All 28 States & 8 Union Territories Coverage Active",
    message: "GovAssist AI now filters Central Government schemes and State/UT welfare schemes strictly by your registered jurisdiction.",
    is_read: false,
    created_at: new Date().toISOString(),
  },
  {
    id: "notif-2",
    category: "SCHEME_UPDATE",
    title: "Step-by-Step Application Guidance & Document Checklists Available",
    message: "Eligible schemes now include verified officer designations, signature requirements, and authorized office navigation.",
    is_read: false,
    created_at: new Date().toISOString(),
  },
];

/**
 * Deterministic client-side evaluator mirroring backend `app/services/recommender.py`
 * for offline/local-preview verification and unit testing.
 */
export function evaluateRecommendationsLocally(
  schemes: SchemeDetail[],
  profile: UserProfile | null,
  lang: SupportedLanguage = "en"
): RecommendationResponse {
  const scoped = schemes.filter((s) => {
    if (s.verification_status !== "VERIFIED") return false;
    if (s.jurisdiction_level === "CENTRAL") return true;
    return Boolean(profile?.state_ut_id && s.state_ut_id === profile.state_ut_id);
  });

  const safeLang: SupportedLanguage = lang in UI_TEXT ? lang : "en";
  const evals: RecommendationItem[] = scoped.map((scheme) => {
    const rule = scheme.eligibility_rule;
    const reasons: string[] = [];
    const missing: string[] = [];
    const failed: string[] = [];
    let checksTotal = 0;
    let checksPassed = 0;

    if (scheme.jurisdiction_level === "CENTRAL") {
      reasons.push(getCentralSchemeReason(safeLang));
    } else {
      reasons.push(
        safeLang === "te"
          ? `మీరు ఎంచుకున్న ప్రాంతానికి (${scheme.state_ut_name}) వర్తిస్తుంది.`
          : safeLang === "hi"
            ? `आपके चयनित क्षेत्र (${scheme.state_ut_name}) पर लागू।`
            : safeLang === "ta"
              ? `உங்கள் தேர்ந்தெடுக்கப்பட்ட பகுதிக்கு (${scheme.state_ut_name}) பொருந்தும்.`
              : `Applicable to your selected jurisdiction (${scheme.state_ut_name}).`
      );
    }

    if (rule) {
      if (rule.min_age !== undefined || rule.max_age !== undefined) {
        checksTotal += 1;
        if (profile?.age == null) {
          missing.push("age");
        } else {
          let ok = true;
          if (rule.min_age !== undefined && rule.min_age !== null && profile.age < rule.min_age) {
            ok = false;
            failed.push(`Age ${profile.age} is below minimum age ${rule.min_age}.`);
          }
          if (rule.max_age !== undefined && rule.max_age !== null && profile.age > rule.max_age) {
            ok = false;
            failed.push(`Age ${profile.age} exceeds maximum age ${rule.max_age}.`);
          }
          if (ok) {
            checksPassed += 1;
            reasons.push(`Age (${profile.age}) satisfies scheme criteria.`);
          }
        }
      }

      if (rule.annual_income_limit != null) {
        checksTotal += 1;
        if (profile?.annual_income == null) {
          missing.push("annual_income");
        } else if (profile.annual_income > rule.annual_income_limit) {
          failed.push(
            `Annual income Rs. ${profile.annual_income.toLocaleString("en-IN")} exceeds ceiling Rs. ${rule.annual_income_limit.toLocaleString("en-IN")}.`
          );
        } else {
          checksPassed += 1;
          reasons.push(
            `Annual income Rs. ${profile.annual_income.toLocaleString("en-IN")} is within Rs. ${rule.annual_income_limit.toLocaleString("en-IN")}.`
          );
        }
      }

      if (rule.gender_restriction && rule.gender_restriction !== "ANY") {
        checksTotal += 1;
        if (!profile?.gender) {
          missing.push("gender");
        } else if (profile.gender !== rule.gender_restriction) {
          failed.push(`Restricted to ${rule.gender_restriction} beneficiaries.`);
        } else {
          checksPassed += 1;
          reasons.push(`Gender (${profile.gender}) matched.`);
        }
      }

      if (rule.residence_type && rule.residence_type !== "BOTH" && rule.residence_type !== "ALL") {
        checksTotal += 1;
        if (!profile?.residence_type) {
          missing.push("residence_type");
        } else if (profile.residence_type !== rule.residence_type) {
          failed.push(`Applies only to ${rule.residence_type} areas.`);
        } else {
          checksPassed += 1;
          reasons.push(`${rule.residence_type} residence matched.`);
        }
      }

      if (rule.social_category_tags && rule.social_category_tags.length > 0) {
        checksTotal += 1;
        if (!profile?.social_category) {
          missing.push("social_category");
        } else if (!rule.social_category_tags.includes(profile.social_category)) {
          failed.push(`Requires category in ${rule.social_category_tags.join(", ")}.`);
        } else {
          checksPassed += 1;
          reasons.push(`Social category (${profile.social_category}) is eligible.`);
        }
      }

      const flagPairs: Array<[boolean | null | undefined, keyof UserProfile, string]> = [
        [rule.requires_bpl, "is_bpl", "BPL / White Ration Card household"],
        [rule.requires_student, "is_student", "enrolled student status"],
        [rule.requires_farmer, "is_farmer", "landholding/cultivating farmer status"],
        [rule.requires_artisan, "is_artisan", "traditional artisan trade"],
        [rule.requires_pregnant_or_lactating, "is_pregnant_or_lactating", "pregnant/lactating mother status"],
        [rule.requires_disability, "has_disability", "benchmark disability (40%+)"],
      ];
      for (const [req, field, label] of flagPairs) {
        if (req === true) {
          checksTotal += 1;
          const val = profile?.[field];
          if (val === null || val === undefined) {
            missing.push(String(field));
          } else if (val === false) {
            failed.push(`Requires ${label}.`);
          } else {
            checksPassed += 1;
            reasons.push(`Matches ${label}.`);
          }
        }
      }

      if (rule.education_requirement) {
        checksTotal += 1;
        if (!profile?.education_level) {
          missing.push("education_level");
        } else {
          checksPassed += 1;
          reasons.push(`Education (${profile.education_level}) recorded for ${rule.education_requirement}.`);
        }
      }

      if (rule.must_not_own_pucca_house === true) {
        checksTotal += 1;
        if (profile?.owns_pucca_house === null || profile?.owns_pucca_house === undefined) {
          missing.push("owns_pucca_house");
        } else if (profile.owns_pucca_house === true) {
          failed.push("Households already owning a pucca house are excluded.");
        } else {
          checksPassed += 1;
          reasons.push("Meets non-ownership of pucca house requirement.");
        }
      }
    }

    let eligibility_status: EligibilityStatus = "LIKELY_ELIGIBLE";
    if (failed.length > 0) eligibility_status = "NOT_ELIGIBLE";
    else if (missing.length > 0) eligibility_status = "MORE_INFO_REQUIRED";

    const baseScore = checksTotal === 0 ? (failed.length ? 15 : 75) : (checksPassed / checksTotal) * 80;
    const bonus = scheme.jurisdiction_level !== "CENTRAL" && !failed.length ? 15 : 10;
    const penalty = Math.min(missing.length * 8, 35);
    const match_score =
      eligibility_status === "NOT_ELIGIBLE"
        ? Math.max(5, Number((baseScore * 0.35).toFixed(1)))
        : Math.max(10, Math.min(98, Number((baseScore + bonus - penalty + (missing.length === 0 ? 5 : 0)).toFixed(1))));

    const labelMap: Record<EligibilityStatus, string> = {
      LIKELY_ELIGIBLE: UI_TEXT[safeLang].likelyEligible,
      MORE_INFO_REQUIRED: UI_TEXT[safeLang].moreInfoRequired,
      NOT_ELIGIBLE: UI_TEXT[safeLang].notEligible,
    };

    return {
      scheme,
      eligibility_status,
      status_label: labelMap[eligibility_status],
      match_score,
      explanation_reasons: reasons,
      missing_fields: Array.from(new Set(missing)),
      failed_criteria: failed,
      alternative_schemes: [],
      required_documents: (scheme.required_documents || []).map((d) => d.document_name),
    };
  });

  const order: Record<EligibilityStatus, number> = { LIKELY_ELIGIBLE: 0, MORE_INFO_REQUIRED: 1, NOT_ELIGIBLE: 2 };
  evals.sort((a, b) => order[a.eligibility_status] - order[b.eligibility_status] || b.match_score - a.match_score);

  const eligibleSchemes = evals.filter((e) => e.eligibility_status === "LIKELY_ELIGIBLE").map((e) => e.scheme);
  for (const item of evals) {
    if (item.eligibility_status === "NOT_ELIGIBLE") {
      item.alternative_schemes = eligibleSchemes
        .filter((s) => s.category_name === item.scheme.category_name && s.id !== item.scheme.id)
        .slice(0, 2);
    }
  }

  const stName = ALL_36_STATES_UTS.find((s) => s.id === profile?.state_ut_id)?.name;
  const scope = stName
    ? `${safeLang === "te" ? "కేంద్రం" : safeLang === "hi" ? "केंद्रीय" : safeLang === "ta" ? "மத்திய அரசு" : "Central"} + ${stName}`
    : localizeJurisdictionLabel("All India (Central Schemes Only)", safeLang);

  return {
    advisory_notice: UI_TEXT[safeLang].advisoryNotice,
    jurisdiction_scope: scope,
    total_evaluated: evals.length,
    likely_eligible_count: evals.filter((e) => e.eligibility_status === "LIKELY_ELIGIBLE").length,
    more_info_required_count: evals.filter((e) => e.eligibility_status === "MORE_INFO_REQUIRED").length,
    not_eligible_count: evals.filter((e) => e.eligibility_status === "NOT_ELIGIBLE").length,
    recommendations: evals,
    recommended_categories: Array.from(
      new Set(evals.filter((e) => e.eligibility_status === "LIKELY_ELIGIBLE").map((e) => e.scheme.category_name || "General"))
    ),
  };
}

export function buildLocalApplicationGuide(scheme: SchemeDetail, profile: UserProfile | null, lang: SupportedLanguage = "en"): ApplicationGuide {
  const rec = evaluateRecommendationsLocally([scheme], profile, lang).recommendations[0];
  const eligibilityStatus = rec?.eligibility_status || "MORE_INFO_REQUIRED";
  const warning =
    eligibilityStatus === "MORE_INFO_REQUIRED"
      ? rec
        ? `Eligibility information is incomplete (${rec.missing_fields.join(", ")}). Complete your profile before submitting.`
        : `Complete your profile (including State/UT selection) to confirm eligibility for ${scheme.scheme_name}.`
      : eligibilityStatus === "NOT_ELIGIBLE"
        ? `Based on known profile criteria, you appear ineligible: ${(rec?.failed_criteria || []).join("; ")}`
        : null;

  const isAP = scheme.state_ut_id === "st-ap";
  const steps = [
    {
      id: `${scheme.id}-step-1`,
      step_number: 1,
      title: "Verify Eligibility & Prepare Required Documents",
      instructions: scheme.application_procedure,
      required_documents_note: scheme.required_documents.map((d) => d.document_name).join(", "),
      department_name: scheme.department_name,
      officer_designation: isAP ? "Welfare and Education Assistant / MPDO (AP GSWS)" : "Authorized Department / CSC Nodal Officer",
      officer_verification_responsibility: "Verifies identity, income/category records, and scheme eligibility criteria.",
      signature_required_label: "Official confirmation required.",
      signature_requirement_note: "Verify exact gazette/portal signature rules at submission desk.",
      office_type_hint: scheme.where_to_apply || "Authorized Portal / CSC",
      official_source_url: scheme.official_source_url,
      verification_status: "VERIFIED",
      is_completed: false,
    },
    {
      id: `${scheme.id}-step-2`,
      step_number: 2,
      title: "Submit Application & Track Official Status",
      instructions: scheme.post_submission_steps || "Submit the completed form via the official portal or authorized facilitation centre and retain your acknowledgment receipt.",
      required_documents_note: "Application acknowledgment ID",
      department_name: scheme.department_name,
      officer_designation: isAP ? "Mandal Parishad Development Officer (MPDO) / Municipal Commissioner" : "District / State Nodal Officer",
      officer_verification_responsibility: "Reviews submitted records and sanctions benefit disbursement.",
      signature_required_label: "Official confirmation required.",
      office_type_hint: scheme.where_to_apply || "Official Portal",
      official_source_url: scheme.official_source_url,
      verification_status: "VERIFIED",
      is_completed: false,
    },
  ];

  const allowedIds = SCHEME_AUTHORIZED_OFFICE_IDS[scheme.id];
  const targetStateId =
    scheme.jurisdiction_level !== "CENTRAL" && scheme.state_ut_id
      ? scheme.state_ut_id
      : profile?.state_ut_id || null;

  const offices = VERIFIED_OFFICES.filter((o) => {
    const matchesJurisdiction =
      o.jurisdiction_level === "CENTRAL" || (targetStateId !== null && o.state_ut_id === targetStateId);
    if (!matchesJurisdiction) return false;
    if (allowedIds) return allowedIds.includes(o.id);
    return true;
  }).sort((a, b) => {
    if (allowedIds) {
      const ia = allowedIds.indexOf(a.id);
      const ib = allowedIds.indexOf(b.id);
      if (ia !== -1 && ib !== -1) return ia - ib;
    }
    return 0;
  });
  const readiness: Record<string, boolean> = {};
  for (const d of scheme.required_documents) readiness[d.id] = false;

  return {
    scheme,
    eligibility_status: eligibilityStatus,
    eligibility_warning: warning,
    journey_status: "NOT_STARTED",
    journey_status_source: "USER_SELF_REPORTED",
    application_mode: scheme.application_mode,
    where_to_apply: scheme.where_to_apply || scheme.application_procedure,
    department_name: scheme.department_name,
    official_tracking_note:
      (scheme.status_tracking_guide || "Track status on the official portal.") +
      " Progress saved here is user-updated unless connected to an authorized official API.",
    steps,
    documents: scheme.required_documents,
    document_readiness: readiness,
    responsible_offices: offices,
    maps_configured: Boolean(import.meta.env.VITE_GOOGLE_MAPS_API_KEY),
  };
}
