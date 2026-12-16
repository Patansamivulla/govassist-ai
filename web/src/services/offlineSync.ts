import {
  BenefitEstimateItem,
  BenefitEstimateResponse,
  FamilyMember,
  OpportunityItem,
  RagCitation,
  RagResponse,
  SchemeDetail,
  UserProfile,
} from "../types";
import { evaluateRecommendationsLocally, VERIFIED_SCHEMES } from "../data/seedFallback";

const AADHAAR_REGEX = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g;
const BANK_REGEX = /\b(?:account|a\/c|acct|ifsc)[:\s#-]*[A-Z0-9]{6,18}\b/gi;
const QUEUE_KEY = "govassist_v3_offline_queue";

export interface OfflineMutation {
  id: string;
  kind: "JOURNEY_UPDATE" | "BOOKMARK_SYNC" | "GRIEVANCE_SUBMIT";
  payload: Record<string, unknown>;
  client_updated_at: string;
}

export function sanitizeOcrTextClient(rawText: string): { sanitized: string; piiRedactedCount: number } {
  let count = 0;
  let sanitized = rawText.replace(AADHAAR_REGEX, () => {
    count += 1;
    return "[REDACTED-12DIGIT-ID]";
  });
  sanitized = sanitized.replace(BANK_REGEX, () => {
    count += 1;
    return "[REDACTED-BANK-DETAIL]";
  });
  return { sanitized, piiRedactedCount: count };
}

export function parseOcrDocumentLocally(
  docType: string,
  fileName: string,
  rawOcrText: string,
  consentGranted: boolean
) {
  if (!consentGranted) {
    throw new Error("Explicit citizen consent is required before scanning or storing OCR summaries.");
  }
  const { sanitized, piiRedactedCount } = sanitizeOcrTextClient(rawOcrText);
  const lower = sanitized.toLowerCase();
  const extractedSummary: Record<string, unknown> = { doc_type: docType, file_name: fileName };
  const suggestedProfileUpdates: Record<string, unknown> = {};

  const incomeMatch = sanitized.match(/(?:income|annual|rs\.?|inr)\s*[:=-]?\s*(\d[\d,]{3,8})/i);
  if (incomeMatch) {
    const val = Number(incomeMatch[1].replace(/,/g, ""));
    if (!Number.isNaN(val)) {
      extractedSummary.annual_income_inr = val;
      suggestedProfileUpdates.annual_income = val;
    }
  }

  for (const cat of ["SC", "ST", "OBC", "EWS", "BC", "MBC"]) {
    if (new RegExp(`\\b${cat}\\b`, "i").test(sanitized)) {
      extractedSummary.social_category = cat;
      suggestedProfileUpdates.social_category = cat;
      break;
    }
  }

  if (lower.includes("bpl") || lower.includes("below poverty") || lower.includes("antyodaya")) {
    extractedSummary.is_bpl = true;
    suggestedProfileUpdates.is_bpl = true;
  }
  if (lower.includes("bonafide") || lower.includes("student") || lower.includes("university") || lower.includes("college")) {
    extractedSummary.is_student = true;
    suggestedProfileUpdates.is_student = true;
  }
  if (lower.includes("disability") || lower.includes("udid")) {
    extractedSummary.has_disability = true;
    suggestedProfileUpdates.has_disability = true;
  }
  if (lower.includes("land") || lower.includes("pattadar") || lower.includes("kisan")) {
    extractedSummary.is_farmer = true;
    suggestedProfileUpdates.is_farmer = true;
  }

  return {
    id: `ocr-${Date.now()}`,
    doc_type: docType,
    file_name: fileName,
    extracted_summary: extractedSummary,
    suggested_profile_updates: suggestedProfileUpdates,
    redacted_preview: sanitized.slice(0, 600),
    pii_redacted_count: piiRedactedCount,
    consent_granted: true,
    created_at: new Date().toISOString(),
  };
}

export function answerWelfareRagLocally(
  question: string,
  profile: UserProfile,
  allSchemes: SchemeDetail[],
  schemeId?: string
): RagResponse {
  const scoped = allSchemes.filter(
    (s) =>
      s.verification_status === "VERIFIED" &&
      (s.jurisdiction_level === "CENTRAL" || !profile.state_ut_id || s.state_ut_id === profile.state_ut_id)
  );
  const terms = question
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 2);

  let ranked = scoped
    .map((s) => {
      const hay = `${s.scheme_name} ${s.benefits_summary} ${s.description} ${s.application_procedure} ${s.department_name || ""}`.toLowerCase();
      let score = schemeId && s.id === schemeId ? 50 : 0;
      for (const term of terms) {
        if (hay.includes(term)) score += 3;
      }
      return { s, score };
    })
    .filter((x) => x.score > 0 || (schemeId && x.s.id === schemeId))
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  if (ranked.length === 0 && schemeId) {
    const exact = scoped.find((x) => x.id === schemeId);
    if (exact) ranked = [{ s: exact, score: 1 }];
  }

  if (ranked.length === 0) {
    const msg =
      "Official confirmation required. No verified scheme record in your selected jurisdiction matched those exact terms. Please verify on https://www.myscheme.gov.in/ or contact your District Welfare Office.";
    return {
      answer: msg,
      citations: [],
      grounded_in_verified_data: false,
      missing_information_fallback: "Please confirm this information with the concerned government department.",
      matched_records: 0,
      mode: "RAG_FALLBACK",
      tts_speech_text: msg,
    };
  }

  const citations: RagCitation[] = ranked.map(({ s }) => ({
    scheme_id: s.id,
    scheme_name: s.scheme_name,
    jurisdiction_level: s.jurisdiction_level,
    official_source_url: s.official_source_url,
    last_verified_date: s.last_verified_date,
    excerpt: s.benefits_summary,
  }));

  const primary = ranked[0].s;
  const answer = [
    `Verified guidance grounded in official records (${primary.jurisdiction_level}):`,
    `• Scheme: ${primary.scheme_name} — ${primary.benefits_summary}`,
    `• Where & How to Apply: ${primary.where_to_apply || primary.application_procedure}`,
    `• Responsible Department: ${primary.department_name || "Official confirmation required."}`,
    `• Required Documents: ${primary.required_documents.map((d) => d.document_name).join(", ") || "Official confirmation required."}`,
    `• Last Verified: ${primary.last_verified_date || "Official confirmation required."} | Source: ${primary.official_source_url}`,
    "Advisory: AI eligibility matches are informational only and do not guarantee government approval.",
  ].join("\n");

  return {
    answer,
    citations,
    grounded_in_verified_data: true,
    missing_information_fallback: null,
    matched_records: ranked.length,
    mode: "LOCAL_VERIFIED_RAG",
    tts_speech_text: `${primary.scheme_name}. ${primary.benefits_summary}. Apply via ${primary.where_to_apply || "the official portal"}.`,
  };
}

