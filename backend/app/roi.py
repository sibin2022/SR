from datetime import datetime, timedelta, timezone
from decimal import ROUND_HALF_UP, Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from .config import settings
from .models import Investment, Transaction, User


def daily_income(amount: Decimal, daily_rate: Decimal) -> Decimal:
    return (amount * daily_rate / 100).quantize(Decimal("0.01"), ROUND_HALF_UP)


def lock_user(db: Session, user_id: int) -> User:
    """Lock the user's row so balance changes happen one at a time."""
    return db.scalars(
        select(User)
        .where(User.id == user_id)
        .with_for_update()
        .execution_options(populate_existing=True)
    ).one()


def credit_income(db: Session, user: User) -> None:
    """Pay every completed, unpaid day. Call with the user row locked.

    Missed days are caught up, so no background job is needed. Capital goes
    back to the balance with the final day's income.
    """
    now = datetime.now(timezone.utc)
    active = db.scalars(
        select(Investment)
        .where(Investment.user_id == user.id, Investment.status == "active")
        .execution_options(populate_existing=True)
    ).all()

    for inv in active:
        elapsed = int((now - inv.started_at).total_seconds() // settings.roi_day_seconds)
        due = min(elapsed, inv.duration_days)
        for day in range(inv.days_paid + 1, due + 1):
            paid_at = inv.started_at + timedelta(seconds=settings.roi_day_seconds * day)
            db.add(Transaction(
                user_id=user.id, investment_id=inv.id, kind="income",
                day_number=day, amount=inv.daily_income, created_at=paid_at,
            ))
            user.balance += inv.daily_income
            inv.days_paid = day
            if day == inv.duration_days:
                db.add(Transaction(
                    user_id=user.id, investment_id=inv.id, kind="capital",
                    day_number=day, amount=inv.amount, created_at=paid_at,
                ))
                user.balance += inv.amount
                inv.status = "completed"
    db.flush()
