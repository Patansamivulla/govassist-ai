export type SupportedLanguage =
  | "en"
  | "hi"
  | "te"
  | "ta"
  | "kn"
  | "ml"
  | "mr"
  | "gu"
  | "bn"
  | "pa"
  | "or"
  | "as"
  | "ur"
  | "ne"
  | "kok"
  | "mai"
  | "sd"
  | "ks"
  | "doi"
  | "mni"
  | "brx"
  | "sat"
  | "sa";

export type EligibilityStatus = "LIKELY_ELIGIBLE" | "MORE_INFO_REQUIRED" | "NOT_ELIGIBLE";

export type JourneyStatus =
  | "NOT_STARTED"
  | "IN_PROGRESS"
  | "DOCUMENTS_READY"
  | "SUBMITTED"
  | "AWAITING_VERIFICATION"
  | "COMPLETED"
  | "REJECTED";

export interface StateUT {
  id: string;
  code: string;
  name: string;
  jurisdiction_type: "STATE" | "UT";
  region: string;
  official_portal_url?: string | null;
}

export interface District {
  id: string;
  state_ut_id: string;
  name: string;
}

export interface UserAccount {
  user_id: string;
  email: string;
  full_name: string;
  role: "CITIZEN" | "ADMIN" | "VERIFIER";
}

export interface UserProfile {
  id?: string;
  user_id?: string;
  state_ut_id: string | null;
  district_id: string | null;
  mandal_taluk_id?: string | null;
  city_village: string | null;
  residence_type: "RURAL" | "URBAN" | null;
  age: number | null;
  gender: "MALE" | "FEMALE" | "OTHER" | null;
  annual_income: number | null;
  occupation: string | null;
  education_level: string | null;
  family_size: number | null;
  social_category: "GENERAL" | "OBC" | "SC" | "ST" | "EWS" | "MINORITY" | null;
  is_bpl: boolean | null;
  has_disability: boolean | null;
  is_student: boolean | null;
  is_farmer: boolean | null;
  is_artisan: boolean | null;
  is_pregnant_or_lactating: boolean | null;
  owns_pucca_house: boolean | null;
  landholding_acres?: number | null;
  preferred_language: SupportedLanguage;
}

export interface EligibilityRule {
  min_age?: number | null;
  max_age?: number | null;
  annual_income_limit?: number | null;
  gender_restriction?: string | null;
  education_requirement?: string | null;
  residence_type: string;
  social_category_tags?: string[] | null;
  requires_bpl?: boolean | null;
  requires_student?: boolean | null;
  requires_farmer?: boolean | null;
  requires_artisan?: boolean | null;
  requires_pregnant_or_lactating?: boolean | null;
  requires_disability?: boolean | null;
  must_not_own_pucca_house?: boolean | null;
  eligibility_summary: string;
  exclusions_text?: string | null;
}

export interface SchemeDocument {
  id: string;
  document_name: string;
  step_number?: number | null;
  is_mandatory: boolean;
  copy_requirement: string;
  where_to_obtain?: string | null;
  official_instructions?: string | null;
  official_source_url?: string | null;
  verification_status: string;
}

export interface SchemeSummary {
  id: string;
  scheme_code: string;
  scheme_name: string;
  slug: string;
  jurisdiction_level: "CENTRAL" | "STATE" | "UT" | "DISTRICT";
  state_ut_id?: string | null;
  state_ut_name?: string | null;
  category_name?: string | null;
  category_slug?: string | null;
  department_name?: string | null;
  ministry_name?: string | null;
  benefits_summary: string;
  application_mode: "ONLINE" | "OFFLINE" | "BOTH";
  official_application_url?: string | null;
  official_source_url: string;
  last_verified_date?: string | null;
  verification_status: string;
  data_origin_note: string;
}

export interface SchemeDetail extends SchemeSummary {
  description: string;
  target_beneficiaries: string;
  application_procedure: string;
  where_to_apply?: string | null;
  post_submission_steps?: string | null;
  status_tracking_guide?: string | null;
  eligibility_rule?: EligibilityRule | null;
  required_documents: SchemeDocument[];
}

export interface RecommendationItem {
  scheme: SchemeSummary;
  eligibility_status: EligibilityStatus;
  status_label: string;
  match_score: number;
  explanation_reasons: string[];
  missing_fields: string[];
  failed_criteria: string[];
  alternative_schemes: SchemeSummary[];
  required_documents: string[];
}

export interface RecommendationResponse {
  advisory_notice: string;
  jurisdiction_scope: string;
  total_evaluated: number;
  likely_eligible_count: number;
  more_info_required_count: number;
  not_eligible_count: number;
  recommendations: RecommendationItem[];
  recommended_categories: string[];
}

