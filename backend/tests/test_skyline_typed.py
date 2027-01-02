"""Phase 25: typed answers (SKYLINE_TYPED). Day 1 only; five turns since phase 26."""
import json
from pathlib import Path

import pytest

from app.config import get_settings
from app.services import rate_limit, skyline, skyline_match
from scripts import skyline_typed_build as build, skyline_typed_lists as lists

TRIES = json.loads((Path(__file__).parent / "data" / "skyline_typed_tries.json").read_text(encoding="utf-8"))
TYPED = json.loads((Path(__file__).resolve().parent.parent / "data" / "skyline_typed.json").read_text(encoding="utf-8"))


@pytest.fixture
def typed(monkeypatch):
    monkeypatch.setenv("SKYLINE_ENABLED", "true")
    monkeypatch.setenv("SKYLINE_TYPED", "true")
    monkeypatch.setenv("SKYLINE_COMPANY_DAYS", "true")
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


def match(tr, text):
    return skyline.read_typed(tr, text)[0]


def _turns():
    return TYPED["days"][0]["turns"]


def test_each_question_is_short_with_at_least_60_answers():
    for tr in _turns():
        assert tr["kind"] == "typed"
        assert len(tr["story"].split()) <= 24 and len(tr["question"].split()) <= 12
        assert tr["hint"].startswith("Type a")  # the kind of answer wanted, shown in the box
        assert len(tr["answers"]) >= 60
        assert {a["tier"] for a in tr["answers"]} == {0, 1, 2, 3}
        for a in tr["answers"]:
            assert a["why"] and a["say"] and all(len(s.split()) <= 8 for s in a["say"])
        assert skyline._real_answer(tr) is not None
        assert "wikipedia" not in tr["real"]["source"]


def test_scores_follow_the_three_checks_and_the_real_choice_gets_no_favour():
    assert [build.tier(c) for c in ("GCK+", "GCK", "GC", "GK", "CK", "G", "C", "K", "-", "?")] == [0, 1, 2, 2, 2, 3, 3, 3, 3, 3]
    for tr, rows, checks in zip(_turns(), (lists.PLACES, lists.TRY_IT, lists.PRODUCTS, lists.COSTS, lists.INDUSTRY), lists.CHECKS):
        assert len(checks) == 3
        assert [a["tier"] for a in tr["answers"]] == [build.tier(r[0]) for r in rows]  # the built file is current
    # What it really did last scores 50: a sound business, but it uses none of the soda ash or salt.
    assert [skyline._real_answer(tr)["tier"] for tr in _turns()] == [1, 1, 1, 1, 2]


def test_each_answer_as_written_is_that_answer():
    for tr in _turns():
        seen = {}
        for a in tr["answers"]:
            assert a["why"].count(". ") <= 1 and "\u2014" not in a["why"]
            for s in a["say"]:
                assert seen.setdefault(skyline_match.raw_joined(s), a["id"]) == a["id"], (tr["title"], s)
                m = match(tr, s)
                assert m.status == "accepted" and m.answer == a["id"] and m.said, (tr["title"], s)


@pytest.mark.parametrize("t", [1, 2, 3, 4, 5])
def test_sensible_tries_written_before_the_list_are_accepted(t):
    tr = _turns()[t - 1]
    rows = TRIES[f"1:{t}"]
    sensible = [text for text, ok in rows if ok]
    assert len(rows) >= 80
    accepted = [text for text in sensible if match(tr, text).status == "accepted"]
    assert len(accepted) / len(sensible) >= 0.95
    for text, ok in rows:
        if not ok and text not in ("moon", "elephant", "dragons"):  # phase 28: a funny answer is graded, low
            assert match(tr, text).status != "accepted", text


def test_spelling_is_fixed_and_shown_but_one_real_answer_is_never_turned_into_another():
    shop = _turns()[0]
    by = {a["id"]: a for a in shop["answers"]}
    m = match(shop, "weekley market")
    assert m.status == "accepted" and by[m.answer]["say"][0] == "weekly market" and m.corrected == "weekly market"
    assert by[match(shop, "The Mill!").answer]["say"][0] == "mill workers"
    assert match(shop, "mall").answer != match(shop, "mill").answer
    assert match(shop, "   ").status == "unknown"
    assert match(shop, "poor villages").status == "unsure"
    assert match(shop, "banana").status == "real"  # a real word is not a slip of "baniya"


