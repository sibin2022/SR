from datetime import date, timedelta

import pytest
from sqlalchemy import text

# Importing test_api first points the app at the separate test database.
from test_api import client, database, profile  # noqa: F401
from test_account import BANK, join
from test_admin import admin, local_admin  # noqa: F401

from app import packages
from app.database import SessionLocal
from app.init_db import init_db

START = date(2026, 3, 2)


@pytest.fixture(autouse=True)
def clock(monkeypatch):
    """Lets a test move to another day. Each test starts with no packages."""
    with SessionLocal() as db:
        db.execute(text("TRUNCATE commissions, payouts, package_orders"))
        db.commit()
    now = {"day": START}
    monkeypatch.setattr(packages, "today", lambda: now["day"])
    return lambda days: now.update(day=START + timedelta(days=days))


def choose(c, name):
    assert c.put("/api/account/package", json={"package": name}).status_code == 204


def order(admin, status="pending", i=0):
    return [o for o in admin.get("/api/admin/packages").json() if o["status"] == status][i]


def decide(admin, action, status="pending", i=0):
    r = admin.post(f"/api/admin/packages/{order(admin, status, i)['id']}/{action}")
    assert r.status_code == 204, r.text


def pending(admin):
    return [r for r in admin.get("/api/admin/payouts").json() if r["status"] == "pending"]


def approve(admin, *rows):
    return admin.post("/api/admin/payouts/approve", json={
        "ids": [r["id"] for r in rows], "profit_verified": True})


def mine(c):
    return c.get("/api/account/payouts").json()


def test_package_waits_for_approval(client, admin):  # noqa: F811
    assert client.put("/api/account/package", json={"package": "Diamond"}).status_code == 422
    choose(client, "Gold")
    choose(client, "Silver")  # replaces the request
    assert [profile(client)[k] for k in ("package", "requested_package")] == [None, "Silver"]
    assert mine(client)["daily_amount"] is None
    assert len(admin.get("/api/admin/packages").json()) == 1
    assert order(admin)["price"] == "10000.00"
    assert admin.get("/api/admin/overview").json()["package_requests"] == 1

    decide(admin, "approve")
    assert [profile(client)[k] for k in ("package", "requested_package")] == ["Silver", None]
    assert mine(client)["daily_amount"] == "50.00"
    assert mine(client)["first_day"] == "2026-03-03"
    assert "approved" in client.get("/api/account/notifications").json()[0]["text"]
    done = order(admin, "active")["id"]
    assert admin.post(f"/api/admin/packages/{done}/approve").status_code == 409
    assert admin.post("/api/admin/packages/999999/approve").status_code == 404


def test_rejected_package_never_pays(client, admin, clock):  # noqa: F811
    choose(client, "Gold")
    decide(admin, "reject")
    assert [profile(client)[k] for k in ("package", "requested_package")] == [None, None]
    clock(1)
    assert packages.list_payouts() == 0
    choose(client, "Gold")  # they can ask again
    assert profile(client)["requested_package"] == "Gold"


def test_a_payout_is_listed_each_day(client, admin, clock):  # noqa: F811
    choose(client, "Basic")
    decide(admin, "approve")
    assert packages.list_payouts() == 0  # nothing on the approval day itself
    clock(1)
    assert packages.list_payouts() == 1
    assert packages.list_payouts() == 0  # never twice
    (row,) = mine(client)["rows"]
    assert (row["day"], row["amount"], row["status"]) == ("2026-03-03", "25.00", "pending")
    assert (mine(client)["earned"], mine(client)["pending"]) == ("0.00", "25.00")
    assert admin.get("/api/admin/overview").json()["payouts_to_approve"] == 1
    clock(4)
    assert packages.list_payouts() == 3  # catches up after the server was off
    assert [r["day"][-2:] for r in mine(client)["rows"]] == ["06", "05", "04", "03"]


@pytest.mark.parametrize("name, amount", [
    ("Basic", "25.00"), ("Silver", "50.00"), ("Gold", "125.00"), ("Platinum", "250.00")])
def test_daily_amounts(client, admin, clock, name, amount):  # noqa: F811
    choose(client, name)
    decide(admin, "approve")
    clock(1)
    packages.list_payouts()
    assert mine(client)["rows"][0]["amount"] == amount


