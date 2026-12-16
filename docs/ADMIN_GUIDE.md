# Administrator Guide — GovAssist AI 2.0

## Role Assignment & Verification
- Administrator access is assigned strictly server-side (`UserAccount.role == "ADMIN"` or verified Firebase custom claim).
- Citizens cannot escalate privileges or access `/admin/*` API endpoints (`HTTP 403 Forbidden`).

## Admin Governance Workflows (`/admin`)
1. **Schemes & Eligibility CRUD:** Stage new official schemes, edit criteria, mark schemes `VERIFIED` or `OUTDATED`, or delete drafts. Every mutation writes an immutable row to `admin_audit_logs`.
2. **Source Freshness Check:** Click **Freshness** on any scheme row (`POST /api/v1/admin/schemes/{id}/verify-freshness`) to log source verification HTTP reachability and timestamp (`SchemeFreshnessLog`).
3. **CSV/JSON Bulk Import & 36-Jurisdiction Matrix:** Import bulk official datasets and audit which of the 28 States + 8 UTs need additional State-level schemes.
4. **Grievances & 2.0 Analytics:** Review citizen-reported scheme/office corrections (`GET /api/v1/grievances/admin/all`) and resolve tickets (`PATCH /api/v1/grievances/admin/{id}`).
