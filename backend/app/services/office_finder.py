"""Office resolution, distance estimation, and optional Google Maps Geocoding/Routes lookup."""

import math
from uuid import UUID

import httpx
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.i18n import t
from app.models import GovernmentOffice, Scheme, SchemeOfficeRequirement


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return round(2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a)), 2)


def find_authorized_offices(
    db: Session,
    scheme: Scheme | None = None,
    state_ut_id: UUID | None = None,
    district_id: UUID | None = None,
    mandal_taluk_id: UUID | None = None,
    user_lat: float | None = None,
    user_lng: float | None = None,
    lang: str = "en",
) -> list[dict]:
    """Retrieve verified authorized offices for a scheme and/or user jurisdiction."""
    query = db.query(GovernmentOffice).filter(GovernmentOffice.verification_status == "VERIFIED")

    if scheme is not None:
        reqs = (
            db.query(SchemeOfficeRequirement)
            .filter(
                SchemeOfficeRequirement.scheme_id == scheme.id,
                SchemeOfficeRequirement.verification_status == "VERIFIED",
                SchemeOfficeRequirement.is_authorized_submission_office.is_(True),
            )
            .all()
        )
        allowed_types = {r.office_type for r in reqs}
        if scheme.jurisdiction_level != "CENTRAL" and scheme.state_ut_id:
            query = query.filter(
                (GovernmentOffice.state_ut_id == scheme.state_ut_id)
                | (GovernmentOffice.jurisdiction_level == "CENTRAL")
            )
        elif state_ut_id:
            query = query.filter(
                (GovernmentOffice.state_ut_id == state_ut_id)
                | (GovernmentOffice.jurisdiction_level == "CENTRAL")
            )
        else:
            query = query.filter(GovernmentOffice.jurisdiction_level == "CENTRAL")
        offices = query.all()
        if allowed_types:
            matched = [
                o
                for o in offices
                if any(
                    hint.lower() in o.office_type.lower() or o.office_type.lower() in hint.lower()
                    for hint in allowed_types
                )
            ]
            if matched:
                offices = matched
    else:
        if state_ut_id:
            query = query.filter(
                (GovernmentOffice.state_ut_id == state_ut_id) | (GovernmentOffice.jurisdiction_level == "CENTRAL")
            )
        offices = query.all()

    results = []
    for off in offices:
        # Prioritize exact district / mandal match
        rank = 0
        if mandal_taluk_id and off.mandal_taluk_id == mandal_taluk_id:
            rank += 100
        if district_id and off.district_id == district_id:
            rank += 50
        if state_ut_id and off.state_ut_id == state_ut_id:
            rank += 25

        dist_km = None
        eta_min = None
        if user_lat is not None and user_lng is not None and off.latitude is not None and off.longitude is not None:
            dist_km = haversine_km(user_lat, user_lng, off.latitude, off.longitude)
            eta_min = max(5, int(round((dist_km / 30.0) * 60)))

        results.append(
            {
                "_rank": rank,
                "id": off.id,
                "name": off.name,
                "office_type": off.office_type,
                "jurisdiction_level": off.jurisdiction_level,
                "state_ut_id": off.state_ut_id,
                "district_id": off.district_id,
                "mandal_taluk_id": off.mandal_taluk_id,
                "city_village": off.city_village,
                "address_line": off.address_line,
                "pincode": off.pincode,
                "latitude": off.latitude,
                "longitude": off.longitude,
                "official_contact": off.official_contact or t(lang, "official_confirmation_required"),
                "official_website": off.official_website,
                "working_hours": off.working_hours,
                "official_source_url": off.official_source_url,
                "verification_status": off.verification_status,
                "distance_km": dist_km,
                "estimated_travel_minutes": eta_min,
            }
        )

    results.sort(key=lambda x: (-x["_rank"], x["distance_km"] if x["distance_km"] is not None else 99999.0))
    for r in results:
        r.pop("_rank", None)
    return results


async def geocode_address_if_configured(address: str) -> dict | None:
    """Server-side Google Geocoding API lookup when GOOGLE_MAPS_SERVER_API_KEY is configured."""
    if not settings.google_maps_server_api_key:
        return None
    async with httpx.AsyncClient(timeout=8.0) as client:
        resp = await client.get(
            "https://maps.googleapis.com/maps/api/geocode/json",
            params={"address": address, "key": settings.google_maps_server_api_key},
        )
        data = resp.json()
        if data.get("status") == "OK" and data.get("results"):
            loc = data["results"][0]["geometry"]["location"]
            return {
                "latitude": loc["lat"],
                "longitude": loc["lng"],
                "place_id": data["results"][0].get("place_id"),
                "formatted_address": data["results"][0].get("formatted_address"),
            }
    return None
