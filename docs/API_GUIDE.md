# API Reference Guide — GovAssist AI 2.0 (`/api/v1`)

All protected endpoints accept `Authorization: Bearer <JWT_or_Firebase_ID_Token>`.

## Core & Jurisdiction Endpoints
| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/auth/register` | Public | Register citizen, create session, log audit event |
| `POST` | `/auth/login` | Public | Verify credentials / Firebase token, create session |
| `GET` | `/profile` | Citizen/Admin | Fetch citizen eligibility profile |
| `PUT` | `/profile` | Citizen/Admin | Update profile (never stores Aadhaar/bank numbers) |
| `GET` | `/jurisdictions/states-uts` | Public | List all 28 States + 8 Union Territories |
| `GET` | `/schemes` | Public | Browse/search schemes filtered by State/UT, category, department |
| `GET` | `/recommendations?lang=en` | Citizen/Admin | Compute deterministic eligibility recommendations |

## GovAssist AI 2.0 Endpoints
| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/ai/rag-chat` | Citizen/Admin | Grounded RAG query with citations & `"Official confirmation required."` fallback |
| `GET` | `/ai/eligibility-explain/{scheme_id}` | Citizen/Admin | Per-scheme eligibility breakdown + alternatives |
| `GET` | `/benefits/estimate` | Citizen/Admin | Transparent annual/milestone INR estimate for citizen + family |
| `GET` | `/applications` | Citizen/Admin | List tracked applications |
| `PUT` | `/applications/{scheme_id}` | Citizen/Admin | Update user self-reported status (`USER_SELF_REPORTED`) |
| `POST` | `/documents/ocr-scan` | Citizen/Admin | Consent-gated OCR parser with 12-digit ID & bank PII scrubbing |
| `GET` / `DELETE` | `/documents` / `/documents/{doc_id}` | Owner | Inspect or erase stored document summary |
| `GET` / `POST` / `DELETE` | `/family`, `/family/{id}` | Owner | Manage consented household profiles |
| `GET` | `/family/{id}/recommendations` | Owner | Run shared eligibility rules for a family member |
| `GET` / `POST` | `/grievances` | Owner | Submit & view citizen grievance tickets |
| `GET` / `PATCH` | `/grievances/admin/all`, `/grievances/admin/{id}` | **Admin** | Triage & resolve citizen grievances (`403` for citizens) |
| `GET` | `/opportunities` | Citizen/Admin | Search verified scholarships, apprenticeships & job portals |
| `POST` | `/sync/reconcile` | Citizen/Admin | Conflict-aware offline queue reconciliation |
| `GET` | `/notifications/reminders` | Citizen/Admin | Fetch deadline & profile completeness reminders |
| `GET` / `PUT` | `/privacy/overview`, `/privacy/consents` | Owner | Consents, active sessions, recent privacy audit logs |
| `POST` | `/privacy/sessions/{id}/revoke` | Owner | Revoke a tracked login session |
| `GET` | `/privacy/export` | Owner | Export complete user JSON data |
| `DELETE` | `/privacy/delete-account` | Owner | Permanently erase citizen account and cascading data |
| `POST` | `/admin/schemes/{id}/verify-freshness` | **Admin** | Probe official URL & log `SchemeFreshnessLog` |
| `GET` | `/admin/analytics/detailed` | **Admin** | Aggregate platform telemetry (`403` for citizens) |
