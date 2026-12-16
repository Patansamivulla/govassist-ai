# Deployment & Cloud Operations Guide — GovAssist AI 2.0

## 1. Containerized Deployment (`docker-compose.yml`)
1. Provide production secrets via runtime environment variables (`DATABASE_URL`, `JWT_FALLBACK_SECRET`, `FIREBASE_CREDENTIALS_PATH`, `CORS_ORIGINS`, `VITE_GOOGLE_MAPS_API_KEY`).
2. Run database migrations before starting API workers: `alembic upgrade head`.
3. Launch PostgreSQL 16 + FastAPI Uvicorn/Gunicorn + Nginx static bundle (`web/dist`).

## 2. Firebase & Firestore Deployment
Deploy the strict security rules file (`firestore.rules`) via Firebase CLI:
```bash
firebase deploy --only firestore:rules
```

## 3. Google Maps Key Restrictions (Mandatory)
- **Web Key (`VITE_GOOGLE_MAPS_API_KEY`):** Restrict by HTTP referrer (`https://your-domain.com/*`) and enable only Maps JavaScript API & Places API.
- **Android Key (`GOOGLE_MAPS_ANDROID_API_KEY`):** Restrict by Android package name and SHA-1 fingerprint.
- **Server Key (`GOOGLE_MAPS_SERVER_API_KEY`):** Restrict by backend server IP only; never expose to frontend code.
