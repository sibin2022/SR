from datetime import datetime
from decimal import Decimal

from sqlalchemy import (
    CheckConstraint, DateTime, ForeignKey, Numeric, String, UniqueConstraint, func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base

Money = Numeric(18, 2)


class User(Base):
    __tablename__ = "users"
    __table_args__ = (CheckConstraint("balance >= 0", name="balance_not_negative"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    full_name: Mapped[str] = mapped_column(String(100))
    email: Mapped[str] = mapped_column(String(320), unique=True)
    password_hash: Mapped[str] = mapped_column(String(60))
    # International format, such as +919876543210. Empty for accounts made before it was asked for.
    phone: Mapped[str | None] = mapped_column(String(16))
    balance: Mapped[Decimal] = mapped_column(Money, default=Decimal("0"))
    referral_code: Mapped[str] = mapped_column(String(8), unique=True)
    # The membership package they chose. Nothing is charged for it.
    package: Mapped[str | None] = mapped_column(String(20))
    # Empty when the user joined with the company code.
    referred_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), index=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )


class BankAccount(Base):
    """Where a member would like to be paid. No payments are made yet."""

    __tablename__ = "bank_accounts"

    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), primary_key=True)
    account_holder: Mapped[str] = mapped_column(String(100))
    bank_name: Mapped[str] = mapped_column(String(100))
    account_number: Mapped[str] = mapped_column(String(18))
    ifsc: Mapped[str] = mapped_column(String(11))

    @property
    def last_digits(self) -> str:
        return self.account_number[-4:]


class Notification(Base):
    __tablename__ = "notifications"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    text: Mapped[str] = mapped_column(String(200))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    read_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Plan(Base):
    __tablename__ = "plans"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(50), unique=True)
    daily_rate: Mapped[Decimal] = mapped_column(Numeric(7, 4))  # percent per day
    duration_days: Mapped[int]
    min_amount: Mapped[Decimal] = mapped_column(Money)
    max_amount: Mapped[Decimal] = mapped_column(Money)
    active: Mapped[bool] = mapped_column(default=True)


class Investment(Base):
    """Plan terms are copied here so later plan edits don't change it."""

    __tablename__ = "investments"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    plan_id: Mapped[int] = mapped_column(ForeignKey("plans.id"))
    amount: Mapped[Decimal] = mapped_column(Money)
    daily_rate: Mapped[Decimal] = mapped_column(Numeric(7, 4))
    daily_income: Mapped[Decimal] = mapped_column(Money)
    duration_days: Mapped[int]
    days_paid: Mapped[int] = mapped_column(default=0)
    status: Mapped[str] = mapped_column(String(10), default="active")
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    plan: Mapped[Plan] = relationship(lazy="joined")


class Transaction(Base):
    """Every balance change. The unique rule stops a day being paid twice."""

    __tablename__ = "transactions"
    __table_args__ = (UniqueConstraint("investment_id", "kind", "day_number"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    investment_id: Mapped[int | None] = mapped_column(ForeignKey("investments.id"))
    kind: Mapped[str] = mapped_column(String(20))  # deposit, investment, income, capital
    day_number: Mapped[int | None]
    amount: Mapped[Decimal] = mapped_column(Money)  # negative when money leaves
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class ContactMessage(Base):
    __tablename__ = "contact_messages"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100))
    email: Mapped[str] = mapped_column(String(320))
    message: Mapped[str] = mapped_column(String(2000))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
