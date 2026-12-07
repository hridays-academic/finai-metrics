"""
Phase 16 (decided by Hriday, 5 Dec; vault: Areas/Engagement plan): the League
pass at Level 2 with its two one-time steps and the class unlock, the
contrarian bonus (live league only), the rare catch and the season map.
Server-enforced; nothing is saved for anyone who may not save.
"""
from datetime import date

import pytest
from psycopg.rows import dict_row

from app.services import progress, scoring
from conftest import give_league_pass
from future_dates import RESULTS_DATE
from tests.test_practice import practise_on, ADMIN, DEFS, _ranges, _signup, admin_env, scored  # noqa: F401 -- fixtures

SRC = "https://www.nseindia.com/x.pdf"


def _profile(client, h, handle, age="18_plus"):
    assert client.patch("/api/league/me", json={"handle": handle, "age_band": age}, headers=h).status_code == 200


@pytest.fixture
def db(conn, scored):  # noqa: F811
    conn.row_factory = dict_row
    return conn


@pytest.fixture
def ready(client, scored):  # noqa: F811
    client.post(f"/api/admin/events/{scored['event']}/score", headers=scored["admin"])
    practise_on(scored["event"])
    return scored


def _open_event(client, admin, ticker="DEMOIT", sector="it"):
    ev = client.post("/api/admin/events/quick", headers=admin, json={
        "exchange": "NSE", "ticker": ticker, "company_name": f"{ticker} (fictional)", "sector": sector,
        "fiscal_year_label": "FY27", "fiscal_quarter": 2, "period_end_date": "2026-09-30",
        "results_date": RESULTS_DATE, "season_label": "Q2 FY27", "include_kpi": False, "open_now": True,
    }).json()["id"]
    items = [{"metric_key": k, "definition_key": DEFS[k], "value": v, "source_url": SRC}
             for k, v in (("revenue_growth_yoy", 10.0), ("operating_margin", 15.0))]
    client.put(f"/api/admin/events/{ev}/last-year", headers=admin, json=items)
    return ev, items


def _forecast(client, h, ev, rev=(10.0, 14.0), margin=(13.0, 15.0)):
    return client.put(f"/api/league/events/{ev}/forecast", headers=h, json={"values": [
        {"metric_key": "revenue_growth_yoy", "low": rev[0], "high": rev[1]},
        {"metric_key": "operating_margin", "low": margin[0], "high": margin[1]}], "reason_tags": [], "note": None})


# ---------- Pure ----------

@pytest.mark.parametrize("missed, n, bonus", [
    (13, 25, 0.4), (20, 25, 6.0), (24, 25, 9.2),  # the plan's examples
    (12, 25, 0.0), (2, 4, 0.0),  # half or fewer missed
    (4, 5, 6.0), (3, 4, 0.0),  # 5 forecasters at least
    (999, 1000, 10.0),  # capped at 10
])
def test_contrarian_bonus_formula(missed, n, bonus):
    assert scoring.contrarian_bonus(True, missed, n) == bonus


def test_contrarian_bonus_needs_your_range_to_catch_it():
    assert scoring.contrarian_bonus(False, 24, 25) == 0.0
    with pytest.raises(ValueError):
        scoring.contrarian_bonus(True, 6, 5)


def test_widening_a_range_never_pays_through_the_bonus():
    # The bonus is at most 10, while each extra unit of width costs 2 points
    # (k = 2): widening by 5 or more units always loses more than it can win.
    cfg = scoring.ScoringConfig()
    narrow = scoring.score_metric("revenue_growth_yoy", 9.0, 11.0, 10.0, None, cfg).points
    wide = scoring.score_metric("revenue_growth_yoy", 7.5, 12.5, 10.0, None, cfg).points
    assert narrow - wide >= 6.0 and narrow > wide + scoring.contrarian_bonus(True, 0, 5)