def test_only_approved_payouts_count(client, admin, clock):  # noqa: F811
    friend = join(client, "Asha")
    client.put("/api/account/bank", json=BANK)
    for c in (client, friend):
        choose(c, "Gold")
        decide(admin, "approve")
    clock(2)
    assert packages.list_payouts() == 4
    first, other, second, _ = pending(admin)
    assert first["bank"]["account_number"] == BANK["account_number"] and other["bank"] is None
    for bad in ({"ids": [first["id"]]}, {"ids": [first["id"]], "profit_verified": False},
                {"ids": [], "profit_verified": True}):
        assert admin.post("/api/admin/payouts/approve", json=bad).status_code == 422
    assert mine(client)["earned"] == "0.00"

    assert approve(admin, first).status_code == 204
    assert approve(admin, first).status_code == 409  # a second click changes nothing
    assert (mine(client)["earned"], mine(client)["pending"]) == ("125.00", "125.00")
    assert mine(friend)["earned"] == "0.00"
    texts = [n["text"] for n in client.get("/api/account/notifications").json()]
    assert texts.count("Your payout of ₹125.00 for 03 Mar 2026 was approved.") == 1
    done = next(r for r in admin.get("/api/admin/payouts").json() if r["id"] == first["id"])
    assert done["status"] == "approved" and done["bank"] is None  # no longer needed

    reject = {"ids": [second["id"]]}
    assert admin.post("/api/admin/payouts/reject", json=reject).status_code == 204
    assert admin.post("/api/admin/payouts/reject", json=reject).status_code == 409
    assert approve(admin, second).status_code == 409
    assert (mine(client)["earned"], mine(client)["pending"]) == ("125.00", "0.00")
    assert packages.list_payouts() == 0  # a rejected day does not come back


def referral(c):
    return c.get("/api/account/referral-earnings").json()


def test_commission_on_four_levels(client, admin, clock):  # noqa: F811
    team = [client]
    for name in ("Asha", "Ravi", "Meena", "Kiran", "Divya"):
        team.append(join(team[-1], name))
    for c in (team[4], team[5]):  # Kiran has four people above, Divya has five
        choose(c, "Gold")
        decide(admin, "approve")
    clock(2)
    assert packages.list_payouts() == 4
    kiran, divya, later, rejected = pending(admin)
    assert [(c["full_name"], c["level"], c["amount"]) for c in kiran["commissions"]] == [
        ("Meena", 1, "5.00"), ("Ravi", 2, "3.75"), ("Asha", 3, "2.50"), ("Test User", 4, "1.25")]
    assert [referral(c)["total"] for c in team] == ["0.00"] * 6  # nothing while pending

    assert approve(admin, kiran).status_code == 204
    assert approve(admin, kiran).status_code == 409  # never added twice
    assert [referral(c)["total"] for c in team] == ["1.25", "2.50", "3.75", "5.00", "0.00", "0.00"]
    assert approve(admin, divya, later).status_code == 204
    # Divya's payout stops at Asha. Kiran's second day adds the same again.
    assert [referral(c)["total"] for c in team] == ["2.50", "6.25", "10.00", "13.75", "5.00", "0.00"]
    reject = {"ids": [rejected["id"]]}
    assert admin.post("/api/admin/payouts/reject", json=reject).status_code == 204
    data = referral(team[3])
    assert data["total"] == "13.75"
    assert [lv["amount"] for lv in data["levels"]] == ["10.00", "3.75", "0.00", "0.00"]
    assert {(r["full_name"], r["level"]) for r in data["rows"]} == {("Kiran", 1), ("Divya", 2)}
    assert mine(team[3])["earned"] == "0.00"  # kept apart from their own payouts
    texts = [n["text"] for n in team[3].get("/api/account/notifications").json()]
    assert texts[0] == "You earned ₹8.75 referral commission from your team's payouts."

    dash = admin.get("/api/admin/dashboard").json()
    assert dash["payouts"]["total"] == "412.50"  # 375 in payouts and 37.50 in commission
    sent = [r for r in admin.get("/api/admin/transactions").json() if r["kind"] != "package"]
    assert sum(float(r["amount"]) for r in sent) == 412.5
    assert {(r["source"], r["level"]) for r in sent if r["full_name"] == "Meena"} == {
        ("Kiran", 1), ("Divya", 2)}
    assert sum(float(m["commissions"]) for m in admin.get("/api/admin/reports").json()) == 37.5
    done = next(r for r in admin.get("/api/admin/payouts").json() if r["id"] == divya["id"])
    assert [c["amount"] for c in done["commissions"]] == ["5.00", "3.75", "2.50", "1.25"]
    assert all(c["bank"] is None for c in done["commissions"])


