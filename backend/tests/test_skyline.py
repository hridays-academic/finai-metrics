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


def sid(n: int, t: int, pid: str) -> str:
    """The id players see for a file id (phase 23: shuffled, opaque)."""
    return skyline.shown_id(n, t, pid)


def plan(n: int, t: int, what: str, how: str) -> dict:
    return {"what": sid(n, t, what), "how": sid(n, t, how)}


def _real_answers(d):
    out = []
    for t, tr in enumerate(d["turns"], 1):
        if tr["kind"] == "move":
            out.append({"t": t, **plan(d["n"], t, tr["real"]["what"], tr["real"]["how"])})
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
    # Picking at random averages well under the 85 of a sound plan (phase 23's
    # balance, about 3 to 4 at 100, 5 to 7 at 85, 10 to 12 at 50, puts it near 50).
    assert sum(r["points"] for r in rows) / len(rows) < 56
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
    assert skyline.MAX_SCORE == 500 == 5 * 100  # phase 26: no naming bonus
    assert not hasattr(skyline, "NAME_BONUS")
    assert skyline.tier_for_move(60, True) == 0 and skyline.tier_for_move(60, False) == 1
    assert skyline.tier_for_move(49, True) == 2  # rarity only counts when the plan works well
    assert skyline.tier_for_move(29, True) == 3


def test_unfinished_answer_is_shop_shut():
    r = skyline.score_turn(None, 1, 1, skyline.AnswerIn(what=sid(1, 1, "w1")))
    assert r.points == 0 and r.tier == 4
    r = skyline.score_turn(None, 1, 1, skyline.AnswerIn(**plan(1, 1, "w1", "h2")), late=True)
    assert r.points == 0


def test_real_move_reads_as_a_plan_and_versus():
    r = skyline.score_turn(None, 1, 1, skyline.AnswerIn(**plan(1, 1, "w1", "h2")))
    assert r.versus == "matches" and r.points == 85 and r.real.plan.startswith("A much cheaper powder")
    r = skyline.score_turn(None, 1, 1, skyline.AnswerIn(**plan(1, 1, "w6", "h6")))
    assert r.versus == "level" and r.points == 100  # another plan that works, and fewer players pick it
    assert skyline.score_turn(None, 1, 1, skyline.AnswerIn(**plan(1, 1, "w2", "h3"))).versus is None
    with pytest.raises(Exception):
        skyline.score_turn(None, 1, 1, skyline.AnswerIn(what=sid(1, 1, "h1"), how=sid(1, 1, "w1")))
    with pytest.raises(Exception):  # the file's ids are refused: they would give the order away
        skyline.score_turn(None, 1, 1, skyline.AnswerIn(what="w1", how="h2"))


# ---------- Phase 23: the order and the balance ----------

def test_order_is_shuffled_opaque_and_the_same_for_everyone():
    for d, t, tr in MOVES:
        a, b = skyline.shown(d["n"], t, tr["what"]), skyline.shown(d["n"], t, tr["what"])
        assert a == b and sorted(p["text"] for p in a) == sorted(p["text"] for p in tr["what"])
        assert all(re.fullmatch(r"[0-9a-f]{8}", p["id"]) for p in a)
    orders = {tuple(p["text"] for p in skyline.shown(1, t, skyline.turn(skyline.day(1), 1)["what"])) for t in range(1, 6)}
    assert len(orders) > 1  # a different order on each turn


def _position_of(n: int, t: int, pieces: list[dict], pid: str) -> int:
    token = skyline.shown_id(n, t, pid)
    return [p["id"] for p in skyline.shown(n, t, pieces)].index(token)


def test_no_fixed_position_pays_off():
    """For every pair of positions, the average over enough days stays close
    to random play. The three real days are too few to measure, so the
    shuffle runs on 600 made-up day numbers with each real turn's content."""
    days_tried = range(1, 601)
    for d, t, tr in MOVES:
        rows = {(r["what"], r["how"]): r["points"] for r in skyline.table(tr)}
        random_play = sum(rows.values()) / len(rows)
        totals = [[0.0] * 6 for _ in range(6)]
        for n in days_tried:
            ws = [skyline.inner_id(n, t, tr, p["id"]) for p in skyline.shown(n, t, tr["what"])]
            hs = [skyline.inner_id(n, t, tr, p["id"]) for p in skyline.shown(n, t, tr["how"])]
            for i, w in enumerate(ws):
                for j, h in enumerate(hs):
                    totals[i][j] += rows[(w, h)]
        for i in range(6):
            for j in range(6):
                assert abs(totals[i][j] / len(days_tried) - random_play) < 9, (d["n"], t, i, j)


