"""Phase 25: typed answers (SKYLINE_TYPED). Day 1 only; five turns since phase 26."""
import json
from pathlib import Path

import pytest

from app.config import get_settings
from app.services import skyline, skyline_match

TRIES = json.loads((Path(__file__).parent / "data" / "skyline_typed_tries.json").read_text(encoding="utf-8"))
TYPED = json.loads((Path(__file__).resolve().parent.parent / "data" / "skyline_typed.json").read_text(encoding="utf-8"))


@pytest.fixture
def typed(monkeypatch):
    monkeypatch.setenv("SKYLINE_ENABLED", "true")
    monkeypatch.setenv("SKYLINE_TYPED", "true")
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


def _turns():
    return TYPED["days"][0]["turns"]


def test_each_question_is_short_with_at_least_60_answers():
    for tr in _turns():
        assert tr["kind"] == "typed"
        assert len(tr["story"].split()) <= 20 and len(tr["question"].split()) <= 12
        assert len(tr["answers"]) >= 60
        assert {a["tier"] for a in tr["answers"]} == {0, 1, 2, 3}
        for a in tr["answers"]:
            assert a["why"] and a["say"] and all(len(s.split()) <= 6 for s in a["say"])
        assert skyline._real_answer(tr) is not None
        assert "wikipedia" not in tr["real"]["source"]


def test_no_way_of_saying_it_belongs_to_two_answers():
    for tr in _turns():
        seen = {}
        for a in tr["answers"]:
            for s in a["say"]:
                for k in (("w", skyline_match.words(s)), ("j", skyline_match.joined(s))):
                    assert k[1], s
                    assert seen.setdefault(k, a["id"]) == a["id"], (tr["title"], s)


@pytest.mark.parametrize("t", [1, 2, 3, 4, 5])
def test_sensible_tries_written_before_the_list_are_accepted(t):
    tr = _turns()[t - 1]
    rows = TRIES[f"1:{t}"]
    sensible = [text for text, ok in rows if ok]
    assert len(rows) >= 80
    accepted = [text for text in sensible if skyline_match.match(tr["answers"], text).status == "accepted"]
    assert len(accepted) / len(sensible) >= 0.85
    for text, ok in rows:
        if not ok and text != "the backyard":  # a weak answer, on the list at 25
            assert skyline_match.match(tr["answers"], text).status != "accepted", text


def test_spelling_is_fixed_and_shown_but_one_real_answer_is_never_turned_into_another():
    places = _turns()[0]["answers"]
    by = {a["id"]: a for a in places}
    m = skyline_match.match(places, "weekley market")
    assert m.status == "accepted" and by[m.answer]["say"][0] == "haat" and m.corrected == "weekly market"
    assert by[skyline_match.match(places, "The Mill!").answer]["say"][0] == "mill workers"
    assert skyline_match.match(places, "mall").answer != skyline_match.match(places, "mill").answer
    assert skyline_match.match(places, "fare").status == "unknown"  # short words must be exact
    assert skyline_match.match(places, "   ").status == "unknown"
    assert skyline_match.match(places, "markets in villages").status == "unsure"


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
    miss = client.post("/api/skyline/days/1/turns/1/try", json={"clock": ready["clock"], "text": "the moon"}).json()
    assert miss == {"status": "unknown", "corrected": None, "choices": [], "result": None}
    kept = conn.execute("SELECT typed FROM skyline_misses WHERE day_n = 1 AND turn = 1").fetchall()
    assert [r[0] for r in kept][-1] == "the moon"  # a test database: misses kept, with nothing about who
    cols = {r[0] for r in conn.execute(
        "SELECT column_name FROM information_schema.columns WHERE table_name = 'skyline_misses'").fetchall()}
    assert cols == {"id", "day_n", "turn", "typed", "at"}
    unsure = client.post("/api/skyline/days/1/turns/1/try", json={"clock": ready["clock"], "text": "markets in villages"}).json()
    assert unsure["status"] == "unsure" and len(unsure["choices"]) == 2
    got = client.post("/api/skyline/days/1/turns/1/try", json={"clock": ready["clock"], "pick": unsure["choices"][0]["id"]}).json()
    assert got["status"] == "scored" and got["result"]["points"] in (85, 50)
    assert conn.execute("SELECT 1 FROM skyline_clocks WHERE id = %s", (ready["clock"],)).fetchone() is None
    ready = client.post("/api/skyline/days/1/turns/1/ready", json={"clocked": True}).json()
    res = client.post("/api/skyline/days/1/turns/1/try", json={"clock": ready["clock"], "text": "dhoby"}).json()
    assert res["status"] == "scored" and res["corrected"] == "dhobi"
    assert res["result"]["points"] == 100 and res["result"]["rare"] is True and res["result"]["versus"] == "beats"
    assert res["result"]["real"]["text"] and res["result"]["real"]["source"] is None
    real = client.post("/api/skyline/days/1/turns/1/try", json={"text": "door-to-door"}).json()
    assert real["result"]["versus"] == "matches" and real["result"]["points"] == 85


def test_late_or_empty_scores_zero_and_bad_choices_are_refused(client, typed, conn):
    ready = client.post("/api/skyline/days/1/turns/2/ready", json={"clocked": True}).json()
    conn.execute("UPDATE skyline_clocks SET started_at = now() - interval '40 seconds' WHERE id = %s", (ready["clock"],))
    late = client.post("/api/skyline/days/1/turns/2/try", json={"clock": ready["clock"], "text": "jingle"}).json()
    assert late["status"] == "scored" and late["result"]["points"] == 0
    assert client.post("/api/skyline/days/1/turns/2/try", json={}).json()["result"]["points"] == 0
    assert client.post("/api/skyline/days/1/turns/2/try", json={"pick": "zzzzzzzz"}).status_code == 422


def test_finish_a_typed_day_out_of_500(client, typed):
    out = client.post("/api/skyline/days/1/finish", json={"answers": [
        {"t": 1, "text": "dhobi"}, {"t": 2, "text": "radio", "timed_out": False}, {"t": 3, "text": "bath soap"},
        {"t": 4, "text": "soda ash plant"}, {"t": 5, "text": "glass"}]}).json()
    assert out["points"] == [100, 85, 85, 100, 100] and out["total"] == 470 and "name_bonus" not in out
    assert out["not_saved_reason"] == "preview" and out["company"] == "Nirma"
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
