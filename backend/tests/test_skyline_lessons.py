"""Phase 33: the days of ideas. The marking, and that an idea's name never shows before the question is over."""
import json
import re
from collections import Counter

import pytest

from app.config import get_settings
from app.services import skyline, skyline_lessons as lessons
from scripts import skyline_lessons_build as build, skyline_lessons_check as marks
import skyline_old  # noqa: E402 -- the check above puts scripts/ on the path
from tests.test_practice import ADMIN, _signup, admin_env  # noqa: F401 -- fixtures
from tests.test_skyline import _live_today, _profile

DAYS = lessons.days()
TURNS = [(d["n"], t, tr) for d in DAYS for t, tr in enumerate(d["turns"], 1)]
IDS = [f"{n}.{t}" for n, t, _ in TURNS]
# The questions from before phase 45: nobody plays them, and their judged answers still guard the marking.
OLD = [(int(q.split(".")[0]), int(q.split(".")[1]), tr) for q, tr in skyline_old.turns().items()]


@pytest.fixture
def on(monkeypatch):
    monkeypatch.setenv("SKYLINE_ENABLED", "true")
    monkeypatch.setenv("SKYLINE_TYPED", "true")
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


def right(tr, tier=None):
    return next(a for a in tr["answers"] if a["tier"] != lessons.WRONG and tier in (None, a["tier"]))["say"][0]


def _names(tr):
    x = lessons.idea(tr["idea"])
    return [x.name.lower(), tr["idea"], x.meaning.lower(), '"family":', '"idea":', '"ideas":']


# ---------- The content ----------

def test_the_built_file_is_current(tmp_path, monkeypatch):
    monkeypatch.setattr(build, "OUT", tmp_path / "out.json")
    build.main()
    assert json.loads((tmp_path / "out.json").read_text(encoding="utf-8")) == lessons.book()


def test_every_day_has_five_different_ideas_and_no_question_comes_twice():
    assert [d["n"] for d in DAYS] == list(range(1, len(DAYS) + 1)) and len(DAYS) >= 5
    used = [tr["idea"] for _, _, tr in TURNS]
    assert all(len(set(used[i:i + 50])) == len(used[i:i + 50]) for i in range(0, len(used), 5))  # no idea twice in ten days (phase 42)
    asked = [tr["question"] for _, _, tr in TURNS]
    assert len(set(asked)) == len(asked)
    family = {k: x["family"] for k, x in lessons.book()["ideas"].items()}
    assert all(len({family[t["idea"]] for t in d["turns"]}) >= 4 for d in DAYS)


@pytest.mark.parametrize("q", [tr["question"] for _, _, tr in TURNS])
def test_a_question_is_plain_and_asks_for_a_kind_of_thing(q):
    """Phase 45: 3 to 9 words, nothing in it that sounds like a worksheet."""
    assert 3 <= len(q.split()) <= 9
    assert not re.search(r"\b(even if|besides|that would|might|reason|way to|trick|problem|nicer|better|too much)\b", q.lower())


def test_the_old_questions_are_never_played():
    played = {tr["question"] for _, _, tr in TURNS}
    assert len(OLD) == 100 and not played & {tr["question"] for _, _, tr in OLD}
    assert all(d["n"] < 100 for d in lessons.book()["days"])


@pytest.mark.parametrize("n,t,tr", TURNS, ids=IDS)
def test_a_question_is_short_with_100_right_answers_and_a_sourced_example(n, t, tr):
    good = [a for a in tr["answers"] if a["tier"] != lessons.WRONG]
    assert tr["question"].startswith("Name ") and tr["question"].count(".") == 1  # one short sentence (phase 38)
    assert len(tr["question"].split()) <= 13 and len(good) >= 100 and {a["tier"] for a in good} == {0, 1, 2, 3}
    count = lambda tier: sum(a["tier"] == tier for a in good)
    # Counted in ways of saying since 2 Jan 2027: a row is split when its reason isn't true of every answer in it.
    share = lambda tier: sum(len(a["say"]) for a in good if a["tier"] == tier) / sum(len(a["say"]) for a in good)
    assert count(0) >= 2 and count(1) >= 6 and count(2) >= 15 and share(0) <= build.MOST_AT[0] and share(1) <= build.MOST_AT[1], (share(0), share(1))
    assert all(a["tier"] >= 2 for a in (*tr["more"], *([tr["makes"]] if "makes" in tr else [])))  # a rule gives 50 at most
    x = lessons.idea(tr["idea"])
    named = re.findall(r"\*(.+?)\*", tr["link"])
    assert len(named) == 1 and named[0].rstrip("s") in x.name.lower()  # one line from the question to its idea
    assert x.meaning.count(".") == 1 and x.example == tr["real"]["text"] and x.source.startswith("https://")
    for text in [tr["question"], tr["title"], tr["hint"], tr["link"], x.meaning, x.example, *([tr["kinds"]["why"]] if "kinds" in tr else []), *(a["why"] for a in tr["answers"])]:
        assert not re.search("[\u2014\u2013!]", text), text


