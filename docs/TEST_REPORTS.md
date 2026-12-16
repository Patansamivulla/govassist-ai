# Automated Test & Security Verification Summary — GovAssist AI 2.0

## Observed Local Execution Results (Verified Against Latest Repository State)
- **Web Unit Tests (`npm --prefix web test -- --run`):** **14/14 passed** (36 jurisdictions, 26 AP districts, strict State/UT isolation, 23 languages, TTS matching, OCR 12-digit ID & bank redaction, RAG groundedness + `"Official confirmation required."` fallback, benefits estimator, offline queue).
- **Web TypeScript & Vite Build (`npm --prefix web run build`):** **Passed (`0` TypeScript errors)**.
- **Flutter Static Analysis (`flutter analyze --no-pub`):** **0 errors, 0 warnings** (23 SDK deprecation/style info notices only).
- **Flutter Android Unit/Widget Tests (`flutter test --no-pub`):** **117/117 passed**.
- **Selenium Web E2E (`node selenium/run-selenium-suite.mjs`):** **305/305 passed (0 failed)**.
- **Mobile Viewport (390x844) + Flutter Suite (`node appium/appium-tests/run-mobile-suite.mjs`):** **316/316 passed (0 failed)**.
- **Baseline Load Test (`node "load tests/load-tests/run-load-suite.mjs"`, 50 VUs / 10.1s):** **10,622 requests sent, 10,622 succeeded, 0 failed, 1,056.5 RPS, avg 10 ms, p95 20 ms**.
- **Security Audit SAST + DAST (`node Vulnerability/run-security-suite.mjs`):** **102 files scanned, 92 routes cataloged, `0` critical findings**.

## CI-Only Suites (Not Executed Locally Because Local Python 3.12 Is Not Installed on Windows Host)
- **Backend Pytest (`backend/tests/test_govassist.py`, `backend/tests/test_v2_modules.py`):** Covers 36-jurisdiction DB seeding, server-side RBAC (`403` for citizens on admin routes), RAG groundedness/fallback, consent-gated OCR PII scrubbing, family welfare profiles, benefits estimator, `USER_SELF_REPORTED` tracker enforcement, conflict-aware `/sync/reconcile`, grievances, sessions, consent toggles, and JSON export. Executed automatically in `.github/workflows/govassist-ci-and-tests.yml` on `ubuntu-latest`.
- **Playwright E2E (`tests/playwright/govassist.spec.ts`) & Locust (`load tests/locustfile.py`):** Configured in repository & CI workflow.
