# Installation & Local Development Guide — GovAssist AI 2.0

## Prerequisites
- Python 3.12+ (for Backend & Pytest)
- PostgreSQL 15+ (or SQLite for quick local development)
- Node.js 20/22+ & npm
- Flutter SDK (3.24+ / Dart 3.5+) & Android Studio (for Android app)

## 1. Environment Configuration
Copy the templates (never commit real secrets):
```bash
cp .env.example .env
cp backend/.env.example backend/.env
cp web/.env.example web/.env
cp mobile_flutter/.env.example mobile_flutter/.env
```

## 2. Backend Setup & Alembic Migrations
```bash
cd backend
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```
- Swagger UI: `http://localhost:8000/docs`

## 3. React Web Application
```bash
npm --prefix web ci
npm --prefix web run dev
```
- Web App: `http://localhost:5173`

## 4. Flutter Android Application
```bash
cd mobile_flutter
flutter pub get
flutter run --dart-define=GOVASSIST_API_BASE_URL=http://10.0.2.2:8000/api/v1
```
