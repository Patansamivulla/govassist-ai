from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_optional_user
from app.models import OpportunityListing, UserAccount, UserProfile
from app.services.opportunities_seed import seed_opportunities

router = APIRouter(prefix="/opportunities", tags=["Education & Career Opportunities"])


@router.get("")
def list_opportunities(
    db: Annotated[Session, Depends(get_db)],
    user: Annotated[UserAccount | None, Depends(get_optional_user)],
    opportunity_type: str | None = Query(default=None),
    state_ut_id: UUID | None = Query(default=None),
    q: str | None = Query(default=None),
):
    if db.query(OpportunityListing).count() == 0:
        seed_opportunities(db)

    target_state_id = state_ut_id
    if target_state_id is None and user is not None:
        prof = db.query(UserProfile).filter(UserProfile.user_id == user.id).first()
        if prof:
            target_state_id = prof.state_ut_id

    query = db.query(OpportunityListing).filter(OpportunityListing.verification_status == "VERIFIED")
    if target_state_id:
        query = query.filter(
            (OpportunityListing.jurisdiction_level == "CENTRAL") | (OpportunityListing.state_ut_id == target_state_id)
        )
    if opportunity_type:
        query = query.filter(OpportunityListing.opportunity_type == opportunity_type)
    items = query.order_by(OpportunityListing.title).all()
    if q:
        term = q.strip().lower()
        items = [
            i
            for i in items
            if term in i.title.lower() or term in i.stipend_or_grant.lower() or term in i.provider_name.lower()
        ]
    return {"total": len(items), "items": items}