@pytest.mark.parametrize("n,t,tr", TURNS, ids=IDS)
def test_every_way_of_saying_an_answer_finds_that_answer(n, t, tr):
    wrong = []
    for a in tr["answers"]:
        for s in a["say"]:
            m, by_id = lessons.read(tr, s)
            if m.answer != a["id"] or (m.status == "accepted") != (a["tier"] != lessons.WRONG):
                wrong.append((s, a["say"][0], m.status, m.answer and by_id[m.answer]["say"][0]))
    assert not wrong


def test_the_hard_levels_are_hard_to_get():
    """On every answer the imagined players typed: about 60% Lift-off, 30% Airborne, and few of the rest (phase 35)."""
    got, often = Counter(), []
    for n, t, tr in OLD:
        here = Counter()
        for folder in ("day", "unseen", "last", "final", "fresh"):
            path = marks.TESTS / f"{folder}{n}" / f"q{t}.txt"
            for text in marks.typed(path)["right"] if path.exists() else []:
                m, by_id = lessons.read(tr, text)
                if m.status == "accepted":
                    here[by_id[m.answer]["say"][0], by_id[m.answer]["tier"]] += 1
        for (say, tier), k in here.items():
            got[tier] += k
            if k > 2 and tier < 2:
                often.append((n, t, say))
    share = [got[k] / sum(got.values()) for k in range(4)]
    assert share[0] <= 0.02 and share[1] <= 0.08 and 0.25 <= share[2] <= 0.40 and share[3] >= 0.55, share
    assert not often  # several people typed it: it can't be rare


@pytest.mark.parametrize("n,t,text,points", [
    (4, 3, "fidget spinner", 25), (4, 3, "fidget spinners", 25), (1, 1, "red cotton shirt", 25), (1, 1, "t shirt", 25),
    (8, 1, "hang bird feeders", 100), (5, 5, "water bottle", 25), (4, 4, "insulin", 25), (4, 5, "a lighthouse", 25)])
def test_a_famous_example_is_common_and_a_longer_answer_is_not_rarer(n, t, text, points):
    tr = next(x for d, q, x in OLD if (d, q) == (n, t))
    m, by_id = lessons.read(tr, text)
    assert m.status == "accepted" and [100, 85, 50, 25][by_id[m.answer]["tier"]] == points


# ---------- The marking: answers written before the lists, then the fresh sets ----------

@pytest.mark.parametrize("folder", ["day", "unseen", "last", "final", "fresh"])
def test_right_answers_are_accepted_and_wrong_ones_are_not(folder):
    rows = [marks.check(n, t, folder) for n, t, _ in OLD if (marks.TESTS / f"{folder}{n}" / f"q{t}.txt").exists()]
    total = {k: sum(r[k] if isinstance(r[k], int) else len(r[k]) for r in rows) for k in ("right", "wrong", "missed", "let_in")}
    assert total["right"] >= 150 and total["wrong"] >= 100
    assert total["missed"] / total["right"] <= 0.05
    assert total["let_in"] / total["wrong"] < 0.02


def test_a_telling_word_is_asked_about_and_never_scored():
    tr = next(tr for _, _, tr in OLD if tr["idea"] == "positive-externalities")
    assert lessons.read(tr, "decorate the lamp posts")[0].status == "unsure"
    assert lessons.read(tr, "never decorate anything")[0].status != "unsure"
    assert lessons.read(tr, "nothing")[0].status not in ("unsure", "accepted")


def test_no_friends_is_not_friends():
    tr = next(tr for _, _, tr in OLD if tr["idea"] == "nonfinancial-motivation")
    assert lessons.read(tr, "friends")[0].status == "accepted"
    assert lessons.read(tr, "no friends")[0].status != "accepted"


