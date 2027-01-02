"""Figures, lists and charts for the admin dashboard. Read only."""
from datetime import date, datetime, time, timedelta
from decimal import Decimal
from typing import Literal

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlalchemy import func, literal, select, true
from sqlalchemy.orm import Session, aliased

from . import packages
from .admin import require_admin
from .database import get_db
from .models import Commission, ContactMessage, PackageOrder, Payout, User
from .referrals import company_code
from .schemas import Out

router = APIRouter(
    prefix="/api/admin", tags=["admin reports"], dependencies=[Depends(require_admin)])

ZERO = Decimal("0.00")
MAX_MEMBERS = 500
MAX_LEVEL = 50

# active_from is the day after approval, and is only set once a package is approved.
approved = PackageOrder.active_from.is_not(None)
approval_day = PackageOrder.active_from.op("-", return_type=PackageOrder.active_from.type)(1)
paid = Payout.status == "approved"  # the admin approves after paying outside this site


def in_india(column):
    return func.timezone("Asia/Kolkata", column)


class OverviewOut(BaseModel):
    package_requests: int
    payouts_to_approve: int
    company_code: str


@router.get("/overview", response_model=OverviewOut)
def overview(db: Session = Depends(get_db)):
    """What is waiting for the admin."""
    return {
        "package_requests": db.scalar(
            select(func.count(PackageOrder.id)).where(PackageOrder.status == "pending")),
        "payouts_to_approve": db.scalar(
            select(func.count(Payout.id)).where(Payout.status == "pending")),
        "company_code": company_code(),
    }


class Figure(BaseModel):
    total: Decimal
    before: Decimal  # the total when the period began


class DayOut(BaseModel):
    day: date
    amount: Decimal


class PackageCount(BaseModel):
    package: str
    members: int


class Referrer(Out):
    id: int
    full_name: str
    referral_code: str
    referrals: int
    earnings: Decimal


class DashboardOut(BaseModel):
    users: Figure
    earnings: Figure
    referrals: Figure
    payouts: Figure
    days: list[DayOut]  # value of packages approved each day
    packages: list[PackageCount]
    referrers: list[Referrer]


@router.get("/dashboard", response_model=DashboardOut)
def dashboard(days: int = Query(default=30, ge=1, le=366), db: Session = Depends(get_db)):
    end = packages.today()
    start = end - timedelta(days=days - 1)
    start_time = datetime.combine(start, time(), packages.INDIA)

    def figure(value, condition, earlier):
        query = select(func.coalesce(value, ZERO)).where(condition)
        return {"total": db.scalar(query), "before": db.scalar(query.where(earlier))}

    referred = User.referred_by_id.is_not(None)
    joined_earlier = User.created_at < start_time
    by_day = dict(db.execute(
        select(approval_day, func.sum(PackageOrder.price))
        .where(approved, approval_day >= start).group_by(approval_day)).all())
    members = dict(db.execute(
        select(PackageOrder.package, func.count())
        .where(PackageOrder.status == "active").group_by(PackageOrder.package)).all())
    teams = (
        select(User.referred_by_id.label("id"), func.count().label("referrals"))
        .where(referred).group_by(User.referred_by_id).subquery()
    )
    earned = (
        select(func.coalesce(func.sum(Payout.amount), ZERO))
        .where(Payout.user_id == User.id, paid).correlate(User).scalar_subquery()
        + select(func.coalesce(func.sum(Commission.amount), ZERO))
        .where(Commission.user_id == User.id).correlate(User).scalar_subquery()
    )
    payouts = figure(func.sum(Payout.amount), paid, Payout.decided_at < start_time)
    commissions = figure(func.sum(Commission.amount), true(), Commission.created_at < start_time)
    return {
        "users": figure(func.count(User.id), true(), joined_earlier),
        "earnings": figure(func.sum(PackageOrder.price), approved, approval_day < start),
        "referrals": figure(func.count(User.id), referred, joined_earlier),
        "payouts": {key: payouts[key] + commissions[key] for key in payouts},  # all money out
        "days": [
            {"day": day, "amount": by_day.get(day, ZERO)}
            for day in (start + timedelta(days=i) for i in range(days))
        ],
        "packages": [
            {"package": name, "members": members.get(name, 0)} for name in packages.PRICES],
        "referrers": db.execute(
            select(User.id, User.full_name, User.referral_code, teams.c.referrals,
                   earned.label("earnings"))
            .join(teams, teams.c.id == User.id)
            .order_by(teams.c.referrals.desc(), User.id).limit(5)).all(),
    }


class TransactionOut(Out):
    kind: Literal["package", "payout", "commission"]
    day: date
    full_name: str
    referral_code: str
    package: str
    amount: Decimal
    level: int | None = None  # for commission, with the member whose payout it came from
    source: str | None = None


