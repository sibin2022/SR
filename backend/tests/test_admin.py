from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

# Importing test_api first points the app at the separate test database.
from test_api import client, database, invest, profile  # noqa: F401

from app.config import settings
from app.main import app

LOGIN = {"username": "admin", "password": "admin"}
PRIVATE = ["overview", "users", "messages", "plans", "packages", "payouts",
           "dashboard", "transactions", "reports", "tree", "notifications"]


@pytest.fixture(autouse=True)
def local_admin(monkeypatch):
    monkeypatch.setattr(settings, "admin_username", "admin")
    monkeypatch.setattr(settings, "admin_password", "admin")
    monkeypatch.setattr(settings, "cookie_secure", False)


@pytest.fixture
def admin():
    c = TestClient(app)
    assert c.post("/api/admin/login", json=LOGIN).status_code == 204
    return c


def test_private_routes_need_admin(client):  # noqa: F811
    for c in (TestClient(app), client):  # a visitor and a normal user
        for path in PRIVATE:
            assert c.get(f"/api/admin/{path}").status_code == 401
        assert c.delete("/api/admin/messages/1").status_code == 401
        assert c.put("/api/admin/plans/1", json={}).status_code == 401
        assert c.post("/api/admin/packages/1/approve").status_code == 401
        assert c.post("/api/admin/payouts/approve", json={}).status_code == 401
        assert c.post("/api/admin/payouts/reject", json={}).status_code == 401
    # A user's own login token must not work as an admin token.
    c = TestClient(app, cookies={"admin_session": client.cookies["session"]})
    assert c.get("/api/admin/users").status_code == 401


def test_login_logout_and_password_change(admin, monkeypatch):
    bad = TestClient(app)
    assert bad.post("/api/admin/login", json=LOGIN | {"password": "x"}).status_code == 401
    assert bad.post("/api/admin/login", json=LOGIN | {"username": "x"}).status_code == 401
    assert admin.get("/api/admin/overview").status_code == 200
    monkeypatch.setattr(settings, "admin_password", "changed")
    assert admin.get("/api/admin/overview").status_code == 401
    monkeypatch.setattr(settings, "admin_password", "admin")
    admin.post("/api/admin/logout")
    assert admin.get("/api/admin/overview").status_code == 401


def test_hosted_site_refuses_weak_or_missing_password(monkeypatch):
    c = TestClient(app, base_url="https://testserver")
    monkeypatch.setattr(settings, "cookie_secure", True)
    assert c.post("/api/admin/login", json=LOGIN).status_code == 503
    strong = "a-much-longer-password"
    monkeypatch.setattr(settings, "admin_password", strong)
    assert c.post("/api/admin/login", json=LOGIN | {"password": strong}).status_code == 204
    assert c.get("/api/admin/overview").status_code == 200
    monkeypatch.setattr(settings, "admin_password", "")
    assert c.post("/api/admin/login", json=LOGIN | {"password": ""}).status_code == 503


def test_users_search(admin, client):  # noqa: F811
    invest(client)
    rows = admin.get("/api/admin/users", params={"q": client.email.upper()}).json()
    assert [r["email"] for r in rows] == [client.email]
    assert rows[0]["invested"] == "1000.00"
    assert "password_hash" not in rows[0]
    assert rows[0]["phone"] == "+919876543210"
    found = admin.get("/api/admin/users", params={"q": "98765 43210"}).json()
    assert client.email in [r["email"] for r in found]
    code = profile(client)["referral_code"]
    assert admin.get("/api/admin/users", params={"q": code}).json() == rows
    assert client.get(
        f"/api/auth/referral/{admin.get('/api/admin/overview').json()['company_code']}"
    ).status_code == 204
    assert admin.get("/api/admin/users", params={"q": "%"}).json() == []


def test_messages(admin):
    text = f"Question {uuid4().hex}"
    TestClient(app).post(
        "/api/contact", json={"name": "Visitor", "email": "v@example.com", "message": text})
    message = admin.get("/api/admin/messages").json()[0]
    assert message["message"] == text
    assert admin.delete(f"/api/admin/messages/{message['id']}").status_code == 204
    assert admin.delete(f"/api/admin/messages/{message['id']}").status_code == 404


def test_edit_plan(admin, client):  # noqa: F811
    investment = invest(client)
    original = admin.get("/api/admin/plans").json()[0]
    url = f"/api/admin/plans/{original['id']}"
    try:
        r = admin.put(url, json=original | {"daily_rate": "0.05", "active": False})
        assert r.status_code == 200
        assert original["id"] not in [p["id"] for p in client.get("/api/plans").json()]
        kept = client.get("/api/dashboard").json()["investments"][0]
        assert kept["daily_income"] == investment["daily_income"]
        assert admin.put(url, json=original | {"min_amount": "9000"}).status_code == 422
        assert admin.put(url, json=original | {"name": "Steady"}).status_code == 409
    finally:
        assert admin.put(url, json=original).status_code == 200