def test_changing_and_ending_a_package(client, admin, clock):  # noqa: F811
    choose(client, "Basic")
    decide(admin, "approve")
    clock(2)
    choose(client, "Gold")
    assert profile(client)["package"] == "Basic"  # still running
    assert order(admin)["current"] == "Basic"
    choose(client, "Basic")  # changed their mind
    assert profile(client)["requested_package"] is None
    choose(client, "Gold")
    decide(admin, "approve")
    clock(4)
    packages.list_payouts()
    assert [r["amount"] for r in mine(client)["rows"]] == ["125.00", "125.00", "25.00", "25.00"]
    decide(admin, "end", "active")
    assert profile(client)["package"] is None
    clock(6)
    assert packages.list_payouts() == 0
    assert len(mine(client)["rows"]) == 4  # the history stays


def test_dashboard_figures(client, admin, clock):  # noqa: F811
    friend = join(client, "Asha")
    with SessionLocal() as db:  # everyone joined before the test clock's period
        db.execute(text("UPDATE users SET created_at = '2026-01-15T00:00+05:30'"))
        db.commit()
    choose(client, "Gold")
    decide(admin, "approve")
    clock(40)
    choose(friend, "Basic")
    decide(admin, "approve")
    packages.list_payouts()
    approve(admin, pending(admin)[0])
    with SessionLocal() as db:
        db.execute(text("UPDATE payouts SET decided_at = '2026-04-11T10:00+05:30' WHERE status = 'approved'"))
        db.commit()

    data = admin.get("/api/admin/dashboard", params={"days": 30}).json()
    assert data["earnings"] == {"total": "30000.00", "before": "25000.00"}
    assert data["payouts"] == {"total": "125.00", "before": "0.00"}
    assert data["users"]["total"] == data["users"]["before"]
    assert len(data["days"]) == 30
    assert data["days"][-1] == {"day": "2026-04-11", "amount": "5000.00"}
    assert sum(float(d["amount"]) for d in data["days"]) == 5000
    assert [p["members"] for p in data["packages"]] == [1, 0, 1, 0]
    assert admin.get("/api/admin/dashboard", params={"days": 0}).status_code == 422

    rows = admin.get("/api/admin/transactions").json()
    assert [(r["kind"], r["day"], r["amount"]) for r in rows] == [
        ("package", "2026-04-11", "5000.00"), ("payout", "2026-04-11", "125.00"),
        ("package", "2026-03-02", "25000.00")]
    months = {m["month"]: m for m in admin.get("/api/admin/reports").json()}
    assert months["2026-04"] == {"month": "2026-04", "users": 0, "packages": 1,
                                 "package_value": "5000.00", "payouts": "125.00",
                                 "commissions": "0.00"}
    assert months["2026-03"]["package_value"] == "25000.00"


def test_top_referrers_tree_and_events(client, admin):  # noqa: F811
    friends = [join(client, name) for name in ("Asha", "Ravi", "Meena", "Kiran", "Divya", "Anil")]
    join(friends[0], "Zoya")
    me = profile(client)
    top = admin.get("/api/admin/dashboard").json()["referrers"]
    assert next(r for r in top if r["id"] == me["id"])["referrals"] == 6
    tree = {m["full_name"]: m for m in admin.get("/api/admin/tree").json()["members"]
            if m["id"] >= me["id"]}
    assert (tree["Test User"]["parent_id"], tree["Test User"]["level"]) == (0, 1)
    assert tree["Zoya"]["parent_id"] == tree["Asha"]["id"] and tree["Zoya"]["level"] == 3
    choose(client, "Gold")
    assert admin.get("/api/admin/notifications").json()[0]["text"] == (
        "Test User requested the Gold package.")
    assert len(admin.get("/api/admin/users", params={"limit": 5}).json()) == 5


def test_old_choices_become_requests(client, admin):  # noqa: F811
    user_id = profile(client)["id"]
    with SessionLocal() as db:
        db.execute(text("ALTER TABLE users ADD COLUMN package VARCHAR(20)"))
        db.execute(text("UPDATE users SET package = 'Gold' WHERE id = :id"), {"id": user_id})
        db.commit()
    try:
        init_db()
        assert profile(client)["requested_package"] == "Gold"
        decide(admin, "reject")
        init_db()  # runs at every start, and must not ask again
        assert profile(client)["requested_package"] is None
    finally:
        with SessionLocal() as db:
            db.execute(text("ALTER TABLE users DROP COLUMN package"))
            db.commit()