# ---------- Playing one ----------

def test_the_idea_never_shows_before_the_question_is_over(client, on, conn):
    for n, t, tr in TURNS:
        seen = [client.get("/api/skyline/today").text, client.get(f"/api/skyline/days/{n}").text, client.get(f"/api/skyline/days/{n}/turns/{t}").text]
        ready = client.post(f"/api/skyline/days/{n}/turns/{t}/ready", json={"clocked": True})
        note = {"clock": ready.json()["clock"]}
        seen.append(ready.text)
        for a in tr["answers"]:
            if a["tier"] == lessons.WRONG:
                r = client.post(f"/api/skyline/days/{n}/turns/{t}/try", json=note | {"text": a["say"][0]})
                assert r.json()["status"] == "real" and r.json()["why"] == a["why"] and r.json()["result"] is None
                seen.append(r.text)
        for text in ("qqqq zzzz", "the moon and the stars", "fuck", "idea", "answer"):
            r = client.post(f"/api/skyline/days/{n}/turns/{t}/try", json=note | {"text": text})
            if r.json()["result"] is None:
                seen.append(r.text)
        for name in _names(tr):
            assert name not in "\n".join(seen).lower().replace('"format":"ideas"', ""), (n, t, name)
        end = client.post(f"/api/skyline/days/{n}/turns/{t}/try", json=note | {"text": right(tr, 1)}).json()["result"]
        x = lessons.idea(tr["idea"])
        assert end["points"] == 85 and end["idea"]["name"] == x.name and end["idea"]["meaning"] == x.meaning
        assert end["real"]["text"] == x.example and end["real"]["source"] == x.source  # nothing is covered on these days


def test_time_up_scores_nothing_but_still_teaches(client, on, conn):
    r = client.post("/api/skyline/days/1/turns/2/try", json={}).json()["result"]
    assert r["tier"] == 4 and r["points"] == 0 and r["why"] == "No answer in time." and r["idea"]["name"] == lessons.idea(DAYS[0]["turns"][1]["idea"]).name


def test_a_choice_is_scored_and_a_mistake_is_never_offered(client, on, conn):
    tr = DAYS[0]["turns"][0]
    good = next(a for a in tr["answers"] if a["tier"] == 0)
    bad = next(a for a in tr["answers"] if a["tier"] == lessons.WRONG)
    pick = {"pick": skyline.shown_id(1, 1, good["id"])}
    assert client.post("/api/skyline/days/1/turns/1/try", json=pick).json()["result"]["points"] == 100
    assert client.post("/api/skyline/days/1/turns/1/try", json={"pick": skyline.shown_id(1, 1, bad["id"])}).status_code == 422


def test_the_finish_gives_the_five_ideas_and_the_answers_without_mistakes(client, on, conn):
    sent = [{"t": t, "text": right(tr, 2)} for t, tr in enumerate(DAYS[1]["turns"], 1)]
    out = client.post("/api/skyline/days/2/finish", json={"answers": sent}).json()
    assert out["total"] == 250 and out["company"] == "" and out["building"] == "Factory" and not out["saved"]
    assert [i["name"] for i in out["ideas"]] == [lessons.idea(tr["idea"]).name for tr in DAYS[1]["turns"]]
    for q, tr in zip(out["best"], DAYS[1]["turns"]):
        assert q["idea"]["id"] == tr["idea"] and q["answers"][q["mine"]]["tier"] == 2
        assert {a["tier"] for a in q["answers"]} == {0, 1, 2, 3}
    assert conn.execute("SELECT count(*) AS n FROM skyline_plays").fetchone()[0] == 0


def test_every_day_is_five_questions_from_day_1_and_the_company_days_wait_behind_a_switch(client, on, conn, monkeypatch):
    today = client.get("/api/skyline/today").json()
    assert today["preview_n"] == 1 and today["preview_days"] == [d["n"] for d in DAYS]
    assert all(client.get(f"/api/skyline/days/{n}").json()["format"] == "ideas" for n in today["preview_days"])
    assert client.get(f"/api/skyline/days/{len(DAYS) + 1}").status_code == 404
    everything = json.dumps(client.get("/api/skyline/preview-days").json()) + json.dumps([client.get(f"/api/skyline/days/{n}").json() for n in today["preview_days"]])
    assert not re.search("nirma|ferrero|nintendo|nutella", everything.lower())
    monkeypatch.setenv("SKYLINE_COMPANY_DAYS", "true")
    get_settings.cache_clear()
    old = client.get("/api/skyline/days/1").json()
    assert old["format"] == "company" and old["scene"]
    assert client.get("/api/skyline/days/4").status_code == 404


