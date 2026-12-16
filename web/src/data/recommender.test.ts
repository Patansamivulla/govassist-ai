import { describe, expect, it } from "vitest";
import {
  ALL_36_STATES_UTS,
  buildLocalApplicationGuide,
  DISTRICTS_BY_STATE,
  evaluateRecommendationsLocally,
  VERIFIED_SCHEMES,
} from "./seedFallback";
import { LANGUAGE_LABELS, UI_TEXT } from "../i18n/translations";
import { localizeSchemeBenefits, localizeSchemeName } from "../i18n/localizedContent";
import { haversineKm } from "../services/locationFinder";
import { findVoiceForLanguage } from "../services/speech";
import {
  answerWelfareRagLocally,
  clearOfflineMutations,
  enqueueOfflineMutation,
  estimateBenefitsLocally,
  listPendingOfflineMutations,
  parseOcrDocumentLocally,
  sanitizeOcrTextClient,
} from "../services/offlineSync";
import { UserProfile } from "../types";

describe("GovAssist AI All-India Jurisdictions & Recommendation Engine", () => {
  it("contains all 28 Indian States and 8 Union Territories (36 total) with official districts including 26 AP districts", () => {
    expect(ALL_36_STATES_UTS).toHaveLength(36);
    expect(ALL_36_STATES_UTS.filter((s) => s.jurisdiction_type === "STATE")).toHaveLength(28);
    expect(ALL_36_STATES_UTS.filter((s) => s.jurisdiction_type === "UT")).toHaveLength(8);
    expect(DISTRICTS_BY_STATE["st-ap"]).toHaveLength(26);
    for (const st of ALL_36_STATES_UTS) {
      expect((DISTRICTS_BY_STATE[st.id] || []).length).toBeGreaterThan(0);
    }
  });

  it("enforces strict state isolation so Telangana users do not see Andhra Pradesh schemes", () => {
    const tgProfile: UserProfile = {
      state_ut_id: "st-tg",
      district_id: "d-tg-1",
      city_village: "Hyderabad",
      residence_type: "URBAN",
      age: 30,
      gender: "MALE",
      annual_income: 100000,
      occupation: "Farmer",
      education_level: "Graduate",
      family_size: 3,
      social_category: "OBC",
      is_bpl: true,
      has_disability: false,
      is_student: false,
      is_farmer: true,
      is_artisan: false,
      is_pregnant_or_lactating: false,
      owns_pucca_house: false,
      preferred_language: "en",
    };
    const res = evaluateRecommendationsLocally(VERIFIED_SCHEMES, tgProfile, "en");
    const ids = res.recommendations.map((r) => r.scheme.id);
    expect(ids).toContain("sch-pm-kisan");
    expect(ids).not.toContain("sch-ap-ntr-bharosa");
    expect(ids).not.toContain("sch-ap-talliki");
  });

  it("identifies LIKELY_ELIGIBLE, MORE_INFO_REQUIRED, and NOT_ELIGIBLE transparently", () => {
    const incompleteProfile: UserProfile = {
      state_ut_id: "st-ap",
      district_id: null,
      city_village: null,
      residence_type: null,
      age: null,
      gender: "MALE",
      annual_income: null,
      occupation: null,
      education_level: null,
      family_size: null,
      social_category: null,
      is_bpl: null,
      has_disability: null,
      is_student: null,
      is_farmer: true,
      is_artisan: null,
      is_pregnant_or_lactating: null,
      owns_pucca_house: null,
      preferred_language: "en",
    };

    const res = evaluateRecommendationsLocally(VERIFIED_SCHEMES, incompleteProfile, "en");
    expect(res.more_info_required_count).toBeGreaterThan(0);
    expect(res.advisory_notice.toLowerCase()).toContain("do not guarantee government approval");

    const ssy = res.recommendations.find((r) => r.scheme.id === "sch-ssy");
    expect(ssy?.eligibility_status).toBe("NOT_ELIGIBLE");
  });

  it("builds step-by-step application guide with official confirmation fallback", () => {
    const apScheme = VERIFIED_SCHEMES.find((s) => s.id === "sch-ap-ntr-bharosa")!;
    const guide = buildLocalApplicationGuide(apScheme, null, "en");
    expect(guide.steps.length).toBeGreaterThan(0);
    expect(guide.documents.length).toBeGreaterThan(0);
    expect(guide.responsible_offices.some((o) => o.official_contact === "Official confirmation required.")).toBe(true);
  });

  it("evaluates education_level requirement for scholarship schemes", () => {
    const studentNoEdu: UserProfile = {
      state_ut_id: "st-ap",
      district_id: "d-ap-1",
      city_village: "Guntur",
      residence_type: "URBAN",
      age: 19,
      gender: "FEMALE",
      annual_income: 120000,
      occupation: "Student",
      education_level: null,
      family_size: 4,
      social_category: "OBC",
      is_bpl: true,
      has_disability: false,
      is_student: true,
      is_farmer: false,
      is_artisan: false,
      is_pregnant_or_lactating: false,
      owns_pucca_house: false,
      preferred_language: "en",
    };
    const pms = VERIFIED_SCHEMES.find((s) => s.id === "sch-pms-nsp")!;
    const missingRes = evaluateRecommendationsLocally([pms], studentNoEdu, "en");
    expect(missingRes.recommendations[0].missing_fields).toContain("education_level");

    const withEdu = evaluateRecommendationsLocally([pms], { ...studentNoEdu, education_level: "Undergraduate" }, "en");
    expect(withEdu.recommendations[0].eligibility_status).toBe("LIKELY_ELIGIBLE");
  });

  it("returns only scheme-authorized offices (e.g., Ayushman Mitra & CSC for PM-JAY, never India Post)", () => {
    const pmjay = VERIFIED_SCHEMES.find((s) => s.id === "sch-pm-jay")!;
    const guide = buildLocalApplicationGuide(pmjay, null, "en");
    const officeIds = guide.responsible_offices.map((o) => o.id);
    expect(officeIds).toContain("off-ayushman-mitra");
    expect(officeIds).toContain("off-csc-all");
    expect(officeIds).not.toContain("off-indiapost");
  });

  it("supports English and all 22 Scheduled Indian Languages (23 total) with complete UI key parity", () => {
    const codes = Object.keys(LANGUAGE_LABELS);
    const requiredKeys = Object.keys(UI_TEXT.en);
    expect(codes).toHaveLength(23);
    for (const code of codes) {
      const pack = UI_TEXT[code as keyof typeof UI_TEXT];
      expect(pack).toBeDefined();
      for (const k of requiredKeys) {
        expect(pack[k], `Missing key '${k}' in language '${code}'`).toBeTruthy();
      }
    }
  });

  it("provides verified Central and State/UT flagship schemes for every single one of all 36 jurisdictions with strict isolation", () => {
    const centralSchemes = VERIFIED_SCHEMES.filter((s) => s.jurisdiction_level === "CENTRAL");
    expect(centralSchemes.length).toBeGreaterThanOrEqual(15);

    for (const st of ALL_36_STATES_UTS) {
      const localSchemes = VERIFIED_SCHEMES.filter(
        (s) => s.jurisdiction_level !== "CENTRAL" && s.state_ut_id === st.id
      );
      expect(localSchemes.length, `Missing verified State/UT scheme for ${st.name} (${st.id})`).toBeGreaterThanOrEqual(1);
    }

    const tnCitizen: UserProfile = {
      state_ut_id: "st-tn",
      district_id: null,
      city_village: "Chennai",
      residence_type: "URBAN",
      age: 24,
      gender: "FEMALE",
      annual_income: 120000,
      occupation: "Student",
      education_level: "Undergraduate",
      family_size: 4,
      social_category: "OBC",
      is_bpl: false,
      has_disability: false,
      is_student: true,
      is_farmer: false,
      is_artisan: false,
      is_pregnant_or_lactating: false,
      owns_pucca_house: true,
      preferred_language: "en",
    };

    const tnRecs = evaluateRecommendationsLocally(VERIFIED_SCHEMES, tnCitizen);
    const ids = tnRecs.recommendations.map((r) => r.scheme.id);
    expect(ids).toContain("sch-tn-pudhumai-penn");
    expect(ids).toContain("sch-pm-surya-ghar");
    expect(ids).not.toContain("sch-ap-ntr-bharosa");
    expect(ids).not.toContain("sch-wb-lakshmir-bhandar");
  });

  it("never shows AP-only offices for Chennai/Tamil Nadu citizens on Central schemes like PM-KISAN", () => {
    const pmKisan = VERIFIED_SCHEMES.find((s) => s.id === "sch-pm-kisan")!;
    const chennaiProfile: UserProfile = {
      state_ut_id: "st-tn",
      district_id: "d-tn-chennai",
      city_village: "Chennai",
      residence_type: "URBAN",
      age: 35,
      gender: "MALE",
      annual_income: 150000,
      occupation: "Farmer",
      education_level: "Graduate",
      family_size: 4,
      social_category: "GENERAL",
      is_bpl: false,
      has_disability: false,
      is_student: false,
      is_farmer: true,
      is_artisan: false,
      is_pregnant_or_lactating: false,
      owns_pucca_house: false,
      preferred_language: "en",
    };

    const guide = buildLocalApplicationGuide(pmKisan, chennaiProfile);
    const officeIds = guide.responsible_offices.map((o) => o.id);
    expect(officeIds).toContain("off-csc-all");
    expect(officeIds).toContain("off-panchayat-bdo");
    expect(officeIds).not.toContain("off-ap-gsws");
    expect(officeIds).not.toContain("off-ap-rbk");
  });

  it("computes accurate Haversine distance in km between GPS coordinates for nearest office sorting", () => {
    // Poonamallee (13.0473, 80.0278) to Chennai Central (~13.0827, 80.2707) is ~26.6 km
    const km = haversineKm(13.0473, 80.0278, 13.0827, 80.2707);
    expect(km).toBeGreaterThan(24);
    expect(km).toBeLessThan(29);
  });

  it("selects matching regional TTS voice and localized scheme text for Read Aloud", () => {
    const mockVoices = [
      { lang: "en-US", name: "Microsoft David", default: true, localService: true, voiceURI: "en" },
      { lang: "te-IN", name: "Microsoft Shruti Online (Natural) - Telugu", default: false, localService: false, voiceURI: "te" },
      { lang: "hi-IN", name: "Google हिन्दी", default: false, localService: false, voiceURI: "hi" },
    ] as unknown as SpeechSynthesisVoice[];

    expect(findVoiceForLanguage(mockVoices, "te")?.lang).toBe("te-IN");
    expect(findVoiceForLanguage(mockVoices, "hi")?.lang).toBe("hi-IN");
    expect(findVoiceForLanguage(mockVoices, "mr")?.lang).toBe("hi-IN");

    const ntr = VERIFIED_SCHEMES.find((s) => s.id === "sch-ap-ntr-bharosa")!;
    expect(localizeSchemeName(ntr, "te")).toContain("ఎన్టీఆర్ భరోసా");
    expect(localizeSchemeBenefits(ntr, "te")).toContain("పెన్షన్");
  });

  it("redacts 12-digit Aadhaar and bank details in consent-based OCR parser", () => {
    const { sanitized, piiRedactedCount } = sanitizeOcrTextClient(
      "Income Rs 110000 OBC Aadhaar 1234 5678 9012 Account: 9876543210123"
    );
    expect(piiRedactedCount).toBeGreaterThanOrEqual(2);
    expect(sanitized).not.toContain("1234 5678 9012");
    expect(sanitized).not.toContain("9876543210123");

    expect(() => parseOcrDocumentLocally("INCOME_CERTIFICATE", "doc.txt", "Income Rs 110000", false)).toThrow();
    const parsed = parseOcrDocumentLocally("INCOME_CERTIFICATE", "doc.txt", "Annual Income Rs 110000 OBC BPL", true);
    expect(parsed.suggested_profile_updates.annual_income).toBe(110000);
    expect(parsed.suggested_profile_updates.is_bpl).toBe(true);
  });

  it("grounds RAG answers in verified jurisdiction records and calculates benefits estimate", () => {
    const profile: UserProfile = {
      state_ut_id: "st-ap",
      district_id: "d-ap-1",
      city_village: "Guntur",
      residence_type: "RURAL",
      age: 38,
      gender: "MALE",
      annual_income: 95000,
      occupation: "Farmer",
      education_level: "10th",
      family_size: 4,
      social_category: "OBC",
      is_bpl: true,
      has_disability: false,
      is_student: false,
      is_farmer: true,
      is_artisan: false,
      is_pregnant_or_lactating: false,
      owns_pucca_house: false,
      preferred_language: "en",
    };

    const grounded = answerWelfareRagLocally("How do farmers apply for PM-KISAN?", profile, VERIFIED_SCHEMES);
    expect(grounded.grounded_in_verified_data).toBe(true);
    expect(grounded.citations.length).toBeGreaterThan(0);

    const unknown = answerWelfareRagLocally("nonexistent_mars_grant_xyz123", profile, VERIFIED_SCHEMES);
    expect(unknown.grounded_in_verified_data).toBe(false);
    expect(unknown.answer).toContain("Official confirmation required");

    const est = estimateBenefitsLocally(profile, VERIFIED_SCHEMES, []);
    expect(est.likely_eligible_count).toBeGreaterThan(0);
    expect(est.estimated_annual_direct_inr + est.estimated_onetime_or_milestone_inr).toBeGreaterThan(0);
  });

  it("queues and clears offline mutations for conflict-aware sync", () => {
    clearOfflineMutations();
    expect(listPendingOfflineMutations()).toHaveLength(0);
    enqueueOfflineMutation("JOURNEY_UPDATE", { scheme_id: "sch-pm-kisan", status: "SUBMITTED" });
    expect(listPendingOfflineMutations()).toHaveLength(1);
    clearOfflineMutations();
    expect(listPendingOfflineMutations()).toHaveLength(0);
  });
});