def test_a_list_of_guesses_in_one_go_never_gets_the_best():
    tr = _turns()[0]
    m, by = skyline.read_typed(tr, "dhobi laundry well mill temple school")
    assert all(by[c]["tier"] >= 2 for c in m.choices or [m.answer])


def test_too_broad_and_out_of_its_time_are_accepted_with_a_reason():
    for t, text in ((1, "online"), (1, "shop"), (2, "advertise"), (2, "instagram"), (2, "make it better"), (4, "cut costs"), (4, "make it cheaper")):
        tr = _turns()[t - 1]
        m = match(tr, text)
        a = next(a for a in tr["answers"] if a["id"] == m.answer)
        assert a["tier"] in (2, 3), text
    online = _turns()[0]["answers"]
    assert next(a for a in online if "online" in a["say"])["why"].startswith("Not in 1969!")


def test_the_list_never_reaches_the_browser_before_the_turn_is_over(client, typed):
    day = client.get("/api/skyline/days/1").json()
    assert day["kinds"] == ["typed"] * 5 and day["turns"] == 5
    brief = client.get("/api/skyline/days/1/turns/1").json()
    ready = client.post("/api/skyline/days/1/turns/1/ready", json={"clocked": True}).json()
    blob = json.dumps([day, brief, ready]).lower()
    assert brief["question"] and brief["story"]
    for word in ("dhobi", "kirana", "door to door", "answers", "\"why\"", "say"):
        assert word not in blob


def test_a_typed_turn_from_miss_to_score(client, typed, conn):
    ready = client.post("/api/skyline/days/1/turns/1/ready", json={"clocked": True}).json()
    miss = client.post("/api/skyline/days/1/turns/1/try", json={"clock": ready["clock"], "text": "banana"}).json()
    assert miss == {"status": "real", "reason": None, "corrected": None, "why": None, "choices": [], "result": None}
    kept = conn.execute("SELECT typed FROM skyline_misses WHERE day_n = 1 AND turn = 1").fetchall()
    assert "banana" in [r[0] for r in kept]  # a test database: misses kept, with nothing about who
    cols = {r[0] for r in conn.execute(
        "SELECT column_name FROM information_schema.columns WHERE table_name = 'skyline_misses'").fetchall()}
    assert cols == {"id", "day_n", "turn", "typed", "at"}
    unsure = client.post("/api/skyline/days/1/turns/1/try", json={"clock": ready["clock"], "text": "poor villages"}).json()
    assert unsure["status"] == "unsure" and len(unsure["choices"]) == 2
    got = client.post("/api/skyline/days/1/turns/1/try", json={"clock": ready["clock"], "pick": unsure["choices"][0]["id"]}).json()
    assert got["status"] == "scored" and got["result"]["points"] in (85, 50)
    assert conn.execute("SELECT 1 FROM skyline_clocks WHERE id = %s", (ready["clock"],)).fetchone() is None
    ready = client.post("/api/skyline/days/1/turns/1/ready", json={"clocked": True}).json()
    res = client.post("/api/skyline/days/1/turns/1/try", json={"clock": ready["clock"], "text": "dhoby"}).json()
    assert res["status"] == "scored" and res["corrected"] == "dhobi"
    assert res["result"]["points"] == 100 and res["result"]["rare"] is True and "versus" not in res["result"]
    assert res["result"]["real"]["text"] and res["result"]["real"]["source"] is None
    real = client.post("/api/skyline/days/1/turns/1/try", json={"text": "door-to-door"}).json()
    assert real["result"]["plan"] == "door to door" and real["result"]["points"] == 85


