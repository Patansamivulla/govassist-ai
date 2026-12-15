from datetime import datetime, timedelta, timezone
from typing import Annotated

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt
from passlib.context import CryptContext
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.models.user import UserAccount

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
bearer_scheme = HTTPBearer(auto_error=False)
ALGORITHM = "HS256"

_firebase_initialized = False
if settings.firebase_credentials_path:
    try:
        import firebase_admin
        from firebase_admin import credentials

        cred = credentials.Certificate(settings.firebase_credentials_path)
        firebase_admin.initialize_app(cred)
        _firebase_initialized = True
    except Exception:
        _firebase_initialized = False


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)


def create_access_token(user_id: str, email: str, role: str) -> str:
    expire = datetime.now(timezone.utc) + timedelta(hours=24)
    payload = {"sub": user_id, "email": email, "role": role, "exp": expire}
    return jwt.encode(payload, settings.jwt_fallback_secret, algorithm=ALGORITHM)


def decode_token(token: str) -> dict:
    if _firebase_initialized:
        try:
            from firebase_admin import auth as fb_auth

            decoded = fb_auth.verify_id_token(token)
            return {
                "firebase_uid": decoded.get("uid"),
                "email": decoded.get("email"),
                "name": decoded.get("name"),
                "provider": "firebase",
            }
        except Exception:
            pass

    try:
        payload = jwt.decode(token, settings.jwt_fallback_secret, algorithms=[ALGORITHM])
        return {
            "sub": payload.get("sub"),
            "email": payload.get("email"),
            "role": payload.get("role", "CITIZEN"),
            "provider": "local_jwt",
        }
    except JWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token.",
        ) from exc


def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
    db: Annotated[Session, Depends(get_db)],
) -> UserAccount:
    if credentials is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
        )

    claims = decode_token(credentials.credentials)
    user: UserAccount | None = None

    if claims.get("firebase_uid"):
        user = db.query(UserAccount).filter(UserAccount.firebase_uid == claims["firebase_uid"]).first()
        if user is None and claims.get("email"):
            user = db.query(UserAccount).filter(UserAccount.email == claims["email"]).first()
            if user is not None:
                user.firebase_uid = claims["firebase_uid"]
                db.commit()
        if user is None and claims.get("email"):
            clean_email = claims["email"].strip().lower()
            assigned_role = "ADMIN" if clean_email == settings.admin_email.strip().lower() else "CITIZEN"
            user = UserAccount(
                firebase_uid=claims["firebase_uid"],
                email=clean_email,
                full_name=claims.get("name") or clean_email.split("@")[0],
                role=assigned_role,
            )
            db.add(user)
            db.commit()
            db.refresh(user)
    elif claims.get("sub"):
        user = db.query(UserAccount).filter(UserAccount.id == claims["sub"]).first()

    if user is not None and user.email.strip().lower() == settings.admin_email.strip().lower() and user.role != "ADMIN":
        user.role = "ADMIN"
        db.commit()

    if user is None or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Account not found or inactive.",
        )
    return user


def get_optional_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
    db: Annotated[Session, Depends(get_db)],
) -> UserAccount | None:
    if credentials is None:
        return None
    try:
        return get_current_user(credentials, db)
    except HTTPException:
        return None


def require_admin(user: Annotated[UserAccount, Depends(get_current_user)]) -> UserAccount:
    if user.role not in {"ADMIN", "VERIFIER"}:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator or Verifier role required.",
        )
    return user
