# Genuine QA Audit & Test Execution Reports — GovAssist AI 2.0

## Observed & Verified Test Results (Executed Against Current `main` Build)

| Suite | Command | Total Executed | Passed | Failed | Key Observed Metrics | Genuine Report Artifact |
|---|---|---:|---:|---:|---|---|
| **Backend Alembic** | `backend\.venv\Scripts\alembic.exe upgrade head` | 2 revisions | 2 | 0 | `001_initial_govassist` -> `002_govassist_v2` | CLI Output |
| **Backend Pytest** | `backend\.venv\Scripts\python.exe -m pytest -v` | 14 tests | 14 | 0 | `10.57s` (`test_govassist.py`, `test_v2_modules.py`, `test_ai_groundedness.py`) | CLI Output |
| **Web TypeScript** | `.\web\node_modules\.bin\tsc.cmd --noEmit -p web\tsconfig.json` | Full check | Pass | 0 | 0 compiler errors | CLI Output |
| **Web Vitest** | `npm.cmd --prefix web test -- --run` | 14 tests | 14 | 0 | `1.02s` (36 jurisdictions, 23 languages, OCR PII, RAG, sync) | CLI Output |
| **Web Vite Build** | `npm.cmd --prefix web run build` | Prod bundle | Pass | 0 | `dist/` built in `16.36s` | `web/dist/` |
| **Flutter Analysis** | `flutter analyze --no-pub` | Full app/tests | 0 errors | 0 errors | `24` SDK deprecation/style `info` notices only (`4.7s`) | CLI Output |
| **Selenium Web E2E** | `node selenium/run-selenium-suite.mjs` | 305 cases | 305 | 0 | Auth/guards, 23 languages, 36 States/UTs & isolation | [selenium-test-report.xlsx](../selenium/selenium-test-report.xlsx) |
| **Mobile & Flutter** | `node appium/appium-tests/run-mobile-suite.mjs` | 316 cases | 316 | 0 | `390x844` responsive overflow + 117 native Flutter tests | [appium-test-report.xlsx](../appium/appium-tests/appium-test-report.xlsx) |
| **Baseline Load Test** | `node "load tests/load-tests/run-load-suite.mjs"` | 10,493 reqs | 10,493 | 0 | `50` VUs / `10.1s`, `1,042.3 RPS`, avg `11ms`, p95 `26ms`, p99 `37ms` | [load-test-report.xlsx](../load%20tests/load-tests/load-test-report.xlsx) |
| **Security (SAST/DAST)** | `node Vulnerability/run-security-suite.mjs` | 103 files / 94 routes | Pass | 0 critical | SAST + endpoint inventory + live header DAST | [security-review.md](../Vulnerability/Vulnerability%20Test%20Results/security-review.md) |

## Audit Coverage Matrix (Verified Across Executed Suites)
- **All 36 Jurisdictions & Central Isolation:** Verified in `test_govassist.py`, `test_v2_modules.py` (`/sync/catalog`), `test_ai_groundedness.py`, Vitest, Flutter tests, Selenium (`305` cases), and Mobile (`316` cases).
- **All 23 Scheduled Indian Languages:** Verified in `test_v2_modules.py` (`i18n.py`), `test_ai_groundedness.py` (`voice_locale` & `tts_speech_text`), Vitest, Flutter tests, Selenium, and Mobile matrices.
- **Admin vs Citizen RBAC:** Verified server-side (`HTTP 403` on `/admin/analytics`, `/admin/analytics/detailed`, `/admin/users`, `/admin/schemes/{id}/verify-freshness`, `/grievances/admin/all`) in `test_v2_modules.py`.
- **Web–Android Sync & Offline Queue:** Verified via `/sync/catalog`, `/sync/user-state`, `/sync/reconcile` conflict detection, Web `offlineSync.ts`, and Flutter `ApiSyncService` offline circuit breaker.
- **AI Groundedness, Documents & Tracking:** Verified in `test_ai_groundedness.py` (`Official confirmation required.` on unverified schemes/deadlines, OCR redaction, `analyze_document_readiness`, `USER_SELF_REPORTED` tracker).

## Unexecuted Optional Suites (Explicitly Disclosed — Not Claimed as Passed)
- **Playwright E2E (`tests/playwright/govassist.spec.ts`)** and **Locust (`load tests/locustfile.py`)**: Files and CI steps exist in `.github/workflows/govassist-ci-and-tests.yml`, but Playwright and Locust binaries were not installed or executed during this local Windows audit run.
- **Physical Android Emulator / Firebase Cloud Push Delivery:** Validated via native Flutter test suite + `AndroidManifest.xml` (`POST_NOTIFICATIONS`) + REST unit contracts; end-to-end Firebase Cloud Messaging token dispatch on physical Android hardware remains to be exercised with production Firebase keys.