def test_late_or_empty_scores_zero_and_bad_choices_are_refused(client, typed, conn):
    ready = client.post("/api/skyline/days/1/turns/2/ready", json={"clocked": True}).json()
    conn.execute("UPDATE skyline_clocks SET started_at = now() - interval '2 minutes' WHERE id = %s", (ready["clock"],))
    late = client.post("/api/skyline/days/1/turns/2/try", json={"clock": ready["clock"], "text": "jingle"}).json()
    assert late["status"] == "scored" and late["result"]["points"] == 0
    assert client.post("/api/skyline/days/1/turns/2/try", json={}).json()["result"]["points"] == 0
    assert client.post("/api/skyline/days/1/turns/2/try", json={"pick": "zzzzzzzz"}).status_code == 422


def test_time_an_answer_spends_on_a_slow_line_is_not_the_players(client, typed, conn):
    """The page's clock waits while an answer is checked; the server only sees the seconds pass (pilot check, 30 Dec)."""
    ready = client.post("/api/skyline/days/1/turns/2/ready", json={"clocked": True}).json()
    conn.execute("UPDATE skyline_clocks SET started_at = now() - interval '50 seconds' WHERE id = %s", (ready["clock"],))
    r = client.post("/api/skyline/days/1/turns/2/try", json={"clock": ready["clock"], "text": "jingle"}).json()
    assert r["status"] == "scored" and r["result"]["points"] > 0


def _seconds_to_start(conn, clock):
    return conn.execute("SELECT extract(epoch FROM started_at - now()) FROM skyline_clocks WHERE id = %s", (clock,)).fetchone()[0]


def test_the_clock_waits_for_the_ready_countdown_and_ready_starts_it_sooner(client, typed, conn):
    """2 Jan 2027: the page asks for its clock as the five seconds begin; tapping Ready brings the start forward, never back."""
    url = "/api/skyline/days/1/turns/2"
    clock = client.post(f"{url}/ready", json={"clocked": True, "wait": 5}).json()["clock"]
    assert 4 < _seconds_to_start(conn, clock) <= 5
    assert client.post(f"{url}/begin", json={"clock": clock}).status_code == 204
    began = _seconds_to_start(conn, clock)
    assert -1 < began <= 0
    conn.execute("UPDATE skyline_clocks SET started_at = now() - interval '20 seconds' WHERE id = %s", (clock,))
    client.post(f"{url}/begin", json={"clock": clock})
    assert _seconds_to_start(conn, clock) <= -20  # a second tap gives nothing back
    assert client.post(f"{url}/ready", json={"clocked": True, "wait": 60}).status_code == 422
    free = client.post(f"{url}/ready", json={"clocked": False, "wait": 5}).json()
    assert free["clock"] is None


def test_an_answer_sent_again_after_a_lost_reply_scores_the_same(client, typed):
    ready = client.post("/api/skyline/days/1/turns/2/ready", json={"clocked": True}).json()
    body = {"clock": ready["clock"], "game": ready["game"], "text": "jingle"}
    first, again = (client.post("/api/skyline/days/1/turns/2/try", json=body).json() for _ in range(2))
    assert first["result"]["points"] == again["result"]["points"] > 0


def test_finish_a_typed_day_out_of_500(client, typed):
    out = client.post("/api/skyline/days/1/finish", json={"answers": [
        {"t": 1, "text": "dhobi"}, {"t": 2, "text": "radio", "timed_out": False}, {"t": 3, "text": "bath soap"},
        {"t": 4, "text": "soda ash plant"}, {"t": 5, "text": "leather"}]}).json()
    assert out["points"] == [100, 85, 85, 100, 100] and out["total"] == 470 and "name_bonus" not in out
    assert out["not_saved_reason"] == "preview" and out["company"] == "Nirma"
    assert len(out["background"]) == 2 and all(len(l.split()) <= 20 for l in out["background"])  # the company card
    assert len(out["turn_sources"]) == 5 and all(s and s[0].startswith("https://") for s in out["turn_sources"])


