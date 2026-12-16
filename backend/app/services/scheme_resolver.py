"""Shared scheme identifier lookup supporting UUID strings, scheme_code, or slug."""

from uuid import UUID
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models import Scheme


def resolve_scheme(db: Session, identifier: str) -> Scheme | None:
    """Resolve a scheme by UUID, exact scheme_code, or slug cleanly."""
    clean = (identifier or "").strip()
    if not clean:
        return None
    try:
        uid = UUID(clean)
        found = db.query(Scheme).filter(Scheme.id == uid).first()
        if found:
            return found
    except ValueError:
        pass

    lower = clean.lower()
    stripped_prefix = lower[4:] if lower.startswith("sch-") else lower
    return (
        db.query(Scheme)
        .filter(
            (func.lower(Scheme.scheme_code) == lower)
            | (func.lower(Scheme.scheme_code) == stripped_prefix)
            | (func.lower(Scheme.slug) == lower)
            | (func.lower(Scheme.slug) == stripped_prefix)
        )
        .first()
    )