@router.get("/transactions", response_model=list[TransactionOut])
def transactions(db: Session = Depends(get_db)):
    """The latest 200 approved packages, payouts and commissions, newest first."""
    paid_day = func.date(in_india(Payout.decided_at))
    bought = db.execute(
        select(literal("package").label("kind"), approval_day.label("day"), User.full_name,
               User.referral_code, PackageOrder.package, PackageOrder.price.label("amount"))
        .join(User, PackageOrder.user_id == User.id).where(approved)
        .order_by(approval_day.desc(), PackageOrder.id.desc()).limit(200)).all()
    sent = db.execute(
        select(literal("payout").label("kind"), paid_day.label("day"), User.full_name,
               User.referral_code, Payout.package, Payout.amount)
        .join(User, Payout.user_id == User.id).where(paid)
        .order_by(Payout.decided_at.desc(), Payout.id.desc()).limit(200)).all()
    source = aliased(User)
    shared = db.execute(
        select(literal("commission").label("kind"),
               func.date(in_india(Commission.created_at)).label("day"), User.full_name,
               User.referral_code, Payout.package, Commission.amount, Commission.level,
               source.full_name.label("source"))
        .join(User, Commission.user_id == User.id).join(Payout, Commission.payout_id == Payout.id)
        .join(source, Payout.user_id == source.id)
        .order_by(Commission.id.desc()).limit(200)).all()
    return sorted([*bought, *sent, *shared], key=lambda row: row.day, reverse=True)[:200]


class MonthOut(BaseModel):
    month: str  # such as 2027-01
    users: int
    packages: int
    package_value: Decimal
    payouts: Decimal
    commissions: Decimal


@router.get("/reports", response_model=list[MonthOut])
def reports(db: Session = Depends(get_db)):
    """Totals for each month that had any activity, newest first."""
    months: dict[str, dict] = {}

    def add(when, condition, **values):
        month = func.to_char(when, "YYYY-MM")
        rows = db.execute(
            select(month.label("month"), *(v.label(k) for k, v in values.items()))
            .where(condition).group_by(month))
        for row in rows.mappings():
            blank = {"users": 0, "packages": 0, "package_value": ZERO,
                     "payouts": ZERO, "commissions": ZERO}
            months.setdefault(row["month"], blank).update(row)

    add(in_india(User.created_at), true(), users=func.count(User.id))
    add(approval_day, approved, packages=func.count(PackageOrder.id),
        package_value=func.sum(PackageOrder.price))
    add(in_india(Payout.decided_at), paid, payouts=func.sum(Payout.amount))
    add(in_india(Commission.created_at), true(), commissions=func.sum(Commission.amount))
    return [months[key] for key in sorted(months, reverse=True)]


class TreeMember(Out):
    id: int
    parent_id: int  # 0 when they joined with the company code
    full_name: str
    referral_code: str
    level: int
    created_at: datetime


class TreeOut(BaseModel):
    total: int
    members: list[TreeMember]  # the first MAX_MEMBERS, nearest levels first


@router.get("/tree", response_model=TreeOut)
def tree(db: Session = Depends(get_db)):
    """Everyone, under the company."""
    columns = (User.id, func.coalesce(User.referred_by_id, 0).label("parent_id"),
               User.full_name, User.referral_code, User.created_at)
    everyone = (
        select(*columns, literal(1).label("level"))
        .where(User.referred_by_id.is_(None)).cte("everyone", recursive=True)
    )
    everyone = everyone.union_all(
        select(*columns, everyone.c.level + 1)
        .join(everyone, User.referred_by_id == everyone.c.id)
        .where(everyone.c.level < MAX_LEVEL)
    )
    return {
        "total": db.scalar(select(func.count(User.id))),
        "members": db.execute(
            select(everyone).order_by(everyone.c.level, everyone.c.id).limit(MAX_MEMBERS)).all(),
    }


class EventOut(BaseModel):
    kind: Literal["user", "package", "message"]
    text: str
    at: datetime


@router.get("/notifications", response_model=list[EventOut])
def notifications(db: Session = Depends(get_db)):
    """The latest 50 sign-ups, package requests and messages."""
    joined = db.execute(
        select(User.full_name, User.created_at).order_by(User.id.desc()).limit(50))
    requested = db.execute(
        select(User.full_name, PackageOrder.package, PackageOrder.requested_at)
        .join(User, PackageOrder.user_id == User.id)
        .order_by(PackageOrder.requested_at.desc()).limit(50))
    written = db.execute(
        select(ContactMessage.name, ContactMessage.created_at)
        .order_by(ContactMessage.id.desc()).limit(50))
    events = [
        *({"kind": "user", "text": f"{name} joined.", "at": at} for name, at in joined),
        *({"kind": "package", "text": f"{name} requested the {package} package.", "at": at}
          for name, package, at in requested),
        *({"kind": "message", "text": f"{name} sent a message.", "at": at}
          for name, at in written),
    ]
    return sorted(events, key=lambda event: event["at"], reverse=True)[:50]
