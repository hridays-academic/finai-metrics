"""Phase 28: almost any sensible answer is graded, from a shared dictionary of ideas and each question's own rule."""
import json
import re
from pathlib import Path

import pytest

from app.config import get_settings
from app.services import skyline, skyline_rules
from scripts import skyline_players as sp

ROOT = Path(__file__).resolve().parent.parent
TURNS = skyline.typed_turns(1)


@pytest.fixture
def typed(monkeypatch):
    monkeypatch.setenv("SKYLINE_ENABLED", "true")
    monkeypatch.setenv("SKYLINE_TYPED", "true")
    monkeypatch.setenv("SKYLINE_COMPANY_DAYS", "true")
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


def outcome(q: int, text: str) -> str:
    m, by = skyline.read_typed(TURNS[q - 1], text)
    if m.status == "accepted":
        assert by[m.answer]["why"], text
        return "graded"
    return m.status


@pytest.mark.parametrize("folder", ["", "second", "third", "fourth", "fifth"])
@pytest.mark.parametrize("q", [1, 2, 3, 4, 5])
def test_sensible_answers_are_graded_and_nonsense_is_not(q, folder):
    n, wrong = sp.check(q, outcome, folder)
    assert n["sensible taken"] / n["sensible"] >= 0.93, wrong  # 28 of 30 in the smallest set
    assert n["wrong nonsense"] == 0 and n["wrong offtopic"] == 0, wrong


def test_the_dictionary_is_big_and_every_reason_reads_well():
    assert sum(len(g["i"]) for g in skyline_rules.book()["groups"]) >= 2000
    for tr in TURNS:
        ids = [a["id"] for a in tr["answers"]]
        more = skyline._answers_of(tr["rule"], tr["year"])
        assert len(set(ids)) == len(ids) and not set(ids) & set(more)
        for a in more.values():
            why = a["why"]
            assert a["tier"] in (0, 1, 2, 3)
            assert why[0].isupper() and why[-1] in ".?" and len(why.split()) <= 32, why
            assert not re.search(r"\s\s|\{|\}|—|%|None|\b(\w+) \1\b", why), why


def test_every_hint_leads_to_an_answer():
    for tr in TURNS:
        by = {a["id"] for a in tr["answers"]} | set(skyline._answers_of(tr["rule"], tr["year"]))
        for _, target in skyline_rules.hints(tr["rule"]):
            if target.startswith("...@"):
                assert "s-" + target[4:] in by, target
                continue
            m, _ = skyline.read_typed(tr, target.removeprefix("...?"))
            assert m.status == "accepted", (tr["rule"], target, m.status)


def test_having_no_idea_is_not_an_answer():
    for q in range(1, 6):
        for text in ("dont know", "I don't know", "no idea", "idk", "help", "I'm not sure", "nothing", "hello"):
            assert outcome(q, text) == "unknown", (q, text)


@pytest.mark.parametrize("text,reason", [("shit", "rude"), ("sell it to virat kohli", "people")])
def test_rude_words_and_real_people_are_turned_away_politely(client, typed, text, reason):
    r = client.post("/api/skyline/days/1/turns/1/try", json={"text": text}).json()
    assert r["status"] == "blocked" and r["reason"] == reason and r["result"] is None


def test_real_but_off_the_question_and_unknown_cost_nothing(client, typed):
    ready = client.post("/api/skyline/days/1/turns/1/ready", json={"clocked": True}).json()
    for text, status in (("banana", "real"), ("qqqq zzzz", "unknown")):
        r = client.post("/api/skyline/days/1/turns/1/try", json={"clock": ready["clock"], "text": text}).json()
        assert r["status"] == status and r["result"] is None
    got = client.post("/api/skyline/days/1/turns/1/try", json={"clock": ready["clock"], "text": "the moon"}).json()
    assert got["status"] == "scored" and got["result"]["points"] == 25


def test_a_dictionary_answer_scores_the_same_at_the_end(client, typed):
    text = "at the gate of a government office"
    one = client.post("/api/skyline/days/1/turns/1/try", json={"text": text}).json()["result"]["points"]
    out = client.post("/api/skyline/days/1/finish", json={"answers": [{"t": 1, "text": text}] + [{"t": t, "timed_out": True} for t in range(2, 6)]}).json()
    assert one == out["points"][0] == 85


def test_nothing_typed_is_kept_on_the_live_site(client, typed, conn, monkeypatch):
    conn.execute("DELETE FROM skyline_misses")
    monkeypatch.setattr(skyline, "preview_allowed", lambda: False)
    monkeypatch.setattr(skyline, "playable", lambda *a, **k: True)
    for text, status in (("banana", "real"), ("qqqq zzzz", "unknown"), ("shit", "blocked")):
        assert client.post("/api/skyline/days/1/turns/1/try", json={"text": text}).json()["status"] == status
    assert conn.execute("SELECT count(*) FROM skyline_misses").fetchone()[0] == 0


def test_the_dictionary_never_reaches_the_browser(client, typed):
    brief = client.get("/api/skyline/days/1/turns/1").json()
    assert "rule" not in brief and "answers" not in brief
    r = client.post("/api/skyline/days/1/turns/1/try", json={"text": "qqqq zzzz"}).json()
    assert set(r) == {"status", "reason", "corrected", "why", "choices", "result"} and r["why"] is None
    front = ROOT.parent / "frontend"
    for f in [*(front / "src").rglob("*.ts*"), *(front / "public").rglob("*.js*")]:
        assert "skyline_ideas" not in f.read_text(encoding="utf-8", errors="ignore"), f
    assert json.loads((ROOT / "data" / "skyline_ideas.json").read_text(encoding="utf-8"))["note"]
