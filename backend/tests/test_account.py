from fastapi.testclient import TestClient

# Importing test_api first points the app at the separate test database.
from test_api import client, database, profile, register  # noqa: F401

from app.main import app

BANK = {"account_holder": "Test User", "bank_name": "Sample Bank",
        "account_number": "123456789012", "ifsc": "sbin0001234"}


def join(sponsor, name):
    c = TestClient(app)
    r = register(c, full_name=name, reference_code=profile(sponsor)["referral_code"])
    assert r.status_code == 201
    return c


def test_account_pages_need_login():
    c = TestClient(app)
    for path in ("", "/team", "/notifications"):
        assert c.get(f"/api/account{path}").status_code == 401
    assert c.put("/api/account/bank", json=BANK).status_code == 401
    assert c.put("/api/account/package", json={"package": "Gold"}).status_code == 401
    assert c.post("/api/account/notifications/read").status_code == 401


def test_choose_package(client):  # noqa: F811
    assert profile(client)["package"] is None
    assert client.put("/api/account/package", json={"package": "Diamond"}).status_code == 422
    for name in ("Gold", "Silver"):
        assert client.put("/api/account/package", json={"package": name}).status_code == 204
        assert profile(client)["package"] == name
    assert client.get("/api/dashboard").json()["balance"] == "0.00"  # nothing charged


def test_bank_details(client):  # noqa: F811
    assert profile(client)["bank"] is None
    for change in ({"account_number": "12345678"}, {"account_number": "12345678x"},
                   {"ifsc": "SBIN1001234"}, {"account_holder": " "}):
        assert client.put("/api/account/bank", json=BANK | change).status_code == 422
    assert client.put("/api/account/bank", json=BANK).status_code == 204
    r = client.get("/api/account")
    assert BANK["account_number"] not in r.text
    assert r.json()["bank"] == {"account_holder": "Test User", "bank_name": "Sample Bank",
                                "last_digits": "9012", "ifsc": "SBIN0001234"}
    assert client.put("/api/account/bank", json=BANK | {"bank_name": "New"}).status_code == 204
    assert profile(client)["bank"]["bank_name"] == "New"


def test_team_tree(client):  # noqa: F811
    asha = join(client, "Asha")
    join(client, "Ravi")
    meena = join(asha, "Meena")
    team = client.get("/api/account/team").json()
    assert team["levels"] == [2, 1]
    assert [(m["full_name"], m["level"]) for m in team["members"]] == [
        ("Asha", 1), ("Ravi", 1), ("Meena", 2)]
    assert team["members"][2]["parent_id"] == profile(asha)["id"]
    assert not {"email", "phone"} & set(team["members"][0])
    assert asha.get("/api/account/team").json()["levels"] == [1]
    assert meena.get("/api/account/team").json() == {"levels": [], "members": []}


def test_notifications(client):  # noqa: F811
    assert profile(client)["unread"] == 1  # the welcome message
    friend = join(client, "Asha")
    assert profile(client)["unread"] == 2
    rows = client.get("/api/account/notifications").json()
    assert rows[0]["text"] == "Asha joined with your referral link."
    assert client.post("/api/account/notifications/read").status_code == 204
    assert profile(client)["unread"] == 0
    assert profile(friend)["unread"] == 1  # other people's stay unread
