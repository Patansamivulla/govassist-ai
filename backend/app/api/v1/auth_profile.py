from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.core.security import create_access_token, get_current_user, hash_password, verify_password
from app.models import UserAccount, UserProfile
from app.schemas.api_schemas import (
    AuthResponse,
    LoginRequest,
    RegisterRequest,
    UserProfileIn,
    UserProfileOut,
)

router = APIRouter(tags=["Authentication & Profile"])


@router.post("/auth/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Annotated[Session, Depends(get_db)]):
    clean_email = payload.email.strip().lower()
    assigned_role = "ADMIN" if clean_email == settings.admin_email.strip().lower() else "CITIZEN"
    existing = db.query(UserAccount).filter(UserAccount.email == clean_email).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email is already registered.")

    user = UserAccount(
        email=clean_email,
        full_name=payload.full_name.strip(),
        password_hash=hash_password(payload.password),
        firebase_uid=payload.firebase_uid,
        role=assigned_role,
    )
    db.add(user)
    db.flush()

    profile = UserProfile(user_id=user.id, preferred_language=payload.preferred_language)
    db.add(profile)
    db.commit()
    db.refresh(user)

    token = create_access_token(str(user.id), user.email, user.role)
    return AuthResponse(
        access_token=token,
        user_id=user.id,
        email=user.email,
        full_name=user.full_name,
        role=user.role,
    )


@router.post("/auth/login", response_model=AuthResponse)
def login(payload: LoginRequest, db: Annotated[Session, Depends(get_db)]):
    clean_email = payload.email.strip().lower()
    user = db.query(UserAccount).filter(UserAccount.email == clean_email).first()
    if not user or not user.password_hash or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password.")

    if clean_email == settings.admin_email.strip().lower() and user.role != "ADMIN":
        user.role = "ADMIN"
        db.commit()

    token = create_access_token(str(user.id), user.email, user.role)
    return AuthResponse(
        access_token=token,
        user_id=user.id,
        email=user.email,
        full_name=user.full_name,
        role=user.role,
    )


@router.get("/auth/me")
def get_me(user: Annotated[UserAccount, Depends(get_current_user)]):
    return {
        "user_id": user.id,
        "email": user.email,
        "full_name": user.full_name,
        "role": user.role,
    }


@router.get("/profile", response_model=UserProfileOut)
def get_profile(
    user: Annotated[UserAccount, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
):
    profile = db.query(UserProfile).filter(UserProfile.user_id == user.id).first()
    if not profile:
        profile = UserProfile(user_id=user.id)
        db.add(profile)
        db.commit()
        db.refresh(profile)
    return profile


@router.put("/profile", response_model=UserProfileOut)
def upsert_profile(
    payload: UserProfileIn,
    user: Annotated[UserAccount, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
):
    profile = db.query(UserProfile).filter(UserProfile.user_id == user.id).first()
    if not profile:
        profile = UserProfile(user_id=user.id)
        db.add(profile)

    for field, value in payload.model_dump().items():
        setattr(profile, field, value)

    db.commit()
    db.refresh(profile)
    return profile