def test_first_and_first_rarely_pays_on_the_real_days():
    good = 0
    for d, t, tr in MOVES:
        w = skyline.inner_id(d["n"], t, tr, skyline.shown(d["n"], t, tr["what"])[0]["id"])
        h = skyline.inner_id(d["n"], t, tr, skyline.shown(d["n"], t, tr["how"])[0]["id"])
        good += skyline.inner_score(tr, w, h)[0] >= skyline.WORKS
    assert good <= 2


@pytest.mark.parametrize("d,t,tr", MOVES, ids=[f"day{d['n']}-turn{t}" for d, t, tr in MOVES])
def test_tier_balance(d, t, tr):
    """Phase 23: about 3 or 4 plans at 100, 5 to 7 at 85, 10 to 12 at 50, the rest at 25."""
    points = [r["points"] for r in skyline.table(tr)]
    assert 3 <= points.count(100) <= 4
    assert 5 <= points.count(85) <= 7
    assert 9 <= points.count(50) <= 12
    assert all(k in tr["common"] for k in [f"{r['what']}+{r['how']}" for r in skyline.table(tr) if r["points"] == 85])


def test_real_move_is_common_as_often_as_not():
    real = [next(r for r in skyline.table(tr) if r["real"])["points"] for d, t, tr in MOVES]
    assert set(real) == {85, 100} and 3 <= real.count(85) <= 6


def test_pieces_are_short():
    for d, t, tr in MOVES:
        for p in tr["what"] + tr["how"]:
            assert len(p["text"].split()) <= 6, p["text"]


def test_naming_is_gone(client, on):
    assert client.post("/api/skyline/days/1/name", json={"guess": "nirma"}).status_code in (404, 405)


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
    assert not any(p["id"] in ("w1", "h1") for p in ready["what"] + ready["how"])
    res = client.post("/api/skyline/days/1/turns/1/answer", json={"clock": ready["clock"], **plan(1, 1, "w1", "h2")}).json()
    assert res["points"] == 85 and res["real"]["text"] and res["real"]["source"] is None  # links come at the end
    out = client.post("/api/skyline/days/1/finish", json={"answers": _real_answers(skyline.day(1))}).json()
    real_total = sum(skyline.score_turn(None, 1, a["t"], skyline.AnswerIn(**{k: v for k, v in a.items() if k != "t"})).points
                     for a in _real_answers(skyline.day(1)))
    assert real_total == 470  # turns 1 and 5: the real move is a common plan (85)
    assert out["total"] == real_total and "name_bonus" not in out and not out["saved"] and out["not_saved_reason"] == "preview" and out["company"] == "Nirma"


def test_clock_row_is_deleted_and_late_answers_score_zero(client, on, conn):
    ready = client.post("/api/skyline/days/2/turns/1/ready", json={"clocked": True}).json()
    conn.execute("UPDATE skyline_clocks SET started_at = %s WHERE id = %s",
                 (datetime.now(timezone.utc) - timedelta(seconds=40), ready["clock"]))
    res = client.post("/api/skyline/days/2/turns/1/answer", json={"clock": ready["clock"], **plan(2, 1, "w2", "h1")}).json()
    assert res["points"] == 0 and res["tier"] == 4
    assert conn.execute("SELECT count(*) AS n FROM skyline_clocks").fetchone()[0] == 0
    # Within 30 seconds plus the allowance, a joined plan is scored.
    ready = client.post("/api/skyline/days/2/turns/1/ready", json={"clocked": True}).json()
    conn.execute("UPDATE skyline_clocks SET started_at = %s WHERE id = %s",
                 (datetime.now(timezone.utc) - timedelta(seconds=32), ready["clock"]))
    assert client.post("/api/skyline/days/2/turns/1/answer", json={"clock": ready["clock"], **plan(2, 1, "w2", "h1")}).json()["points"] == 100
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
                      json={"answers": answers, "name_guess": "nirma", "name_turn": 3}).json()  # an old client's extra fields are ignored
    assert out["saved"] and "named" not in out and out["points"][2] == 0
    assert out["total"] == 85 + 100 + 0 + 100 + 85 == out["points_balance"]
    row = conn.execute("SELECT result FROM skyline_plays").fetchone()[0]
    assert "w1" not in str(row) and "h2" not in str(row) and sid(1, 1, "w1") not in str(row)  # never the pieces chosen
    counts = conn.execute("SELECT turn, plan, n FROM skyline_plan_counts ORDER BY turn").fetchall()
    assert [tuple(r) for r in counts] == [(1, "w1+h2", 1), (5, "w1+h1", 1)]
    assert conn.execute("SELECT points FROM points_ledger WHERE source = 'skyline'").fetchone()[0] == 370
    again = client.post("/api/skyline/days/1/finish", headers=h, json={"answers": _real_answers(skyline.day(1))}).json()
    assert not again["saved"] and again["not_saved_reason"] == "already_played"
    street = client.get("/api/skyline/street", headers=h).json()
    assert len(street) == 1 and street[0]["trade"] == "factory" and street[0]["tiers"][2] == 4
    assert client.get("/api/skyline/days/1", headers=h).json()["played"]["total"] == 370
    # Signed out: nothing saved.
    anon = client.post("/api/skyline/days/1/finish", json={"answers": _real_answers(skyline.day(1))}).json()
    assert not anon["saved"] and anon["not_saved_reason"] == "signed_out"


