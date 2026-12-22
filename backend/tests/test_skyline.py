"""Skyline (phase 22): the plan tables, the leak test, the tiers, the clock, saving."""
import re
from datetime import date, datetime, timedelta, timezone

import pytest

from app.config import get_settings
from app.services import skyline
from tests.test_practice import ADMIN, _signup, admin_env  # noqa: F401 -- fixtures


@pytest.fixture
def on(monkeypatch):
    monkeypatch.setenv("SKYLINE_ENABLED", "true")
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


TODAY = date(2027, 1, 10)
MOVES = [(d, t, tr) for d in skyline.days() for t, tr in enumerate(d["turns"], 1) if tr["kind"] == "move"]
CALLS = [(d, t, tr) for d in skyline.days() for t, tr in enumerate(d["turns"], 1) if tr["kind"] == "call"]


def _profile(client, h, handle):
    assert client.patch("/api/league/me", json={"handle": handle, "age_band": "18_plus"}, headers=h).status_code == 200


def _live_today(client, admin, monkeypatch, n):
    monkeypatch.setattr(skyline.progress, "today", lambda conn: TODAY)
    assert client.put("/api/admin/skyline/start", headers=admin, json={"date": TODAY.isoformat()}).status_code == 204
    assert client.put(f"/api/admin/skyline/{n}", headers=admin, json={"approved": True}).status_code == 204


def _real_answers(d):
    out = []
    for t, tr in enumerate(d["turns"], 1):
        if tr["kind"] == "move":
            out.append({"t": t, "what": tr["real"]["what"], "how": tr["real"]["how"]})
        else:
            out.append({"t": t, "low": tr["answer"] - tr["tight"] / 2, "high": tr["answer"] + tr["tight"] / 2})
    return out


# ---------- The content ----------

def test_three_days_complete_and_sourced():
    ds = skyline.days()
    assert [d["n"] for d in ds] == [1, 2, 3]
    assert sorted(d["origin"] == "India" for d in ds) == [False, False, True]  # one Indian, two global
    assert {d["trade"] for d in ds} == {"shop", "factory", "tech"}
    for d in ds:
        assert [t["kind"] for t in d["turns"]] == ["move", "call", "move", "call", "move"]
        assert len(d["tiers"]) == 4 and all(1 <= len(x.split()) <= 2 for x in d["tiers"])
        sources = [t["real"]["source"] if t["kind"] == "move" else t["source"] for t in d["turns"]] + d["ending"]["sources"]
        assert all(s.startswith("https://") for s in sources)
        years = [t["year"] for t in d["turns"]]
        assert years == sorted(years) and years[0] >= d["start_year"]


def test_wording_rules():
    for d in skyline.days():
        text = str(d)
        assert "—" not in text and "!" not in text, d["n"]


@pytest.mark.parametrize("d,t,tr", MOVES, ids=[f"day{d['n']}-turn{t}" for d, t, tr in MOVES])
def test_move_table_rules(d, t, tr):
    """The rules from the phase 22 prompt, on every plan of every move turn."""
    assert len(tr["what"]) == 6 and len(tr["how"]) == 6
    rows = skyline.table(tr)
    assert len(rows) == 36
    # Several plans score well; all four tiers can be reached.
    assert sum(r["score"] >= skyline.WORKS for r in rows) >= 3
    assert {r["tier"] for r in rows} == {0, 1, 2, 3}
    # Picking at random averages under 45 out of 100.
    assert sum(r["points"] for r in rows) / len(rows) < 45
    # No single piece wins everywhere.
    for p in tr["what"]:
        assert not all(r["score"] >= skyline.WORKS for r in rows if r["what"] == p["id"]), p["id"]
    for p in tr["how"]:
        assert not all(r["score"] >= skyline.WORKS for r in rows if r["how"] == p["id"]), p["id"]
    # The most obvious plan is decent but never the best total.
    obvious = max(rows, key=lambda r: r["share"])
    assert obvious["score"] >= skyline.WORKS and obvious["points"] < max(r["points"] for r in rows)
    # The real move is one of the plans and scores well, but isn't the only good answer.
    real = [r for r in rows if r["real"]]
    assert len(real) == 1 and real[0]["score"] >= skyline.WORKS
    assert sum(r["score"] >= skyline.WORKS for r in rows if not r["real"]) >= 2
    # Every plan has a line saying why; fixes name real pieces.
    assert all(r["why"] for r in rows)
    ids = {p["id"] for p in tr["what"]} | {p["id"] for p in tr["how"]}
    assert all(set(k.split("+")) <= ids for k in tr.get("fixes", {}))


