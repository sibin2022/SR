"""Package requests, daily payouts and referral commission on approved payouts.

An admin approves every package and every payout. Approving a payout also adds the commission
for the people above that member.

Each active package gets a pending payout at midnight, India time. Payments happen outside this
site, which only records what was requested and approved.
"""
import asyncio
import logging
from datetime import date, datetime, timedelta, timezone
from collections import defaultdict
from decimal import ROUND_HALF_UP, Decimal
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import func, select, text
from sqlalchemy.orm import Session

from .account import notify
from .admin import require_admin
from .database import SessionLocal, get_db
from .models import BankAccount, Commission, PackageOrder, Payout, User
from .schemas import Out
from .security import current_user

PRICES = {
    "Basic": Decimal(5_000), "Silver": Decimal(10_000),
    "Gold": Decimal(25_000), "Platinum": Decimal(50_000),
}
DAILY_RATE = Decimal("0.5")  # percent of the package price
# Percent of an approved payout for the people above the member, nearest first.
REFERRAL_RATES = (Decimal(4), Decimal(3), Decimal(2), Decimal(1))
INDIA = timezone(timedelta(hours=5, minutes=30))

log = logging.getLogger("uvicorn.error")

router = APIRouter(prefix="/api/account", tags=["packages"])
admin_router = APIRouter(
    prefix="/api/admin", tags=["admin packages"], dependencies=[Depends(require_admin)])


def today() -> date:
    return datetime.now(INDIA).date()


def daily_amount(price: Decimal) -> Decimal:
    return (price * DAILY_RATE / 100).quantize(Decimal("0.01"))


def order_with(db: Session, user_id: int, status: str) -> PackageOrder | None:
    return db.scalar(select(PackageOrder).where(
        PackageOrder.user_id == user_id, PackageOrder.status == status))


def lock_user(db: Session, user_id: int) -> None:
    """Makes changes to one member's packages wait for each other."""
    db.execute(select(User.id).where(User.id == user_id).with_for_update())


# Referral commission

def uplines(db: Session, user_ids: set[int]) -> dict[int, list[int]]:
    """For each member, the people above them, nearest first, up to the last paid level."""
    parent, todo = {}, set(user_ids)
    for _ in REFERRAL_RATES:
        parent |= dict(db.execute(
            select(User.id, User.referred_by_id).where(User.id.in_(todo))).all())
        todo = {parent[i] for i in todo} - parent.keys() - {None}
    result = {}
    for user_id in user_ids:
        chain, above = [], parent[user_id]
        while above and len(chain) < len(REFERRAL_RATES):
            chain.append(above)
            above = parent.get(above)
        result[user_id] = chain
    return result


def commissions_on(db: Session, rows: list[Payout]) -> list[Commission]:
    """What approving these payouts adds. Nothing is saved here."""
    above = uplines(db, {p.user_id for p in rows})
    return [
        Commission(user_id=earner, payout_id=p.id, level=level, rate=rate,
                   amount=(p.amount * rate / 100).quantize(Decimal("0.01"), ROUND_HALF_UP))
        for p in rows
        for level, (earner, rate) in enumerate(zip(above[p.user_id], REFERRAL_RATES), 1)
    ]


# Listing each day's payouts

LIST_PAYOUTS = text("""
    INSERT INTO payouts (user_id, order_id, day, package, price, rate, amount, status)
    SELECT o.user_id, o.id, d::date, o.package, o.price, :rate,
           round(o.price * :rate / 100, 2), 'pending'
    FROM package_orders o
    CROSS JOIN LATERAL generate_series(
        o.active_from::timestamp, least(o.active_until, :today)::timestamp, interval '1 day') d
    WHERE o.active_from IS NOT NULL
    ON CONFLICT (order_id, day) DO NOTHING
""")


def list_payouts() -> int:
    """Adds a pending payout for every day up to today that is not listed yet.

    Safe to run at any time. It also catches up on days when the server was off.
    """
    with SessionLocal() as db:
        added = db.execute(LIST_PAYOUTS, {"rate": DAILY_RATE, "today": today()}).rowcount
        db.commit()
    return added


async def list_payouts_daily() -> None:
    """Runs while the server is up: at the start, and again at each midnight in India."""
    while True:
        try:
            added = await asyncio.to_thread(list_payouts)
            if added:
                log.info("Listed %s new payouts for approval", added)
        except Exception:
            log.exception("Could not list today's payouts. Trying again soon.")
        now = datetime.now(INDIA)
        midnight = datetime.combine(now.date() + timedelta(days=1), datetime.min.time(), INDIA)
        # Wakes at least every 10 minutes, in case the computer was asleep at midnight.
        await asyncio.sleep(min((midnight - now).total_seconds() + 1, 600))


# Member pages

class PackageIn(BaseModel):
    package: Literal["Basic", "Silver", "Gold", "Platinum"]


