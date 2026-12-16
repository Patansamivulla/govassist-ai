# Software Requirements Specification (SRS) — GovAssist AI 2.0

## 1. Purpose & Scope
GovAssist AI 2.0 is a National Government Welfare Scheme Recommendation, Application Guidance, and Citizen Welfare Assistance Platform spanning **all 28 Indian States, all 8 Union Territories (36 jurisdictions), and Central Government schemes** across synchronized **Web (React + TypeScript + Material UI)**, **Android (Flutter + Dart Material 3)**, and **Backend (Python FastAPI + SQLAlchemy + Alembic + PostgreSQL/SQLite)** tiers.

## 2. Functional Requirements
1. **National Jurisdiction Coverage (36 States/UTs + Central):** Central schemes plus strictly the citizen's chosen State/UT and District schemes.
2. **Deterministic Explainable Eligibility Engine:** Classifies every applicable scheme as `LIKELY_ELIGIBLE`, `MORE_INFO_REQUIRED`, or `NOT_ELIGIBLE` with matched reasons, missing fields, failed criteria, and alternative suggestions. Never guarantees approval.
3. **15 GovAssist AI 2.0 Modules:**
   - **M1:** Grounded AI Personal Welfare Assistant (RAG) with source URLs, verification dates, and explicit `"Official confirmation required."` fallbacks.
   - **M2:** Application Tracker separating `USER_SELF_REPORTED` manual steps from `OFFICIAL_API_SYNC`.
   - **M3:** Consent-based OCR Document Scanner automatically redacting 12-digit Aadhaar-like IDs and bank/IFSC strings.
   - **M4:** Transparent Welfare Benefits Estimator for citizens and consented household members.
   - **M5:** Notifications & Deadline Reminders.
   - **M6:** Multilingual Support (English + 22 Scheduled Indian Languages) with Web/Android Voice Search & TTS Read Aloud.
   - **M7:** Accessible Assisted Application Mode (high-contrast palette, enlarged typography, increased touch targets).
   - **M8:** Verified Government Office Finder & Google Maps navigation.
   - **M9:** Admin Analytics & Detailed 2.0 Telemetry.
   - **M10:** Official Scheme Verification, CSV/JSON Import, & Source Freshness Auditing.
   - **M11:** Consent-Based Family Welfare Profiles.
   - **M12:** Citizen Grievance Management & Admin Resolution Queue.
   - **M13:** Offline-First Support & Conflict-Aware Sync (`POST /api/v1/sync/reconcile`).
   - **M14:** Education & Career Opportunity Finder (NSP, NATS, Skill India, NCS, SWAYAM).
   - **M15:** Security & Privacy Centre (consent toggles, session revocation, privacy audit logs, JSON export, account deletion).

## 3. Non-Functional & Security Requirements
- **RBAC:** Server-side `require_admin` checks verified Firebase ID tokens and server-managed `UserAccount.role`. Citizens always receive `HTTP 403` on admin endpoints.
- **Privacy Guardrails:** Never collect Aadhaar numbers or bank credentials; redact accidental patterns in OCR inputs.
- **Availability & Sync:** Offline-first caching on React (`localStorage`) and Flutter (`SharedPreferences`) with conflict detection against server timestamps.