def test_the_list_of_days_is_for_previews_only(client, on, conn, monkeypatch):
    days = client.get("/api/skyline/preview-days").json()
    assert [d["n"] for d in days] == [d["n"] for d in DAYS]
    assert all(d["label"] == skyline.day(d["n"])["turns"][0]["question"] for d in days)
    monkeypatch.setattr(skyline, "preview_allowed", lambda: False)  # the live site: names stay secret
    out = client.get("/api/skyline/preview-days")
    assert out.status_code == 404


def test_your_ideas_fill_from_finished_days_and_are_yours_alone(client, on, admin_env, monkeypatch, conn):  # noqa: F811
    assert client.get("/api/skyline/ideas").status_code == 401
    admin = _signup(client, ADMIN)
    _live_today(client, admin, monkeypatch, 1)
    h = _signup(client, "ideas@example.com")
    _profile(client, h, "idea_player")
    assert client.get("/api/skyline/ideas", headers=h).json() == []
    sent = [{"t": t, "text": right(tr)} for t, tr in enumerate(DAYS[0]["turns"], 1)]
    assert client.post("/api/skyline/days/1/finish", json={"answers": sent}, headers=h).json()["saved"]
    mine = client.get("/api/skyline/ideas", headers=h).json()
    assert {i["id"] for i in mine} == {tr["idea"] for tr in DAYS[0]["turns"]} and all(i["meaning"] and i["example"] for i in mine)
    kept = conn.execute("SELECT result::text AS r FROM skyline_plays").fetchone()[0]
    assert "ideas" not in kept and right(DAYS[0]["turns"][0]) not in kept  # nothing new is stored, and never what was typed
    again = client.get("/api/skyline/days/1", headers=h).json()["played"]
    assert len(again["ideas"]) == 5 and again["best"][0]["idea"]["id"] == DAYS[0]["turns"][0]["idea"]
    assert client.get("/api/skyline/street", headers=h).json()[0]["building"]
    other = _signup(client, "other@example.com")
    assert client.get("/api/skyline/ideas", headers=other).json() == []
    assert len(client.get("/api/skyline/ideas?sample=true", headers=other).json()) == len({tr["idea"] for _, _, tr in TURNS})  # test databases only


@pytest.mark.parametrize("text", ["what is the idea", "what is this", "were these", "been there", "whether or not", "since then"])
def test_small_words_are_never_mended_into_an_answer(text):
    """"what" was once read as a misspelt "wheat", and scored."""
    for n, _, tr in (*TURNS, *OLD):
        m, by = lessons.read(tr, text)
        assert m.status != "accepted" or by[m.answer]["tier"] == lessons.WRONG, (n, tr["idea"], text, m.said)


# ---------- Phase 38: the answer stays the player's, and earns what it is worth ----------

def _turn(q):
    return next(tr for n, t, tr in OLD if f"{n}.{t}" == q)


def _marked(q, text):
    m, by_id = lessons.read(_turn(q), text)
    return m.status, m.said, [100, 85, 50, 25, 0, 0, 0, 0, 0, 0][by_id[m.answer]["tier"]] if m.answer else None, by_id[m.answer]["why"] if m.answer else None


@pytest.mark.parametrize("q,text,points", [
    ("5.1", "Ferrari LaFerrari", 85), ("5.1", "car", 25), ("5.1", "Ferrari", 25), ("3.1", "Kombucha", 50), ("3.4", "durian", 50),
    ("4.1", "Moussaka", 50), ("6.1", "topaz", 50), ("9.2", "my school canteen", 25)])
def test_an_answer_is_shown_as_it_was_typed(q, text, points):
    status, said, got, _ = _marked(q, text)
    assert status == "accepted" and said == text and got == points