export interface ApplicationStep {
  id: string;
  step_number: number;
  title: string;
  instructions: string;
  required_documents_note?: string | null;
  department_name?: string | null;
  officer_designation: string;
  officer_verification_responsibility?: string | null;
  signature_required_label: string;
  signature_requirement_note?: string | null;
  office_type_hint?: string | null;
  official_source_url: string;
  verification_status: string;
  is_completed: boolean;
}

export interface GovernmentOffice {
  id: string;
  name: string;
  office_type: string;
  jurisdiction_level: string;
  state_ut_id?: string | null;
  district_id?: string | null;
  city_village?: string | null;
  address_line: string;
  pincode?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  official_contact: string;
  official_website?: string | null;
  working_hours?: string | null;
  official_source_url: string;
  verification_status: string;
  distance_km?: number | null;
  estimated_travel_minutes?: number | null;
}

export interface ApplicationGuide {
  scheme: SchemeDetail;
  eligibility_status: EligibilityStatus;
  eligibility_warning?: string | null;
  journey_status: JourneyStatus;
  journey_status_source: "USER_SELF_REPORTED" | "OFFICIAL_API_SYNC";
  application_mode: string;
  where_to_apply: string;
  department_name?: string | null;
  official_tracking_note: string;
  steps: ApplicationStep[];
  documents: SchemeDocument[];
  document_readiness: Record<string, boolean>;
  responsible_offices: GovernmentOffice[];
  maps_configured: boolean;
}

export interface NotificationItem {
  id: string;
  category: string;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

export interface JourneySummary {
  id: string;
  scheme_id: string;
  scheme_name: string;
  status: JourneyStatus;
  status_source: string;
  notes?: string | null;
  updated_at: string;
}

export interface RagCitation {
  scheme_id: string;
  scheme_name: string;
  jurisdiction_level: string;
  official_source_url: string;
  last_verified_date?: string | null;
  excerpt: string;
}

export interface RagResponse {
  answer: string;
  citations: RagCitation[];
  grounded_in_verified_data: boolean;
  missing_information_fallback?: string | null;
  matched_records: number;
  mode: string;
  tts_speech_text?: string | null;
}

export interface BenefitEstimateItem {
  scheme_id: string;
  scheme_name: string;
  eligibility_status: EligibilityStatus;
  estimated_annual_inr: number;
  estimated_onetime_inr: number;
  benefit_basis: string;
  benefits_summary: string;
  official_source_url: string;
  last_verified_date?: string | null;
}

export interface BenefitEstimateResponse {
  estimated_annual_direct_inr: number;
  estimated_onetime_or_milestone_inr: number;
  likely_eligible_count: number;
  more_info_count: number;
  advisory_disclaimer: string;
  items: BenefitEstimateItem[];
  family_member_estimates: Array<{
    member_id: string;
    member_label: string;
    relationship: string;
    likely_eligible_count: number;
    estimated_annual_inr: number;
  }>;
}

export interface ScannedDocument {
  id: string;
  doc_type: string;
  file_name: string;
  extracted_summary: Record<string, unknown>;
  suggested_profile_updates: Record<string, unknown>;
  redacted_preview: string;
  pii_redacted_count: number;
  consent_granted: boolean;
  created_at: string;
}

export interface FamilyMember {
  id: string;
  member_label: string;
  relationship: string;
  age?: number | null;
  gender?: string | null;
  occupation?: string | null;
  education_level?: string | null;
  annual_income?: number | null;
  has_disability: boolean;
  is_student: boolean;
  consent_confirmed: boolean;
}

export interface GrievanceTicket {
  id: string;
  category: string;
  subject: string;
  description: string;
  scheme_id?: string | null;
  status: string;
  resolution_note?: string | null;
  created_at: string;
}

export interface OpportunityItem {
  id: string;
  title: string;
  opportunity_type: string;
  provider: string;
  state_ut_id?: string | null;
  qualification_required: string;
  benefits_or_stipend: string;
  official_url: string;
  last_verified_date?: string | null;
}

export interface PrivacyOverview {
  user_email: string;
  role: string;
  consents: Array<{ consent_key: string; granted: boolean; updated_at: string }>;
  sessions: Array<{
    id: string;
    device_label: string;
    auth_method: string;
    is_revoked: boolean;
    last_active_at: string;
  }>;
  recent_audit_logs: Array<{
    id: string;
    event_type: string;
    detail?: string | null;
    created_at: string;
  }>;
}