def test_rare_catch():
    assert scoring.rare_catch(2.0, [3.0, 4.0, 5.0, 1.0], players=5) == 75
    assert scoring.rare_catch(2.0, [3.0, 4.0, 5.0, 1.0], players=4) is None  # fewer than 5 players
    assert scoring.rare_catch(2.0, [], players=9) is None  # nobody else caught it
    assert scoring.rare_catch(4.5, [3.0, 4.0, 5.0, 1.0], players=5) is None  # 25%: not rare
    assert scoring.rare_catch(2.0, [2.0, 3.0], players=5) == 50  # an equal width isn't wider


def test_season_map_steps():
    assert progress.map_steps([9, 2, 5], 0) == 12  # 5 card steps a day at most
    assert progress.map_steps([1], 2) == 7  # a live league number inside: 3 steps
    assert progress.map_steps([5] * 30, 0) == 60  # a fixed end
    start = date(2026, 10, 1)
    end = progress.term_end(start)
    assert end == date(2027, 4, 1) and progress.term_end(date(2026, 4, 1)) == date(2026, 10, 1)
    assert progress.landmark_step(start, start, end) == 1
    assert progress.landmark_step(date(2027, 3, 31), start, end) == 59
    assert progress.landmark_step(date(2027, 1, 1), start, end) == 30


# ---------- The League pass ----------

def test_live_forecasting_opens_at_level_2_through_the_two_steps(db, client, ready, pass_required):
    ev, _ = _open_event(client, ready["admin"])
    h = _signup(client, "new@example.com")
    _profile(client, h, "Riya_07")
    state = client.get("/api/me/pass", headers=h).json()
    assert state["has_pass"] is False and state["level"] == 1 and state["moment"] is False
    assert [(s["key"], s["done"], s["xp"]) for s in state["steps"]] == [("guide_finished", False, 20),
                                                                      ("first_practice", False, 20)]
    res = _forecast(client, h, ev)
    assert res.status_code == 403 and res.json()["detail"]["code"] == "league_pass_required"

    after_guide = client.post("/api/me/steps/guide", headers=h).json()
    assert after_guide["xp"] == 20 and after_guide["has_pass"] is False
    assert client.post("/api/me/steps/guide", headers=h).json()["xp"] == 20  # once only

    # A first Practice quarter at any score: 20 XP on top of its usual award,
    # outside the daily cap (5).
    attempt = client.post(f"/api/practice/cases/{ready['code']}/attempt", headers=h,
                          json={"mystery": True, "ranges": _ranges(rev=(-50, 90))}).json()
    assert attempt["saved"] is True and attempt["xp_gained"] >= 20
    replay = client.post(f"/api/practice/cases/{ready['code']}/attempt", headers=h,
                         json={"mystery": True, "ranges": _ranges()}).json()
    assert replay["xp_gained"] == 0
    steps = db.execute("SELECT ref, xp FROM xp_awards WHERE source = 'step' ORDER BY ref").fetchall()
    assert [(r["ref"], r["xp"]) for r in steps] == [("first_practice", 20), ("guide_finished", 20)]

    state = client.get("/api/me/pass", headers=h).json()
    assert state["has_pass"] is True and state["level"] == 2 and state["moment"] is True
    assert all(s["done"] for s in state["steps"])
    assert _forecast(client, h, ev).status_code == 200
    badges = client.get("/api/me/progress", headers=h).json()["badges"]
    assert badges[0]["key"] == "league_pass" and badges[0]["earned_at"]

    # The unlock moment plays once.
    assert client.post("/api/me/pass/seen", headers=h).status_code == 204
    assert client.get("/api/me/pass", headers=h).json()["moment"] is False


def test_steps_save_nothing_for_consent_pending_students(db, client, ready):
    h = _signup(client, "young@example.com")
    _profile(client, h, "Young_1", "under_18")
    state = client.post("/api/me/steps/guide", headers=h).json()
    assert state["xp"] == 0 and state["saving"] is False
    client.post(f"/api/practice/cases/{ready['code']}/attempt", headers=h, json={"mystery": True, "ranges": _ranges()})
    assert db.execute("SELECT count(*) AS n FROM xp_awards").fetchone()["n"] == 0
    assert db.execute("SELECT count(*) AS n FROM user_badges").fetchone()["n"] == 0
    assert client.post("/api/me/steps/guide").status_code == 401


