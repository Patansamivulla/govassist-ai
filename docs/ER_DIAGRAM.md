# Entity-Relationship Diagram — GovAssist AI 2.0

```mermaid
erDiagram
    UserAccount ||--o| UserProfile : has
    UserAccount ||--o{ FamilyMember : manages
    UserAccount ||--o{ ScannedDocument : stores_summary
    UserAccount ||--o{ GrievanceTicket : raises
    UserAccount ||--o{ UserConsentRecord : grants
    UserAccount ||--o{ PrivacyAuditLog : logs
    UserAccount ||--o{ UserSession : opens
    UserAccount ||--o{ UserApplicationJourney : tracks
    UserAccount ||--o{ SavedScheme : bookmarks
    UserAccount ||--o{ Notification : receives

    StateUT ||--o{ District : contains
    StateUT ||--o{ Scheme : governs
    StateUT ||--o{ OpportunityListing : hosts
    SchemeCategory ||--o{ Scheme : categorizes
    Department ||--o{ Scheme : administers

    Scheme ||--o| EligibilityRule : defines
    Scheme ||--o{ SchemeRequiredDocument : requires
    Scheme ||--o{ SchemeApplicationStep : guides
    Scheme ||--o{ SchemeFreshnessLog : verifies
    Scheme ||--o{ UserApplicationJourney : tracked_by
```

## Key Relationships & Constraints
- **Jurisdiction Isolation:** Every `Scheme` links to `jurisdiction_level` (`CENTRAL`, `STATE`, `UT`, `DISTRICT`) and optional `state_ut_id`. Queries filter `CENTRAL OR state_ut_id == user_profile.state_ut_id`.
- **Migrations:** Managed via Alembic (`001_initial_govassist_schema.py` and `002_govassist_v2_modules.py`).
- **Privacy Guarantee:** `UserProfile`, `FamilyMember`, and `ScannedDocument` contain no Aadhaar number or bank account columns.
