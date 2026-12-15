from datetime import date, datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field

SupportedLang = Literal[
    "en", "hi", "te", "ta", "kn", "ml", "mr", "gu", "bn", "pa",
    "or", "as", "ur", "ne", "kok", "mai", "sd", "ks", "doi", "mni",
    "brx", "sat", "sa",
]


class StateUTOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    code: str
    name: str
    jurisdiction_type: str
    region: str
    official_portal_url: str | None = None


class DistrictOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    state_ut_id: UUID
    lgd_code: str | None = None
    name: str


class MandalTalukOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    district_id: UUID
    name: str


class RegisterRequest(BaseModel):
    email: EmailStr
    full_name: str = Field(min_length=2, max_length=150)
    password: str = Field(min_length=6, max_length=128)
    firebase_uid: str | None = None
    preferred_language: SupportedLang = "en"


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user_id: UUID
    email: str
    full_name: str
    role: str


class UserProfileIn(BaseModel):
    state_ut_id: UUID | None = None
    district_id: UUID | None = None
    mandal_taluk_id: UUID | None = None
    city_village: str | None = Field(default=None, max_length=120)
    residence_type: Literal["RURAL", "URBAN"] | None = None
    age: int | None = Field(default=None, ge=0, le=120)
    gender: Literal["MALE", "FEMALE", "OTHER"] | None = None
    annual_income: float | None = Field(default=None, ge=0)
    occupation: str | None = Field(default=None, max_length=100)
    education_level: str | None = Field(default=None, max_length=100)
    family_size: int | None = Field(default=None, ge=1, le=30)
    social_category: Literal["GENERAL", "OBC", "SC", "ST", "EWS", "MINORITY"] | None = None
    is_bpl: bool | None = None
    has_disability: bool | None = None
    is_student: bool | None = None
    is_farmer: bool | None = None
    is_artisan: bool | None = None
    is_pregnant_or_lactating: bool | None = None
    owns_pucca_house: bool | None = None
    landholding_acres: float | None = Field(default=None, ge=0)
    family_details: dict[str, Any] | None = None
    eligibility_attributes: dict[str, Any] | None = None
    preferred_language: SupportedLang = "en"


class UserProfileOut(UserProfileIn):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    user_id: UUID
    updated_at: datetime


class EligibilityRuleOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    min_age: int | None = None
    max_age: int | None = None
    annual_income_limit: float | None = None
    gender_restriction: str | None = None
    education_requirement: str | None = None
    residence_type: str
    occupation_tags: list[str] | None = None
    social_category_tags: list[str] | None = None
    eligibility_summary: str
    exclusions_text: str | None = None


class SchemeDocumentOut(BaseModel):
    id: UUID
    document_name: str
    step_number: int | None = None
    is_mandatory: bool
    copy_requirement: str
    where_to_obtain: str | None = None
    official_instructions: str | None = None
    official_source_url: str | None = None
    verification_status: str


class SchemeSummaryOut(BaseModel):
    id: UUID
    scheme_code: str
    scheme_name: str
    slug: str
    jurisdiction_level: str
    state_ut_id: UUID | None = None
    state_ut_name: str | None = None
    category_name: str | None = None
    department_name: str | None = None
    ministry_name: str | None = None
    benefits_summary: str
    application_mode: str
    official_application_url: str | None = None
    official_source_url: str
    last_verified_date: date | None = None
    verification_status: str
    data_origin_note: str


class SchemeDetailOut(SchemeSummaryOut):
    description: str
    target_beneficiaries: str
    application_procedure: str
    where_to_apply: str | None = None
    post_submission_steps: str | None = None
    status_tracking_guide: str | None = None
    launch_date: date | None = None
    application_deadline: date | None = None
    last_updated_date: datetime
    eligibility_rule: EligibilityRuleOut | None = None
    required_documents: list[SchemeDocumentOut] = []


class RecommendationItemOut(BaseModel):
    scheme: SchemeSummaryOut
    eligibility_status: Literal["LIKELY_ELIGIBLE", "MORE_INFO_REQUIRED", "NOT_ELIGIBLE"]
    status_label: str
    match_score: float
    explanation_reasons: list[str]
    missing_fields: list[str]
    failed_criteria: list[str]
    alternative_schemes: list[SchemeSummaryOut] = []
    required_documents: list[str] = []


class RecommendationResponseOut(BaseModel):
    advisory_notice: str
    jurisdiction_scope: str
    total_evaluated: int
    likely_eligible_count: int
    more_info_required_count: int
    not_eligible_count: int
    recommendations: list[RecommendationItemOut]
    recommended_categories: list[str]


