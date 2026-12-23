from datetime import datetime, timedelta, timezone

import bcrypt
import jwt
from fastapi import Cookie, Depends, HTTPException
from sqlalchemy.orm import Session

from .config import settings
from .database import get_db
from .models import User

COOKIE_NAME = "session"
# Checked when an email is unknown, so both cases take the same time.
DUMMY_HASH = bcrypt.hashpw(b"unused", bcrypt.gensalt()).decode()


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


def verify_password(password: str, password_hash: str) -> bool:
    raw = password.encode()
    return len(raw) <= 72 and bcrypt.checkpw(raw, password_hash.encode())


def create_token(user_id: int) -> str:
    expires = datetime.now(timezone.utc) + timedelta(hours=settings.session_hours)
    return jwt.encode(
        {"sub": str(user_id), "exp": expires}, settings.secret_key, algorithm="HS256"
    )


def current_user(
    session: str | None = Cookie(default=None), db: Session = Depends(get_db)
) -> User:
    error = HTTPException(401, "Please log in")
    if not session:
        raise error
    try:
        payload = jwt.decode(session, settings.secret_key, algorithms=["HS256"])
        user = db.get(User, int(payload["sub"]))
    except (jwt.InvalidTokenError, KeyError, ValueError):
        raise error
    if user is None:
        raise error
    return user
