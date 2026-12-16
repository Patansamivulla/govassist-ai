# GovAssist AI 2.0 — National Welfare Assistance & Guidance Platform

**GovAssist AI 2.0** upgrades the National Government Welfare Scheme Discovery, Explainable Recommendation, and Step-by-Step Application Guidance platform across **all 28 Indian States, 8 Union Territories (36 jurisdictions), and Central Government schemes**, spanning **Web (React + TypeScript + Vite + Material UI)**, **Android (Flutter + Dart Material 3)**, and a **Python FastAPI + SQLAlchemy + Alembic + PostgreSQL** backend with Firebase Authentication & Cloud Firestore sync.

---

## Key Features (1.0 + 15 GovAssist AI 2.0 Upgrades)

- **36-Jurisdiction Strict Filtering:** Central schemes + strictly the citizen's selected State/UT & District schemes.
- **Deterministic Explainable Eligibility Engine:** Classifies `LIKELY_ELIGIBLE`, `MORE_INFO_REQUIRED`, and `NOT_ELIGIBLE` with explicit missing/failed criteria, alternatives, and non-guarantee advisory notices.
- **Step-by-Step Guide & Verified Office Finder:** Document readiness checklists, officer designations (`Official confirmation required.` when unconfirmed), and Google Maps / nearby service centre navigation.
- **English + 22 Scheduled Indian Languages (23 Total):** Localized UI, Voice Input, and Read Aloud TTS.
- **15 New 2.0 Capabilities:**
  1. Grounded AI Personal Welfare Assistant (RAG) with source citations & unknown fallbacks (`/assistant`)
  2. Honest Application Tracker distinguishing `USER_SELF_REPORTED` vs `OFFICIAL_API_SYNC` (`/tracking`)
  3. Consent-based OCR Document Scanner with automatic 12-digit ID & bank/IFSC redaction (`/documents`)
  4. Transparent Welfare Benefits Estimator for citizens & consented household members (`/benefits`)
  5. Deadline & Eligibility Completeness Notifications (`/notifications`)
  6. Multilingual Voice Search & Read Aloud (`/assistant`)
  7. Accessible Assisted Application Mode (high-contrast + large typography across Web & Flutter)
  8. Verified Government Office Finder & Maps Directions (`/schemes/:id`)
  9. Admin Analytics & Telemetry (`/admin`)
  10. Scheme Source Freshness Verification & Audit Trail (`/admin`)
  11. Consent-Based Family Welfare Profiles (`/family`)
  12. Citizen Grievance Management & Admin Resolution Queue (`/grievances`)
  13. Offline-First Mutation Queue & Conflict-Aware Sync (`POST /api/v1/sync/reconcile`)
  14. Education & Career Opportunity Finder (`/opportunities`)
  15. Security & Privacy Centre (consents, active session revocation, privacy audit logs, JSON export, account deletion) (`/privacy`)

---

## Documentation Index

- [Software Requirements Specification](docs/SRS.md)
- [Architecture Overview](docs/ARCHITECTURE.md)
- [Entity-Relationship Diagram](docs/ER_DIAGRAM.md)
- [REST API Reference](docs/API_GUIDE.md)
- [AI, Eligibility & RAG Guide](docs/AI_RAG_GUIDE.md)
- [Firebase & Conflict-Aware Sync Guide](docs/FIREBASE_SYNC_GUIDE.md)
- [Security & Privacy Review](docs/SECURITY_PRIVACY_REVIEW.md)
- [Installation Guide](docs/INSTALLATION.md)
- [Deployment Guide](docs/DEPLOYMENT.md)
- [Admin Guide](docs/ADMIN_GUIDE.md)
- [Citizen Guide](docs/CITIZEN_GUIDE.md)
- [Test Reports & Coverage](docs/TEST_REPORTS.md)

---

## Quick Verification Commands

```bash
# Web unit tests & build
npm --prefix web test -- --run && npm --prefix web run build

# Flutter Android tests
cd mobile_flutter && flutter test --no-pub

# Backend tests (Python 3.12+)
cd backend && pytest -v

# Selenium, Mobile Responsive, Load & Security Suites
npm run test:selenium
npm run test:mobile
npm run test:load
npm run test:security
```