def test_real_shares_after_30_players(client, on, conn):
    # The obvious plan is common by estimate (85); with 30 real players who mostly chose others, it becomes rare.
    assert client.post("/api/skyline/days/1/turns/1/answer", json=plan(1, 1, "w1", "h4")).json()["points"] == 85
    conn.execute("INSERT INTO skyline_plan_counts (day_n, turn, plan, n) VALUES (1, 1, 'w1+h4', 1), (1, 1, 'w1+h2', 29)")
    assert client.post("/api/skyline/days/1/turns/1/answer", json=plan(1, 1, "w1", "h4")).json()["points"] == 100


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


def test_wikipedia_is_never_the_only_source():
    """Phase 23: each fact has a company, news or official source where one
    exists. The one listed exception (day 3, turn 2: 600,000 packs) is in
    the approval note."""
    allowed = {(3, 2)}
    for d in skyline.days():
        for t, tr in enumerate(d["turns"], 1):
            src = tr["real"]["source"] if tr["kind"] == "move" else tr["source"]
            if "wikipedia.org" in src:
                assert (d["n"], t) in allowed, (d["n"], t)
        assert any("wikipedia.org" not in s for s in d["ending"]["sources"])
        assert not any("wikipedia.org" in s for s in d["ending"]["sources"])


# ---------- Phase 26: the building only grows ----------

def test_every_combination_of_five_answers_gives_the_right_level_and_building():
    from itertools import product
    names = [name for _, name in skyline.BUILDINGS]
    seen = set()
    for tiers in product(range(5), repeat=5):
        lv = skyline.levels(list(tiers))
        expected = sum({0: 5, 1: 3, 2: 1, 3: 0, 4: 0}[x] for x in tiers)
        assert lv[-1] == min(25, expected) and all(0 <= v <= 25 for v in lv)
        assert lv == sorted(lv)  # it never shrinks
        b = skyline.building_for(lv[-1])
        low = skyline.BUILDINGS[b][0]
        high = skyline.BUILDINGS[b + 1][0] - 1 if b + 1 < len(skyline.BUILDINGS) else 25
        assert low <= lv[-1] <= high
        seen.add(names[b])
    assert len(seen) == 9 and len(list(product(range(5), repeat=5))) == 3125
    named = lambda tiers: [names[skyline.building_for(v)] for v in skyline.levels(tiers)]
    assert named([0] * 5) == ["Store", "Factory", "Mansion", "Skyscraper", "The skyline"]
    assert named([1] * 5)[-1] == "Mansion" and named([2] * 5)[-1] == "Store"
    assert skyline.levels([3] * 5) == skyline.levels([4] * 5) == [0] * 5  # a patched shed, and a plain one


def test_turn_results_and_the_finish_carry_the_level(client, on):
    ready = client.post("/api/skyline/days/1/turns/1/ready", json={"clocked": False}).json()
    res = client.post("/api/skyline/days/1/turns/1/answer", json={"clock": ready["clock"], **plan(1, 1, "w1", "h2")}).json()
    assert res["level_move"] == 3
    out = client.post("/api/skyline/days/1/finish", json={"answers": _real_answers(skyline.day(1))}).json()
    assert out["levels"] == skyline.levels(out["tiers"]) and out["building"] in [n for _, n in skyline.BUILDINGS]
