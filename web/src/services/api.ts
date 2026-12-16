import {
  ALL_36_STATES_UTS,
  buildLocalApplicationGuide,
  DISTRICTS_BY_STATE,
  evaluateRecommendationsLocally,
  INITIAL_NOTIFICATIONS,
  VERIFIED_OFFICES,
  VERIFIED_SCHEMES,
} from "../data/seedFallback";
import {
  ApplicationGuide,
  BenefitEstimateResponse,
  District,
  FamilyMember,
  GovernmentOffice,
  GrievanceTicket,
  JourneyStatus,
  JourneySummary,
  NotificationItem,
  OpportunityItem,
  PrivacyOverview,
  RagResponse,
  RecommendationResponse,
  ScannedDocument,
  SchemeDetail,
  SchemeSummary,
  StateUT,
  SupportedLanguage,
  UserAccount,
  UserProfile,
} from "../types";
import {
  firebaseRegister,
  firebaseSignIn,
  firebaseSignOut,
  getCurrentFirebaseDisplayName,
  getCurrentFirebaseToken,
  getCurrentFirebaseUid,
  isFirebaseConfigured,
} from "./firebase";
import { firestoreSync } from "./firestoreSync";
import {
  enqueueOfflineMutation,
  flushOfflineQueueWithBackend,
  listPendingOfflineMutations,
} from "./offlineSync";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api/v1";
const STORAGE_PREFIX = "govassist_v3_";
const ADMIN_EMAIL = "samivullasami02@gmail.com";

const EMPTY_PROFILE: UserProfile = {
  state_ut_id: null,
  district_id: null,
  city_village: null,
  residence_type: null,
  age: null,
  gender: null,
  annual_income: null,
  occupation: null,
  education_level: null,
  family_size: null,
  social_category: null,
  is_bpl: null,
  has_disability: null,
  is_student: null,
  is_farmer: null,
  is_artisan: null,
  is_pregnant_or_lactating: null,
  owns_pucca_house: null,
  preferred_language: "en",
};

// Purge legacy demo/duplicate localStorage entries once so user state starts fresh
if (typeof localStorage !== "undefined") {
  Object.keys(localStorage)
    .filter((k) => k.startsWith("govassist_v2_"))
    .forEach((k) => localStorage.removeItem(k));
}

