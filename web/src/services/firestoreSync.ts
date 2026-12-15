import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  orderBy,
  query,
  setDoc,
  writeBatch,
} from "firebase/firestore";
import { GovernmentOffice, SchemeDetail, StateUT, UserAccount, UserProfile } from "../types";
import { getFirebaseApp, isFirebaseConfigured, waitForFirebaseUid } from "./firebase";

let lastSyncOk: boolean | null = null;
let lastSyncMessage = "Not synced yet in this session.";

function recordSyncResult(ok: boolean, msg: string) {
  lastSyncOk = ok;
  lastSyncMessage = msg;
  if (!ok) {
    console.warn("[GovAssist Firestore]", msg);
  }
}

function formatFirestoreErr(err: unknown): string {
  const code = typeof err === "object" && err && "code" in err ? String((err as { code?: unknown }).code) : "";
  const msg = err instanceof Error ? err.message : String(err);
  if (code === "permission-denied") {
    return "Permission denied by Firestore Rules. Open Firebase Console → Firestore Database → Rules and allow authenticated users on /users/{userId}.";
  }
  if (code === "failed-precondition" || msg.toLowerCase().includes("not found")) {
    return "Firestore database not created yet. Open Firebase Console → Firestore Database → Create database.";
  }
  return code ? `${code}: ${msg}` : msg;
}

function getDbSafe() {
  if (!isFirebaseConfigured() || typeof window === "undefined") return null;
  try {
    return getFirestore(getFirebaseApp());
  } catch {
    return null;
  }
}

async function resolveUserDocId(fallbackEmail?: string | null): Promise<string | null> {
  const uid = await waitForFirebaseUid();
  if (uid) return uid;
  if (fallbackEmail) return fallbackEmail.trim().toLowerCase().replace(/[^a-z0-9._-]/g, "_");
  return null;
}