@router.put("/package", status_code=204)
def request_package(
    data: PackageIn, user: User = Depends(current_user), db: Session = Depends(get_db)
):
    """Asks for a package. A current package keeps running until the new one is approved."""
    lock_user(db, user.id)
    active = order_with(db, user.id, "active")
    pending = order_with(db, user.id, "pending")
    if active and active.package == data.package:
        if pending:  # they changed their mind and are keeping what they have
            db.delete(pending)
            db.commit()
        return
    if pending and pending.package == data.package:
        return
    if pending is None:
        pending = PackageOrder(user_id=user.id, status="pending")
        db.add(pending)
    pending.package = data.package
    pending.price = PRICES[data.package]
    pending.requested_at = datetime.now(timezone.utc)
    notify(db, user.id, f"You requested the {data.package} package. It is waiting for approval.")
    db.commit()


class PayoutOut(Out):
    id: int
    day: date
    package: str
    price: Decimal
    rate: Decimal
    amount: Decimal
    status: str
    decided_at: datetime | None


class MyPayoutsOut(BaseModel):
    daily_amount: Decimal | None  # empty without an active package
    first_day: date | None
    earned: Decimal  # approved payouts only
    pending: Decimal
    rows: list[PayoutOut]


@router.get("/payouts", response_model=MyPayoutsOut)
def my_payouts(user: User = Depends(current_user), db: Session = Depends(get_db)):
    active = order_with(db, user.id, "active")
    total = select(func.coalesce(func.sum(Payout.amount), Decimal("0.00"))).where(Payout.user_id == user.id)
    return {
        "daily_amount": daily_amount(active.price) if active else None,
        "first_day": active.active_from if active else None,
        "earned": db.scalar(total.where(Payout.status == "approved")),
        "pending": db.scalar(total.where(Payout.status == "pending")),
        "rows": db.scalars(
            select(Payout).where(Payout.user_id == user.id)
            .order_by(Payout.day.desc(), Payout.id.desc()).limit(400)).all(),
    }


class LevelOut(BaseModel):
    level: int
    rate: Decimal
    amount: Decimal


class CommissionOut(Out):
    id: int
    day: date
    full_name: str  # the member whose payout it came from
    referral_code: str
    level: int
    rate: Decimal
    amount: Decimal


class ReferralEarningsOut(BaseModel):
    total: Decimal
    levels: list[LevelOut]
    rows: list[CommissionOut]  # the latest 200


@router.get("/referral-earnings", response_model=ReferralEarningsOut)
def referral_earnings(user: User = Depends(current_user), db: Session = Depends(get_db)):
    by_level = dict(db.execute(
        select(Commission.level, func.sum(Commission.amount))
        .where(Commission.user_id == user.id).group_by(Commission.level)).all())
    return {
        "total": sum(by_level.values(), Decimal("0.00")),
        "levels": [
            {"level": level, "rate": rate, "amount": by_level.get(level, Decimal("0.00"))}
            for level, rate in enumerate(REFERRAL_RATES, 1)
        ],
        "rows": db.execute(
            select(Commission.id, Payout.day, User.full_name, User.referral_code,
                   Commission.level, Commission.rate, Commission.amount)
            .join(Payout, Commission.payout_id == Payout.id).join(User, Payout.user_id == User.id)
            .where(Commission.user_id == user.id)
            .order_by(Payout.day.desc(), Commission.id.desc()).limit(200)).all(),
    }


# Admin: packages

class OrderOut(Out):
    id: int
    full_name: str
    email: str
    phone: str | None
    referral_code: str
    package: str
    price: Decimal
    status: str
    requested_at: datetime
    active_from: date | None
    current: str | None  # the package they have now, when this is a request to change it


@admin_router.get("/packages", response_model=list[OrderOut])
def package_orders(db: Session = Depends(get_db)):
    """Requests first, oldest at the top, then active packages."""
    rows = db.execute(
        select(PackageOrder, User).join(User, PackageOrder.user_id == User.id)
        .where(PackageOrder.status.in_(("pending", "active")))
        .order_by(PackageOrder.status.desc(), PackageOrder.requested_at, PackageOrder.id)
    ).all()
    active = {order.user_id: order.package for order, _ in rows if order.status == "active"}
    return [
        {
            "id": o.id, "full_name": u.full_name, "email": u.email, "phone": u.phone,
            "referral_code": u.referral_code, "package": o.package, "price": o.price,
            "status": o.status, "requested_at": o.requested_at, "active_from": o.active_from,
            "current": active.get(u.id) if o.status == "pending" else None,
        }
        for o, u in rows
    ]


