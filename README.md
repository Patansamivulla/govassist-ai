# GovAssist AI — National Government Scheme Recommendation & Application Guidance Platform

GovAssist AI is a full-stack National Government Welfare Scheme Discovery, Explainable AI Recommendation, and Step-by-Step Application Guidance Platform supporting **all 28 Indian States and 8 Union Territories (36 jurisdictions)** across **Web (React + TypeScript + Material UI)** and **Android (Flutter + Dart Material 3)** sharing a single **Python FastAPI + PostgreSQL** backend.

---

## Key Capabilities

1. **Complete All-India Coverage (36 Jurisdictions):**
   - All **28 Indian States** and **8 Union Territories** seeded with official portal references, districts, and Andhra Pradesh mandal hierarchies.
   - Strict jurisdictional isolation: citizens in a State/UT see Central Government schemes and schemes belonging to their selected State/UT/District only.
2. **Explainable AI Recommendation Engine:**
   - Deterministic rule evaluation (`LIKELY_ELIGIBLE`, `MORE_INFO_REQUIRED`, `NOT_ELIGIBLE`) + weighted relevance scoring.
   - Lists matched reasons, exact missing profile attributes, failed criteria, and alternative eligible schemes.
   - Displays mandatory advisory notice: *AI matching is informational and does not guarantee government approval.*
3. **Smart Application Guidance & Google Maps Office Finder:**
   - Interactive **"How to Apply – Step-by-Step Guide"** timeline with progress saving.
   - Verified officer designations, verification responsibilities, signature/approval notes (`"Official confirmation required."` when unconfirmed).
   - Scheme-specific Document Checklist (`Mandatory/Optional`, `Original/Photocopy`, issuing authority).
   - Google Maps JavaScript API (Web) + `google_maps_flutter` (Android) with manual location fallback, permission-gated geolocation, and safe fallback instructions when API keys are not configured.
   - Grounded AI Application Assistant (`EN`, `TE`, `HI`, `TA`) with source citations and voice/TTS support.
4. **Admin Governance & Official Data Verification:**
   - CSV/JSON bulk dataset importer with duplicate detection.
   - 36-State/UT missing coverage dashboard, verification workflow (`VERIFIED`, `PENDING_VERIFICATION`, `OUTDATED`), office verification, and immutable `admin_audit_logs`.
   - Optional official API adapter support for **myScheme (API Setu)** and **data.gov.in** when authorized credentials are provided.

---

## Project Structure

```
.
├── ARCHITECTURE.md            # System architecture & security guarantees
├── docker-compose.yml         # PostgreSQL 16 + FastAPI Backend + Web stack
├── .env.example               # Environment template
├── backend/                   # Python FastAPI + SQLAlchemy 2.0 + Alembic + Pytest
├── web/                       # React 18 + TypeScript + Vite + Material UI
└── mobile_flutter/            # Flutter + Dart Material 3 Android App
```

---

## Setup & Running Locally

### Option 1: Docker Compose (Recommended)
```bash
cp .env.example .env
docker compose up --build
```
- Backend API & Swagger Docs: `http://localhost:8000/docs`
- Web Application: `http://localhost:5173`

### Option 2: Manual Setup

#### 1. PostgreSQL & FastAPI Backend
1. Create a PostgreSQL 16 database (`govassist_db`) and set `DATABASE_URL` in `backend/.env` (copy from `.env.example`).
2. Install dependencies & run migrations + seed:
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate | Linux/Mac: source .venv/bin/activate
pip install -r requirements.txt
alembic upgrade head
python -m app.seeds.seed_verified_data
uvicorn app.main:app --reload --port 8000
```
3. Run Backend Tests:
```bash
cd backend
pytest
```

#### 2. React + TypeScript Web Application
```bash
cd web
cp .env.example .env
npm install
npm run dev
```
Build & run automated frontend tests:
```bash
npm run test
npm run build
```

#### 3. Flutter + Dart Android Application
1. Ensure Flutter SDK (`>=3.4.0`) and Android Studio / Android SDK are installed.
2. Configure `mobile_flutter/.env` and set `GOOGLE_MAPS_ANDROID_API_KEY` in `android/local.properties` / Gradle `manifestPlaceholders`.
3. Run on Android Emulator (`10.0.2.2:8000` points to host FastAPI):
```bash
cd mobile_flutter
flutter pub get
flutter run --dart-define=GOVASSIST_API_BASE_URL=http://10.0.2.2:8000/api/v1
```

---

## Security, Firebase & Google Maps Configuration

- **Privacy:** GovAssist AI intentionally does **not** collect Aadhaar numbers or bank account credentials.
- **Firebase Authentication:** Set `FIREBASE_CREDENTIALS_PATH` on the backend and `VITE_FIREBASE_*` in `web/.env` (plus `google-services.json` in `mobile_flutter/android/app/`). Without Firebase credentials, local JWT dev-auth mode handles registration/login cleanly.
- **Google Maps Keys:**
  - `GOOGLE_MAPS_SERVER_API_KEY` (Backend-only, IP-restricted; never sent to clients).
  - `VITE_GOOGLE_MAPS_API_KEY` (Web-only, HTTP-referrer restricted for Maps JS API & Places API).
  - `GOOGLE_MAPS_ANDROID_API_KEY` (Android-only, restricted by package name + SHA-1 fingerprint).
- **Admin Access:** Register or sign in with `samivullasami02@gmail.com` to receive `ADMIN` role automatically (configurable via `ADMIN_EMAIL` in `.env`). Citizen accounts start fresh with no pre-filled dummy personal data.