export const firestoreSync = {
  async saveUserAccount(user: UserAccount): Promise<void> {
    const db = getDbSafe();
    if (!db) return;
    const docId = await resolveUserDocId(user.email);
    if (!docId) return;
    try {
      await setDoc(
        doc(db, "users", docId),
        {
          user_id: user.user_id,
          email: user.email,
          full_name: user.full_name,
          role: user.role,
          updated_at: new Date().toISOString(),
        },
        { merge: true }
      );
      recordSyncResult(true, `Synced user record to Firestore (users/${docId}).`);
    } catch (err) {
      recordSyncResult(false, formatFirestoreErr(err));
    }
  },

  async getUserData(fallbackEmail?: string | null): Promise<{
    profile?: UserProfile;
    saved_ids?: string[];
    steps?: Record<string, Record<string, boolean>>;
    docs?: Record<string, Record<string, boolean>>;
  } | null> {
    const db = getDbSafe();
    if (!db) return null;
    const docId = await resolveUserDocId(fallbackEmail);
    if (!docId) return null;
    try {
      const snap = await getDoc(doc(db, "users", docId));
      return snap.exists() ? (snap.data() as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  },

  async saveUserProfile(profile: UserProfile, fallbackEmail?: string | null): Promise<void> {
    const db = getDbSafe();
    if (!db) return;
    const docId = await resolveUserDocId(fallbackEmail);
    if (!docId) return;
    try {
      await setDoc(
        doc(db, "users", docId),
        { profile, updated_at: new Date().toISOString() },
        { merge: true }
      );
      recordSyncResult(true, `Saved profile to Firestore (users/${docId}).`);
    } catch (err) {
      recordSyncResult(false, formatFirestoreErr(err));
    }
  },

  async saveSavedSchemeIds(savedIds: string[], fallbackEmail?: string | null): Promise<void> {
    const db = getDbSafe();
    if (!db) return;
    const docId = await resolveUserDocId(fallbackEmail);
    if (!docId) return;
    try {
      await setDoc(
        doc(db, "users", docId),
        { saved_ids: savedIds, updated_at: new Date().toISOString() },
        { merge: true }
      );
    } catch {
      // fallback cached in localStorage
    }
  },

  async saveChecklistItem(
    kind: "steps" | "docs",
    schemeId: string,
    itemId: string,
    value: boolean,
    fallbackEmail?: string | null
  ): Promise<void> {
    const db = getDbSafe();
    if (!db) return;
    const docId = await resolveUserDocId(fallbackEmail);
    if (!docId) return;
    try {
      await setDoc(
        doc(db, "users", docId),
        {
          [kind]: {
            [schemeId]: {
              [itemId]: value,
            },
          },
          updated_at: new Date().toISOString(),
        },
        { merge: true }
      );
    } catch {
      // fallback cached in localStorage
    }
  },

  async submitFeedback(payload: { scheme_id?: string; issue_type: string; description: string }, userEmail?: string | null): Promise<void> {
    const db = getDbSafe();
    if (!db) return;
    try {
      await addDoc(collection(db, "feedback"), {
        ...payload,
        user_email: userEmail || "anonymous",
        created_at: new Date().toISOString(),
      });
    } catch {
      // ignore if Firestore rules block unauthenticated write
    }
  },

  async listCustomSchemes(): Promise<SchemeDetail[] | null> {
    const db = getDbSafe();
    if (!db) return null;
    try {
      const snap = await getDocs(collection(db, "custom_schemes"));
      return snap.docs.map((d) => d.data() as SchemeDetail);
    } catch {
      return null;
    }
  },

  async saveCustomScheme(scheme: SchemeDetail): Promise<void> {
    const db = getDbSafe();
    if (!db) return;
    try {
      await setDoc(doc(db, "custom_schemes", scheme.id), scheme, { merge: true });
    } catch {
      // ignore
    }
  },

  async updateCustomSchemeStatus(schemeId: string, verification_status: string): Promise<void> {
    const db = getDbSafe();
    if (!db) return;
    try {
      await setDoc(doc(db, "custom_schemes", schemeId), { verification_status }, { merge: true });
    } catch {
      // ignore
    }
  },

  async deleteCustomScheme(schemeId: string): Promise<void> {
    const db = getDbSafe();
    if (!db) return;
    try {
      await deleteDoc(doc(db, "custom_schemes", schemeId));
    } catch {
      // ignore
    }
  },

  async listUsers(): Promise<Array<{ id: string; email: string; full_name: string; role: string; is_active: boolean }> | null> {
    const db = getDbSafe();
    if (!db) return null;
    try {
      const snap = await getDocs(collection(db, "users"));
      return snap.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.user_id || d.id),
          email: String(data.email || ""),
          full_name: String(data.full_name || "Citizen"),
          role: String(data.role || "CITIZEN"),
          is_active: true,
        };
      });
    } catch {
      return null;
    }
  },

  async appendAuditLog(entry: { actor_email: string; action: string; entity_type: string; entity_id: string }): Promise<void> {
    const db = getDbSafe();
    if (!db) return;
    try {
      await addDoc(collection(db, "admin_audit_logs"), {
        ...entry,
        created_at: new Date().toISOString(),
      });
    } catch {
      // ignore
    }
  },

  async listAuditLogs(): Promise<
    Array<{ id: string; actor_email: string; action: string; entity_type: string; entity_id: string; created_at: string }> | null
  > {
    const db = getDbSafe();
    if (!db) return null;
    try {
      const q = query(collection(db, "admin_audit_logs"), orderBy("created_at", "desc"));
      const snap = await getDocs(q);
      return snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          actor_email: String(data.actor_email || ""),
          action: String(data.action || ""),
          entity_type: String(data.entity_type || ""),
          entity_id: String(data.entity_id || ""),
          created_at: String(data.created_at || new Date().toISOString()),
        };
      });
    } catch {
      return null;
    }
  },

  async listSchemes(): Promise<SchemeDetail[] | null> {
    const db = getDbSafe();
    if (!db) return null;
    try {
      const snap = await getDocs(collection(db, "schemes"));
      return snap.docs.map((d) => d.data() as SchemeDetail);
    } catch {
      return null;
    }
  },

  async seedVerifiedCatalog(
    schemes: SchemeDetail[],
    statesUts: StateUT[],
    offices: GovernmentOffice[]
  ): Promise<{ ok: boolean; count: number; message: string }> {
    const db = getDbSafe();
    if (!db) {
      return { ok: false, count: 0, message: "Firebase config not loaded yet. Restart npm.cmd run dev." };
    }
    try {
      const ops: Array<{ col: string; id: string; data: Record<string, unknown> }> = [
        ...schemes.map((s) => ({ col: "schemes", id: s.id, data: s as unknown as Record<string, unknown> })),
        ...statesUts.map((st) => ({ col: "states_uts", id: st.id, data: st as unknown as Record<string, unknown> })),
        ...offices.map((off) => ({ col: "offices", id: off.id, data: off as unknown as Record<string, unknown> })),
      ];

      // Firestore limits writeBatch to 500 operations; commit in safe chunks of 400
      for (let i = 0; i < ops.length; i += 400) {
        const batch = writeBatch(db);
        for (const op of ops.slice(i, i + 400)) {
          batch.set(doc(db, op.col, op.id), op.data, { merge: true });
        }
        await batch.commit();
      }

      const msg = `Synced ${schemes.length} schemes, ${statesUts.length} States/UTs, and ${offices.length} verified offices to Firestore.`;
      recordSyncResult(true, msg);
      return { ok: true, count: ops.length, message: msg };
    } catch (err) {
      const msg = formatFirestoreErr(err);
      recordSyncResult(false, msg);
      return { ok: false, count: 0, message: msg };
    }
  },

  async getStatus() {
    const firebaseConfigured = isFirebaseConfigured();
    const uid = await waitForFirebaseUid(500);
    return {
      firebaseConfigured,
      firebaseUid: uid,
      lastSyncOk,
      lastSyncMessage,
    };
  },
};
