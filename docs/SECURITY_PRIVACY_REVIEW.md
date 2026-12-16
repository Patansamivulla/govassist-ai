# Security & Privacy Review — GovAssist AI 2.0

## Implemented Safeguards
1. **Server-Side RBAC:** `backend/app/core/security.py` resolves `UserAccount.role` strictly server-side from PostgreSQL and verified Firebase custom claims. Citizens receive `HTTP 403 Forbidden` on all `/admin/*` and `/grievances/admin/*` endpoints.
2. **Prohibited PII Exclusion:** No database table, React form, or Flutter screen collects Aadhaar numbers or bank account credentials. Consent-based OCR automatically redacts 12-digit numeric sequences and account/IFSC tokens before persistence.
3. **API Rate Limiting & Security Headers (`backend/app/main.py`):** Per-IP sliding window limit (`300 req / 60s`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, and `Cache-Control: no-store` on `/auth` & `/privacy` responses.
4. **Session Management & Auditability:** Login/registration issues tracked `UserSession` rows; users can revoke active sessions and inspect `PrivacyAuditLog` entries with SHA-256 hashed IPs.
5. **Consent, Data Portability & Erasure:** Citizens manage granular consent switches (`PUT /privacy/consents`), export personal JSON (`GET /privacy/export`), and trigger permanent account deletion (`DELETE /privacy/delete-account`).
6. **Secret Hygiene:** Live `.env` and Firebase service accounts are git-ignored; parameterized `.env.example` templates are committed instead.
