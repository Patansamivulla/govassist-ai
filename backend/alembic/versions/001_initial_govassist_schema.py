"""Initial GovAssist AI schema: All 36 jurisdictions, schemes, guidance, offices, users, and audit logs.

Revision ID: 001_initial_govassist
Revises:
Create Date: 2026-12-13
"""

from alembic import op
import sqlalchemy as sa

from app.core.database import Base
import app.models  # noqa: F401

revision = "001_initial_govassist"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    Base.metadata.create_all(bind=bind)

    if bind.dialect.name == "postgresql":
        op.execute("CREATE EXTENSION IF NOT EXISTS pg_trgm;")
        op.execute(
            "CREATE INDEX IF NOT EXISTS ix_schemes_fts ON schemes "
            "USING GIN (to_tsvector('english', coalesce(scheme_name,'') || ' ' || coalesce(benefits_summary,'') || ' ' || coalesce(description,'')));"
        )
        op.execute(
            "CREATE INDEX IF NOT EXISTS ix_schemes_name_trgm ON schemes USING GIN (scheme_name gin_trgm_ops);"
        )
        op.execute(
            "CREATE INDEX IF NOT EXISTS ix_schemes_jurisdiction_filter ON schemes (jurisdiction_level, state_ut_id, verification_status, category_id);"
        )


def downgrade() -> None:
    bind = op.get_bind()
    if bind.dialect.name == "postgresql":
        op.execute("DROP INDEX IF EXISTS ix_schemes_jurisdiction_filter;")
        op.execute("DROP INDEX IF EXISTS ix_schemes_name_trgm;")
        op.execute("DROP INDEX IF EXISTS ix_schemes_fts;")
    Base.metadata.drop_all(bind=bind)