@pytest.mark.parametrize("d,t,tr", CALLS, ids=[f"day{d['n']}-turn{t}" for d, t, tr in CALLS])
def test_call_tiers(d, t, tr):
    a, span = tr["answer"], tr["max"] - tr["min"]
    assert tr["min"] <= a <= tr["max"]
    assert 0 < tr["tight"] < tr["wide"] < span / 2  # a range covering most of the scale can't earn more than 50
    assert skyline.tier_for_call(tr, a - tr["tight"] / 2, a + tr["tight"] / 2) == 0
    assert skyline.tier_for_call(tr, a - tr["wide"] / 2, a + tr["wide"] / 2) == 1
    assert skyline.tier_for_call(tr, tr["min"], tr["max"]) == 2
    assert skyline.tier_for_call(tr, a + tr["near"] / 2, a + tr["near"]) == 2  # just missed
    far = a + tr["near"] + 1
    assert skyline.tier_for_call(tr, far, far + 1) == 3 or far + 1 > tr["max"]


def _shown_before(d: dict, k: int) -> str:
    """Everything a player can see before turn k is answered: the scene, the
    tier names, every earlier turn (brief, pieces, every possible why line,
    the real move or figure) and turn k's own brief."""
    parts = [d["scene"], *d["tiers"]]
    for t, tr in enumerate(d["turns"][:k], 1):
        parts += [tr["title"], tr.get("situation", ""), tr.get("have", ""), tr.get("question", "")]
        if t == k:
            break
        if tr["kind"] == "move":
            parts += [p["text"] for p in tr["what"] + tr["how"]]
            parts += [r["why"] for r in skyline.table(tr)] + [tr["real"]["text"]]
        else:
            parts += [tr["explain"], skyline.fmt(tr, tr["answer"])]
    return " ".join(parts).lower()


def _figures(tr: dict) -> list[str]:
    a = tr["answer"]
    forms = {f"{a:g}", f"{a:,.0f}", f"{a:.2f}"}
    if a >= 1000:
        forms.add(f"{a / 1000:g}")
    return [f for f in forms if f not in ("0", "0.00")]


@pytest.mark.parametrize("d", skyline.days(), ids=lambda d: f"day{d['n']}")
def test_nothing_gives_away_a_later_answer(d):
    """Ripple had this fault on at least 13 of 21 days. No later answer, or a
    figure it can be worked out from, in anything shown before it; and no
    company, founder or product name before the end."""
    everything_before_end = _shown_before(d, len(d["turns"])) + " " + " ".join(
        [p["text"] for p in d["turns"][-1]["what"] + d["turns"][-1]["how"]]
        + [r["why"] for r in skyline.table(d["turns"][-1])] + [d["turns"][-1]["real"]["text"]]).lower()
    for word in d["secret"] + [d["company"].lower()]:
        assert not re.search(rf"\b{re.escape(word.lower())}", everything_before_end), (d["n"], word)
    for k, tr in enumerate(d["turns"], 1):
        before = _shown_before(d, k)
        for word in tr["leak_words"]:
            assert word.lower() not in before, (d["n"], k, word)
        if tr["kind"] == "call":
            for later in d["turns"][k - 1:]:
                if later["kind"] != "call":
                    continue
                for f in _figures(later):
                    assert not re.search(rf"(?<![\d.]){re.escape(f)}(?![\d])", before), (d["n"], k, f)


# ---------- Pure scoring ----------