function extractInrNumbers(text: string): number[] {
  const matches = [...text.matchAll(/(?:rs\.?|inr|₹)\s*([\d,]{3,9})/gi)];
  const vals: number[] = [];
  for (const m of matches) {
    const n = Number(m[1].replace(/,/g, ""));
    if (!Number.isNaN(n)) vals.push(n);
  }
  return vals;
}

export function estimateBenefitsLocally(
  profile: UserProfile,
  allSchemes: SchemeDetail[],
  familyMembers: FamilyMember[]
): BenefitEstimateResponse {
  const rec = evaluateRecommendationsLocally(allSchemes, profile, "en");
  const items: BenefitEstimateItem[] = [];
  let totalAnnual = 0;
  let totalOnetime = 0;

  for (const item of rec.recommendations) {
    if (item.eligibility_status === "NOT_ELIGIBLE") continue;
    const vals = extractInrNumbers(item.scheme.benefits_summary || "");
    const lower = (item.scheme.benefits_summary || "").toLowerCase();
    let annual = 0;
    let onetime = 0;
    if (vals.length > 0) {
      const amount = Math.max(...vals);
      if (lower.includes("per month") || lower.includes("/month")) annual = amount * 12;
      else if (lower.includes("per year") || lower.includes("annual") || lower.includes("per annum")) annual = amount;
      else onetime = amount;
    }
    if (item.eligibility_status === "LIKELY_ELIGIBLE") {
      totalAnnual += annual;
      totalOnetime += onetime;
    }
    items.push({
      scheme_id: item.scheme.id,
      scheme_name: item.scheme.scheme_name,
      eligibility_status: item.eligibility_status,
      estimated_annual_inr: annual,
      estimated_onetime_inr: onetime,
      benefit_basis: vals.length > 0 ? "VERIFIED_NUMERIC_BENEFIT_SUMMARY" : "NON_MONETARY_OR_VARIABLE_SUBSIDY",
      benefits_summary: item.scheme.benefits_summary,
      official_source_url: item.scheme.official_source_url,
      last_verified_date: item.scheme.last_verified_date,
    });
  }

  const familyEstimates = familyMembers.map((fm) => {
    const rawGender = (fm.gender || "").toUpperCase();
    const safeGender: UserProfile["gender"] =
      rawGender === "MALE" || rawGender === "FEMALE" || rawGender === "OTHER"
        ? rawGender
        : profile.gender;
    const fmProfile: UserProfile = {
      ...profile,
      age: fm.age ?? profile.age,
      gender: safeGender,
      occupation: fm.occupation ?? profile.occupation,
      education_level: fm.education_level ?? profile.education_level,
      has_disability: fm.has_disability ?? profile.has_disability,
      is_student: fm.is_student ?? profile.is_student,
    };
    const fmRec = evaluateRecommendationsLocally(allSchemes, fmProfile, "en");
    let fmAnnual = 0;
    for (const r of fmRec.recommendations) {
      if (r.eligibility_status !== "LIKELY_ELIGIBLE") continue;
      const vals = extractInrNumbers(r.scheme.benefits_summary || "");
      if (vals.length > 0) fmAnnual += Math.max(...vals);
    }
    return {
      member_id: fm.id,
      full_name: fm.full_name,
      relation: fm.relation,
      likely_eligible_count: fmRec.likely_eligible_count,
      estimated_annual_direct_inr: fmAnnual,
      estimated_annual_inr: fmAnnual,
    };
  });

  return {
    estimated_annual_direct_inr: totalAnnual,
    estimated_onetime_or_milestone_inr: totalOnetime,
    likely_eligible_count: rec.likely_eligible_count,
    more_info_count: rec.more_info_required_count,
    advisory_disclaimer:
      "Transparent illustrative estimate computed strictly from verified scheme benefit text. Actual disbursement depends on official department verification.",
    items: items.slice(0, 25),
    family_member_estimates: familyEstimates,
  };
}

