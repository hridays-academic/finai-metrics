"""Ripple (phase 18): scoring, the content's rules, the approval gate and saving."""
import re
from datetime import date, timedelta

import pytest

from app.config import get_settings
from app.services import db as db_service, ripple
from tests.test_practice import ADMIN, _signup, admin_env  # noqa: F401 -- fixtures


@pytest.fixture
def on(monkeypatch):
    monkeypatch.setenv("RIPPLE_ENABLED", "true")
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


def _profile(client, h, handle, age="18_plus"):
    assert client.patch("/api/league/me", json={"handle": handle, "age_band": age}, headers=h).status_code == 200


TODAY = date(2027, 1, 10)


def _today_is(monkeypatch, d=TODAY):
    monkeypatch.setattr(ripple.progress, "today", lambda conn: d)


def _live_today(client, admin, monkeypatch, n):
    """Make day n today's Ripple: start today, then approve it first."""
    _today_is(monkeypatch)
    assert client.put("/api/admin/ripple/start", headers=admin, json={"date": TODAY.isoformat()}).status_code == 204
    assert client.put(f"/api/admin/ripple/{n}", headers=admin, json={"approved": True}).status_code == 204


# ---------- Pure ----------

def test_detective_points_follow_the_plan():
    assert [ripple.detective_points(c, 0) for c in range(1, 6)] == [200, 150, 100, 60, 30]
    assert ripple.detective_points(1, 1) == 150  # a wrong card costs a step too
    assert ripple.detective_points(3, 2) == 30
    assert ripple.detective_points(5, 1) == 0


def test_map_points_by_distance():
    assert ripple.map_points("826", "826") == (100, 0.0)
    near, km = ripple.map_points("250", "826")  # France for the UK
    assert 70 < near < 100 and 300 < km < 1200
    assert ripple.map_points("036", "826")[0] == 0  # Australia is far
    assert ripple.map_points("nope", "826") == (0, None)


def test_range_points_like_the_league_simplified():
    # Span 60 (-20 to 40): 2 units a league point.
    assert ripple.range_points(8, 10, 9, -20, 40) == 98  # 1 point wide, inside
    assert ripple.range_points(10, 8, 9, -20, 40) == 98  # ends either way round
    assert ripple.range_points(12, 14, 9, -20, 40) == 68  # 1 wide, missed by 1.5
    assert ripple.range_points(-20, 40, 9, -20, 40) == 40  # the whole bar
    assert ripple.range_points(30, 40, 9, -20, 40) == 0


def test_max_is_500():
    assert ripple.DETECTIVE[0] + 3 * ripple.FORWARD_MAX == ripple.MAX_SCORE == 500


# ---------- The content's rules ----------

def test_every_day_complete_and_sourced():
    days = ripple.days()
    assert [d["n"] for d in days] == list(range(1, len(days) + 1))
    assert all("date" not in d for d in days)  # dates come from approval (phase 19)
    cents = ripple.centroids()
    for d in days:
        assert len(d["clues"]) == 5 and len(d["cards"]) == 6 and 0 <= d["answer_card"] < 6
        assert [f["kind"] for f in d["forward"]] == ["map", "updown", "range"]
        assert d["event"]["where"] in cents
        facts = [d["event"], *d["clues"], *d["forward"]]
        assert all(re.match(r"^https://", f["source"]) for f in facts), d["n"]
        assert all(c["country"] is None or c["country"] in cents for c in d["clues"])
        m, u, r = d["forward"]
        assert m["answer"] in cents and u["answer"] in ("up", "down")
        assert r["min"] < r["answer"] < r["max"]
    origins = [d["origin"] for d in days]
    assert origins.count("india") >= len(days) * 0.15 and origins.count("global") >= len(days) * 0.4


