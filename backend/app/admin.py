"""Admin panel API. The admin account comes from settings, not the users table."""
import secrets
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from typing import Annotated

import jwt
from fastapi import APIRouter, Cookie, Depends, HTTPException, Query, Response
from pydantic import BaseModel, Field, model_validator
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, aliased

from .config import settings
from .database import get_db
from .models import ContactMessage, Investment, Plan, User
from .referrals import company_code
from .schemas import Amount, Out, PlanOut

COOKIE_NAME = "admin_session"
HOSTED_MIN_LENGTH = 12

router = APIRouter(prefix="/api/admin", tags=["admin"])


def signing_key() -> str:
    # Includes the password, so changing it logs every admin out.
    return f"{settings.secret_key}:{settings.admin_password}"


def require_enabled() -> None:
    if not settings.admin_password:
        raise HTTPException(503, "Admin login is off. Set ADMIN_PASSWORD on the server.")
    # COOKIE_SECURE is on when hosted, where a short password would soon be guessed.
    if settings.cookie_secure and len(settings.admin_password) < HOSTED_MIN_LENGTH:
        raise HTTPException(
            503,
            f"Admin login is off. ADMIN_PASSWORD needs at least {HOSTED_MIN_LENGTH} "
            "characters on the hosted site.",
        )


def require_admin(admin_session: str | None = Cookie(default=None)) -> None:
    require_enabled()
    try:
        payload = jwt.decode(admin_session or "", signing_key(), algorithms=["HS256"])
    except jwt.InvalidTokenError:
        payload = {}
    if payload.get("role") != "admin":
        raise HTTPException(401, "Please log in as admin")


class AdminLoginIn(BaseModel):
    username: str = Field(max_length=100)
    password: str = Field(max_length=200)


@router.post("/login", status_code=204)
def login(data: AdminLoginIn, response: Response):
    require_enabled()
    name_ok = secrets.compare_digest(data.username.encode(), settings.admin_username.encode())
    password_ok = secrets.compare_digest(data.password.encode(), settings.admin_password.encode())
    if not (name_ok and password_ok):
        raise HTTPException(401, "Username or password is incorrect")
    expires = datetime.now(timezone.utc) + timedelta(hours=settings.session_hours)
    token = jwt.encode({"role": "admin", "exp": expires}, signing_key(), algorithm="HS256")
    response.set_cookie(
        COOKIE_NAME, token, max_age=settings.session_hours * 3600, path="/api/admin",
        httponly=True, samesite="strict", secure=settings.cookie_secure,
    )


@router.post("/logout", status_code=204)
def logout(response: Response):
    response.delete_cookie(COOKIE_NAME, path="/api/admin")


private = APIRouter(dependencies=[Depends(require_admin)])


class OverviewOut(BaseModel):
    users: int
    active_investments: int
    invested: Decimal
    messages: int
    company_code: str


@private.get("/overview", response_model=OverviewOut)
def overview(db: Session = Depends(get_db)):
    active = Investment.status == "active"
    return {
        "users": db.scalar(select(func.count(User.id))),
        "active_investments": db.scalar(select(func.count(Investment.id)).where(active)),
        "invested": db.scalar(select(func.coalesce(func.sum(Investment.amount), 0)).where(active)),
        "messages": db.scalar(select(func.count(ContactMessage.id))),
        "company_code": company_code(),
    }


class AdminUserOut(Out):
    id: int
    full_name: str
    email: str
    phone: str | None
    package: str | None
    referral_code: str
    referred_by: str | None
    balance: Decimal
    invested: Decimal
    created_at: datetime


@private.get("/users", response_model=list[AdminUserOut])
def users(q: Annotated[str, Query(max_length=100)] = "", db: Session = Depends(get_db)):
    """Newest 200 users, optionally filtered by name, email, phone or registration code."""
    referrer = aliased(User)
    invested = (
        select(func.coalesce(func.sum(Investment.amount), 0))
        .where(Investment.user_id == User.id, Investment.status == "active")
        .correlate(User).scalar_subquery().label("invested")
    )
    query = select(
        User.id, User.full_name, User.email, User.phone, User.package, User.referral_code,
        referrer.referral_code.label("referred_by"), User.balance, User.created_at, invested,
    ).outerjoin(referrer, User.referred_by_id == referrer.id).order_by(User.id.desc()).limit(200)
    if q.strip():
        term = q.strip()
        query = query.where(or_(
            User.full_name.icontains(term, autoescape=True),
            User.email.icontains(term, autoescape=True),
            User.phone.contains(term.replace(" ", ""), autoescape=True),
            User.referral_code == term.upper(),
        ))
    return db.execute(query).all()


class MessageOut(Out):
    id: int
    name: str
    email: str
    message: str
    created_at: datetime


@private.get("/messages", response_model=list[MessageOut])
def messages(db: Session = Depends(get_db)):
    return db.scalars(select(ContactMessage).order_by(ContactMessage.id.desc()).limit(200)).all()


@private.delete("/messages/{message_id}", status_code=204)
def delete_message(message_id: int, db: Session = Depends(get_db)):
    message = db.get(ContactMessage, message_id)
    if message is None:
        raise HTTPException(404, "This message no longer exists")
    db.delete(message)
    db.commit()


class AdminPlanOut(PlanOut):
    active: bool


class PlanIn(BaseModel):
    name: str = Field(min_length=2, max_length=50)
    daily_rate: Decimal = Field(gt=0, le=100, decimal_places=4)
    duration_days: int = Field(ge=1, le=365)
    min_amount: Amount
    max_amount: Amount
    active: bool

    @model_validator(mode="after")
    def check_range(self):
        if self.min_amount > self.max_amount:
            raise ValueError("The minimum cannot be more than the maximum")
        return self


@private.get("/plans", response_model=list[AdminPlanOut])
def plans(db: Session = Depends(get_db)):
    return db.scalars(select(Plan).order_by(Plan.id)).all()


@private.put("/plans/{plan_id}", response_model=AdminPlanOut)
def update_plan(plan_id: int, data: PlanIn, db: Session = Depends(get_db)):
    """Existing investments keep the terms they started with."""
    plan = db.get(Plan, plan_id)
    if plan is None:
        raise HTTPException(404, "This plan no longer exists")
    if db.scalar(select(Plan.id).where(Plan.name == data.name, Plan.id != plan_id)):
        raise HTTPException(409, "Another plan already has this name")
    for field, value in data.model_dump().items():
        setattr(plan, field, value)
    db.commit()
    return plan


router.include_router(private)