@admin_router.post("/packages/{order_id}/{action}", status_code=204)
def decide(
    order_id: int, action: Literal["approve", "reject", "end"], db: Session = Depends(get_db)
):
    order = db.get(PackageOrder, order_id)
    if order is None:
        raise HTTPException(404, "This request no longer exists")
    lock_user(db, order.user_id)
    db.refresh(order)
    if order.status != ("active" if action == "end" else "pending"):
        raise HTTPException(409, "This package has already been changed. Refresh the page.")
    if action == "approve":
        old = order_with(db, order.user_id, "active")
        if old:  # its last payout day is today, and the new one starts tomorrow
            old.status, old.active_until = "ended", today()
            db.flush()
        order.status, order.active_from = "active", today() + timedelta(days=1)
        text = f"Your {order.package} package was approved and is now active."
    elif action == "reject":
        order.status = "rejected"
        text = f"Your {order.package} package request was not approved."
    else:
        order.status, order.active_until = "ended", today()
        text = f"Your {order.package} package has ended."
    notify(db, order.user_id, text)
    db.commit()


# Admin: daily payouts

class BankOut(Out):
    account_holder: str
    bank_name: str
    account_number: str
    ifsc: str


class CommissionDueOut(Out):
    full_name: str
    referral_code: str
    level: int
    rate: Decimal
    amount: Decimal
    bank: BankOut | None  # only while the payout is pending


class AdminPayoutOut(PayoutOut):
    full_name: str
    referral_code: str
    bank: BankOut | None  # only while the payout is pending
    commissions: list[CommissionDueOut]  # added when approved, or what approving would add


@admin_router.get("/payouts", response_model=list[AdminPayoutOut])
def payouts(db: Session = Depends(get_db)):
    """Everything pending, oldest first, then the 200 decided most recently."""
    query = (
        select(Payout, User, BankAccount).join(User, Payout.user_id == User.id)
        .outerjoin(BankAccount, BankAccount.user_id == User.id)
    )
    pending = db.execute(
        query.where(Payout.status == "pending").order_by(Payout.day, Payout.id)).all()
    decided = db.execute(
        query.where(Payout.status != "pending")
        .order_by(Payout.decided_at.desc(), Payout.day.desc(), Payout.id.desc()).limit(200)).all()
    added = db.scalars(select(Commission).where(
        Commission.payout_id.in_([p.id for p, _, _ in decided]))).all()
    due = commissions_on(db, [p for p, _, _ in pending])
    people = {u.id: (u, bank) for u, bank in db.execute(
        select(User, BankAccount).outerjoin(BankAccount, BankAccount.user_id == User.id)
        .where(User.id.in_({c.user_id for c in [*added, *due]})))}
    commissions = defaultdict(list)
    for c in [*due, *sorted(added, key=lambda c: c.level)]:
        u, bank = people[c.user_id]
        commissions[c.payout_id].append({
            "full_name": u.full_name, "referral_code": u.referral_code, "level": c.level,
            "rate": c.rate, "amount": c.amount, "bank": bank if c.id is None else None,
        })
    return [
        PayoutOut.model_validate(p).model_dump() | {
            "full_name": u.full_name, "referral_code": u.referral_code,
            "bank": bank if p.status == "pending" else None,
            "commissions": commissions[p.id],
        }
        for p, u, bank in [*pending, *decided]
    ]


class PayoutIdsIn(BaseModel):
    ids: list[int] = Field(min_length=1, max_length=5000)


class ApprovePayoutsIn(PayoutIdsIn):
    # The admin confirms this each time. Without verified profit, nothing is due.
    profit_verified: Literal[True]


def decide_payouts(db: Session, ids: list[int], status: str, result: str) -> None:
    rows = db.scalars(
        select(Payout).where(Payout.id.in_(ids), Payout.status == "pending")
        .order_by(Payout.day, Payout.id).with_for_update()
    ).all()
    if not rows:
        raise HTTPException(409, "These payouts have already been decided. Refresh the page.")
    for payout in rows:
        payout.status, payout.decided_at = status, datetime.now(timezone.utc)
        notify(db, payout.user_id,
               f"Your payout of ₹{payout.amount:,} for {payout.day:%d %b %Y} was {result}.")
    if status == "approved":
        earned = defaultdict(Decimal)
        for commission in commissions_on(db, rows):
            db.add(commission)
            earned[commission.user_id] += commission.amount
        for user_id, amount in earned.items():
            notify(db, user_id, f"You earned ₹{amount:,} referral commission from your team's payouts.")
    db.commit()


@admin_router.post("/payouts/approve", status_code=204)
def approve_payouts(data: ApprovePayoutsIn, db: Session = Depends(get_db)):
    """Records payments the admin has made outside this site, and adds referral commission."""
    decide_payouts(db, data.ids, "approved", "approved")


@admin_router.post("/payouts/reject", status_code=204)
def reject_payouts(data: PayoutIdsIn, db: Session = Depends(get_db)):
    """For days with nothing to pay, such as a day without a verified profit."""
    decide_payouts(db, data.ids, "rejected", "not approved")