function readLS<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeLS<T>(key: string, value: T): void {
  try {
    localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

export class ApiHttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const token = typeof localStorage !== "undefined" ? localStorage.getItem(STORAGE_PREFIX + "token") : null;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(init?.headers as Record<string, string>),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const resp = await fetch(`${API_BASE}${path}`, { ...init, headers });
  govApi.isBackendReachable = true;
  if (!resp.ok) {
    const raw = await resp.text();
    let msg = raw || `HTTP ${resp.status}`;
    try {
      const parsed = JSON.parse(raw) as { detail?: unknown };
      if (parsed?.detail) msg = typeof parsed.detail === "string" ? parsed.detail : JSON.stringify(parsed.detail);
    } catch {
      // keep raw text
    }
    throw new ApiHttpError(resp.status, msg);
  }
  return (await resp.json()) as T;
}

export const govApi = {
  isBackendReachable: true,

  getToken(): string | null {
    return localStorage.getItem(STORAGE_PREFIX + "token");
  },

  setSession(token: string, user: UserAccount) {
    localStorage.setItem(STORAGE_PREFIX + "token", token);
    writeLS("user", user);
  },

  clearSession() {
    localStorage.removeItem(STORAGE_PREFIX + "token");
    localStorage.removeItem(STORAGE_PREFIX + "user");
    void firebaseSignOut().catch(() => null);
  },

  getStoredUser(): UserAccount | null {
    return readLS<UserAccount | null>("user", null);
  },

  async login(email: string, password: string): Promise<UserAccount> {
    const cleanEmail = email.trim().toLowerCase();
    const firebaseToken = isFirebaseConfigured() ? await firebaseSignIn(cleanEmail, password) : null;
    try {
      if (firebaseToken) {
        localStorage.setItem(STORAGE_PREFIX + "token", firebaseToken);
        const me = await apiFetch<UserAccount>("/auth/me");
        this.setSession(firebaseToken, me);
        this.isBackendReachable = true;
        return me;
      }
      const res = await apiFetch<{ access_token: string; user_id: string; email: string; full_name: string; role: UserAccount["role"] }>(
        "/auth/login",
        { method: "POST", body: JSON.stringify({ email: cleanEmail, password }) }
      );
      const user: UserAccount = { user_id: res.user_id, email: res.email, full_name: res.full_name, role: res.role };
      this.setSession(res.access_token, user);
      this.isBackendReachable = true;
      return user;
    } catch {
      this.isBackendReachable = false;
      const registry = readLS<Record<string, UserAccount>>("users_registry", {});
      const isAdmin = cleanEmail === ADMIN_EMAIL;
      const existing = registry[cleanEmail];
      const user: UserAccount = existing
        ? { ...existing, role: isAdmin ? "ADMIN" : "CITIZEN" }
        : {
            user_id: getCurrentFirebaseUid() || `local-${cleanEmail}`,
            email: cleanEmail,
            full_name: getCurrentFirebaseDisplayName() || cleanEmail.split("@")[0],
            role: isAdmin ? "ADMIN" : "CITIZEN",
          };
      registry[cleanEmail] = user;
      writeLS("users_registry", registry);
      this.setSession(firebaseToken || "local-preview-token", user);
      await firestoreSync.saveUserAccount(user);
      const cloudData = await firestoreSync.getUserData(cleanEmail);
      if (cloudData?.profile) writeLS(`profile_${cleanEmail}`, cloudData.profile);
      if (cloudData?.saved_ids) writeLS("saved_ids", cloudData.saved_ids);
      return user;
    }
  },

  async register(fullName: string, email: string, password: string, language: SupportedLanguage): Promise<UserAccount> {
    const cleanEmail = email.trim().toLowerCase();
    const fbUid = isFirebaseConfigured() ? await firebaseRegister(cleanEmail, password, fullName) : null;
    const fbToken = fbUid ? await getCurrentFirebaseToken().catch(() => null) : null;
    try {
      const res = await apiFetch<{ access_token: string; user_id: string; email: string; full_name: string; role: UserAccount["role"] }>(
        "/auth/register",
        {
          method: "POST",
          body: JSON.stringify({
            full_name: fullName,
            email: cleanEmail,
            password,
            preferred_language: language,
            firebase_uid: fbUid,
          }),
        }
      );
      const user: UserAccount = { user_id: res.user_id, email: res.email, full_name: res.full_name, role: res.role };
      this.setSession(fbToken || res.access_token, user);
      return user;
    } catch {
      const registry = readLS<Record<string, UserAccount>>("users_registry", {});
      const isAdmin = cleanEmail === ADMIN_EMAIL;
      const user: UserAccount = {
        user_id: fbUid || registry[cleanEmail]?.user_id || `local-${Date.now()}`,
        email: cleanEmail,
        full_name: fullName.trim(),
        role: isAdmin ? "ADMIN" : "CITIZEN",
      };
      const initProfile: UserProfile = { ...EMPTY_PROFILE, preferred_language: language };
      registry[cleanEmail] = user;
      writeLS("users_registry", registry);
      this.setSession(fbToken || "local-preview-token", user);
      writeLS(`profile_${cleanEmail}`, initProfile);
      await firestoreSync.saveUserAccount(user);
      await firestoreSync.saveUserProfile(initProfile, cleanEmail);
      return user;
    }
  },

  async getStatesUTs(): Promise<StateUT[]> {
    try {
      return await apiFetch<StateUT[]>("/jurisdictions/states-uts");
    } catch {
      return ALL_36_STATES_UTS;
    }
  },

  async getDistricts(stateUtId: string): Promise<District[]> {
    try {
      return await apiFetch<District[]>(`/jurisdictions/states-uts/${stateUtId}/districts`);
    } catch {
      return DISTRICTS_BY_STATE[stateUtId] || [];
    }
  },

  async getProfile(): Promise<UserProfile> {
    try {
      return await apiFetch<UserProfile>("/profile");
    } catch {
      const current = this.getStoredUser();
      const key = current ? `profile_${current.email.toLowerCase()}` : "profile";
      const cloudData = await firestoreSync.getUserData(current?.email);
      if (cloudData?.profile) {
        writeLS(key, cloudData.profile);
        return cloudData.profile;
      }
      return readLS<UserProfile>(key, EMPTY_PROFILE);
    }
  },

  async saveProfile(profile: UserProfile): Promise<UserProfile> {
    const current = this.getStoredUser();
    const key = current ? `profile_${current.email.toLowerCase()}` : "profile";
    writeLS(key, profile);
    try {
      return await apiFetch<UserProfile>("/profile", { method: "PUT", body: JSON.stringify(profile) });
    } catch {
      if (current) await firestoreSync.saveUserAccount(current);
      await firestoreSync.saveUserProfile(profile, current?.email);
      return profile;
    }
  },

  async listSchemes(params: {
    q?: string;
    state_ut_id?: string;
    jurisdiction_level?: string;
    category_slug?: string;
    beneficiary?: string;
    include_central?: boolean;
  }): Promise<{ total: number; items: SchemeSummary[] }> {
    const qs = new URLSearchParams();
    if (params.q) qs.set("q", params.q);
    if (params.state_ut_id) qs.set("state_ut_id", params.state_ut_id);
    if (params.jurisdiction_level) qs.set("jurisdiction_level", params.jurisdiction_level);
    if (params.category_slug) qs.set("category_slug", params.category_slug);
    if (params.beneficiary) qs.set("beneficiary", params.beneficiary);
    if (params.include_central !== undefined) qs.set("include_central", String(params.include_central));

    try {
      return await apiFetch<{ total: number; items: SchemeSummary[] }>(`/schemes?${qs.toString()}`);
    } catch {
      const localExtra = readLS<SchemeDetail[]>("custom_schemes", []);
      const all = [...VERIFIED_SCHEMES, ...localExtra].filter((s) => s.verification_status === "VERIFIED");
      const filtered = all.filter((s) => {
        if (params.state_ut_id) {
          if (params.include_central !== false) {
            if (s.state_ut_id !== params.state_ut_id && s.jurisdiction_level !== "CENTRAL") return false;
          } else if (s.state_ut_id !== params.state_ut_id) return false;
        }
        if (params.jurisdiction_level && s.jurisdiction_level !== params.jurisdiction_level) return false;
        if (params.category_slug && s.category_slug !== params.category_slug) return false;
        if (params.beneficiary && !s.target_beneficiaries.toLowerCase().includes(params.beneficiary.toLowerCase())) return false;
        if (params.q) {
          const term = params.q.toLowerCase();
          return (
            s.scheme_name.toLowerCase().includes(term) ||
            s.benefits_summary.toLowerCase().includes(term) ||
            s.description.toLowerCase().includes(term)
          );
        }
        return true;
      });
      return { total: filtered.length, items: filtered };
    }
  },

  async getSchemeDetail(id: string): Promise<SchemeDetail> {
    try {
      return await apiFetch<SchemeDetail>(`/schemes/${id}`);
    } catch {
      const localExtra = readLS<SchemeDetail[]>("custom_schemes", []);
      const found = [...VERIFIED_SCHEMES, ...localExtra].find((s) => s.id === id);
      if (!found) throw new Error("Scheme not found.");
      return found;
    }
  },

  async getRecommendations(lang: SupportedLanguage): Promise<RecommendationResponse> {
    try {
      const res = await apiFetch<RecommendationResponse>(`/recommendations?lang=${lang}`);
      if (res && Array.isArray(res.recommendations)) return res;
      throw new Error("Invalid recommendations payload");
    } catch {
      const profile = await this.getProfile();
      const rawExtra = readLS<SchemeDetail[]>("custom_schemes", []);
      const localExtra = Array.isArray(rawExtra) ? rawExtra : [];
      return evaluateRecommendationsLocally([...VERIFIED_SCHEMES, ...localExtra], profile, lang);
    }
  },

  async getApplicationGuide(schemeId: string, lang: SupportedLanguage, lat?: number, lng?: number): Promise<ApplicationGuide> {
    try {
      const qs = new URLSearchParams({ lang });
      if (lat !== undefined && lng !== undefined) {
        qs.set("lat", String(lat));
        qs.set("lng", String(lng));
      }
      return await apiFetch<ApplicationGuide>(`/schemes/${schemeId}/application-guide?${qs.toString()}`);
    } catch {
      const scheme = await this.getSchemeDetail(schemeId);
      const profile = await this.getProfile();
      const current = this.getStoredUser();
      const cloudData = await firestoreSync.getUserData(current?.email);
      const guide = buildLocalApplicationGuide(scheme, profile, lang);
      const stepState = {
        ...readLS<Record<string, boolean>>(`steps_${schemeId}`, {}),
        ...(cloudData?.steps?.[schemeId] || {}),
      };
      guide.steps = guide.steps.map((st) => ({ ...st, is_completed: Boolean(stepState[st.id]) }));
      const docState = {
        ...readLS<Record<string, boolean>>(`docs_${schemeId}`, {}),
        ...(cloudData?.docs?.[schemeId] || {}),
      };
      guide.document_readiness = { ...guide.document_readiness, ...docState };
      const journeys = readLS<JourneySummary[]>("journeys", []);
      const existingJ = journeys.find((j) => j.scheme_id === schemeId);
      if (existingJ) guide.journey_status = existingJ.status;
      return guide;
    }
  },

  async toggleStepProgress(schemeId: string, stepId: string, isCompleted: boolean): Promise<void> {
    const state = readLS<Record<string, boolean>>(`steps_${schemeId}`, {});
    state[stepId] = isCompleted;
    writeLS(`steps_${schemeId}`, state);
    try {
      await apiFetch(`/journeys/${schemeId}/steps/${stepId}?is_completed=${isCompleted}`, { method: "PATCH" });
    } catch {
      const current = this.getStoredUser();
      await firestoreSync.saveChecklistItem("steps", schemeId, stepId, isCompleted, current?.email);
    }
  },

  async toggleDocumentReadiness(schemeId: string, docId: string, isReady: boolean): Promise<void> {
    const state = readLS<Record<string, boolean>>(`docs_${schemeId}`, {});
    state[docId] = isReady;
    writeLS(`docs_${schemeId}`, state);
    try {
      await apiFetch(`/journeys/${schemeId}/documents/${docId}?is_ready=${isReady}`, { method: "PATCH" });
    } catch {
      const current = this.getStoredUser();
      await firestoreSync.saveChecklistItem("docs", schemeId, docId, isReady, current?.email);
    }
  },

  async updateJourneyStatus(schemeId: string, schemeName: string, status: JourneyStatus, notes?: string): Promise<void> {
    const journeys = readLS<JourneySummary[]>("journeys", []);
    const idx = journeys.findIndex((j) => j.scheme_id === schemeId);
    const entry: JourneySummary = {
      id: idx >= 0 ? journeys[idx].id : `j-${schemeId}`,
      scheme_id: schemeId,
      scheme_name: schemeName,
      status,
      status_source: "USER_SELF_REPORTED",
      notes,
      updated_at: new Date().toISOString(),
    };
    if (idx >= 0) journeys[idx] = entry;
    else journeys.unshift(entry);
    writeLS("journeys", journeys);
    try {
      await apiFetch(`/journeys/${schemeId}/progress`, {
        method: "PUT",
        body: JSON.stringify({ status, notes }),
      });
    } catch {
      // persisted locally
    }
  },

  async listJourneys(): Promise<JourneySummary[]> {
    try {
      return await apiFetch<JourneySummary[]>("/journeys");
    } catch {
      return readLS<JourneySummary[]>("journeys", []);
    }
  },

  async askAssistant(schemeId: string, question: string, language: SupportedLanguage) {
    try {
      return await apiFetch<{ answer: string; citations: string[]; missing_information_fallback: boolean }>(
        `/schemes/${schemeId}/assistant`,
        { method: "POST", body: JSON.stringify({ question, language }) }
      );
    } catch {
      const scheme = await this.getSchemeDetail(schemeId);
      const q = question.toLowerCase();
      const answers: string[] = [];
      let missing = false;
      if (q.includes("where") || q.includes("apply") || q.includes("online")) {
        answers.push(`Mode: ${scheme.application_mode}. ${scheme.where_to_apply || scheme.application_procedure}`);
      }
      if (q.includes("document") || q.includes("carry")) {
        answers.push(`Required documents: ${scheme.required_documents.map((d) => `${d.document_name} (${d.copy_requirement})`).join("; ")}.`);
      }
      if (q.includes("officer") || q.includes("signature")) {
        missing = true;
        answers.push(
          scheme.state_ut_id === "st-ap"
            ? "Contact your Grama/Ward Sachivalayam Welfare Assistant or MPDO. For exact signature requirements, please confirm this information with the concerned government department."
            : "Please confirm exact verifying officer and signature requirements with the concerned government department."
        );
      }
      if (answers.length === 0) {
        answers.push(`${scheme.scheme_name}: ${scheme.benefits_summary} Procedure: ${scheme.application_procedure}`);
      }
      return {
        answer: answers.join(" "),
        citations: [scheme.official_source_url, ...(scheme.official_application_url ? [scheme.official_application_url] : [])],
        missing_information_fallback: missing,
      };
    }
  },

  async getSavedSchemes(): Promise<SchemeSummary[]> {
    try {
      const rows = await apiFetch<Array<{ scheme: SchemeSummary }>>("/saved-schemes");
      return rows.map((r) => r.scheme);
    } catch {
      const current = this.getStoredUser();
      const cloudData = await firestoreSync.getUserData(current?.email);
      const ids = cloudData?.saved_ids || readLS<string[]>("saved_ids", []);
      if (cloudData?.saved_ids) writeLS("saved_ids", cloudData.saved_ids);
      const localExtra = readLS<SchemeDetail[]>("custom_schemes", []);
      return [...VERIFIED_SCHEMES, ...localExtra].filter((s) => ids.includes(s.id));
    }
  },

  async toggleSaveScheme(schemeId: string, save: boolean): Promise<void> {
    const ids = readLS<string[]>("saved_ids", []);
    const next = save ? Array.from(new Set([...ids, schemeId])) : ids.filter((x) => x !== schemeId);
    writeLS("saved_ids", next);
    try {
      await apiFetch(`/saved-schemes/${schemeId}`, { method: save ? "POST" : "DELETE" });
    } catch {
      const current = this.getStoredUser();
      await firestoreSync.saveSavedSchemeIds(next, current?.email);
    }
  },

  async listNotifications(): Promise<NotificationItem[]> {
    try {
      return await apiFetch<NotificationItem[]>("/notifications");
    } catch {
      return readLS<NotificationItem[]>("notifications", INITIAL_NOTIFICATIONS);
    }
  },

  async markNotificationRead(id: string): Promise<void> {
    const items = readLS<NotificationItem[]>("notifications", INITIAL_NOTIFICATIONS).map((n) =>
      n.id === id ? { ...n, is_read: true } : n
    );
    writeLS("notifications", items);
    try {
      await apiFetch(`/notifications/${id}/read`, { method: "PATCH" });
    } catch {
      // persisted locally
    }
  },

  async submitFeedback(payload: { scheme_id?: string; issue_type: string; description: string }): Promise<void> {
    try {
      await apiFetch("/feedback", { method: "POST", body: JSON.stringify(payload) });
    } catch {
      const logs = readLS<unknown[]>("feedback", []);
      logs.push({ ...payload, created_at: new Date().toISOString() });
      writeLS("feedback", logs);
      await firestoreSync.submitFeedback(payload, this.getStoredUser()?.email);
    }
  },

  getVerifiedOfficesFallback(): GovernmentOffice[] {
    return VERIFIED_OFFICES;
  },

  async syncVerifiedCatalogToFirestore() {
    const res = await firestoreSync.seedVerifiedCatalog(VERIFIED_SCHEMES, ALL_36_STATES_UTS, VERIFIED_OFFICES);
    if (res.ok) {
      await firestoreSync.appendAuditLog({
        actor_email: this.getStoredUser()?.email || ADMIN_EMAIL,
        action: "SYNC_ALL_INDIA_CATALOG",
        entity_type: "SchemeCatalog",
        entity_id: `schemes-${VERIFIED_SCHEMES.length}`,
      });
    }
    return res;
  },

  async getAdminAnalytics() {
    return await apiFetch<{
      total_users: number;
      total_schemes: number;
      verified_schemes: number;
      pending_schemes: number;
      outdated_schemes: number;
      total_recommendations: number;
      total_journeys: number;
      verified_offices: number;
      open_feedback_reports: number;
    }>("/admin/analytics");
  },

  async getAdminSchemes(): Promise<SchemeDetail[]> {
    try {
      const rows = await apiFetch<SchemeDetail[]>("/admin/schemes-all");
      return rows;
    } catch {
      const cloudCustom = await firestoreSync.listCustomSchemes();
      if (cloudCustom) writeLS("custom_schemes", cloudCustom);
      return [...VERIFIED_SCHEMES, ...(cloudCustom || readLS<SchemeDetail[]>("custom_schemes", []))];
    }
  },

  async createAdminScheme(payload: {
    scheme_code: string;
    scheme_name: string;
    jurisdiction_level: "CENTRAL" | "STATE" | "UT" | "DISTRICT";
    state_ut_id: string | null;
    category_slug: string;
    department_name: string;
    description: string;
    target_beneficiaries: string;
    benefits_summary: string;
    application_procedure: string;
    official_source_url: string;
    min_age?: number | null;
    max_age?: number | null;
    annual_income_limit?: number | null;
    eligibility_summary: string;
  }) {
    try {
      return await apiFetch("/admin/schemes", { method: "POST", body: JSON.stringify(payload) });
    } catch {
      const custom = readLS<SchemeDetail[]>("custom_schemes", []);
      const st = ALL_36_STATES_UTS.find((s) => s.id === payload.state_ut_id);
      const created: SchemeDetail = {
        id: `sch-admin-${Date.now()}`,
        scheme_code: payload.scheme_code,
        scheme_name: payload.scheme_name,
        slug: payload.scheme_name.toLowerCase().replace(/\s+/g, "-"),
        jurisdiction_level: payload.jurisdiction_level,
        state_ut_id: payload.state_ut_id,
        state_ut_name: st ? st.name : "All India (Central)",
        category_slug: payload.category_slug,
        department_name: payload.department_name,
        benefits_summary: payload.benefits_summary,
        application_mode: "BOTH",
        official_source_url: payload.official_source_url,
        official_application_url: payload.official_source_url,
        last_verified_date: new Date().toISOString().slice(0, 10),
        verification_status: "PENDING_VERIFICATION",
        data_origin_note: "ADMIN_MANUAL_ENTRY",
        description: payload.description,
        target_beneficiaries: payload.target_beneficiaries,
        application_procedure: payload.application_procedure,
        eligibility_rule: {
          min_age: payload.min_age,
          max_age: payload.max_age,
          annual_income_limit: payload.annual_income_limit,
          residence_type: "BOTH",
          eligibility_summary: payload.eligibility_summary,
        },
        required_documents: [],
      };
      writeLS("custom_schemes", [created, ...custom]);
      await firestoreSync.saveCustomScheme(created);
      await firestoreSync.appendAuditLog({
        actor_email: this.getStoredUser()?.email || ADMIN_EMAIL,
        action: "CREATE_SCHEME",
        entity_type: "Scheme",
        entity_id: created.id,
      });
      return created;
    }
  },

  async verifyAdminScheme(schemeId: string) {
    try {
      return await apiFetch(`/admin/schemes/${schemeId}/verify`, { method: "POST" });
    } catch {
      const custom = readLS<SchemeDetail[]>("custom_schemes", []).map((s) =>
        s.id === schemeId ? { ...s, verification_status: "VERIFIED" } : s
      );
      writeLS("custom_schemes", custom);
      await firestoreSync.updateCustomSchemeStatus(schemeId, "VERIFIED");
      await firestoreSync.appendAuditLog({
        actor_email: this.getStoredUser()?.email || ADMIN_EMAIL,
        action: "VERIFY_SCHEME",
        entity_type: "Scheme",
        entity_id: schemeId,
      });
    }
  },

  async markSchemeOutdated(schemeId: string) {
    try {
      return await apiFetch(`/admin/schemes/${schemeId}/outdated`, { method: "POST" });
    } catch {
      const custom = readLS<SchemeDetail[]>("custom_schemes", []).map((s) =>
        s.id === schemeId ? { ...s, verification_status: "OUTDATED" } : s
      );
      writeLS("custom_schemes", custom);
      await firestoreSync.updateCustomSchemeStatus(schemeId, "OUTDATED");
    }
  },

  async deleteAdminScheme(schemeId: string) {
    try {
      return await apiFetch(`/admin/schemes/${schemeId}`, { method: "DELETE" });
    } catch {
      const custom = readLS<SchemeDetail[]>("custom_schemes", []).filter((s) => s.id !== schemeId);
      writeLS("custom_schemes", custom);
      await firestoreSync.deleteCustomScheme(schemeId);
    }
  },

  async getAdminUsers() {
    return await apiFetch<Array<{ id: string; email: string; full_name: string; role: string; is_active: boolean }>>("/admin/users");
  },

  async getAdminAuditLogs() {
    return await apiFetch<Array<{ id: string; actor_email: string; action: string; entity_type: string; entity_id: string; created_at: string }>>("/admin/audit-logs");
  },

  // ---------------- GovAssist AI 2.0 Live Backend APIs ----------------

  async ragChat(question: string, lang: SupportedLanguage, schemeId?: string, voiceMode = false): Promise<RagResponse> {
    return await apiFetch<RagResponse>("/ai/rag-chat", {
      method: "POST",
      body: JSON.stringify({ question, lang, scheme_id: schemeId, voice_mode: voiceMode }),
    });
  },

  async getBenefitsEstimate(): Promise<BenefitEstimateResponse> {
    return await apiFetch<BenefitEstimateResponse>("/benefits/estimate");
  },

  async listApplications(): Promise<{ status_source_notice: string; items: JourneySummary[] }> {
    try {
      return await apiFetch<{ status_source_notice: string; items: JourneySummary[] }>("/applications");
    } catch (err) {
      if (err instanceof ApiHttpError) throw err;
      govApi.isBackendReachable = false;
      return {
        status_source_notice: "Offline cache mode: changes will sync when backend reconnects.",
        items: readLS<JourneySummary[]>("journeys", []),
      };
    }
  },

  async updateApplicationStatus(
    schemeId: string,
    status: JourneyStatus,
    notes?: string,
    officialReferenceId?: string
  ): Promise<JourneySummary> {
    try {
      const updated = await apiFetch<JourneySummary>(`/applications/${schemeId}`, {
        method: "PUT",
        body: JSON.stringify({ status, notes, official_reference_id: officialReferenceId }),
      });
      const existing = readLS<JourneySummary[]>("journeys", []).filter((j) => j.scheme_id !== updated.scheme_id);
      writeLS("journeys", [updated, ...existing]);
      return updated;
    } catch (err) {
      if (err instanceof ApiHttpError) throw err;
      govApi.isBackendReachable = false;
      const scheme = VERIFIED_SCHEMES.find((s) => s.id === schemeId);
      const queuedItem: JourneySummary = {
        id: `offline-${schemeId}`,
        scheme_id: schemeId,
        scheme_name: scheme?.scheme_name || schemeId,
        status,
        status_source: "OFFLINE_QUEUED",
        notes: notes || null,
        updated_at: new Date().toISOString(),
      };
      const existing = readLS<JourneySummary[]>("journeys", []).filter((j) => j.scheme_id !== schemeId);
      writeLS("journeys", [queuedItem, ...existing]);
      enqueueOfflineMutation("JOURNEY_UPDATE", { scheme_id: schemeId, status, notes });
      return queuedItem;
    }
  },

  async scanDocumentOcr(payload: {
    doc_type: string;
    file_name: string;
    raw_ocr_text: string;
    consent_granted: boolean;
  }): Promise<ScannedDocument> {
    return await apiFetch<ScannedDocument>("/documents/ocr-scan", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async listScannedDocuments(): Promise<ScannedDocument[]> {
    return await apiFetch<ScannedDocument[]>("/documents");
  },

  async deleteScannedDocument(docId: string): Promise<void> {
    await apiFetch(`/documents/${docId}`, { method: "DELETE" });
  },

  async listFamilyMembers(): Promise<FamilyMember[]> {
    return await apiFetch<FamilyMember[]>("/family");
  },

  async addFamilyMember(payload: {
    full_name: string;
    relation: FamilyMember["relation"];
    age?: number | null;
    gender?: string | null;
    occupation?: string | null;
    education_level?: string | null;
    has_disability?: boolean | null;
    is_student?: boolean | null;
    consent_granted: boolean;
  }): Promise<FamilyMember> {
    return await apiFetch<FamilyMember>("/family", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async deleteFamilyMember(memberId: string): Promise<void> {
    await apiFetch(`/family/${memberId}`, { method: "DELETE" });
  },

  async getFamilyMemberRecommendations(memberId: string): Promise<{
    member: FamilyMember;
    recommendations: Array<{
      scheme_id: string;
      scheme_name: string;
      jurisdiction_level: string;
      eligibility_status: string;
      match_score: number;
      explanation_reasons: string[];
      missing_fields: string[];
      failed_criteria: string[];
    }>;
  }> {
    return await apiFetch(`/family/${memberId}/recommendations`);
  },

  async listGrievances(): Promise<GrievanceTicket[]> {
    return await apiFetch<GrievanceTicket[]>("/grievances");
  },

  async submitGrievance(payload: {
    category: string;
    subject: string;
    description: string;
    scheme_id?: string | null;
  }): Promise<GrievanceTicket> {
    return await apiFetch<GrievanceTicket>("/grievances", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async listAdminGrievances(): Promise<GrievanceTicket[]> {
    return await apiFetch<GrievanceTicket[]>("/grievances/admin/all");
  },

  async updateAdminGrievance(ticketId: string, status: string, adminNotes?: string): Promise<GrievanceTicket> {
    return await apiFetch<GrievanceTicket>(`/grievances/admin/${ticketId}`, {
      method: "PATCH",
      body: JSON.stringify({ status, admin_notes: adminNotes }),
    });
  },

  async listOpportunities(params?: {
    opportunity_type?: string;
    state_ut_id?: string;
    q?: string;
  }): Promise<{ total: number; items: OpportunityItem[] }> {
    const qs = new URLSearchParams();
    if (params?.opportunity_type) qs.set("opportunity_type", params.opportunity_type);
    if (params?.state_ut_id) qs.set("state_ut_id", params.state_ut_id);
    if (params?.q) qs.set("q", params.q);
    return await apiFetch<{ total: number; items: OpportunityItem[] }>(`/opportunities?${qs.toString()}`);
  },

  async getPrivacyOverview(): Promise<PrivacyOverview> {
    return await apiFetch<PrivacyOverview>("/privacy/overview");
  },

  async updatePrivacyConsents(consentType: string, granted: boolean): Promise<void> {
    await apiFetch("/privacy/consents", {
      method: "PUT",
      body: JSON.stringify({ consent_type: consentType, granted }),
    });
  },

  async revokeSession(sessionId: string): Promise<void> {
    await apiFetch(`/privacy/sessions/${sessionId}/revoke`, { method: "POST" });
  },

  async exportPrivacyData(): Promise<Record<string, unknown>> {
    return await apiFetch<Record<string, unknown>>("/privacy/export");
  },

  async deleteMyAccount(): Promise<void> {
    await apiFetch("/privacy/delete-account", { method: "DELETE" });
    Object.keys(localStorage)
      .filter((k) => k.startsWith(STORAGE_PREFIX))
      .forEach((k) => localStorage.removeItem(k));
    await firebaseSignOut().catch(() => undefined);
  },

  async getNotificationReminders(): Promise<{
    reminders: Array<{
      scheme_id: string;
      scheme_name: string;
      application_deadline: string;
      official_source_url: string;
    }>;
    advisory: string;
  }> {
    return await apiFetch("/notifications/reminders");
  },

  getPendingOfflineCount(): number {
    return listPendingOfflineMutations().length;
  },

  async syncOfflineChanges(): Promise<{ flushed: number; conflicts: number }> {
    const token = localStorage.getItem(STORAGE_PREFIX + "token");
    return flushOfflineQueueWithBackend(API_BASE, token);
  },

  async verifyAdminFreshness(schemeId: string): Promise<{
    scheme_id: string;
    last_verified_date: string;
    freshness_status: string;
  }> {
    return await apiFetch(`/admin/schemes/${schemeId}/verify-freshness`, { method: "POST" });
  },

  async uploadAdminDataset(file: File): Promise<{ staged_rows: number; duplicate_rows: number; id: string }> {
    const token = typeof localStorage !== "undefined" ? localStorage.getItem(STORAGE_PREFIX + "token") : null;
    const form = new FormData();
    form.append("file", file);
    form.append("source_format", file.name.toLowerCase().endsWith(".json") ? "JSON" : "CSV");
    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    const resp = await fetch(`${API_BASE}/admin/import`, { method: "POST", headers, body: form });
    if (!resp.ok) {
      const txt = await resp.text();
      throw new ApiHttpError(resp.status, txt || `Import failed (${resp.status})`);
    }
    return (await resp.json()) as { staged_rows: number; duplicate_rows: number; id: string };
  },

  async getAdminDetailedAnalytics(): Promise<{
    total_users: number;
    total_schemes: number;
    verified_schemes: number;
    family_profiles_count: number;
    scanned_docs_count: number;
    open_grievances: number;
    freshness_checks_count: number;
    recent_freshness_logs: Array<{
      id: string;
      scheme_id: string;
      checked_by_email: string;
      freshness_status: string;
      checked_at: string;
    }>;
  }> {
    return await apiFetch("/admin/analytics/detailed");
  },
};