def test_no_grim_topics_and_the_voice_rules():
    banned = re.compile(r"\b(war|wars|attack\w*|kill\w*|death\w*|dead|died|bomb\w*|terror\w*)\b", re.I)
    for d in ripple.days():
        texts = [d["event"]["text"], d["reveal"], *d["cards"], *(c["text"] for c in d["clues"]),
                 *(f["question"] for f in d["forward"]), *(f["explain"] for f in d["forward"])]
        for t in texts:
            assert not banned.search(t), t
            assert "—" not in t and "!" not in t, t


# ---------- The API ----------

def test_off_by_default(client):
    assert client.get("/api/ripple/today").status_code == 404


def test_unapproved_days_never_go_live_on_production(conn, client, on, monkeypatch):
    monkeypatch.setattr(db_service, "DATABASE_LABEL", "production")
    _today_is(monkeypatch)
    assert client.get("/api/ripple/today").json() == {"n": None, "number": None, "preview_n": None, "archive": []}
    assert client.get("/api/ripple/days/3").status_code == 404
    assert client.post("/api/ripple/days/3/guess", json={"card": 4}).status_code == 404


def test_a_preview_database_opens_any_day_and_saves_nothing(conn, client, on):
    assert client.get("/api/ripple/today").json() == {"n": None, "number": None, "preview_n": 1, "archive": []}
    out = client.get("/api/ripple/days/1").json()
    assert out["preview"] is True and len(out["clues"]) == 5 and len(out["cards"]) == 6
    text = str(out)
    assert "answer_card" not in text and "reveal" not in text and "explain" not in text and "826" not in str(out["forward"])
    assert client.post("/api/ripple/days/1/guess", json={"card": 0}).json() == {"right": False, "event": None,
                                                                                "reveal": None, "event_source": None}
    right = client.post("/api/ripple/days/1/guess", json={"card": 2}).json()
    assert right["right"] and "Barbie" in right["event"]
    res = client.post("/api/ripple/days/1/forward", json={"index": 0, "country": "826"}).json()
    assert res["points"] == 100 and res["answer"] == "United Kingdom"
    body = {"clues_shown": 2, "wrong_cards": [0], "found_card": 2, "answers": [
        {"index": 0, "country": "826"}, {"index": 1, "direction": "up"}, {"index": 2, "low": 8, "high": 10}]}
    play = client.post("/api/ripple/days/1/finish", json=body).json()
    assert (play["detective"], play["forward"], play["total"]) == (100, [100, 100, 98], 398)
    assert play["saved"] is False and play["not_saved_reason"] == "preview"


def test_approved_day_saves_once_with_points(conn, client, on, monkeypatch):
    admin = _signup(client, ADMIN)
    _live_today(client, admin, monkeypatch, 5)
    assert client.get("/api/ripple/today").json() == {"n": 5, "number": 1, "preview_n": None, "archive": []}
    state = client.get("/api/admin/ripple", headers=admin).json()
    assert state["start"] == TODAY.isoformat() and state["days"][0]["n"] == 5 and state["days"][0]["approved"] is True
    h = _signup(client, "player@example.com")
    _profile(client, h, "Asha_07")
    young = _signup(client, "young@example.com")
    _profile(client, young, "Young_1", "under_18")
    body = {"clues_shown": 1, "wrong_cards": [], "found_card": 4, "answers": [
        {"index": 0, "country": "756"}, {"index": 1, "direction": "down"}, {"index": 2, "low": 170, "high": 190}]}
    first = client.post("/api/ripple/days/5/finish", headers=h, json=body).json()
    assert first["saved"] is True and first["total"] == 200 + 100 + 100 + first["forward"][2]
    assert first["points_balance"] == first["total"]
    again = client.post("/api/ripple/days/5/finish", headers=h, json=body).json()
    assert again["saved"] is False and again["not_saved_reason"] == "already_played"
    # Consent-pending and signed-out play, but nothing is saved.
    assert client.post("/api/ripple/days/5/finish", headers=young, json=body).json()["saved"] is False
    assert client.post("/api/ripple/days/5/finish", json=body).json()["not_saved_reason"] == "signed_out"
    assert conn.execute("SELECT count(*) FROM points_ledger").fetchone()[0] == 1
    assert client.get("/api/ripple/days/5", headers=h).json()["played"]["total"] == first["total"]
    # You can't claim the forecasts without finding the event.
    bad = dict(body, found_card=0)
    assert client.post("/api/ripple/days/5/finish", headers=h, json=bad).status_code == 422
    _today_is(monkeypatch, date.today())  # the play was saved today, in the real month
    me = client.get("/api/me/points", headers=h).json()
    assert me["points"] == first["total"] and me["ripple_days_this_month"] == 1 and me["history"][0]["ripple_number"] == 1
    assert me["collection"] == [{"company": "Lindt & Sprüngli", "ripple_number": 1, "day_n": 5}]


