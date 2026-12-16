from datetime import datetime, timedelta, timezone
import hashlib
from typing import Annotated
import uuid

import bcrypt
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.models.user import UserAccount
from app.models.v2_modules import PrivacyAuditLog, UserSession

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
    pw_bytes = password.encode("utf-8")[:72]
    return bcrypt.hashpw(pw_bytes, bcrypt.gensalt()).decode("utf-8")


def verify_password(plain_password: str, hashed_password: str) -> bool:
    if not hashed_password:
        return False
    try:
        pw_bytes = plain_password.encode("utf-8")[:72]
        return bcrypt.checkpw(pw_bytes, hashed_password.encode("utf-8"))
    except Exception:
        return False


def hash_ip(raw_ip: str | None) -> str | None:
    if not raw_ip:
        return None
    return hashlib.sha256(raw_ip.encode("utf-8")).hexdigest()[:16]


def log_privacy_event(
    db: Session,
    *,
    user_id: uuid.UUID | None,
    actor_email: str,
    action: str,
    resource_type: str,
    resource_id: str | None = None,
    details: dict | None = None,
    ip_addr: str | None = None,
) -> None:
    db.add(
        PrivacyAuditLog(
            user_id=user_id,
            actor_email=actor_email,
            action=action,
            resource_type=resource_type,
            resource_id=resource_id,
            ip_hash=hash_ip(ip_addr),
            details=details or {},
        )
    )


def create_access_token(
    user_id: str,
    email: str,
    role: str,
    jti: str | None = None,
) -> str:
    expire = datetime.now(timezone.utc) + timedelta(hours=24)
    token_jti = jti or str(uuid.uuid4())
    payload = {"sub": user_id, "email": email, "role": role, "jti": token_jti, "exp": expire}
    return jwt.encode(payload, settings.jwt_fallback_secret, algorithm=ALGORITHM)


def record_user_session(
    db: Session,
    user: UserAccount,
    platform: str = "WEB",
    device_label: str = "Web / Mobile Client",
) -> str:
    token_jti = str(uuid.uuid4())
    db.add(
        UserSession(
            user_id=user.id,
            device_label=device_label[:140],
            platform=platform[:30],
            token_jti=token_jti,
            is_revoked=False,
        )
    )
    db.flush()
    return create_access_token(str(user.id), user.email, user.role, jti=token_jti)


def decode_token(token: str) -> dict:
    if _firebase_initialized:
        try:
            from firebase_admin import auth as fb_auth

            decoded = fb_auth.verify_id_token(token)
            return {
                "firebase_uid": decoded.get("uid"),
                "email": decoded.get("email"),
                "email_verified": decoded.get("email_verified", False),
                "name": decoded.get("name"),
                "firebase_role": decoded.get("role"),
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
            "jti": payload.get("jti"),
            "provider": "local_jwt",
        }
    except JWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token.",
        ) from exc


def _resolve_trusted_role(email: str, existing_role: str | None = None, firebase_claim_role: str | None = None) -> str:
    """Server-side authoritative role resolution; never trusts frontend payload."""
    if firebase_claim_role in {"ADMIN", "VERIFIER"}:
        return str(firebase_claim_role)
    if existing_role in {"ADMIN", "VERIFIER"}:
        return existing_role
    if email.strip().lower() == settings.admin_email.strip().lower():
        return "ADMIN"
    return "CITIZEN"


def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
    db: Annotated[Session, Depends(get_db)],
    request: Request = None,  # type: ignore[assignment]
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
            clean_email = claims["email"].strip().lower()
            user = db.query(UserAccount).filter(UserAccount.email == clean_email).first()
            if user is not None:
                user.firebase_uid = claims["firebase_uid"]
                db.commit()
        if user is None and claims.get("email"):
            clean_email = claims["email"].strip().lower()
            assigned_role = _resolve_trusted_role(clean_email, None, claims.get("firebase_role"))
            user = UserAccount(
                firebase_uid=claims["firebase_uid"],
                email=clean_email,
                full_name=claims.get("name") or clean_email.split("@")[0],
                role=assigned_role,
            )
            db.add(user)
            db.commit()
            db.refresh(user)
        elif user is not None:
            trusted = _resolve_trusted_role(user.email, user.role, claims.get("firebase_role"))
            if user.role != trusted:
                user.role = trusted
                db.commit()
    elif claims.get("sub"):
        try:
            sub_uuid = uuid.UUID(str(claims["sub"]))
        except ValueError as exc:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid subject identifier.",
            ) from exc
        user = db.query(UserAccount).filter(UserAccount.id == sub_uuid).first()
        if claims.get("jti"):
            sess = db.query(UserSession).filter(UserSession.token_jti == claims["jti"]).first()
            if sess is not None:
                if sess.is_revoked:
                    raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Session has been revoked.")
                sess.last_seen_at = datetime.now(timezone.utc)
                db.commit()

    if user is None or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Account not found or inactive.",
        )

    if request is not None:
        request.state.token_jti = claims.get("jti")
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
    """Strictly enforces server-side ADMIN or VERIFIER RBAC; never trusts frontend email checks."""
    if user.role not in {"ADMIN", "VERIFIER"}:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator or Verifier role required.",
        )
    return user