class ApplicationStepOut(BaseModel):
    id: UUID
    step_number: int
    title: str
    instructions: str
    required_documents_note: str | None = None
    department_name: str | None = None
    officer_designation: str
    officer_verification_responsibility: str | None = None
    signature_required_label: str
    signature_requirement_note: str | None = None
    office_type_hint: str | None = None
    official_source_url: str
    verification_status: str
    is_completed: bool = False


class GovernmentOfficeOut(BaseModel):
    id: UUID
    name: str
    office_type: str
    jurisdiction_level: str
    state_ut_id: UUID | None = None
    district_id: UUID | None = None
    mandal_taluk_id: UUID | None = None
    city_village: str | None = None
    address_line: str
    pincode: str | None = None
    latitude: float | None = None
    longitude: float | None = None
    official_contact: str
    official_website: str | None = None
    working_hours: str | None = None
    official_source_url: str
    verification_status: str
    distance_km: float | None = None
    estimated_travel_minutes: int | None = None


class ApplicationGuideOut(BaseModel):
    scheme: SchemeDetailOut
    eligibility_status: str
    eligibility_warning: str | None = None
    journey_status: str
    journey_status_source: str
    application_mode: str
    where_to_apply: str
    department_name: str | None = None
    official_tracking_note: str
    steps: list[ApplicationStepOut]
    documents: list[SchemeDocumentOut]
    document_readiness: dict[str, bool]
    responsible_offices: list[GovernmentOfficeOut]
    maps_configured: bool


class JourneyProgressUpdateIn(BaseModel):
    status: Literal[
        "NOT_STARTED",
        "IN_PROGRESS",
        "DOCUMENTS_READY",
        "SUBMITTED",
        "AWAITING_VERIFICATION",
        "COMPLETED",
        "REJECTED",
    ]
    selected_office_id: UUID | None = None
    notes: str | None = Field(default=None, max_length=1000)


class AssistantQueryIn(BaseModel):
    question: str = Field(min_length=2, max_length=600)
    language: SupportedLang = "en"


class AssistantAnswerOut(BaseModel):
    answer: str
    citations: list[str]
    grounded_in_verified_data: bool
    missing_information_fallback: bool


class FeedbackIn(BaseModel):
    scheme_id: UUID | None = None
    office_id: UUID | None = None
    issue_type: str = Field(min_length=3, max_length=60)
    description: str = Field(min_length=5, max_length=2000)


class AdminSchemeCreateIn(BaseModel):
    scheme_code: str
    scheme_name: str
    jurisdiction_level: Literal["CENTRAL", "STATE", "UT", "DISTRICT"]
    state_ut_id: UUID | None = None
    category_slug: str
    department_name: str
    ministry_name: str | None = None
    description: str
    target_beneficiaries: str
    benefits_summary: str
    application_mode: Literal["ONLINE", "OFFLINE", "BOTH"] = "BOTH"
    application_procedure: str
    where_to_apply: str | None = None
    official_application_url: str | None = None
    official_source_url: str
    verification_status: Literal["DRAFT", "PENDING_VERIFICATION", "VERIFIED", "OUTDATED"] = "PENDING_VERIFICATION"
    min_age: int | None = None
    max_age: int | None = None
    annual_income_limit: float | None = None
    gender_restriction: str | None = None
    education_requirement: str | None = None
    residence_type: Literal["RURAL", "URBAN", "BOTH"] = "BOTH"
    eligibility_summary: str


class AdminOfficeCreateIn(BaseModel):
    name: str
    office_type: str
    jurisdiction_level: Literal["CENTRAL", "STATE", "UT", "DISTRICT", "MANDAL"]
    state_ut_id: UUID | None = None
    district_id: UUID | None = None
    mandal_taluk_id: UUID | None = None
    city_village: str | None = None
    address_line: str
    pincode: str | None = None
    latitude: float | None = None
    longitude: float | None = None
    official_contact: str | None = None
    official_website: str | None = None
    working_hours: str | None = None
    official_source_url: str


class AdminStepCreateIn(BaseModel):
    step_number: int = Field(ge=1, le=30)
    title: str
    instructions: str
    required_documents_note: str | None = None
    officer_designation_title: str | None = None
    signature_required: bool | None = None
    signature_requirement_note: str | None = None
    office_type_hint: str | None = None
    official_source_url: str