def test_how_everyone_did_at_30_players_totals_only(conn, client, on, monkeypatch):
    admin = _signup(client, ADMIN)
    _live_today(client, admin, monkeypatch, 2)
    body = {"clues_shown": 3, "wrong_cards": [], "found_card": 1, "answers": [
        {"index": 0, "country": "788"}, {"index": 1, "direction": "down"}, {"index": 2, "low": -60, "high": -40}]}
    for i in range(3):
        h = _signup(client, f"p{i}@example.com")
        _profile(client, h, f"Player_{i}")
        client.post("/api/ripple/days/2/finish", headers=h, json=body)
    assert client.get("/api/ripple/days/2/stats").json() is None  # under 30
    monkeypatch.setattr(ripple, "STATS_MIN_PLAYERS", 3)
    stats = client.get("/api/ripple/days/2/stats").json()
    assert stats["players"] == 3 and stats["found_on_clue"] == [0, 0, 3, 0, 0]
    assert set(stats) == {"players", "average", "found_on_clue"}


def test_admin_only(client, on):
    h = _signup(client, "someone@example.com")
    assert client.get("/api/admin/ripple", headers=h).status_code == 403
    assert client.put("/api/admin/ripple/1", headers=h, json={"approved": True}).status_code == 403


# ---------- Dates on approval (phase 19, Part A) ----------

def _dates(client, admin):
    return {d["n"]: d["date"] for d in client.get("/api/admin/ripple", headers=admin).json()["days"]}


def test_approved_days_queue_from_the_start_date(conn, client, on, monkeypatch):
    admin = _signup(client, ADMIN)
    _today_is(monkeypatch)
    # Approved before a start date: queued without a date, never live.
    client.put("/api/admin/ripple/4", headers=admin, json={"approved": True})
    client.put("/api/admin/ripple/2", headers=admin, json={"approved": True})
    assert _dates(client, admin)[4] is None and client.get("/api/ripple/today").json()["n"] is None
    start = TODAY + timedelta(days=3)
    client.put("/api/admin/ripple/start", headers=admin, json={"date": start.isoformat()})
    d = _dates(client, admin)
    assert (d[4], d[2]) == (start.isoformat(), (start + timedelta(days=1)).isoformat())  # in the order approved
    client.put("/api/admin/ripple/7", headers=admin, json={"approved": True})
    assert _dates(client, admin)[7] == (start + timedelta(days=2)).isoformat()
    assert _dates(client, admin)[1] is None  # unapproved days never get a date
    # Withdrawing frees the slot; the next approval takes the first free date.
    client.put("/api/admin/ripple/2", headers=admin, json={"approved": False})
    client.put("/api/admin/ripple/6", headers=admin, json={"approved": True})
    assert _dates(client, admin)[6] == (start + timedelta(days=1)).isoformat()
    # A start date in the past queues from today.
    client.put("/api/admin/ripple/start", headers=admin, json={"date": "2026-01-01"})
    d = _dates(client, admin)
    assert [d[4], d[6], d[7]] == [(TODAY + timedelta(days=i)).isoformat() for i in range(3)]
    assert client.get("/api/ripple/today").json()["n"] == 4