def test_teacher_unlocks_the_league_for_the_whole_class(db, client, ready, pass_required):
    admin = ready["admin"]
    ev, _ = _open_event(client, admin)
    teacher = _signup(client, "teacher@example.com")
    _profile(client, teacher, "Ms_Rao")
    tid = db.execute("SELECT id FROM users WHERE email = 'teacher@example.com'").fetchone()["id"]
    client.put(f"/api/admin/users/{tid}/role", headers=admin, json={"role": "teacher"})
    cls = client.post("/api/classes", headers=teacher, json={"name": "9B"}).json()
    assert cls["league_pass"] is False
    early = _signup(client, "early@example.com")
    _profile(client, early, "Early_1")
    client.post("/api/classes/join", headers=early, json={"code": cls["code"]})
    assert _forecast(client, early, ev).status_code == 403

    # Only the class's teacher can turn it on; it is audited.
    assert client.put(f"/api/classes/{cls['id']}/league-pass", headers=early, json={"on": True}).status_code == 403
    on = client.put(f"/api/classes/{cls['id']}/league-pass", headers=teacher, json={"on": True})
    assert on.status_code == 200 and on.json()["league_pass"] is True
    assert db.execute("SELECT count(*) AS n FROM audit_log WHERE entity = 'class_league_pass'").fetchone()["n"] == 1

    assert _forecast(client, early, ev).status_code == 200
    state = client.get("/api/me/pass", headers=early).json()
    assert state["has_pass"] and state["from_class"] and state["level"] == 1 and state["moment"] is True
    # Students who join later get it too.
    late = _signup(client, "late@example.com")
    _profile(client, late, "Late_1")
    client.post("/api/classes/join", headers=late, json={"code": cls["code"]})
    assert _forecast(client, late, ev).status_code == 200
    # The teacher themself never needs it.
    assert _forecast(client, teacher, ev).status_code == 200


def test_classroom_mode_and_the_daily_are_never_gated(db, client, ready, pass_required):
    admin = ready["admin"]
    teacher = _signup(client, "teacher@example.com")
    _profile(client, teacher, "Ms_Rao")
    tid = db.execute("SELECT id FROM users WHERE email = 'teacher@example.com'").fetchone()["id"]
    client.put(f"/api/admin/users/{tid}/role", headers=admin, json={"role": "teacher"})
    cls = client.post("/api/classes", headers=teacher, json={"name": "9B"}).json()
    h = _signup(client, "s1@example.com")
    _profile(client, h, "Asha_07")
    client.post("/api/classes/join", headers=h, json={"code": cls["code"]})
    assert client.get("/api/me/pass", headers=h).json()["has_pass"] is False
    sid = client.post(f"/api/classes/{cls['id']}/sessions", headers=teacher).json()["id"]
    assert client.post(f"/api/sessions/{sid}/answer", headers=h, json={"low": -90, "high": 90}).status_code == 200
    day = client.get("/api/play/daily").json()
    answers = [{"card_id": c["id"], "low": c["min_value"], "high": c["max_value"]} for c in day["cards"]]
    assert client.post("/api/play/rounds", headers=h, json={"kind": "daily", "answers": answers}).json()["saved"] is True


