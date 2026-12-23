"""Uses a separate database, so your real data is never touched."""
import os
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from decimal import Decimal
from uuid import uuid4

os.environ["DB_NAME"] = "investment_demo_test"
os.environ["ROI_DAY_SECONDS"] = "86400"
os.environ["COOKIE_SECURE"] = "false"

import pytest
from fastapi.testclient import TestClient

from app.database import SessionLocal
from app.init_db import init_db
from app.main import app
from app.models import Investment

PASSWORD = "correct-horse-1"


@pytest.fixture(scope="session", autouse=True)
def database():
    init_db()


@pytest.fixture
def client():
    c = TestClient(app)
    c.email = f"{uuid4().hex}@example.com"
    r = c.post("/api/auth/register", json={
        "full_name": "Test User", "email": c.email, "password": PASSWORD})
    assert r.status_code == 201
    return c


def invest(client, amount=1000):
    assert client.post("/api/demo-deposit", json={"amount": 2000}).status_code == 204
    plan = client.get("/api/plans").json()[0]
    r = client.post("/api/investments", json={"plan_id": plan["id"], "amount": amount})
    assert r.status_code == 201, r.text
    return r.json()


def go_back(investment_id, days):
    with SessionLocal() as db:
        db.get(Investment, investment_id).started_at -= timedelta(days=days)
        db.commit()


def money(client, key="balance"):
    return Decimal(client.get("/api/dashboard").json()[key])


def test_login_logout(client):
    assert client.post("/api/auth/logout").status_code == 204
    assert client.get("/api/dashboard").status_code == 401
    creds = {"email": client.email.upper(), "password": "wrong-password"}
    assert client.post("/api/auth/login", json=creds).status_code == 401
    creds["password"] = PASSWORD
    assert client.post("/api/auth/login", json=creds).status_code == 200
    assert client.get("/api/auth/me").json()["email"] == client.email


def test_register_validation(client):
    body = {"full_name": "Copy", "email": client.email.upper(), "password": PASSWORD}
    assert client.post("/api/auth/register", json=body).status_code == 409
    body |= {"email": f"{uuid4().hex}@example.com", "password": "short"}
    assert client.post("/api/auth/register", json=body).status_code == 422
    body["password"] = "x" * 73
    assert client.post("/api/auth/register", json=body).status_code == 422


def test_forged_session_rejected():
    c = TestClient(app, cookies={"session": "not-a-token"})
    assert c.get("/api/dashboard").status_code == 401


def test_income_paid_once_per_day(client):
    inv = invest(client)
    assert inv["daily_income"] == "0.20"
    assert money(client) == 1000
    go_back(inv["id"], 3)
    assert money(client) == Decimal("1000.60")
    assert money(client) == Decimal("1000.60")
    assert money(client, "total_income") == Decimal("0.60")


def test_maturity_returns_capital_and_stops(client):
    inv = invest(client)
    go_back(inv["id"], 45)
    assert money(client) == Decimal("2006.00")
    d = client.get("/api/dashboard").json()
    assert d["investments"][0]["status"] == "completed"
    assert d["investments"][0]["days_paid"] == 30
    assert Decimal(d["invested"]) == 0


def test_invest_limits(client):
    plan = client.get("/api/plans").json()[0]
    for amount in (50, 6000, 500, -5, 100.001):  # low, high, no balance, invalid
        r = client.post("/api/investments", json={"plan_id": plan["id"], "amount": amount})
        assert r.status_code in (400, 422)
    r = client.post("/api/investments", json={"plan_id": 999999, "amount": 500})
    assert r.status_code == 404


def test_parallel_requests_cannot_overspend_or_double_pay(client):
    inv = invest(client)  # leaves 1000
    go_back(inv["id"], 1)
    plan_id = inv["plan"]["id"]

    def send(i):
        if i % 2:
            return client.get("/api/dashboard").status_code
        return client.post(
            "/api/investments", json={"plan_id": plan_id, "amount": 1000}).status_code

    with ThreadPoolExecutor(8) as pool:
        codes = list(pool.map(send, range(8)))
    assert codes.count(201) == 1
    assert money(client) == Decimal("0.20")


def test_users_only_see_their_own_data(client):
    invest(client)
    other = TestClient(app)
    other.post("/api/auth/register", json={
        "full_name": "Other", "email": f"{uuid4().hex}@example.com", "password": PASSWORD})
    d = other.get("/api/dashboard").json()
    assert d["investments"] == [] and d["transactions"] == []


def test_contact_form():
    c = TestClient(app)
    body = {"name": "Visitor", "email": "visitor@example.com", "message": "How do plans work?"}
    assert c.post("/api/contact", json=body).status_code == 204
    assert c.post("/api/contact", json=body | {"message": "   short   "}).status_code == 422