def test_admin_moves_and_swaps_days_but_not_live_ones(conn, client, on, monkeypatch):
    admin = _signup(client, ADMIN)
    _today_is(monkeypatch)
    client.put("/api/admin/ripple/start", headers=admin, json={"date": TODAY.isoformat()})
    for n in (1, 2, 3):
        client.put(f"/api/admin/ripple/{n}", headers=admin, json={"approved": True})
    later = (TODAY + timedelta(days=10)).isoformat()
    assert client.put("/api/admin/ripple/3/date", headers=admin, json={"date": later}).status_code == 204
    taken = client.put("/api/admin/ripple/3/date", headers=admin, json={"date": (TODAY + timedelta(days=1)).isoformat()})
    assert taken.status_code == 409 and taken.json()["detail"]["code"] == "date_taken"
    assert client.post("/api/admin/ripple/swap", headers=admin, json={"a": 2, "b": 3}).status_code == 204
    d = _dates(client, admin)
    assert (d[2], d[3]) == (later, (TODAY + timedelta(days=1)).isoformat())
    # Day 1 is live today: it can't move or swap, and nothing moves into the past.
    assert client.put("/api/admin/ripple/1/date", headers=admin, json={"date": later}).json()["detail"]["code"] == "already_live"
    assert client.post("/api/admin/ripple/swap", headers=admin, json={"a": 1, "b": 2}).status_code == 422
    assert client.put("/api/admin/ripple/2/date", headers=admin,
                      json={"date": (TODAY - timedelta(days=1)).isoformat()}).json()["detail"]["code"] == "date_passed"
    assert client.put("/api/admin/ripple/5/date", headers=admin, json={"date": later}).json()["detail"]["code"] == "not_approved"
    h = _signup(client, "someone@example.com")
    assert client.post("/api/admin/ripple/swap", headers=h, json={"a": 2, "b": 3}).status_code == 403
    assert client.put("/api/admin/ripple/start", headers=h, json={"date": later}).status_code == 403


def test_the_last_seven_days_play_once_for_no_points(conn, client, on, monkeypatch):
    admin = _signup(client, ADMIN)
    _today_is(monkeypatch, TODAY - timedelta(days=9))
    client.put("/api/admin/ripple/start", headers=admin, json={"date": (TODAY - timedelta(days=9)).isoformat()})
    for n in range(1, 8):  # 7 days, the last of them 3 days ago
        client.put(f"/api/admin/ripple/{n}", headers=admin, json={"approved": True})
    _today_is(monkeypatch)  # no Ripple today
    monkeypatch.setattr(db_service, "DATABASE_LABEL", "production")
    today = client.get("/api/ripple/today").json()
    assert today["n"] is None and today["preview_n"] is None
    assert [a["n"] for a in today["archive"]] == [7, 6, 5, 4, 3, 2, 1]
    assert today["archive"][0]["number"] == 7 and today["archive"][0]["played"] is False
    h = _signup(client, "player@example.com")
    _profile(client, h, "Asha_07")
    day = client.get("/api/ripple/days/5", headers=h).json()
    assert day["archive"] is True and day["preview"] is False and day["number"] == 5
    body = {"clues_shown": 1, "wrong_cards": [], "found_card": 4, "answers": [
        {"index": 0, "country": "756"}, {"index": 1, "direction": "down"}, {"index": 2, "low": 170, "high": 190}]}
    first = client.post("/api/ripple/days/5/finish", headers=h, json=body).json()
    assert first["saved"] is True and first["archive"] is True and first["points_balance"] == 0
    assert client.post("/api/ripple/days/5/finish", headers=h, json=body).json()["not_saved_reason"] == "already_played"
    assert conn.execute("SELECT count(*) FROM points_ledger").fetchone()[0] == 0
    assert conn.execute("SELECT count(*) FROM ripple_day_stats").fetchone()[0] == 0
    assert [a["played"] for a in client.get("/api/ripple/today", headers=h).json()["archive"]][2] is True
    # Older than the last 7, or never approved: not playable on production.
    monkeypatch.setattr(ripple, "ARCHIVE_DAYS", 3)
    assert client.get("/api/ripple/days/1").status_code == 404
    assert client.get("/api/ripple/days/8").status_code == 404
