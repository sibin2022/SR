"""Registration codes. A user's own code is the reference code for people they invite."""
import hashlib
import hmac
import secrets

from sqlalchemy import select
from sqlalchemy.orm import Session

from .config import settings
from .models import User

ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # no 0/O or 1/I, which look alike
CODE_LENGTH = 8


def company_code() -> str:
    """Code for people nobody referred, such as the first user. Shown to the admin only.

    It is worked out from SECRET_KEY, so it changes if that key changes.
    """
    digest = hmac.new(settings.secret_key.encode(), b"company-code", hashlib.sha256).digest()
    return "".join(ALPHABET[byte % len(ALPHABET)] for byte in digest[:CODE_LENGTH])


def new_code(db: Session) -> str:
    while True:
        code = "".join(secrets.choice(ALPHABET) for _ in range(CODE_LENGTH))
        if code != company_code() and find_referrer(db, code) is None:
            return code


def find_referrer(db: Session, code: str) -> User | None:
    return db.scalar(select(User).where(User.referral_code == code))
