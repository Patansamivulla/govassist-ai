"""GovAssist AI 2.0 modules: family profiles, OCR docs, grievances, privacy audit, sessions, opportunities, freshness.

Revision ID: 002_govassist_v2
Revises: 001_initial_govassist
Create Date: 2026-12-16
"""

from alembic import op
import app.models  # noqa: F401
from app.core.database import Base

revision = "002_govassist_v2"
down_revision = "001_initial_govassist"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    Base.metadata.create_all(bind=bind, checkfirst=True)


def downgrade() -> None:
    for table in [
        "scheme_freshness_logs",
        "opportunity_listings",
        "user_sessions",
        "privacy_audit_logs",
        "user_consent_records",
        "grievance_tickets",
        "scanned_documents",
        "family_members",
    ]:
        op.drop_table(table)
