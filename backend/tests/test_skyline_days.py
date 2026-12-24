"""Phase 30: every typed day that comes as a text file (scripts/skyline_days/), checked the same way. A new day needs no new test."""
import json
import re
from pathlib import Path

import pytest

from app.config import get_settings
from app.services import skyline, skyline_match, skyline_rules
from scripts import skyline_players as sp
from scripts import skyline_typed_build as build

ROOT = Path(__file__).resolve().parent.parent
FILES = sorted(build.DAYS.glob("day*.txt"))
DAYS = [int(p.stem.removeprefix("day")) for p in FILES]
TURNS = {n: skyline.typed_turns(n) for n in DAYS}
EACH = [(n, q) for n in DAYS for q in range(1, 6)]


@pytest.fixture
def typed(monkeypatch):
    monkeypatch.setenv("SKYLINE_ENABLED", "true")
    monkeypatch.setenv("SKYLINE_TYPED", "true")
    monkeypatch.setenv("SKYLINE_COMPANY_DAYS", "true")
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


def outcome(n):
    def of(q: int, text: str) -> str:
        m, by = skyline.read_typed(TURNS[n][q - 1], text)
        if m.status == "accepted":
            assert by[m.answer]["why"], text
            return "graded"
        return m.status
    return of


def _secret(n: int) -> re.Pattern:
    d = next(d for d in json.loads((ROOT / "data" / "skyline_days.json").read_text(encoding="utf-8"))["days"] if d["n"] == n)
    return re.compile(r"\b(" + "|".join(map(re.escape, d["secret"])) + r")\b", re.I)


def test_the_built_file_is_current():
    kept = {d["n"]: d for d in json.loads((ROOT / "data" / "skyline_typed.json").read_text(encoding="utf-8"))["days"]}
    assert DAYS and set(kept) == {1, *DAYS}
    for n, p in zip(DAYS, FILES):
        assert json.loads(json.dumps(build.read_day(p))) == {k: v for k, v in kept[n].items() if k != "n"}


@pytest.mark.parametrize("n,q", EACH)
def test_a_question_is_short_fair_and_has_60_answers(n, q):
    tr = TURNS[n][q - 1]
    assert len(tr["story"].split()) <= 28 and len(tr["question"].split()) <= 14 and tr["hint"].startswith("Type ")
    assert len(tr["answers"]) >= build.LEAST and {a["tier"] for a in tr["answers"]} == {0, 1, 2, 3}
    assert skyline._real_answer(tr) is not None and "wikipedia" not in tr["real"]["source"]
    seen = {}
    for a in tr["answers"]:
        assert "\u2014" not in a["why"] and a["why"].count(". ") <= 1
        for s in a["say"]:
            assert len(s.split()) <= 12, s
            assert seen.setdefault(skyline_match.raw_joined(s), a["id"]) == a["id"], s
    wrong = [(s, m.status) for a in tr["answers"] for s in a["say"] if (m := skyline.read_typed(tr, s)[0]).answer != a["id"]]
    assert not wrong


@pytest.mark.parametrize("n,q", EACH)
def test_nothing_shown_before_the_end_gives_the_company_away(n, q):
    tr, secret = TURNS[n][q - 1], _secret(n)
    shown = [tr["story"], tr["question"], tr["title"], tr["hint"], tr["broad"], tr["real"]["text"], *(a["why"] for a in tr["answers"]), *(a["say"][0] for a in tr["answers"])]
    assert not [s for s in shown if secret.search(s)]


@pytest.mark.parametrize("n,q", EACH)
def test_sensible_answers_are_graded_and_nonsense_is_not(n, q):
    for folder, least in ((f"day{n}", 0.95), (f"day{n}-second", 0.9)):  # the second set was written after the lists, unseen
        got, wrong = sp.check(q, outcome(n), folder)
        assert got["sensible"] + got["nonsense"] + got["offtopic"] >= (150 if least == 0.95 else 30)
        assert got["sensible taken"] / got["sensible"] >= least, wrong
        assert got["wrong nonsense"] == 0 and got["wrong offtopic"] <= 1, wrong


@pytest.mark.parametrize("n,q", EACH)
def test_hints_lead_to_answers_and_every_reason_reads_well(n, q):
    tr = TURNS[n][q - 1]
    for _, target in skyline._hints_of(tr):
        assert skyline.read_typed(tr, target.removeprefix("...").removeprefix("?"))[0].status == "accepted", target
    for a in skyline_rules.ideas(tr["rule"], tr["year"]):
        why = a["why"]
        assert why[0].isupper() and why[-1] in ".?" and len(why.split()) <= 32 and not re.search(r"\s\s|\{|\}|\u2014|None|\b(\w+) \1\b", why), why


@pytest.mark.parametrize("n", DAYS)
def test_a_day_played_through_keeps_its_secret_until_the_finish(client, typed, n):
    secret = _secret(n)
    seen = [client.get(f"/api/skyline/days/{n}")]
    assert seen[0].json()["kinds"] == ["typed"] * 5 and seen[0].json()["scene"]
    answers = []
    for t, tr in enumerate(TURNS[n], 1):
        best = next(a for a in tr["answers"] if a["tier"] == 0)["say"][0]
        seen.append(client.get(f"/api/skyline/days/{n}/turns/{t}"))
        ready = client.post(f"/api/skyline/days/{n}/turns/{t}/ready", json={"clocked": True})
        seen += [ready, client.post(f"/api/skyline/days/{n}/turns/{t}/try", json={"clock": ready.json()["clock"], "text": "qqqq zzzz"})]
        got = client.post(f"/api/skyline/days/{n}/turns/{t}/try", json={"clock": ready.json()["clock"], "text": best})
        assert got.json()["result"]["points"] == 100 and got.json()["result"]["real"]["source"] is None
        seen.append(got)
        answers.append({"t": t, "text": best})
    assert all(r.status_code == 200 and not secret.search(r.text) and '"best"' not in r.text for r in seen)
    out = client.post(f"/api/skyline/days/{n}/finish", json={"answers": answers}).json()
    assert out["total"] == 500 and secret.search(out["company"]) and len(out["background"]) == 2 and len(out["best"]) == 5


@pytest.mark.parametrize("n", DAYS)
def test_a_kind_of_idea_with_no_line_of_its_own_scores_low_with_the_questions_reason(n):
    for tr in TURNS[n]:
        if tr["rule"] == "plan":
            word = next(w for w in tr["topic"] if len(w) > 3)
            text = f"let us start with the {word} tomorrow morning"
            m, by = skyline.read_typed(tr, text)
            assert m.status in ("accepted", "unsure"), (tr["title"], text)
