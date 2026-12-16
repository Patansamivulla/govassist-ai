# Firebase Auth, Cloud Firestore & Conflict-Aware Sync Guide

## 1. Separation of Responsibilities
- **PostgreSQL (via FastAPI + SQLAlchemy):** Authoritative source of truth for States/UTs, Districts, Schemes, Eligibility Rules, Officer Designations, Admin Audit Logs, User Sessions, Consents, and Grievances.
- **Firebase Authentication:** Identity verification via Email/Password tokens validated server-side with `firebase-admin` (or local HMAC fallback in disconnected dev mode).
- **Cloud Firestore:** Optional citizen convenience mirror for saved bookmarks, step progress, and document readiness (`/users/{uid}`).

## 2. Security Rules (`firestore.rules`)
- `/users/{userId}`: Strict owner-only read/write; rejects documents containing `aadhaar`, `aadhaar_number`, `bank_account`, or `ifsc_code`.
- `/schemes`, `/states_uts`, `/offices`: Authenticated read; trusted Admin write only.
- `/audit_logs`: Immutable for non-admins; `update, delete: if false`.
- Default rule: `allow read, write: if false`.

## 3. Conflict-Aware Offline Sync (`POST /api/v1/sync/reconcile`)
- Web (`localStorage` key `govassist_v3_offline_queue`) and Flutter (`SharedPreferences` key `offline_queue`) buffer updates while offline.
- When reconnected, `client_updated_at` is compared against `UserApplicationJourney.updated_at` on the server:
  - Newer client mutations update the server record.
  - Stale mutations are logged as explicit `conflicts` and never silently overwrite newer server state.