def test_tiers_and_max():
    assert skyline.TIER_POINTS == (100, 85, 50, 25, 0)
    assert skyline.MAX_SCORE == 600 == 5 * 100 + skyline.NAME_BONUS[1]
    assert [skyline.NAME_BONUS[t] for t in range(1, 6)] == [100, 80, 60, 40, 20]
    assert skyline.tier_for_move(60, True) == 0 and skyline.tier_for_move(60, False) == 1
    assert skyline.tier_for_move(49, True) == 2  # rarity only counts when the plan works well
    assert skyline.tier_for_move(29, True) == 3


def test_unfinished_answer_is_shop_shut():
    r = skyline.score_turn(None, 1, 1, skyline.AnswerIn(what="w1"))
    assert r.points == 0 and r.tier == 4
    r = skyline.score_turn(None, 1, 1, skyline.AnswerIn(what="w1", how="h2"), late=True)
    assert r.points == 0


def test_real_move_reads_as_a_plan_and_versus():
    r = skyline.score_turn(None, 1, 1, skyline.AnswerIn(what="w1", how="h2"))
    assert r.versus == "matches" and r.points == 100 and r.real.plan.startswith("Sell a much cheaper powder")
    r = skyline.score_turn(None, 1, 1, skyline.AnswerIn(what="w6", how="h2"))
    assert r.versus == "beats"
    with pytest.raises(Exception):
        skyline.score_turn(None, 1, 1, skyline.AnswerIn(what="h1", how="w1"))


def test_names():
    d = skyline.day(1)
    assert skyline.name_right(d, "NIRMA") and skyline.name_right(d, "  nirma ltd ")
    assert not skyline.name_right(d, "Surf") and not skyline.name_right(d, "")


# ---------- The API ----------

def test_off_by_default(client, conn):
    assert client.get("/api/skyline/today").status_code == 404


def test_preview_plays_without_saving(client, on, conn):
    t = client.get("/api/skyline/today").json()
    assert t["n"] is None and t["preview_n"] == 1 and t["preview_days"] == [1, 2, 3] and t["test_tools"]
    day = client.get("/api/skyline/days/1").json()
    assert day["preview"] and day["tiers"][-1] == "Shop shut" and day["kinds"] == ["move", "call", "move", "call", "move"]
    assert "Nirma" not in str(day)
    brief = client.get("/api/skyline/days/1/turns/1").json()
    assert brief["situation"] and "what" not in brief
    ready = client.post("/api/skyline/days/1/turns/1/ready", json={"clocked": True}).json()
    assert ready["clock"] and len(ready["what"]) == 6 and ready["seconds"] == 30
    res = client.post("/api/skyline/days/1/turns/1/answer", json={"clock": ready["clock"], "what": "w1", "how": "h2"}).json()
    assert res["points"] == 100 and res["real"]["source"].startswith("https://")
    assert client.post("/api/skyline/days/1/name", json={"guess": "nirma"}).json() == {"right": True}
    out = client.post("/api/skyline/days/1/finish", json={"answers": _real_answers(skyline.day(1)), "name_guess": "Nirma", "name_turn": 1}).json()
    real_total = sum(skyline.score_turn(None, 1, a["t"], skyline.AnswerIn(**{k: v for k, v in a.items() if k != "t"})).points
                     for a in _real_answers(skyline.day(1)))
    assert real_total == 485  # turn 3's real move is the common plan: 85
    assert out["total"] == real_total + 100 and not out["saved"] and out["not_saved_reason"] == "preview" and out["company"] == "Nirma"


def test_clock_row_is_deleted_and_late_answers_score_zero(client, on, conn):
    ready = client.post("/api/skyline/days/2/turns/1/ready", json={"clocked": True}).json()
    conn.execute("UPDATE skyline_clocks SET started_at = %s WHERE id = %s",
                 (datetime.now(timezone.utc) - timedelta(seconds=40), ready["clock"]))
    res = client.post("/api/skyline/days/2/turns/1/answer", json={"clock": ready["clock"], "what": "w2", "how": "h1"}).json()
    assert res["points"] == 0 and res["tier"] == 4
    assert conn.execute("SELECT count(*) AS n FROM skyline_clocks").fetchone()[0] == 0
    # Within 30 seconds plus the allowance, a joined plan is scored.
    ready = client.post("/api/skyline/days/2/turns/1/ready", json={"clocked": True}).json()
    conn.execute("UPDATE skyline_clocks SET started_at = %s WHERE id = %s",
                 (datetime.now(timezone.utc) - timedelta(seconds=32), ready["clock"]))
    assert client.post("/api/skyline/days/2/turns/1/answer", json={"clock": ready["clock"], "what": "w2", "how": "h1"}).json()["points"] == 100
    # Without the clock: no row at all.
    assert client.post("/api/skyline/days/2/turns/1/ready", json={"clocked": False}).json()["clock"] is None
    assert conn.execute("SELECT count(*) AS n FROM skyline_clocks").fetchone()[0] == 0


