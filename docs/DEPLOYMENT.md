# Production Deployment Instructions — GovAssist AI 2.0

## 1. Prerequisites & Secret Hygiene
- Provision **PostgreSQL 16+**, **Firebase Project** (Auth + Cloud Firestore + Service Account JSON outside repo), **Google Maps Platform API Keys**, and optional **API Setu / data.gov.in** credentials.
- Never commit live `.env` or Firebase Admin JSON files; populate runtime environment variables from `.env.example`, `backend/.env.example`, `web/.env.example`, and `mobile_flutter/.env.example`.

## 2. Database & Backend Deployment (FastAPI + PostgreSQL + Alembic)
1. Configure `DATABASE_URL=postgresql+psycopg://<user>:<pass>@<host>:5432/govassist_db`, `JWT_FALLBACK_SECRET` (32+ random bytes), `FIREBASE_CREDENTIALS_PATH`, `CORS_ORIGINS`, and `APP_ENV=production`.
2. Install dependencies & run migrations cleanly:
   ```bash
   cd backend
   pip install -r requirements.txt
   alembic upgrade head
   python -m app.seeds.seed_verified_data
   ```
3. Start ASGI workers behind TLS (Nginx / Cloud Run / Kubernetes):
   ```bash
   uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 4
   ```
4. Ensure trusted admin role is managed strictly server-side in PostgreSQL (`users.role = 'ADMIN'`) or Firebase custom claims (`{"role": "ADMIN"}`).

## 3. Firebase & Cloud Firestore Security Rules
Deploy owner-isolated & PII-rejecting Firestore rules:
```bash
firebase deploy --only firestore:rules
```
Verify `/users/{userId}` denies `aadhaar`, `aadhaar_number`, `bank_account`, and `ifsc_code`.

## 4. Google Maps Platform Restrictions
- **Web (`VITE_GOOGLE_MAPS_API_KEY`):** Restrict by exact production HTTPS origin (`https://your-domain.gov.in/*`), enable Maps JavaScript API + Places API.
- **Android (`GOOGLE_MAPS_ANDROID_API_KEY`):** Restrict by Android application package ID + release SHA-1 fingerprint; inject via `mobile_flutter/android/local.properties`.
- **Server (`GOOGLE_MAPS_SERVER_API_KEY`):** Restrict strictly by backend egress IP; never expose to Web or Flutter clients.

## 5. React Web Production Build (`web/`)
```bash
npm --prefix web ci
npx --prefix web tsc --noEmit
npm --prefix web test -- --run
npm --prefix web run build
```
Serve `web/dist/` over HTTPS with reverse-proxy headers (`Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Strict-Transport-Security`) and proxy `/api/v1` to FastAPI `:8000`.

## 6. Flutter Android Release Build (`mobile_flutter/`)
```bash
cd mobile_flutter
flutter pub get
flutter analyze --no-pub
flutter test --no-pub
flutter build appbundle --release \
  --dart-define=GOVASSIST_API_BASE_URL=https://api.your-domain.com/api/v1
```
Sign the resulting `.aab` with your Android Upload Keystore before Google Play Console rollout.