def test_live_league_is_open_to_everyone_while_the_pass_is_off(db, client, ready):
    """7 Dec: with the card games hidden, LEAGUE_PASS_REQUIRED is unset and
    every signed-in student can forecast. Nothing is unlocked, so there is no
    badge and no unlock moment; the earned rule is kept for the switch."""
    ev, _ = _open_event(client, ready["admin"])
    h = _signup(client, "new@example.com")
    _profile(client, h, "Riya_07")
    state = client.get("/api/me/pass", headers=h).json()
    assert state["has_pass"] is True and state["open_to_all"] is True and state["level"] == 1
    assert _forecast(client, h, ev).status_code == 200
    client.post("/api/me/steps/guide", headers=h)
    client.post(f"/api/practice/cases/{ready['code']}/attempt", headers=h,
                json={"mystery": True, "ranges": _ranges(rev=(-50, 90))})
    state = client.get("/api/me/pass", headers=h).json()
    assert state["level"] == 2 and state["moment"] is False
    assert client.get("/api/league/config").json()["league_pass_required"] is False
    # Signed out is still signed out.
    assert _forecast(client, {}, ev).status_code == 401


def test_the_switch_brings_the_level_2_gate_back(db, client, ready, monkeypatch):
    from app.config import get_settings
    monkeypatch.setenv("LEAGUE_PASS_REQUIRED", "true")
    get_settings.cache_clear()
    try:
        ev, _ = _open_event(client, ready["admin"])
        h = _signup(client, "new@example.com")
        _profile(client, h, "Riya_07")
        state = client.get("/api/me/pass", headers=h).json()
        assert state["has_pass"] is False and state["open_to_all"] is False
        assert _forecast(client, h, ev).status_code == 403
        assert client.get("/api/league/config").json()["league_pass_required"] is True
    finally:
        monkeypatch.delenv("LEAGUE_PASS_REQUIRED")
        get_settings.cache_clear()


# ---------- The contrarian bonus ----------

def _league_crowd(client, ready, n, hits):
    """n forecasters on a live league company; the first `hits` catch revenue
    growth (actual 12), the rest miss it far below. Everyone gets the pass."""
    admin = ready["admin"]
    ev, items = _open_event(client, admin)
    people = []
    for i in range(n):
        h = _signup(client, f"f{i}@example.com")
        _profile(client, h, f"Fc_{i}")
        give_league_pass(client, h)
        rev = (10.0, 14.0) if i < hits else (1.0, 2.0)
        assert _forecast(client, h, ev, rev=rev).status_code == 200
        people.append(h)
    return ev, items, people


def _score(db, client, admin, ev, items):
    t = db.execute("SELECT (now() - interval '1 second') AS t").fetchone()["t"].isoformat()
    client.patch(f"/api/admin/events/{ev}", json={"lock_at": t}, headers=admin)
    client.put(f"/api/admin/events/{ev}/results", headers=admin,
               json=[dict(i, value=v) for i, v in zip(items, (12.0, 14.0))])
    assert client.post(f"/api/admin/events/{ev}/score", headers=admin).status_code == 200


def test_contrarian_bonus_in_the_live_league(db, client, ready):
    ev, items, people = _league_crowd(client, ready, n=5, hits=1)
    _score(db, client, ready["admin"], ev, items)
    mine = client.get(f"/api/league/events/{ev}/my-result", headers=people[0]).json()
    rev = next(m for m in mine["metrics"] if m["metric_key"] == "revenue_growth_yoy")
    margin = next(m for m in mine["metrics"] if m["metric_key"] == "operating_margin")
    # 4 of 5 missed: min(10, 20 x (0.8 - 0.5)) = 6.0, inside the points.
    assert rev["contrarian_bonus"] == 6.0
    base = scoring.score_metric("revenue_growth_yoy", 10.0, 14.0, 12.0, 10.0, scoring.ScoringConfig()).points
    assert rev["points"] == pytest.approx(base + 6.0)
    assert rev["explanations"][-1] == "Most ranges missed this one. Yours caught it: +6."
    assert margin["contrarian_bonus"] == 0.0  # everyone caught the margin
    missed = client.get(f"/api/league/events/{ev}/my-result", headers=people[1]).json()
    assert all(m["contrarian_bonus"] == 0.0 for m in missed["metrics"])  # a miss never earns it
    assert not any("Most ranges" in line for m in missed["metrics"] for line in m["explanations"])


