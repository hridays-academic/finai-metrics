"""Phase 19: points from every source, the shop (cosmetics only) and the launch numbers (totals only)."""
import pytest

from app.config import get_settings
from app.services import launch_numbers, progress, shop
from tests.test_practice import ADMIN, _signup, admin_env  # noqa: F401 -- fixtures


def _profile(client, h, handle, age="18_plus"):
    assert client.patch("/api/league/me", json={"handle": handle, "age_band": age}, headers=h).status_code == 200


def _uid(conn, email):
    return conn.execute("SELECT id FROM users WHERE email = %s", (email,)).fetchone()[0]


def _give(conn, uid, pts, ref="1"):
    conn.execute("INSERT INTO points_ledger (user_id, source, ref, points) VALUES (%s, 'ripple', %s, %s)", (uid, ref, pts))
    conn.commit()


# ---------- Points ----------

def test_practice_and_league_awards_also_give_points(conn):
    conn.execute("INSERT INTO users (email, name) VALUES ('p@example.com', 'P')")
    uid = _uid(conn, "p@example.com")
    from psycopg.rows import dict_row
    conn.row_factory = dict_row
    assert progress.award_capped(conn, uid, "practice", "practice:1", 3) == 3
    assert progress.award_capped(conn, uid, "practice", "practice:1", 3) == 0  # once
    assert progress.award_capped(conn, uid, "card", "card:1", 2) == 2  # cards give XP but no points
    rows = conn.execute("SELECT source, ref, points FROM points_ledger WHERE user_id = %s", (uid,)).fetchall()
    assert [(r["source"], r["ref"], r["points"]) for r in rows] == [("practice", "practice:1", 3)]
    progress.award_points(conn, uid, "league", "forecast:9", 400)
    progress.award_points(conn, uid, "league", "forecast:9", 350)  # re-scored: set again, never doubled
    assert shop.balance(conn, uid) == 353


# ---------- The shop ----------

def test_the_shop_lists_fixed_prices_and_lets_visitors_look(client, conn):
    out = client.get("/api/shop").json()
    assert out["balance"] is None and out["can_buy"] is False and out["not_saved_reason"] == "signed_out"
    prices = [i["price"] for i in out["items"] if i["price"]]
    assert min(prices) >= 300 and max(prices) <= 2500
    slots = [i["slot"] for i in out["items"] if i["price"]]
    assert (slots.count("ball"), slots.count("slab"), slots.count("theme"), slots.count("splash")) == (4, 2, 2, 2)
    assert {i["id"] for i in out["items"] if i["slot"] == "theme" and i["price"]} == {"theme-paper", "theme-arcade"}
    assert client.post("/api/shop/buy", json={"item": "ball-marble"}).status_code == 403


def test_buying_is_server_checked_and_idempotent(client, conn):
    h = _signup(client, "buyer@example.com")
    _profile(client, h, "Buyer_1")
    uid = _uid(conn, "buyer@example.com")
    short = client.post("/api/shop/buy", json={"item": "ball-marble"}, headers=h)
    assert short.status_code == 422 and short.json()["detail"]["code"] == "not_enough_points"
    _give(conn, uid, 1000)
    out = client.post("/api/shop/buy", json={"item": "ball-cricket"}, headers=h).json()
    assert out["balance"] == 400 and next(i for i in out["items"] if i["id"] == "ball-cricket")["owned"]
    again = client.post("/api/shop/buy", json={"item": "ball-cricket"}, headers=h).json()
    assert again["balance"] == 400  # buying twice never charges twice
    assert client.post("/api/shop/buy", json={"item": "ball-chrome"}, headers=h).status_code == 422
    assert client.post("/api/shop/buy", json={"item": "nope"}, headers=h).status_code == 404
    # Equip what you own; not what you don't.
    worn = client.put("/api/shop/equip", json={"item": "ball-cricket"}, headers=h).json()
    assert worn["equipped"]["ball"] == "ball-cricket"
    assert client.put("/api/shop/equip", json={"item": "theme-paper"}, headers=h).status_code == 422
    assert client.put("/api/shop/equip", json={"item": "theme-pixel"}, headers=h).json()["equipped"]["theme"] == "theme-pixel"
    me = client.get("/api/me/points", headers=h).json()
    assert me["points"] == 400 and me["history"][0] == {"source": "shop", "ref": "ball-cricket", "points": -600,
                                                         "day": me["history"][0]["day"], "ripple_number": None,
                                                         "item": "Cricket ball"}