def test_only_a_clear_slip_is_mended_and_a_real_word_never_is():
    assert _marked("6.4", "chocolat")[1] == "chocolate"
    assert _marked("2.1", "a red helmit")[1] == "a red helmet"  # the slip only, not the answer
    for q, text in (("4.1", "cola"), ("6.3", "dirhams")):
        assert _marked(q, text)[0] != "accepted"


def test_the_reason_is_about_the_thing_that_was_typed():
    assert _marked("6.1", "Topaz")[3].startswith("Topaz is a")
    assert _marked("8.4", "speedboat")[0] == "accepted"
    assert _marked("8.4", "dinghies")[3].startswith("Dinghies are boats, and ")


def test_a_kind_that_never_fits_and_a_thing_with_another_name_are_turned_down():
    for q, text in (("1.3", "tiger"), ("8.4", "banana"), ("5.4", "submarine"), ("4.3", "toilet paper"), ("7.5", "traffic jams"),
                    ("4.4", "mouldy cheese"), ("1.3", "a farmer growing wheat"), ("6.4", "yes")):
        assert _marked(q, text)[0] != "accepted", (q, text)


def test_no_kind_ever_earns_more_than_85():
    from app.services import skyline_things as things
    for _, _, tr in (*TURNS, *OLD):
        assert all(v >= 2 for v in tr.get("kinds", {"fits": {}})["fits"].values())
    assert things.level(things.Verdict(True, "car", 1), "qwerty mobile") == things.BEST


# ---------- Phase 45 ----------

@pytest.mark.parametrize("q,text,points", [
    ("5.1", "a red Ferrari", 25), ("3.3", "a ripe mango", 25), ("1.4", "a flat in town", 25)])
def test_a_colour_or_a_place_changes_nothing(q, text, points):
    n, t = map(int, q.split("."))
    m, by = lessons.read(DAYS[n - 1]["turns"][t - 1], text)
    assert m.status == "accepted" and m.said == text and [100, 85, 50, 25][by[m.answer]["tier"]] == points


def test_a_thing_of_its_own_is_not_a_slip_for_another():
    assert lessons.read(DAYS[1]["turns"][0], "orange juice")[0].status == "real"


def test_five_people_can_play_every_question():
    """tests/skyline_lessons/people/after.txt: written before the lists were looked at. Nearly every sensible first answer must be taken."""
    now, said, taken = None, 0, 0
    for line in (marks.TESTS.parent / "people" / "after.txt").read_text(encoding="utf-8").splitlines():
        if head := re.match(r"(\d+)\.(\d) \| ", line):
            now = DAYS[int(head[1]) - 1]["turns"][int(head[2]) - 1]
        elif now and " | " in line and not line.startswith("#"):
            for x in line.split(" | ", 1)[1].split(" ; "):
                said += 1
                taken += lessons.read(now, x)[0].status == "accepted"
    assert said >= 375 and taken / said >= 0.95


@pytest.mark.parametrize("text,status", [("lalala", "unknown"), ("la la la", "unknown"), ("my lalala", "unknown"), ("lalalala", "unknown"), ("hahaha", "unknown"),
                                         ("halala", "accepted"), ("halalas", "accepted"), ("hallala", "accepted")])
def test_a_sound_said_again_and_again_is_no_slip(text, status):
    tr = next(tr for _, _, tr in TURNS if tr["idea"] == "exchange-rate")
    assert lessons.read(tr, text)[0].status == status


def test_a_reason_for_100_or_85_is_about_that_answer_and_no_other():
    """Every 100 and 85 row was read for this (2 Jan 2027). What is made while playing takes its level from a listed answer, never its facts."""
    def why(q, text):
        m, by_id = lessons.read(next(tr for n, i, tr in TURNS if f"{n}.{i}" == q), text)
        return by_id[m.answer]["tier"], by_id[m.answer]["why"]

    tier, line = why("10.3", "hardee's")
    assert tier == 1 and "311" not in line and line != why("10.3", "carl's jr")[1]
    assert why("1.1", "frozen caviar tins") == (1, lessons.NEW_IDEA)


def test_no_line_a_player_reads_says_dear():
    """It reads as old-fashioned: "expensive" (Hriday, 2 Jan 2027)."""
    for n, t, tr in TURNS:
        for line in (tr["question"], tr["hint"], tr["link"], tr["real"]["text"], *(a["why"] for a in (*tr["answers"], *tr["more"]))):
            assert not re.search(r"\bdear(er|est)?\b", line, re.I), (n, t, line)