def test_no_contrarian_bonus_below_five_forecasters(db, client, ready):
    ev, items, people = _league_crowd(client, ready, n=4, hits=1)
    _score(db, client, ready["admin"], ev, items)
    mine = client.get(f"/api/league/events/{ev}/my-result", headers=people[0]).json()
    assert all(m["contrarian_bonus"] == 0.0 and m["rare_catch"] is None for m in mine["metrics"])


def test_rare_catch_on_a_league_result(db, client, ready):
    # Five forecasters all catch the margin; the first has the narrowest range.
    admin = ready["admin"]
    ev, items = _open_event(client, admin)
    people = []
    for i in range(5):
        h = _signup(client, f"r{i}@example.com")
        _profile(client, h, f"Rc_{i}")
        give_league_pass(client, h)
        assert _forecast(client, h, ev, margin=(13.5 - i, 14.5 + i)).status_code == 200
        people.append(h)
    _score(db, client, admin, ev, items)
    first = client.get(f"/api/league/events/{ev}/my-result", headers=people[0]).json()
    assert next(m for m in first["metrics"] if m["metric_key"] == "operating_margin")["rare_catch"] == 100
    widest = client.get(f"/api/league/events/{ev}/my-result", headers=people[4]).json()
    assert next(m for m in widest["metrics"] if m["metric_key"] == "operating_margin")["rare_catch"] is None


# ---------- The rare catch on a card ----------

def test_rare_catch_on_a_card(db, client, ready):
    cards = client.get("/api/play/cards").json()
    card = cards[0]
    wide = {"low": card["min_value"], "high": card["max_value"]}
    for i in range(4):
        h = _signup(client, f"p{i}@example.com")
        _profile(client, h, f"Pl_{i}")
        client.post("/api/play/rounds", headers=h, json={"kind": "quick", "answers": [dict(wide, card_id=card["id"])]})
    actual = client.post(f"/api/play/cards/{card['id']}/reveal", json=wide).json()["actual"]
    narrow = client.post(f"/api/play/cards/{card['id']}/reveal", json={"low": actual - 0.5, "high": actual + 0.5}).json()
    assert narrow["hit"] is True and narrow["rare_catch"] == 100
    # Only four players before: no line at all.
    db.execute("DELETE FROM card_answers WHERE user_id = (SELECT min(user_id) FROM card_answers)")
    again = client.post(f"/api/play/cards/{card['id']}/reveal", json={"low": actual - 0.5, "high": actual + 0.5}).json()
    assert again["rare_catch"] is None


# ---------- The season map ----------

def test_season_map_moves_forward_only(db, client, ready):
    h = _signup(client, "map@example.com")
    _profile(client, h, "Map_1")
    empty = client.get("/api/me/season-map", headers=h).json()
    assert empty["steps"] == 0 and empty["total"] == 60 and empty["today_cap"] == 5 and empty["sample"] is False
    cards = client.get("/api/play/cards").json()
    # Narrow ranges that catch: inside and 50+ points.
    answers = []
    for c in cards:
        actual = client.post(f"/api/play/cards/{c['id']}/reveal", json={"low": c["min_value"], "high": c["max_value"]}).json()["actual"]
        answers.append({"card_id": c["id"], "low": actual - 1, "high": actual + 1})
    client.post("/api/play/rounds", headers=h, json={"kind": "quick", "answers": answers})
    played = client.get("/api/me/season-map", headers=h).json()
    assert played["steps"] == len(cards) == played["today_steps"]
    # A wide range that catches (under 50 points) moves nothing.
    db.execute("UPDATE card_answers SET points = 40")
    assert client.get("/api/me/season-map", headers=h).json()["steps"] == len(cards)  # never back


def test_season_map_is_a_still_sample_for_consent_pending(db, client, ready):
    h = _signup(client, "young@example.com")
    _profile(client, h, "Young_1", "under_18")
    m = client.get("/api/me/season-map", headers=h).json()
    assert m["sample"] is True and m["steps"] == 0
    assert db.execute("SELECT count(*) AS n FROM season_map").fetchone()["n"] == 0
