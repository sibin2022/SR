"""Create the database, tables and sample plans. Safe to run again.

Run from the backend folder: python -m app.init_db
"""
from decimal import Decimal

import psycopg
from psycopg import sql
from sqlalchemy import select

from . import models
from .config import settings
from .database import Base, SessionLocal, engine

# Sample figures only: name, percent per day, days, minimum, maximum
PLANS = [
    ("Starter", "0.02", 30, 100, 5_000),
    ("Steady", "0.03", 60, 1_000, 25_000),
    ("Long term", "0.04", 90, 5_000, 100_000),
]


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