def test_the_name_never_reaches_the_browser_before_the_end(client, typed):
    blob = [client.get("/api/skyline/days/1").json()]
    for t in range(1, 6):
        blob.append(client.get(f"/api/skyline/days/1/turns/{t}").json())
        ready = client.post(f"/api/skyline/days/1/turns/{t}/ready", json={"clocked": False}).json()
        blob += [ready, client.post(f"/api/skyline/days/1/turns/{t}/try", json={"text": "qqqq zzzz"}).json()]
        best = next(a for a in _turns()[t - 1]["answers"] if a["tier"] == 0)["say"][0]
        blob.append(client.post(f"/api/skyline/days/1/turns/{t}/try", json={"text": best}).json())
    text = json.dumps(blob).lower()
    assert "nirma" not in text and "karsanbhai" not in text and "nirupama" not in text
    assert client.post("/api/skyline/days/1/finish", json={"answers": [{"t": 1, "text": "dhobi"}]}).status_code == 422


def test_the_old_format_stays_when_typed_is_off(client, monkeypatch):
    monkeypatch.setenv("SKYLINE_ENABLED", "true")
    monkeypatch.delenv("SKYLINE_TYPED", raising=False)
    get_settings.cache_clear()
    try:
        assert client.get("/api/skyline/days/1").json()["kinds"] == ["move", "call", "move", "call", "move"]
    finally:
        get_settings.cache_clear()


def test_a_turn_without_the_clock_has_a_note_too_and_its_time_is_never_checked(client, typed, conn):
    ready = client.post("/api/skyline/days/1/turns/3/ready", json={"clocked": False}).json()
    assert ready["clock"] is None and ready["game"].startswith("free-")
    conn.execute("UPDATE skyline_clocks SET started_at = now() - interval '40 minutes' WHERE id = %s", (ready["game"],))
    got = client.post("/api/skyline/days/1/turns/3/try", json={"game": ready["game"], "text": "soap"}).json()
    assert got["status"] == "scored" and got["result"]["points"] == 85


@pytest.fixture
def limited(typed, monkeypatch, conn):
    """The limits as they are on the site (the suite runs without them)."""
    monkeypatch.setenv("AUTH_RATE_LIMITS_ENABLED", "true")
    get_settings.cache_clear()
    conn.execute("DELETE FROM rate_limit_buckets")
    # One fixed minute, so a run that crosses a minute boundary counts the same.
    monkeypatch.setattr(rate_limit.time, "time", lambda: 1_900_000_010)
    yield
    conn.execute("DELETE FROM rate_limit_buckets")
    monkeypatch.setenv("AUTH_RATE_LIMITS_ENABLED", "false")
    get_settings.cache_clear()


def test_forty_students_behind_one_connection_play_a_whole_day_at_once(client, limited):
    """A lesson: 40 players, one address, everyone's five turns inside one minute, with a wrong guess on each."""
    headers = {"x-real-ip": "203.0.113.9"}
    good = ["small shops", "jingle", "soap", "machines", "glass"]

    def ok(r):
        assert r.status_code == 200, (r.status_code, r.text)
        return r.json()

    calls = 0
    for part in range(2):  # both halves of the class
        for _ in range(20):
            ok(client.get("/api/skyline/today", headers=headers))
            ok(client.get("/api/skyline/days/1", headers=headers))
            for t in range(1, 6):
                ok(client.get(f"/api/skyline/days/1/turns/{t}", headers=headers))
                r = ok(client.post(f"/api/skyline/days/1/turns/{t}/ready", json={"clocked": True}, headers=headers))
                ok(client.post(f"/api/skyline/days/1/turns/{t}/try", json={"clock": r["clock"], "game": r["game"], "text": "zzzz qqqq"}, headers=headers))
                got = ok(client.post(f"/api/skyline/days/1/turns/{t}/try", json={"clock": r["clock"], "game": r["game"], "text": good[t - 1]}, headers=headers))
                assert got["result"]["points"] == 85
                calls += 4
            ok(client.post("/api/skyline/days/1/finish", json={"answers": [{"t": t, "text": good[t - 1]} for t in range(1, 6)]}, headers=headers))
            calls += 3
    assert calls == 40 * 23