def test_consent_pending_students_can_look_but_not_buy(client, conn):
    h = _signup(client, "young@example.com")
    _profile(client, h, "Young_1", "under_18")
    _give(conn, _uid(conn, "young@example.com"), 5000)
    out = client.get("/api/shop", headers=h).json()
    assert out["can_buy"] is False and out["not_saved_reason"] == "consent_pending"
    assert client.post("/api/shop/buy", json={"item": "ball-marble"}, headers=h).status_code == 403


# ---------- Launch numbers ----------

def test_counts_are_totals_of_known_events_only(client, conn):
    assert client.post("/api/count", json={"event": "ripple_start"}).status_code == 204
    assert client.post("/api/count", json={"event": "ripple_start"}).status_code == 204
    assert client.post("/api/count", json={"event": "who_clicked"}).status_code == 400
    row = conn.execute("SELECT * FROM event_counts_daily").fetchall()
    assert len(row) == 1 and row[0][2] == 2 and len(row[0]) == 3  # day, event, count: nothing else


def test_launch_numbers_are_admin_only_and_hide_small_groups(client, conn, admin_env, monkeypatch):  # noqa: F811
    admin = _signup(client, ADMIN)
    h = _signup(client, "x@example.com")
    assert client.get("/api/admin/launch-numbers", headers=h).status_code == 403
    client.post("/api/count", json={"event": "share_ripple"})
    uids = []
    for i in range(12):
        conn.execute("INSERT INTO users (email, name) VALUES (%s, 'R')", (f"r{i}@example.com",))
        uids.append(_uid(conn, f"r{i}@example.com"))
    # 12 played Ripple last week; 11 of them came back this week; 3 played two weeks ago.
    for i, u in enumerate(uids):
        conn.execute("INSERT INTO ripple_plays (user_id, day_n, total, result, created_at) VALUES (%s, 1, 100, '{}', now() - interval '7 days')", (u,))
        if i < 11:
            conn.execute("INSERT INTO ripple_plays (user_id, day_n, total, result) VALUES (%s, 2, 100, '{}')", (u,))
        if i < 3:
            conn.execute("INSERT INTO ripple_plays (user_id, day_n, total, result, created_at) VALUES (%s, 3, 100, '{}', now() - interval '14 days')", (u,))
    conn.commit()
    out = client.get("/api/admin/launch-numbers", headers=admin).json()
    assert out["days"][0]["shares"] == 1 and len(out["days"]) == 14
    this, last, before = out["weeks"][0], out["weeks"][1], out["weeks"][2]
    assert this["ripple_players"] == 11 and this["ripple_returned"] is None  # next week not seen yet
    assert last["ripple_players"] == 12 and last["ripple_returned"] == 11
    assert before["ripple_players"] is None and before["ripple_returned"] is None  # fewer than 10
    assert last["league_players"] is None and last["both"] is None
    assert set(this) == {"week", "ripple_players", "league_players", "both", "ripple_returned", "league_returned"}


def test_launch_numbers_cover_only_counted_events():
    # Phase 22 added Skyline's three (counted with Ripple's as the daily game).
    assert launch_numbers.EVENTS == {"ripple_start", "ripple_finish", "share_ripple", "share_results", "skyline_start", "skyline_finish", "share_skyline"}
    assert launch_numbers.MIN_GROUP == 10