def test_live_day_saves_points_tiers_and_totals_only(client, on, admin_env, monkeypatch, conn):  # noqa: F811
    admin = _signup(client, ADMIN)
    _live_today(client, admin, monkeypatch, 1)
    h = _signup(client, "sky@example.com")
    _profile(client, h, "skyplayer")
    assert client.get("/api/skyline/today").json()["n"] == 1
    answers = _real_answers(skyline.day(1))
    answers[2] = {"t": 3, "timed_out": True}
    out = client.post("/api/skyline/days/1/finish", headers=h,
                      json={"answers": answers, "name_guess": "nirma", "name_turn": 3}).json()
    assert out["saved"] and out["name_bonus"] == 60 and out["points"][2] == 0
    assert out["total"] == 100 + 100 + 0 + 100 + 100 + 60 == out["points_balance"]
    row = conn.execute("SELECT result FROM skyline_plays").fetchone()[0]
    assert "w1" not in str(row) and "h2" not in str(row)  # never the pieces chosen
    counts = conn.execute("SELECT turn, plan, n FROM skyline_plan_counts ORDER BY turn").fetchall()
    assert [tuple(r) for r in counts] == [(1, "w1+h2", 1), (5, "w1+h1", 1)]
    assert conn.execute("SELECT points FROM points_ledger WHERE source = 'skyline'").fetchone()[0] == 460
    again = client.post("/api/skyline/days/1/finish", headers=h, json={"answers": _real_answers(skyline.day(1))}).json()
    assert not again["saved"] and again["not_saved_reason"] == "already_played"
    street = client.get("/api/skyline/street", headers=h).json()
    assert len(street) == 1 and street[0]["trade"] == "factory" and street[0]["tiers"][2] == 4
    assert client.get("/api/skyline/days/1", headers=h).json()["played"]["total"] == 460
    # Signed out: nothing saved.
    anon = client.post("/api/skyline/days/1/finish", json={"answers": _real_answers(skyline.day(1))}).json()
    assert not anon["saved"] and anon["not_saved_reason"] == "signed_out"


def test_real_shares_after_30_players(client, on, conn):
    # The obvious plan is common by estimate (85); with 30 real players who mostly chose others, it becomes rare.
    assert client.post("/api/skyline/days/1/turns/1/answer", json={"what": "w1", "how": "h4"}).json()["points"] == 85
    conn.execute("INSERT INTO skyline_plan_counts (day_n, turn, plan, n) VALUES (1, 1, 'w1+h4', 1), (1, 1, 'w1+h2', 29)")
    assert client.post("/api/skyline/days/1/turns/1/answer", json={"what": "w1", "how": "h4"}).json()["points"] == 100


def test_admin_queue(client, on, admin_env, monkeypatch, conn):  # noqa: F811
    admin = _signup(client, ADMIN)
    _live_today(client, admin, monkeypatch, 2)
    assert client.put("/api/admin/skyline/3", headers=admin, json={"approved": True}).status_code == 204
    state = client.get("/api/admin/skyline", headers=admin).json()
    dated = {d["n"]: d["date"] for d in state["days"]}
    assert dated[2] == TODAY.isoformat() and dated[3] == (TODAY + timedelta(days=1)).isoformat() and dated[1] is None
    assert client.post("/api/admin/skyline/swap", headers=admin, json={"a": 2, "b": 3}).status_code == 422  # day 2 is live


def test_practice_open_is_a_cheap_yes_or_no(conn, client):
    # Phase 22 (Part D): the Practice tab waits for approved practice quarters.
    assert client.get("/api/practice/open").json() == {"open": False}
