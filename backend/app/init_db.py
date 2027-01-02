"""Create the database, tables and sample plans. Safe to run again.

Run from the backend folder: python -m app.init_db
"""
from decimal import Decimal

import psycopg
from psycopg import sql
from sqlalchemy import select, text

from . import models
from .config import settings
from .database import Base, SessionLocal, engine
from .packages import PRICES
from .referrals import new_code

# Sample figures only: name, percent per day, days, minimum, maximum
PLANS = [
    ("Starter", "0.02", 30, 100, 5_000),
    ("Steady", "0.03", 60, 1_000, 25_000),
    ("Long term", "0.04", 90, 5_000, 100_000),
]


# Adds what older copies of the users table are missing. Existing rows are kept.
ADD_COLUMNS = """
ALTER TABLE users
    ADD COLUMN IF NOT EXISTS phone VARCHAR(16),
    ADD COLUMN IF NOT EXISTS referral_code VARCHAR(8),
    ADD COLUMN IF NOT EXISTS referred_by_id INTEGER REFERENCES users (id);
CREATE INDEX IF NOT EXISTS ix_users_referred_by_id ON users (referred_by_id);
CREATE UNIQUE INDEX IF NOT EXISTS users_referral_code_key ON users (referral_code);
"""


def update_users(db) -> None:
    db.execute(text(ADD_COLUMNS))
    for user_id in db.scalars(text("SELECT id FROM users WHERE referral_code IS NULL")).all():
        db.execute(
            text("UPDATE users SET referral_code = :code WHERE id = :id"),
            {"code": new_code(db), "id": user_id},
        )
    db.execute(text("ALTER TABLE users ALTER COLUMN referral_code SET NOT NULL"))
    db.commit()


def move_package_choices(db) -> None:
    """Older copies kept a choice nobody approved on the user. Turn each into a request."""
    if not db.scalar(text(
        "SELECT 1 FROM information_schema.columns WHERE table_schema = current_schema() "
        "AND table_name = 'users' AND column_name = 'package'"
    )):
        return
    for name, price in PRICES.items():
        db.execute(
            text("""
                INSERT INTO package_orders (user_id, package, price, status)
                SELECT id, package, :price, 'pending' FROM users
                WHERE package = :name
                AND NOT EXISTS (SELECT 1 FROM package_orders o WHERE o.user_id = users.id)
            """),
            {"name": name, "price": price},
        )
    db.commit()


def init_db() -> None:
    with psycopg.connect(
        host=settings.db_host, port=settings.db_port, user=settings.db_user,
        password=settings.db_password, dbname="postgres", autocommit=True,
    ) as conn:
        exists = conn.execute(
            "SELECT 1 FROM pg_database WHERE datname = %s", (settings.db_name,)
        ).fetchone()
        if not exists:
            conn.execute(sql.SQL("CREATE DATABASE {}").format(sql.Identifier(settings.db_name)))

    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        update_users(db)
        move_package_choices(db)
        if db.scalar(select(models.Plan.id).limit(1)) is None:
            db.add_all(
                models.Plan(
                    name=name, daily_rate=Decimal(rate), duration_days=days,
                    min_amount=low, max_amount=high,
                )
                for name, rate, days, low, high in PLANS
            )
            db.commit()


if __name__ == "__main__":
    init_db()
    print(f"Database '{settings.db_name}' is ready.")
