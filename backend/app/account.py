"""Pages in the member menu: profile, package, bank details, team and notifications."""
from datetime import datetime, timezone
from typing import Annotated, Literal

from fastapi import APIRouter, Depends
from pydantic import BaseModel, StringConstraints
from sqlalchemy import func, literal, select, update
from sqlalchemy.orm import Session

from .database import get_db
from .models import BankAccount, Notification, User
from .schemas import Out, UserOut
from .security import current_user

MAX_LEVEL = 10
MAX_MEMBERS = 500

router = APIRouter(prefix="/api/account", tags=["account"])


def notify(db: Session, user_id: int, text: str) -> None:
    db.add(Notification(user_id=user_id, text=text))


class BankOut(Out):
    account_holder: str
    bank_name: str
    last_digits: str  # the full account number is never sent back
    ifsc: str


class AccountOut(UserOut):
    phone: str | None
    referral_code: str
    referred_by: str | None  # the referrer's code
    referrals: int
    package: str | None
    bank: BankOut | None
    unread: int


@router.get("", response_model=AccountOut)
def account(user: User = Depends(current_user), db: Session = Depends(get_db)):
    return {
        "id": user.id,
        "full_name": user.full_name,
        "email": user.email,
        "phone": user.phone,
        "referral_code": user.referral_code,
        "referred_by": db.scalar(select(User.referral_code).where(User.id == user.referred_by_id)),
        "referrals": db.scalar(select(func.count(User.id)).where(User.referred_by_id == user.id)),
        "package": user.package,
        "bank": db.get(BankAccount, user.id),
        "unread": db.scalar(
            select(func.count(Notification.id))
            .where(Notification.user_id == user.id, Notification.read_at.is_(None))),
    }


class PackageIn(BaseModel):
    package: Literal["Basic", "Silver", "Gold", "Platinum"]


@router.put("/package", status_code=204)
def choose_package(
    data: PackageIn, user: User = Depends(current_user), db: Session = Depends(get_db)
):
    """Saves the choice only. Packages are not on sale, so nothing is charged."""
    if user.package != data.package:
        user.package = data.package
        notify(db, user.id, f"You chose the {data.package} package. Nothing has been charged.")
        db.commit()


Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=100)]


class BankIn(BaseModel):
    account_holder: Name
    bank_name: Name
    account_number: Annotated[
        str, StringConstraints(strip_whitespace=True, pattern=r"^[0-9]{9,18}$")]
    ifsc: Annotated[
        str, StringConstraints(
            strip_whitespace=True, to_upper=True, pattern=r"^[A-Za-z]{4}0[A-Za-z0-9]{6}$")]


@router.put("/bank", status_code=204)
def save_bank(data: BankIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    db.merge(BankAccount(user_id=user.id, **data.model_dump()))
    notify(db, user.id, "Your bank details were saved.")
    db.commit()


class MemberOut(Out):
    id: int
    parent_id: int
    full_name: str
    referral_code: str
    level: int
    created_at: datetime


class TeamOut(BaseModel):
    levels: list[int]  # number of people at level 1, 2, 3...
    members: list[MemberOut]  # the first MAX_MEMBERS, nearest levels first


@router.get("/team", response_model=TeamOut)
def team(user: User = Depends(current_user), db: Session = Depends(get_db)):
    """Everyone who joined through this user, directly or through others."""
    columns = (
        User.id, User.referred_by_id.label("parent_id"), User.full_name, User.referral_code,
        User.created_at,
    )
    tree = (
        select(*columns, literal(1).label("level"))
        .where(User.referred_by_id == user.id).cte("team", recursive=True)
    )
    tree = tree.union_all(
        select(*columns, tree.c.level + 1)
        .join(tree, User.referred_by_id == tree.c.id).where(tree.c.level < MAX_LEVEL)
    )
    return {
        "levels": db.scalars(
            select(func.count()).select_from(tree).group_by(tree.c.level).order_by(tree.c.level)
        ).all(),
        "members": db.execute(
            select(tree).order_by(tree.c.level, tree.c.id).limit(MAX_MEMBERS)).all(),
    }


class NotificationOut(Out):
    id: int
    text: str
    created_at: datetime
    read_at: datetime | None


@router.get("/notifications", response_model=list[NotificationOut])
def notifications(user: User = Depends(current_user), db: Session = Depends(get_db)):
    return db.scalars(
        select(Notification).where(Notification.user_id == user.id)
        .order_by(Notification.id.desc()).limit(100)
    ).all()


@router.post("/notifications/read", status_code=204)
def mark_read(user: User = Depends(current_user), db: Session = Depends(get_db)):
    db.execute(
        update(Notification)
        .where(Notification.user_id == user.id, Notification.read_at.is_(None))
        .values(read_at=datetime.now(timezone.utc))
    )
    db.commit()
