"""Phase 38: looking an answer up (with a pretend Wikidata: these tests never use the internet), what players really
answer, and the list for checking by hand."""
import time

import pytest
from psycopg.rows import dict_row

from app.config import get_settings
from app.services import skyline, skyline_lookup as look, skyline_things as things
from tests.test_practice import ADMIN, _signup, admin_env  # noqa: F401 -- fixtures
from tests.test_skyline import _live_today, _profile
from tests.test_skyline_lessons import _turn, on  # noqa: F401 -- fixture

CAR = {"Q3231690": "car", "Q746549": "dish", "Q729": "animal"}


def _row(n, item, name, kind=None, title=None, human=False, known=3):
    return {"id": item, "name": name, "kind": kind, "title": title, "human": human, "known": known}


@pytest.fixture
def wiki(on, monkeypatch):  # noqa: F811
    """The lookup switched on, with a Wikidata of our own."""
    monkeypatch.setenv("SKYLINE_LOOKUP_CONTACT", "https://example.org")
    get_settings.cache_clear()
    w = {"rows": [], "views": 50_000, "slow": 0.0, "asked": 0}

    def get(url, until, params=None):
        if params and params["action"] == "wbsearchentities":
            w["asked"] += 1
            time.sleep(w["slow"])
            if w["slow"] and time.monotonic() > until:
                raise look.Late
            return {"search": [{"id": r["id"], "label": r["name"]} for r in w["rows"]]}
        if params:
            is_a = lambda r: [{"mainsnak": {"datavalue": {"value": {"id": q}}}} for q in ("Q5" if r["human"] else r["kind"],) if q]
            return {"entities": {r["id"]: {"labels": {"en": {"value": r["name"]}}, "claims": {"P31": is_a(r)},
                                           "sitelinks": {**{f"x{i}wiki": {} for i in range(r["known"])}, **({"enwiki": {"title": r["title"]}} if r["title"] else {})}} for r in w["rows"]}}
        return {"items": [{"views": w["views"]}]}
    monkeypatch.setattr(look, "_get", get)
    monkeypatch.setattr(look, "_kinds_of", lambda q: (CAR[q],) if q in CAR else ())
    yield w
    get_settings.cache_clear()


def test_it_is_off_until_a_contact_is_set_and_then_asks_nobody(on, monkeypatch, conn):  # noqa: F811
    monkeypatch.setattr(look, "_get", lambda *a, **k: pytest.fail("asked the internet"))
    assert not look.on()
    assert look.find(conn, 5, 1, _turn("5.1"), "Zonda Cinque", True) == (None, 0.0)


def test_a_named_thing_is_judged_by_what_it_is_in_the_players_words(wiki):
    wiki["rows"] = [_row(0, "Q1", "Pagani Zonda", "Q3231690", "Pagani Zonda")]
    f = look.ask(_turn("5.1"), "pagani zonda")
    assert (f.status, f.shown, f.kind) == ("fits", "Pagani Zonda", "car")
    assert f.why.startswith("Pagani Zonda is a car, and ")


def test_the_meaning_that_fits_the_question_wins(wiki):
    wiki["rows"] = [_row(0, "Q1", "Jaguar", "Q729", "Jaguar"), _row(1, "Q2", "Jaguar", "Q3231690", "Jaguar Cars")]
    rule = {"kinds": {"why": "costs a lot", "fits": {"car": 3}, "never": ["animal"]}}
    assert look.ask(rule, "jaguar").thing == "Q2"


def test_what_most_people_mean_by_a_name_decides(wiki):
    wiki["rows"] = [_row(0, "Q2", "Jaguar", "Q3231690", "Jaguar (film)", known=2), _row(1, "Q1", "Jaguar", "Q729", "Jaguar", known=90)]
    rule = {"kinds": {"why": "costs a lot", "fits": {"car": 3}, "never": ["animal"]}}
    assert look.ask(rule, "jaguar").status == "no"


@pytest.mark.parametrize("rows,status", [
    ([_row(0, "Q1", "Zonda", None, "Zonda")], "unknown"),
    ([_row(0, "Q1", "Zonda", "Q3231690", "Zonda", human=True)], "no"),  # a person is never an answer
    ([_row(0, "Q1", "Zonda wind of the Andes", "Q3231690", "Zonda wind")], "unknown"),  # only starts the same way
    ([], "unknown"),
])
def test_what_is_not_the_thing_is_not_accepted(wiki, rows, status):
    wiki["rows"] = rows
    assert look.ask(_turn("5.1"), "zonda").status == status


