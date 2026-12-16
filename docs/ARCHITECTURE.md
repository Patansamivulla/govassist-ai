# GovAssist AI 2.0 Architecture Summary

## 1. High-Level Multi-Client Architecture
```
[React + TS + MUI Web App]  ──┐
                               ├── REST JSON (/api/v1/*, JWT / Firebase ID Token) ──> [FastAPI Backend] ──> [PostgreSQL / SQLite]
[Flutter Android App]       ──┘                                                               │
         │                                                                                     ▼
         └────────── Cloud Firestore (User profiles, bookmarks, progress, catalog mirror) ─────┘
```

## 2. Backend Layers (`backend/app/`)
- **Core (`core/`):** `config.py` (env settings), `database.py` (SQLAlchemy session/engine), `security.py` (PBKDF2/bcrypt password hashing, JWT verification, Firebase Admin token verification, trusted role resolution, `UserSession` tracking, `PrivacyAuditLog` emitter, `hash_ip`), `main.py` (CORS, sliding-window rate limiter, security headers).
- **Models (`models/`):**
  - `jurisdiction.py`, `scheme.py`, `user.py`, `guidance.py`, `engagement.py` (1.0 foundation)
  - `v2_modules.py` (2.0 tables: `FamilyMember`, `ScannedDocument`, `GrievanceTicket`, `UserConsentRecord`, `PrivacyAuditLog`, `UserSession`, `OpportunityListing`, `SchemeFreshnessLog`)
- **Services (`services/`):**
  - `recommender.py`: Deterministic jurisdiction-isolated weighted rule engine
  - `rag_engine.py`: Verified-record keyword & metadata retrieval + explicit fallback
  - `ocr_service.py`: Consent gate + 12-digit ID / bank/IFSC regex scrubber + attribute parser
  - `benefits_estimator.py`: Conservative INR benefit aggregator across citizen & household
  - `opportunities_seed.py`: Official Indian scholarship/apprenticeship/career portal catalog
- **Versioned Routers (`api/v1/`):** `auth_profile`, `jurisdictions`, `schemes`, `recommendations`, `guidance`, `offices`, `engagement`, `assistant`, `admin`, plus 2.0 routers `ai_rag`, `benefits`, `applications`, `documents_ocr`, `family`, `grievances`, `opportunities`, `privacy_security`.

## 3. Frontend Web (`web/src/`) & Mobile (`mobile_flutter/lib/`)
- Share identical eligibility rules, State/UT catalog, 23 language keys (`en` + 22 Scheduled Languages), OCR PII sanitizer, RAG groundedness contract, and conflict-aware offline mutation queues.
