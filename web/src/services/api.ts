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
  answerWelfareRagLocally,
  enqueueOfflineMutation,
  estimateBenefitsLocally,
  flushOfflineQueueWithBackend,
  listPendingOfflineMutations,
  parseOcrDocumentLocally,
  VERIFIED_OPPORTUNITIES_FALLBACK,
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

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const token = localStorage.getItem(STORAGE_PREFIX + "token");
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(init?.headers as Record<string, string>),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const resp = await fetch(`${API_BASE}${path}`, { ...init, headers });
  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(errText || `HTTP ${resp.status}`);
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
    try {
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
    } catch {
      const localExtra = readLS<SchemeDetail[]>("custom_schemes", []);
      const all = [...VERIFIED_SCHEMES, ...localExtra];
      return {
        total_users: 2,
        total_schemes: all.length,
        verified_schemes: all.filter((s) => s.verification_status === "VERIFIED").length,
        pending_schemes: all.filter((s) => s.verification_status === "PENDING_VERIFICATION").length,
        outdated_schemes: all.filter((s) => s.verification_status === "OUTDATED").length,
        total_recommendations: 12,
        total_journeys: readLS<JourneySummary[]>("journeys", []).length,
        verified_offices: VERIFIED_OFFICES.length,
        open_feedback_reports: readLS<unknown[]>("feedback", []).length,
      };
    }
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
    try {
      return await apiFetch<Array<{ id: string; email: string; full_name: string; role: string; is_active: boolean }>>("/admin/users");
    } catch {
      const cloudUsers = await firestoreSync.listUsers();
      if (cloudUsers && cloudUsers.length > 0) return cloudUsers;
      const registry = readLS<Record<string, UserAccount>>("users_registry", {});
      return Object.values(registry).map((u) => ({
        id: u.user_id,
        email: u.email,
        full_name: u.full_name,
        role: u.role,
        is_active: true,
      }));
    }
  },

  async getAdminAuditLogs() {
    try {
      return await apiFetch<Array<{ id: string; actor_email: string; action: string; entity_type: string; entity_id: string; created_at: string }>>("/admin/audit-logs");
    } catch {
      const cloudLogs = await firestoreSync.listAuditLogs();
      if (cloudLogs && cloudLogs.length > 0) return cloudLogs;
      return [
        {
          id: "log-1",
          actor_email: ADMIN_EMAIL,
          action: "INITIAL_VERIFIED_SEED",
          entity_type: "Scheme",
          entity_id: "seed-batch",
          created_at: new Date().toISOString(),
        },
      ];
    }
  },

  // ---------------- GovAssist AI 2.0 Modules ----------------

  async ragChat(question: string, lang: SupportedLanguage, schemeId?: string, voiceMode = false): Promise<RagResponse> {
    try {
      return await apiFetch<RagResponse>("/ai/rag-chat", {
        method: "POST",
        body: JSON.stringify({ question, lang, scheme_id: schemeId, voice_mode: voiceMode }),
      });
    } catch {
      const profile = await this.getProfile();
      const custom = readLS<SchemeDetail[]>("custom_schemes", []);
      return answerWelfareRagLocally(question, profile, [...VERIFIED_SCHEMES, ...custom], schemeId);
    }
  },

  async getBenefitsEstimate(): Promise<BenefitEstimateResponse> {
    try {
      return await apiFetch<BenefitEstimateResponse>("/benefits/estimate");
    } catch {
      const profile = await this.getProfile();
      const family = await this.listFamilyMembers();
      const custom = readLS<SchemeDetail[]>("custom_schemes", []);
      return estimateBenefitsLocally(profile, [...VERIFIED_SCHEMES, ...custom], family);
    }
  },

  async listApplications(): Promise<JourneySummary[]> {
    try {
      return await apiFetch<JourneySummary[]>("/applications");
    } catch {
      return readLS<JourneySummary[]>("journeys", []);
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
      const existing = readLS<JourneySummary[]>("journeys", []).filter((j) => j.scheme_id !== schemeId);
      writeLS("journeys", [updated, ...existing]);
      return updated;
    } catch {
      const scheme = VERIFIED_SCHEMES.find((s) => s.id === schemeId);
      const localItem: JourneySummary = {
        id: `app-${schemeId}`,
        scheme_id: schemeId,
        scheme_name: scheme?.scheme_name || schemeId,
        status,
        status_source: "USER_SELF_REPORTED",
        notes: notes || null,
        updated_at: new Date().toISOString(),
      };
      const existing = readLS<JourneySummary[]>("journeys", []).filter((j) => j.scheme_id !== schemeId);
      writeLS("journeys", [localItem, ...existing]);
      enqueueOfflineMutation("JOURNEY_UPDATE", { scheme_id: schemeId, status, notes });
      return localItem;
    }
  },

  async scanDocumentOcr(payload: {
    doc_type: string;
    file_name: string;
    raw_ocr_text: string;
    consent_granted: boolean;
  }): Promise<ScannedDocument> {
    try {
      return await apiFetch<ScannedDocument>("/documents/ocr-scan", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    } catch (err) {
      if (!payload.consent_granted) throw err;
      const parsed = parseOcrDocumentLocally(
        payload.doc_type,
        payload.file_name,
        payload.raw_ocr_text,
        payload.consent_granted
      );
      const docs = readLS<ScannedDocument[]>("ocr_docs", []);
      writeLS("ocr_docs", [parsed, ...docs]);
      return parsed;
    }
  },

  async listScannedDocuments(): Promise<ScannedDocument[]> {
    try {
      return await apiFetch<ScannedDocument[]>("/documents");
    } catch {
      return readLS<ScannedDocument[]>("ocr_docs", []);
    }
  },

  async deleteScannedDocument(docId: string): Promise<void> {
    try {
      await apiFetch(`/documents/${docId}`, { method: "DELETE" });
    } catch {
      const docs = readLS<ScannedDocument[]>("ocr_docs", []).filter((d) => d.id !== docId);
      writeLS("ocr_docs", docs);
    }
  },

  async listFamilyMembers(): Promise<FamilyMember[]> {
    try {
      return await apiFetch<FamilyMember[]>("/family");
    } catch {
      return readLS<FamilyMember[]>("family_members", []);
    }
  },

  async addFamilyMember(payload: Omit<FamilyMember, "id">): Promise<FamilyMember> {
    try {
      return await apiFetch<FamilyMember>("/family", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    } catch (err) {
      if (!payload.consent_confirmed) throw err;
      const item: FamilyMember = { id: `fam-${Date.now()}`, ...payload };
      const list = readLS<FamilyMember[]>("family_members", []);
      writeLS("family_members", [...list, item]);
      return item;
    }
  },

  async deleteFamilyMember(memberId: string): Promise<void> {
    try {
      await apiFetch(`/family/${memberId}`, { method: "DELETE" });
    } catch {
      const list = readLS<FamilyMember[]>("family_members", []).filter((m) => m.id !== memberId);
      writeLS("family_members", list);
    }
  },

  async listGrievances(): Promise<GrievanceTicket[]> {
    try {
      return await apiFetch<GrievanceTicket[]>("/grievances");
    } catch {
      return readLS<GrievanceTicket[]>("grievances", []);
    }
  },

  async submitGrievance(payload: {
    category: string;
    subject: string;
    description: string;
    scheme_id?: string | null;
  }): Promise<GrievanceTicket> {
    try {
      return await apiFetch<GrievanceTicket>("/grievances", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    } catch {
      const ticket: GrievanceTicket = {
        id: `grv-${Date.now()}`,
        category: payload.category,
        subject: payload.subject,
        description: payload.description,
        scheme_id: payload.scheme_id || null,
        status: "OPEN",
        resolution_note: null,
        created_at: new Date().toISOString(),
      };
      const list = readLS<GrievanceTicket[]>("grievances", []);
      writeLS("grievances", [ticket, ...list]);
      enqueueOfflineMutation("GRIEVANCE_SUBMIT", payload);
      return ticket;
    }
  },

  async listAdminGrievances(): Promise<GrievanceTicket[]> {
    try {
      return await apiFetch<GrievanceTicket[]>("/grievances/admin/all");
    } catch {
      return readLS<GrievanceTicket[]>("grievances", []);
    }
  },

  async updateAdminGrievance(ticketId: string, status: string, resolutionNote?: string): Promise<void> {
    try {
      await apiFetch(`/grievances/admin/${ticketId}`, {
        method: "PATCH",
        body: JSON.stringify({ status, resolution_note: resolutionNote }),
      });
    } catch {
      const list = readLS<GrievanceTicket[]>("grievances", []).map((g) =>
        g.id === ticketId ? { ...g, status, resolution_note: resolutionNote || g.resolution_note } : g
      );
      writeLS("grievances", list);
    }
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
    try {
      return await apiFetch<{ total: number; items: OpportunityItem[] }>(`/opportunities?${qs.toString()}`);
    } catch {
      const filtered = VERIFIED_OPPORTUNITIES_FALLBACK.filter((item) => {
        if (params?.opportunity_type && item.opportunity_type !== params.opportunity_type) return false;
        if (params?.state_ut_id && item.state_ut_id && item.state_ut_id !== params.state_ut_id) return false;
        if (params?.q) {
          const term = params.q.toLowerCase();
          return (
            item.title.toLowerCase().includes(term) ||
            item.provider.toLowerCase().includes(term) ||
            item.benefits_or_stipend.toLowerCase().includes(term)
          );
        }
        return true;
      });
      return { total: filtered.length, items: filtered };
    }
  },

  async getPrivacyOverview(): Promise<PrivacyOverview> {
    try {
      return await apiFetch<PrivacyOverview>("/privacy/overview");
    } catch {
      const user = this.getStoredUser();
      const savedConsents = readLS<Array<{ consent_key: string; granted: boolean; updated_at: string }>>(
        "privacy_consents",
        [
          { consent_key: "ELIGIBILITY_PROCESSING", granted: true, updated_at: new Date().toISOString() },
          { consent_key: "FIRESTORE_SYNC", granted: true, updated_at: new Date().toISOString() },
          { consent_key: "OCR_DOCUMENT_PARSING", granted: false, updated_at: new Date().toISOString() },
        ]
      );
      return {
        user_email: user?.email || "citizen@local",
        role: user?.role || "CITIZEN",
        consents: savedConsents,
        sessions: [
          {
            id: "local-browser-session",
            device_label: typeof navigator !== "undefined" ? navigator.userAgent.slice(0, 60) : "Web Browser",
            auth_method: isFirebaseConfigured() ? "FIREBASE_ID_TOKEN" : "LOCAL_SESSION",
            is_revoked: false,
            last_active_at: new Date().toISOString(),
          },
        ],
        recent_audit_logs: readLS("privacy_audit_logs", [
          {
            id: "aud-1",
            event_type: "SESSION_ACTIVE",
            detail: "Local privacy-first session verified (no Aadhaar/bank credentials stored).",
            created_at: new Date().toISOString(),
          },
        ]),
      };
    }
  },

  async updatePrivacyConsents(consents: Record<string, boolean>): Promise<void> {
    const entries = Object.entries(consents).map(([consent_key, granted]) => ({
      consent_key,
      granted,
      updated_at: new Date().toISOString(),
    }));
    writeLS("privacy_consents", entries);
    try {
      await apiFetch("/privacy/consents", { method: "PUT", body: JSON.stringify({ consents }) });
    } catch {
      // locally persisted
    }
  },

  async revokeSession(sessionId: string): Promise<void> {
    try {
      await apiFetch(`/privacy/sessions/${sessionId}/revoke`, { method: "POST" });
    } catch {
      // handled locally if needed
    }
  },

  async exportPrivacyData(): Promise<Record<string, unknown>> {
    try {
      return await apiFetch<Record<string, unknown>>("/privacy/export");
    } catch {
      return {
        exported_at: new Date().toISOString(),
        user: this.getStoredUser(),
        profile: await this.getProfile(),
        family_members: await this.listFamilyMembers(),
        scanned_documents: await this.listScannedDocuments(),
        applications: await this.listApplications(),
        grievances: await this.listGrievances(),
      };
    }
  },

  async deleteMyAccount(): Promise<void> {
    try {
      await apiFetch("/privacy/delete-account", { method: "DELETE" });
    } catch {
      // continue local purge
    }
    Object.keys(localStorage)
      .filter((k) => k.startsWith(STORAGE_PREFIX))
      .forEach((k) => localStorage.removeItem(k));
    await firebaseSignOut().catch(() => undefined);
  },

  getPendingOfflineCount(): number {
    return listPendingOfflineMutations().length;
  },

  async syncOfflineChanges(): Promise<{ flushed: number; conflicts: number }> {
    const token = localStorage.getItem(STORAGE_PREFIX + "token");
    return flushOfflineQueueWithBackend(API_BASE, token);
  },

  async verifyAdminFreshness(schemeId: string): Promise<{ status: string; scheme_id: string }> {
    try {
      return await apiFetch(`/admin/schemes/${schemeId}/verify-freshness`, { method: "POST" });
    } catch {
      return { status: "VERIFIED_LOCALLY", scheme_id: schemeId };
    }
  },

  async getAdminDetailedAnalytics(): Promise<Record<string, unknown>> {
    try {
      return await apiFetch<Record<string, unknown>>("/admin/analytics/detailed");
    } catch {
      const grv = await this.listGrievances();
      return {
        open_grievances: grv.filter((g) => g.status === "OPEN").length,
        total_grievances: grv.length,
        pending_offline_queue: this.getPendingOfflineCount(),
      };
    }
  },
};