def test_wrong_guesses_are_held_down_for_each_turn_in_play_and_nothing_else_is_loosened(client, limited):
    headers = {"x-real-ip": "203.0.113.10"}
    a = client.post("/api/skyline/days/1/turns/1/ready", json={"clocked": True}, headers=headers).json()["game"]
    b = client.post("/api/skyline/days/1/turns/1/ready", json={"clocked": True}, headers=headers).json()["game"]

    def guess(game, text="zzzz qqqq"):
        return client.post("/api/skyline/days/1/turns/1/try", json={"clock": game, "game": game, "text": text}, headers=headers).status_code

    codes = [guess(a) for _ in range(22)]
    assert codes[:20] == [200] * 20 and codes[20:] == [429, 429]
    assert guess(b) == 200  # a classmate's turn is untouched
    # A made-up turn, or none, shares the connection's own small allowance.
    loose = [guess(f"made-up-{i}") for i in range(62)]
    assert loose[:60] == [200] * 60 and loose[60:] == [429, 429]
    assert rate_limit.WINDOWS == [(60, 40), (3600, 600)] and rate_limit.AUTH_LIMITS["login"] == [(60, 20), (3600, 200)]


# ---------- Phase 30: the lists after the day ----------

def _day_one(client, **over):
    answers = [{"t": t, "text": x} for t, x in enumerate(("dhobi", "money back guarantee", "dishwash bar", "make soda ash", "leather"), 1)]
    for a in answers:
        a.update(over.get(f"t{a['t']}", {}))
    return client.post("/api/skyline/days/1/finish", json={"answers": answers}).json()


def test_the_best_answers_come_in_order_with_yours_in_its_place(client, typed):
    out = _day_one(client, t3={"text": None, "timed_out": True})
    assert [q["t"] for q in out["best"]] == [1, 2, 3, 4, 5]
    for q, tr, tier in zip(out["best"], _turns(), out["tiers"]):
        assert q["question"] == tr["question"] and q["real"]["text"] == tr["real"]["text"]
        tiers = [a["tier"] for a in q["answers"]]
        assert tiers == sorted(tiers) and len(tiers) >= 40 and all(a["why"] and a["text"] for a in q["answers"])
        assert len({a["text"].lower() for a in q["answers"]}) == len(q["answers"])
        assert set(q["answers"][0]) == {"text", "tier", "why"}  # no ids, spellings or notes
        assert q["mine"] is None if q["t"] == 3 else q["answers"][q["mine"]]["tier"] == tier


def test_an_idea_from_the_dictionary_takes_its_place_in_the_list(client, typed):
    tr = _turns()[0]
    ids = {a["id"] for a in tr["answers"]}
    text = next(x for idea in skyline.skyline_rules.ideas(tr["rule"], tr["year"]) if not idea.get("vague") for x in idea["say"][:1]
                if (m := skyline.read_typed(tr, x)[0]).status == "accepted" and m.answer not in ids)
    q = _day_one(client, t1={"text": text})["best"][0]
    assert q["answers"][q["mine"]]["text"].lower() == text.lower()
    assert [a["tier"] for a in q["answers"]] == sorted(a["tier"] for a in q["answers"])


def test_the_lists_never_come_before_the_end(client, typed):
    lists = {a["why"] for tr in _turns() for a in tr["answers"]}
    seen = [client.get("/api/skyline/today").text, client.get("/api/skyline/days/1").text]
    for t in range(1, 6):
        seen.append(client.get(f"/api/skyline/days/1/turns/{t}").text)
        seen.append(client.post(f"/api/skyline/days/1/turns/{t}/ready", json={"clocked": False}).text)
        seen.append(client.post(f"/api/skyline/days/1/turns/{t}/try", json={"text": "qqqq zzzz"}).text)
    for body in seen:
        assert '"best"' not in body and not any(w in body for w in lists)
    one = client.post("/api/skyline/days/1/turns/1/try", json={"text": "dhobi"}).text
    assert sum(w in one for w in lists) == 1  # a scored turn gives its own reason and no other
    # Another day's finish holds only that day.
    assert _day_one(client)["n"] == 1
    assert client.post("/api/skyline/days/1/finish", json={"answers": [{"t": 1, "text": "dhobi"}]}).status_code == 422