export const VERIFIED_OPPORTUNITIES_FALLBACK: OpportunityItem[] = [
  {
    id: "opp-nsp",
    title: "National Scholarship Portal (NSP) Central & State Scholarships",
    opportunity_type: "SCHOLARSHIP",
    provider: "Ministry of Electronics & IT / Dept. of Higher Education",
    state_ut_id: null,
    qualification_required: "Pre-Matric, Post-Matric & Merit-cum-Means students",
    benefits_or_stipend: "Tuition fee & maintenance allowance per official guidelines",
    official_url: "https://scholarships.gov.in/",
    last_verified_date: "2026-03-01",
  },
  {
    id: "opp-nats",
    title: "National Apprenticeship Training Scheme (NATS 2.0)",
    opportunity_type: "APPRENTICESHIP",
    provider: "Ministry of Education",
    state_ut_id: null,
    qualification_required: "Engineering Graduate / Diploma holders",
    benefits_or_stipend: "Minimum Rs 8,000 - Rs 9,000 per month stipend",
    official_url: "https://nats.education.gov.in/",
    last_verified_date: "2026-03-01",
  },
  {
    id: "opp-skill-india",
    title: "Skill India Digital Hub & PMKVY 4.0 Free Certification",
    opportunity_type: "SKILL_TRAINING",
    provider: "Ministry of Skill Development & Entrepreneurship",
    state_ut_id: null,
    qualification_required: "Youth aged 15-45 years across India",
    benefits_or_stipend: "Free NSQF skill certification & placement support",
    official_url: "https://www.skillindiadigital.gov.in/",
    last_verified_date: "2026-03-01",
  },
  {
    id: "opp-ncs",
    title: "National Career Service (NCS) Employment Portal",
    opportunity_type: "JOB_PORTAL",
    provider: "Ministry of Labour & Employment",
    state_ut_id: null,
    qualification_required: "All jobseekers, students & skilled workers",
    benefits_or_stipend: "Verified government & private job matching + career counselling",
    official_url: "https://www.ncs.gov.in/",
    last_verified_date: "2026-03-01",
  },
  {
    id: "opp-swayam",
    title: "SWAYAM & NPTEL Free Higher Education Courses",
    opportunity_type: "FELLOWSHIP_AND_COURSE",
    provider: "Ministry of Education",
    state_ut_id: null,
    qualification_required: "School, UG, PG students & lifelong learners",
    benefits_or_stipend: "Free online courses; optional exam certification fee",
    official_url: "https://swayam.gov.in/",
    last_verified_date: "2026-03-01",
  },
];