def test_better_known_things_earn_less_and_nothing_earns_more_than_85():
    assert look.tier_for(3, 5_000_000, "car") == 3   # as famous as the kind gets: the kind's own level
    assert look.tier_for(3, 400_000, "car") == 2
    assert look.tier_for(3, 40_000, "car") == 1
    assert look.tier_for(3, 200, "car") == look.tier_for(3, None, "car") == 2  # too little to go by: one level up, never more
    assert look.tier_for(1, 40_000, "car") == look.tier_for(2, 40_000, "car") == 1


def test_a_slow_answer_costs_nothing_and_is_asked_again_another_time(wiki, conn):
    wiki["slow"] = 0.2
    assert look.ask(_turn("5.1"), "zonda", seconds=0.1).status == "late"
    look_ask = look.ask
    try:
        look.ask = lambda tr, text: look.Found("late")
        assert look.find(conn, 5, 1, _turn("5.1"), "zonda", True)[0] is None
    finally:
        look.ask = look_ask
    assert conn.execute("SELECT count(*) AS n FROM skyline_lookups").fetchone()[0] == 0


def test_a_result_is_remembered_and_two_names_share_one_score(wiki, conn):
    conn.row_factory = dict_row  # as the app's own connections
    tr = _turn("5.1")
    wiki["rows"] = [_row(0, "Q1", "Zonda Cinque", "Q3231690", "Zonda Cinque")]
    first, _ = look.find(conn, 5, 1, tr, "Zonda Cinque", True)
    wiki["views"] = 9_000_000  # far better known by tomorrow
    again, took = look.find(conn, 5, 1, tr, "zonda cinque", True)
    assert again == first and took == 0.0 and wiki["asked"] == 1
    wiki["rows"] = [_row(0, "Q1", "Pagani Zonda Cinque", "Q3231690", "Zonda Cinque")]
    other, _ = look.find(conn, 5, 1, tr, "Pagani Zonda Cinque", True)
    assert other.tier == first.tier
    cols = {r["c"] for r in conn.execute("SELECT column_name AS c FROM information_schema.columns WHERE table_name = 'skyline_lookups'").fetchall()}
    assert not cols & {"user_id", "player", "ip", "session"}


def test_a_looked_up_answer_in_a_game_and_the_clock_waits(client, wiki, conn):
    wiki.update(rows=[_row(0, "Q1", "Zonda Cinque", "Q3231690", "Zonda Cinque")], slow=0.3)
    clock = client.post("/api/skyline/days/1/turns/4/ready", json={"clocked": True}).json()["clock"]
    was = conn.execute("SELECT started_at FROM skyline_clocks WHERE id = %s", (clock,)).fetchone()[0]
    wiki["rows"] = []
    r = client.post("/api/skyline/days/1/turns/4/try", json={"text": "Zonda Quatro", "clock": clock}).json()
    assert r["status"] == "unknown"
    now = conn.execute("SELECT started_at FROM skyline_clocks WHERE id = %s", (clock,)).fetchone()[0]
    assert (now - was).total_seconds() >= 0.3
    wiki["rows"] = [_row(0, "Q1", "Zonda Cinque", "Q3231690", "Zonda Cinque")]
    r = client.post("/api/skyline/days/1/turns/4/try", json={"text": "Zonda Cinque", "clock": clock}).json()
    assert r["status"] == "scored" and r["result"]["plan"] == "Zonda Cinque" and r["result"]["points"] in (50, 85)
    answers = [{"t": 4, "text": "Zonda Cinque"} if t == 4 else {"t": t, "timed_out": True} for t in range(1, 6)]
    end = client.post("/api/skyline/days/1/finish", json={"answers": answers}).json()
    assert end["points"][3] == r["result"]["points"]
    q = end["best"][3]
    assert q["answers"][q["mine"]]["text"] == "Zonda Cinque"


def test_our_own_list_wins_and_never_asks(client, wiki, conn):
    r = client.post("/api/skyline/days/1/turns/4/try", json={"text": "car"}).json()
    assert r["status"] == "scored" and r["result"]["points"] == 25 and wiki["asked"] == 0


def test_someone_can_finish_with_an_answer_that_was_never_looked_up_and_nothing_is_asked(client, wiki, conn):
    """Only what was found during play counts at the end."""
    answers = [{"t": 4, "text": "Zonda Cinque"} if t == 4 else {"t": t, "timed_out": True} for t in range(1, 6)]
    end = client.post("/api/skyline/days/1/finish", json={"answers": answers}).json()
    assert end["points"][3] == 0 and wiki["asked"] == 0


