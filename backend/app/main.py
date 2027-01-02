import asyncio
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path

from fastapi import Depends, FastAPI, HTTPException, Response
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .account import notify, router as account_router
from .admin import router as admin_router
from .captcha import check_captcha, draw, new_captcha
from .config import settings
from .database import get_db
from .models import ContactMessage, Investment, Plan, Transaction, User
from .packages import (
    admin_router as admin_packages_router, list_payouts_daily, router as packages_router,
)
from .referrals import company_code, find_referrer, new_code
from .reports import router as reports_router
from .roi import credit_income, daily_income, lock_user
from .schemas import (
    CaptchaOut, ContactIn, DashboardOut, DepositIn, InvestIn, InvestmentOut, LoginIn,
    PlanOut, RegisterIn, UserOut,
)
from .security import (
    COOKIE_NAME, DUMMY_HASH, create_token, current_user, hash_password, verify_password,
)


@asynccontextmanager
async def lifespan(_: FastAPI):
    task = asyncio.create_task(list_payouts_daily())
    yield
    task.cancel()


app = FastAPI(title="AI RICH MAKER demo API", lifespan=lifespan)
app.include_router(account_router)
app.include_router(admin_router)
app.include_router(packages_router)
app.include_router(admin_packages_router)
app.include_router(reports_router)


def start_session(response: Response, user: User) -> None:
    response.set_cookie(
        COOKIE_NAME, create_token(user.id), max_age=settings.session_hours * 3600,
        httponly=True, samesite="lax", secure=settings.cookie_secure,
    )


def referrer_id(db: Session, code: str) -> int | None:
    """Id of the user who owns this code, or None for the company code."""
    if code == company_code():
        return None
    referrer = find_referrer(db, code)
    if referrer is None:
        raise HTTPException(404, "This reference code is not valid. Check it with the person who invited you.")
    return referrer.id


@app.get("/api/auth/captcha", response_model=CaptchaOut)
def captcha(response: Response):
    response.headers["Cache-Control"] = "no-store"
    token, code = new_captcha()
    return {"token": token, "image": draw(code)}


@app.get("/api/auth/referral/{code}", status_code=204)
def check_referral(code: str, db: Session = Depends(get_db)):
    referrer_id(db, code.strip().upper())


@app.post("/api/auth/register", response_model=UserOut, status_code=201)
def register(data: RegisterIn, response: Response, db: Session = Depends(get_db)):
    if not check_captcha(data.captcha_token, data.captcha_code):
        raise HTTPException(400, "The captcha code is wrong or has expired. Enter the new one.")
    user = User(
        full_name=data.full_name, email=data.email.lower(), phone=data.phone,
        password_hash=hash_password(data.password),
        referral_code=new_code(db), referred_by_id=referrer_id(db, data.reference_code),
    )
    db.add(user)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "An account with this email already exists. Log in instead.")
    notify(db, user.id, "Welcome to AI RICH MAKER. Your referral link is ready to share.")
    if user.referred_by_id:
        notify(db, user.referred_by_id, f"{user.full_name} joined with your referral link.")
    db.commit()
    start_session(response, user)
    return user


@app.post("/api/auth/login", response_model=UserOut)
def login(data: LoginIn, response: Response, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == data.email.lower()))
    matches = verify_password(data.password, user.password_hash if user else DUMMY_HASH)
    if user is None or not matches:
        raise HTTPException(401, "Email or password is incorrect")
    start_session(response, user)
    return user


@app.post("/api/auth/logout", status_code=204)
def logout(response: Response):
    response.delete_cookie(COOKIE_NAME)


@app.get("/api/auth/me", response_model=UserOut)
def me(user: User = Depends(current_user)):
    return user


@app.get("/api/plans", response_model=list[PlanOut])
def plans(db: Session = Depends(get_db)):
    return db.scalars(select(Plan).where(Plan.active).order_by(Plan.min_amount)).all()


@app.post("/api/contact", status_code=204)
def contact(data: ContactIn, db: Session = Depends(get_db)):
    db.add(ContactMessage(**data.model_dump()))
    db.commit()


@app.get("/api/dashboard", response_model=DashboardOut)
def dashboard(user: User = Depends(current_user), db: Session = Depends(get_db)):
    user = lock_user(db, user.id)
    credit_income(db, user)
    db.commit()

    investments = db.scalars(
        select(Investment).where(Investment.user_id == user.id).order_by(Investment.id.desc())
    ).all()
    active = [i for i in investments if i.status == "active"]
    total_income = db.scalar(
        select(func.coalesce(func.sum(Transaction.amount), 0))
        .where(Transaction.user_id == user.id, Transaction.kind == "income")
    )
    recent = db.scalars(
        select(Transaction).where(Transaction.user_id == user.id)
        .order_by(Transaction.created_at.desc(), Transaction.id.desc()).limit(50)
    ).all()
    return {
        "balance": user.balance,
        "invested": sum(i.amount for i in active),
        "daily_income": sum(i.daily_income for i in active),
        "total_income": total_income,
        "investments": investments,
        "transactions": recent,
    }


@app.post("/api/demo-deposit", status_code=204)
def demo_deposit(
    data: DepositIn, user: User = Depends(current_user), db: Session = Depends(get_db)
):
    """Adds pretend money. Remove this before connecting real payments."""
    user = lock_user(db, user.id)
    user.balance += data.amount
    db.add(Transaction(
        user_id=user.id, kind="deposit", amount=data.amount,
        created_at=datetime.now(timezone.utc),
    ))
    db.commit()


@app.post("/api/investments", response_model=InvestmentOut, status_code=201)
def invest(data: InvestIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    plan = db.get(Plan, data.plan_id)
    if plan is None or not plan.active:
        raise HTTPException(404, "This plan is not available")
    if not plan.min_amount <= data.amount <= plan.max_amount:
        raise HTTPException(
            400, f"{plan.name} accepts {plan.min_amount:,.2f} to {plan.max_amount:,.2f}"
        )

    user = lock_user(db, user.id)
    credit_income(db, user)
    if user.balance < data.amount:
        raise HTTPException(400, "Your balance is too low. Add demo funds first.")

    now = datetime.now(timezone.utc)
    investment = Investment(
        user_id=user.id, plan=plan, amount=data.amount, daily_rate=plan.daily_rate,
        daily_income=daily_income(data.amount, plan.daily_rate),
        duration_days=plan.duration_days, started_at=now,
    )
    user.balance -= data.amount
    db.add(investment)
    db.flush()
    db.add(Transaction(
        user_id=user.id, investment_id=investment.id, kind="investment",
        amount=-data.amount, created_at=now,
    ))
    db.commit()
    return investment


# When the site has been built, serve it from here too (used when hosted).
# During development, Vite serves it instead.
DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"

if DIST.is_dir():
    app.mount("/assets", StaticFiles(directory=DIST / "assets"), name="assets")

    @app.get("/{path:path}", include_in_schema=False)
    def site(path: str):
        if path == "api" or path.startswith("api/"):
            raise HTTPException(404, "Not found")
        return FileResponse(DIST / "index.html", headers={"Cache-Control": "no-cache"})
