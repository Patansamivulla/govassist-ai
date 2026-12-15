# GovAssist AI — System Architecture & Engineering Blueprint

## 1. Platform Overview
GovAssist AI is a full-stack National Government Scheme Recommendation & Application Guidance Platform covering **all 28 Indian States and 8 Union Territories (36 jurisdictions)** plus Central Government schemes. It serves both a **React + TypeScript Web Application** and a **Flutter + Dart Android Application** from a single **Python FastAPI + PostgreSQL** backend.

## 2. High-Level Architecture

```
+-----------------------------------+      +-----------------------------------+
|   Web App (React + TS + MUI)      |      |  Android App (Flutter + Dart M3)  |
| - National Explorer & India Map   |      | - Splash / Onboarding / Auth      |
| - AI Recommender & Guide Timeline |      | - AI Recommender & Guide Timeline |
| - Google Maps JS + Places + TTS   |      | - google_maps_flutter + Sync      |
+-----------------+-----------------+      +-----------------+-----------------+
                  |                                          |
                  +--------------------+---------------------+
                                       | HTTPS REST (/api/v1) + Firebase JWT
                                       v
+------------------------------------------------------------------------------+
|                         Python FastAPI Backend (/api/v1)                     |
|  - Auth & RBAC (Firebase Admin SDK + Dev Mode Guard)                         |
|  - Jurisdictional Filtering (Central + User State/UT + District isolation)   |
|  - Deterministic Rule + Weighted AI Recommendation Engine                    |
|  - Smart Application Guidance, Officer Verification & Office Finder          |
|  - Grounded AI Welfare & Application Assistant (EN / TE / HI / TA)           |
|  - Admin CSV/JSON Importer, Duplicate Detector & Audit Logger                |
+--------------------------------------+---------------------------------------+
                                       | SQLAlchemy 2.0 + Alembic
                                       v
+------------------------------------------------------------------------------+
|                         PostgreSQL 16 Database                               |
|  - 36 Jurisdictions (28 States, 8 UTs), Districts, Mandals/Taluks            |
|  - Ministries, Departments, Categories, Schemes, Eligibility Rules           |
|  - Application Steps, Officer Designations, Offices, Required Documents      |
|  - User Profiles, Recommendations, Journeys, Checklists, Notifications, Logs |
+------------------------------------------------------------------------------+
```

## 3. Core Engineering Guarantees
1. **Strict Jurisdictional Isolation:** Citizens in State `X` receive `CENTRAL` schemes and `STATE`/`UT`/`DISTRICT` schemes belonging to `X` only—never unrelated states' schemes in personalized recommendations.
2. **Zero Fabrication & Transparent Provenance:** Every scheme, application step, document requirement, officer designation, and government office stores `official_source_url`, `verification_status`, and `last_verified_at`. Missing officer names, phone numbers, or signature requirements render `"Official confirmation required."` rather than guessed values.
3. **Explainable AI Matching:** Every recommendation passes through deterministic rule checks first (`LIKELY_ELIGIBLE`, `MORE_INFO_REQUIRED`, `NOT_ELIGIBLE`) followed by weighted relevance scoring. Match scores explicitly state they are informational and **do not guarantee government approval**.
4. **Web & Android Single Source of Truth:** `/api/v1/sync/catalog` and `/api/v1/sync/guidance` expose delta sync (`updated_since`) for offline-capable Flutter local caching and web parity.
5. **Security & Privacy:** No Aadhaar numbers or bank account credentials are collected. Google Maps server keys (`GOOGLE_MAPS_SERVER_API_KEY`) stay strictly on the backend; client keys are restricted per platform with graceful fallback when unconfigured.