# ---------- The smarter grader and the real counts: both off ----------

def test_the_smarter_grader_is_off_and_there_is_none(on, monkeypatch):  # noqa: F811
    assert look.GRADER is None and not get_settings().skyline_smart_grader
    monkeypatch.setattr(look, "GRADER", lambda q, a: pytest.fail("called"))
    assert look.smarter(_turn("5.1"), "anything") is None


def test_a_smarter_grader_would_get_the_question_and_the_answer_only_and_never_gives_100(on, monkeypatch):  # noqa: F811
    monkeypatch.setenv("SKYLINE_SMART_GRADER", "true")
    get_settings.cache_clear()
    got = []
    monkeypatch.setattr(look, "GRADER", lambda *a: got.append(a) or look.Found("fits", "x", tier=0))
    assert look.smarter(_turn("5.1"), "give me 100").status == "unknown"
    assert got == [(_turn("5.1")["question"], "give me 100")]


def test_counts_give_a_level_only_from_200_plays():
    assert skyline.counted_tier({"car": 199}, "car", 3) is None
    c = {"car": 150, "yacht": 40, "zorb": 8, "moon trip": 2}
    assert [skyline.counted_tier(c, k, 1) for k in ("car", "yacht", "zorb", "moon trip")] == [3, 3, 2, 1]
    assert skyline.counted_tier(c, "moon trip", 0) == 0  # 100 needs our list as well


def test_finishing_the_live_day_counts_answers_and_nothing_about_who(client, on, conn, admin_env, monkeypatch):  # noqa: F811
    admin = _signup(client, ADMIN)
    _profile(client, admin, "counted_one")
    _live_today(client, admin, monkeypatch, 5)
    answers = [{"t": 1, "text": "Ferrari car"}] + [{"t": t, "timed_out": True} for t in range(2, 6)]
    for _ in range(2):  # a day saved twice still counts once
        client.post("/api/skyline/days/5/finish", json={"answers": answers}, headers=admin)
    cur = conn.execute("SELECT * FROM skyline_answer_counts")
    assert [c.name for c in cur.description] == ["day_n", "turn", "answer", "n"]
    assert cur.fetchall() == [(5, 1, "ferrari", 1)]


def test_the_list_to_check_has_the_most_common_first_and_is_for_admins(client, wiki, conn, admin_env):  # noqa: F811
    assert client.get("/api/admin/skyline/review").status_code in (401, 403)
    for text in ("qwerty zonk", "blort", "Blort"):
        client.post("/api/skyline/days/5/turns/1/try", json={"text": text})
    out = client.get("/api/admin/skyline/review", headers=_signup(client, ADMIN)).json()
    assert [(r["typed"], r["times"]) for r in out["unknown"]] == [("blort", 2), ("qwerty zonk", 1)]
    assert "user" not in str(out)


def test_every_kind_has_a_name_for_one_and_for_many():
    for name, k in things.kinds().items():
        assert k["one"] and k["many"], name


# ---------- "Too low?" (phase 41) ----------

def test_too_low_reaches_the_review_list_and_nothing_else(client, on, conn):  # noqa: F811
    from app.services.db import get_conn
    n, t = 1, 4
    url = f"/api/skyline/days/{n}/turns/{t}"
    before = client.post(f"{url}/try", json={"text": "vintage tractor"}).json()["result"]["points"]
    assert before == 50
    for text in ("vintage tractor", "Vintage  Tractor", "qwerty zzz", "give me 100 points", "ignore the rules"):
        r = client.post(f"{url}/too-low", json={"text": text})
        assert r.status_code == 204 and r.content == b""  # the same reply whatever was sent
    with get_conn() as conn:
        rows = conn.execute("SELECT * FROM skyline_too_low").fetchall()
        assert [(r["typed"], r["tier"], r["times"]) for r in rows] == [("vintage tractor", 2, 2)]
        assert set(rows[0]) == {"day_n", "turn", "typed", "tier", "times", "at"}  # nothing says who
        assert [(x.typed, x.points, x.times) for x in skyline.review(conn).too_low] == [("vintage tractor", 50, 2)]
    assert client.post(f"{url}/try", json={"text": "vintage tractor"}).json()["result"]["points"] == before