const memStore: Record<string, string> = {};

function safeGetQueueRaw(): string | null {
  if (typeof localStorage !== "undefined") return localStorage.getItem(QUEUE_KEY);
  return memStore[QUEUE_KEY] ?? null;
}

function safeSetQueueRaw(value: string): void {
  if (typeof localStorage !== "undefined") localStorage.setItem(QUEUE_KEY, value);
  else memStore[QUEUE_KEY] = value;
}

function safeRemoveQueueRaw(): void {
  if (typeof localStorage !== "undefined") localStorage.removeItem(QUEUE_KEY);
  else delete memStore[QUEUE_KEY];
}

export function listPendingOfflineMutations(): OfflineMutation[] {
  try {
    const raw = safeGetQueueRaw();
    return raw ? (JSON.parse(raw) as OfflineMutation[]) : [];
  } catch {
    return [];
  }
}

export function enqueueOfflineMutation(
  kind: OfflineMutation["kind"],
  payload: Record<string, unknown>
): OfflineMutation {
  const item: OfflineMutation = {
    id: `mut-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    kind,
    payload,
    client_updated_at: new Date().toISOString(),
  };
  const next = [...listPendingOfflineMutations(), item];
  try {
    safeSetQueueRaw(JSON.stringify(next));
  } catch {
    // ignore storage limits
  }
  return item;
}

export function clearOfflineMutations(idsToRemove?: Set<string>): void {
  if (!idsToRemove) {
    safeRemoveQueueRaw();
    return;
  }
  const remaining = listPendingOfflineMutations().filter((m) => !idsToRemove.has(m.id));
  safeSetQueueRaw(JSON.stringify(remaining));
}

export async function flushOfflineQueueWithBackend(
  apiBase: string,
  token: string | null
): Promise<{ flushed: number; conflicts: number }> {
  const queue = listPendingOfflineMutations();
  if (queue.length === 0 || !token) return { flushed: 0, conflicts: 0 };

  const journeyUpdates = queue
    .filter((q) => q.kind === "JOURNEY_UPDATE")
    .map((q) => ({
      scheme_id: String(q.payload.scheme_id || ""),
      status: String(q.payload.status || "IN_PROGRESS"),
      notes: (q.payload.notes as string | undefined) || undefined,
      client_updated_at: q.client_updated_at,
    }));

  const savedSchemeIds = queue
    .filter((q) => q.kind === "BOOKMARK_SYNC" && typeof q.payload.scheme_id === "string")
    .map((q) => String(q.payload.scheme_id));

  const resp = await fetch(`${apiBase}/sync/reconcile`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ saved_scheme_ids: savedSchemeIds, journey_updates: journeyUpdates }),
  });
  if (!resp.ok) throw new Error(`Sync HTTP ${resp.status}`);
  const data = (await resp.json()) as { applied_journeys: number; conflicts: Array<unknown> };
  clearOfflineMutations();
  return { flushed: queue.length, conflicts: data.conflicts?.length || 0 };
}

export { VERIFIED_SCHEMES };
