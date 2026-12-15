import { FirebaseApp, getApps, initializeApp } from "firebase/app";
import { getAnalytics, isSupported as isAnalyticsSupported } from "firebase/analytics";
import {
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from "firebase/auth";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "",
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || "",
};

let analyticsInitialized = false;

export function isFirebaseConfigured(): boolean {
  return Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);
}

export function getFirebaseApp(): FirebaseApp {
  const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
  if (!analyticsInitialized && typeof window !== "undefined" && firebaseConfig.measurementId) {
    analyticsInitialized = true;
    void isAnalyticsSupported()
      .then((ok) => {
        if (ok) getAnalytics(app);
      })
      .catch(() => null);
  }
  return app;
}

function mapFirebaseAuthError(err: unknown): Error {
  const code = typeof err === "object" && err && "code" in err ? String((err as { code?: unknown }).code) : "";
  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return new Error("Invalid email or password. Please check your credentials or create an account in Sign Up.");
    case "auth/email-already-in-use":
      return new Error("This email is already registered. Please switch to Login.");
    case "auth/weak-password":
      return new Error("Password is too weak. Please use at least 6 characters.");
    case "auth/invalid-email":
      return new Error("Please enter a valid email address.");
    case "auth/operation-not-allowed":
      return new Error(
        "Email/Password sign-in is disabled in Firebase Console. Enable it under Authentication → Sign-in method → Email/Password."
      );
    case "auth/network-request-failed":
      return new Error("Network error connecting to Firebase Authentication. Check your internet connection.");
    default:
      return err instanceof Error ? err : new Error("Firebase authentication failed.");
  }
}

export async function firebaseSignIn(email: string, password: string): Promise<string | null> {
  if (!isFirebaseConfigured()) return null;
  try {
    const auth = getAuth(getFirebaseApp());
    const cred = await signInWithEmailAndPassword(auth, email, password);
    return await cred.user.getIdToken();
  } catch (err) {
    throw mapFirebaseAuthError(err);
  }
}

export async function firebaseRegister(email: string, password: string, fullName?: string): Promise<string | null> {
  if (!isFirebaseConfigured()) return null;
  try {
    const auth = getAuth(getFirebaseApp());
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    if (fullName?.trim()) {
      await updateProfile(cred.user, { displayName: fullName.trim() }).catch(() => null);
    }
    return cred.user.uid;
  } catch (err) {
    throw mapFirebaseAuthError(err);
  }
}

export async function getCurrentFirebaseToken(): Promise<string | null> {
  if (!isFirebaseConfigured()) return null;
  const auth = getAuth(getFirebaseApp());
  return auth.currentUser ? auth.currentUser.getIdToken() : null;
}

export function getCurrentFirebaseUid(): string | null {
  if (!isFirebaseConfigured()) return null;
  const auth = getAuth(getFirebaseApp());
  return auth.currentUser?.uid || null;
}

export async function waitForFirebaseUid(timeoutMs = 3000): Promise<string | null> {
  if (!isFirebaseConfigured() || typeof window === "undefined") return null;
  const auth = getAuth(getFirebaseApp());
  if (auth.currentUser?.uid) return auth.currentUser.uid;
  try {
    const authWithReady = auth as typeof auth & { authStateReady?: () => Promise<void> };
    if (typeof authWithReady.authStateReady === "function") {
      await Promise.race([
        authWithReady.authStateReady(),
        new Promise<void>((resolve) => setTimeout(resolve, timeoutMs)),
      ]);
      if (auth.currentUser?.uid) return auth.currentUser.uid;
    }
  } catch {
    // fallback to onAuthStateChanged below
  }
  return new Promise((resolve) => {
    let settled = false;
    const done = (uid: string | null) => {
      if (settled) return;
      settled = true;
      unsub();
      resolve(uid);
    };
    const timer = setTimeout(() => done(auth.currentUser?.uid || null), timeoutMs);
    const unsub = onAuthStateChanged(auth, (user) => {
      clearTimeout(timer);
      done(user?.uid || null);
    });
  });
}

export function getCurrentFirebaseDisplayName(): string | null {
  if (!isFirebaseConfigured()) return null;
  const auth = getAuth(getFirebaseApp());
  return auth.currentUser?.displayName || null;
}

export async function firebaseSignOut(): Promise<void> {
  if (!isFirebaseConfigured()) return;
  const auth = getAuth(getFirebaseApp());
  await signOut(auth);
}
