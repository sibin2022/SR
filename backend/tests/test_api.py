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
from sqlalchemy import text

from app.captcha import check_captcha, new_captcha
from app.database import SessionLocal, engine
from app.init_db import init_db
from app.main import app
from app.models import Investment
from app.referrals import company_code

PASSWORD = "correct-horse-1"


def register(c, **changes):
    token, code = new_captcha()
    return c.post("/api/auth/register", json={
        "full_name": "Test User", "email": f"{uuid4().hex}@example.com", "password": PASSWORD,
        "phone": "98765 43210", "reference_code": company_code(),
        "captcha_token": token, "captcha_code": code} | changes)


def profile(c):
    return c.get("/api/account").json()


@pytest.fixture(scope="session", autouse=True)
def database():
    init_db()


@pytest.fixture
def client():
    c = TestClient(app)
    c.email = f"{uuid4().hex}@example.com"
    r = register(c, email=c.email)
    assert r.status_code == 201, r.text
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
    assert register(client, email=client.email.upper()).status_code == 409
    assert register(client, password="short").status_code == 422
    assert register(client, password="x" * 73).status_code == 422


def test_phone_number():
    def saved(**changes):
        c = TestClient(app)
        r = register(c, **changes)
        assert r.status_code == 201, r.text
        return profile(c)["phone"]

    assert saved() == "+919876543210"
    assert saved(phone="+91 98765-43210") == "+919876543210"
    assert saved(phone="09876543210") == "+919876543210"
    for phone in ("", "12345", "abcdefghij", "98765432101", "+442079460958"):
        r = register(TestClient(app), phone=phone)
        assert r.status_code == 422
        assert "valid Indian phone number" in r.json()["detail"][0]["msg"]


def test_referral_code_links_users(client):
    sponsor = profile(client)
    assert len(sponsor["referral_code"]) == 8 and sponsor["referrals"] == 0
    assert sponsor["referred_by"] is None
    friend = TestClient(app)
    code = sponsor["referral_code"].lower()
    assert friend.get(f"/api/auth/referral/{code}").status_code == 204
    assert register(friend, reference_code=code).status_code == 201
    assert profile(friend)["referred_by"] == sponsor["referral_code"]
    assert profile(friend)["referral_code"] != sponsor["referral_code"]
    assert profile(client)["referrals"] == 1


def test_registration_needs_a_valid_reference_code():
    c = TestClient(app)
    assert c.get("/api/auth/referral/WRONG").status_code == 404
    for code in ("", "WRONG"):
        assert register(c, reference_code=code).status_code == 404
    assert c.get("/api/auth/me").status_code == 401


def test_captcha():
    c = TestClient(app)
    shown = c.get("/api/auth/captcha").json()
    assert set(shown) == {"token", "image"} and shown["image"].startswith("data:image/png")
    token, code = new_captcha()
    wrong = "111111" if code != "111111" else "222222"
    assert register(c, captcha_token=token, captcha_code=wrong).status_code == 400
    assert not check_captcha(token, code)  # a wrong try uses it up
    token, code = new_captcha()
    assert check_captcha(token, code) and not check_captcha(token, code)
    assert register(c, captcha_token="nonsense").status_code == 400
    assert register(c).status_code == 201
    assert not check_captcha(c.cookies["session"], "")  # a login token is not a captcha


def test_old_users_table_is_updated(client):
    with engine.begin() as conn:
        conn.execute(text(
            "ALTER TABLE users DROP COLUMN phone, DROP COLUMN package, "
            "DROP COLUMN referral_code, DROP COLUMN referred_by_id"))
    init_db()
    user = profile(client)
    assert user["email"] == client.email
    assert len(user["referral_code"]) == 8
    init_db()
    assert profile(client) == user
    with engine.connect() as conn:
        assert conn.scalar(text(
            "SELECT count(*) = count(DISTINCT referral_code) FROM users"))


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
    assert register(other).status_code == 201
    d = other.get("/api/dashboard").json()
    assert d["investments"] == [] and d["transactions"] == []


def test_contact_form():
    c = TestClient(app)
    body = {"name": "Visitor", "email": "visitor@example.com", "message": "How do plans work?"}
    assert c.post("/api/contact", json=body).status_code == 204
    assert c.post("/api/contact", json=body | {"message": "   short   "}).status_code == 422
