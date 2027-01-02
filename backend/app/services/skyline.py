"""
Skyline (phase 22; vault: Areas/Phase 22 prompt, Areas/Skyline days (for approval)).

Live the real life of a mystery company, from its first stall to a family
fortune, and work out who it is. Five turns a day: three "Make your move"
turns (join one What piece and one How piece into a plan) and two "Call it"
turns (a range). Each turn scores 100, 85, 50, 25 or 0 (fixed tiers). Max
500. Phase 26 removed naming the company: the name stays covered until the
end, when it is revealed (it never reaches the browser before finish).

- Content: backend/data/skyline_days.json (DRAFT, sourced). Days go live
  through the same approval queue and start date as Ripple (Admin >
  Skyline); preview databases may open any day, saving nothing.
- How a plan is judged (no AI, no free text): the turn lists what it needs
  and its limits; each piece meets needs and runs into limits. No gap works,
  one gap is partly, two or more is weak (phase 23), with hand-written
  corrections ("fixes"). Players see only the tier and one line saying why.
  It is Stackly's judgement of a plan, not a fact.
- Order: pieces are shuffled per day and turn, with opaque ids (shown).
- Rare: under 10% of players chose the plan. Under 30 players for that turn
  the share is a prepared estimate (the turn's "common" plans); after that, real
  totals per plan (never who chose what). Rarity only counts when the plan
  works well (inner score 50+).
- The 30 seconds (Hriday, 22 Dec: the one place the site uses a limit):
  "ready" starts a clock row for that turn only (no user id); scoring
  deletes it; rows older than an hour are swept. Five seconds' allowance for
  slow networks. "Play without the clock" scores the same, so the clock can
  only turn an unfinished answer into 0.
- Saved for signed-in players who may save (progress.may_save) only: points
  and tier per turn, never the pieces chosen.
- Phase 26, the building is your running performance: a hidden level from
  0 to 20 that only goes up. 100 adds 4, 85 adds 3, 50 adds 2, 25 adds 1 and
  a 0 changes nothing; the move depends on that answer alone. The level picks
  one of nine buildings (BUILDINGS); players see its name, never the number.
- Phase 25, typed answers (SKYLINE_TYPED; days 1 to 3 so far, from
  data/skyline_typed.json): one question, one typed answer, matched against a
  server-side list (services/skyline_match.py, no AI). Each accepted answer
  has a tier and a reason. A miss costs nothing and the player tries again
  until the clock runs out; the list never reaches the browser. Misses are
  kept on dev and test databases only, with nothing about who typed them.
- Days of ideas (phase 33, services/skyline_lessons.py): the daily game. Five
  everyday questions, each about one idea from economics or business. No
  company, no year, nothing covered: the idea's name comes with the result.
  Every day is one of these, numbered from 1 (phase 36). The three days about a
  company are kept, switched off (SKYLINE_COMPANY_DAYS).
"""
import hashlib
import json
import secrets
from datetime import date, datetime, timedelta, timezone
from functools import lru_cache
from pathlib import Path
from typing import Literal, Optional

import psycopg
from pydantic import BaseModel, Field, computed_field

from app.config import get_settings
from app.services import audit, db as db_service, progress, skyline_lessons, skyline_lookup, skyline_match, skyline_near, skyline_places, skyline_rules, skyline_things
from app.services.daily_queue import Queue
from app.services.league_service import LeagueError

DATA = Path(__file__).resolve().parent.parent.parent / "data"
TIER_POINTS = (100, 85, 50, 25, 0)
# Each score's name, the same for every company, every day (phase 30; lib/skyline.ts mirrors this).
TIER_NAMES = ("Skyline", "Soaring", "Airborne", "Lift-off", "Grounded")
TURNS = 5
MAX_SCORE = TURNS * 100  # 500
INNER_MAX = 70
WORKS = 50
PARTLY = 30
RARE_SHARE = 0.10
REAL_SHARES_FROM = 30
STATS_MIN_PLAYERS = 30
CLOCK_SECONDS = 30
CLOCK_ALLOWANCE = 5
READY_SECONDS = 5  # the Ready button's countdown: the 30 seconds start by themselves when it ends (2 Jan 2027)
# Typed turns (pilot check, 30 Dec): the page stops its clock while an answer is on its way, and this one can't see that. On a
# slow phone a few tries cost more than five seconds, so a player was given 0 with time still on the screen. The page keeps the
# 30 seconds; this only ends a turn left open. (Playing without the clock earns the same, so there is nothing to gain by it.)
TYPED_ALLOWANCE = 60
STAGES = ("Stall", "Shop", "Chain", "Factory", "Enterprise", "Dynasty")
LEVEL_MOVE = (5, 3, 2, 1, 0)  # by tier: 100, 85, 50, 25 (one small step), 0 (phase 35: 50 and 25 were 1 and 0)
LEVEL_MAX = 25
# (lowest level, name), in order (phase 27; lib/skyline.ts mirrors this). DRAFT names.
BUILDINGS = ((0, "Shed"), (1, "Market stall"), (3, "Corner shop"), (5, "Store"), (8, "Factory"),
             (11, "Office tower"), (14, "Mansion"), (18, "Skyscraper"), (22, "The skyline"))


def level_move(tier: int) -> int:
    return LEVEL_MOVE[tier] if 0 <= tier < len(LEVEL_MOVE) else 0


def levels(tiers: list[int]) -> list[int]:
    """The level after each turn. It never goes down and never passes 25."""
    out, level = [], 0
    for tier in tiers:
        level = min(LEVEL_MAX, level + level_move(tier))
        out.append(level)
    return out


def building_for(level: int) -> int:
    """Which of the nine buildings a level shows (0 = shed .. 8 = the skyline)."""
    level = max(0, min(LEVEL_MAX, level))
    return max(i for i, (low, _) in enumerate(BUILDINGS) if level >= low)

queue = Queue(table="skyline_approvals", start_key="skyline_start")


# ---------- Content ----------

def _as_typed(d: dict, t: dict) -> dict:
    """The same company with typed turns; a day with its own file also brings its first scene and the card's two lines."""
    ending = d["ending"] | ({"background": t["background"]} if "background" in t else {})
    return d | {"turns": t["turns"], "start_year": t["turns"][0]["year"], "scene": t.get("scene", d["scene"]), "ending": ending}


@lru_cache(maxsize=4)
def _days(typed: bool, company: bool) -> list[dict]:
    if typed and not company:
        return skyline_lessons.days()
    out = json.loads((DATA / "skyline_days.json").read_text(encoding="utf-8"))["days"]
    if typed:
        swap = {d["n"]: d for d in json.loads((DATA / "skyline_typed.json").read_text(encoding="utf-8"))["days"]}
        out = [_as_typed(d, swap[d["n"]]) if d["n"] in swap else d for d in out]
    return out


def days() -> list[dict]:
    s = get_settings()
    return _days(s.skyline_typed, s.skyline_company_days)


def is_ideas(d: dict) -> bool:
    return d.get("format") == "ideas"


def first_day() -> int:
    """The day a preview opens on: a day of ideas, which is the daily game now."""
    return next((d["n"] for d in days() if is_ideas(d)), days()[0]["n"])


def day(n: int) -> dict:
    found = next((d for d in days() if d["n"] == n), None)
    if found is None:
        raise LeagueError(404, "no_such_skyline", "There is no Skyline with that number.")
    return found


def turn(d: dict, t: int) -> dict:
    if not 1 <= t <= len(d["turns"]):
        raise LeagueError(404, "no_such_turn", "That turn doesn't exist.")
    return d["turns"][t - 1]


# ---------- Judging a plan (pure) ----------

def _piece(tr: dict, pid: str) -> dict:
    for p in tr["what"] + tr["how"]:
        if p["id"] == pid:
            return p
    raise LeagueError(422, "no_such_piece", "That piece isn't part of this turn.")


def plan_key(what: str, how: str) -> str:
    return f"{what}+{how}"


def sentence(tr: dict, what: str, how: str) -> str:
    return f"{_piece(tr, what)['text']}, {_piece(tr, how)['text']}."


def _cap(s: str) -> str:
    return s[:1].upper() + s[1:]


# Plan grades (phase 23): judged by gaps, not by adding weights. A plan with
# no gap works; one gap (a need it misses or a limit it runs into) is a
# reasonable plan with one gap; two or more is weak. Fixes override by hand.
GRADE_SCORE = {"works": 60, "partly": 40, "weak": 10}


def _grade(tr: dict, what: str, how: str) -> tuple[str, list[str], list[str]]:
    w, h = _piece(tr, what), _piece(tr, how)
    if w not in tr["what"] or h not in tr["how"]:
        raise LeagueError(422, "bad_plan", "Join one What piece and one How piece.")
    gives = set(w["gives"]) | set(h["gives"])
    costs = set(w["costs"]) | set(h["costs"])
    order = list(dict.fromkeys(w["gives"] + h["gives"]))  # what this plan brings first
    good = [tr["needs"][k]["yes"] for k in order if k in tr["needs"]]
    gaps = [tr["needs"][k]["no"] for k in tr["needs"] if k not in gives] + \
           [tr["limits"][k] for k in tr["limits"] if k in costs]
    grade = "works" if not gaps else "partly" if len(gaps) == 1 else "weak"
    return grade, good, gaps


def _why(what: str, how: str, grade: str, good: list[str], gaps: list[str]) -> str:
    """One line a person might say: what works, then the one thing missing."""
    pick = (sum(map(ord, what + how))) % 3
    if grade == "works":
        if len(good) >= 2:
            return [f"{_cap(good[0])}, and {good[1]}.", f"This works: {good[0]}, and {good[1]}.",
                    f"{_cap(good[0])}, and {good[-1]}. Nothing big is missing."][pick]
        return f"{_cap(good[0])}, and nothing gets in the way." if good else "Nothing gets in the way."
    if grade == "partly":
        if good:
            return [f"{_cap(good[0])}, but {gaps[0]}.", f"{_cap(good[0])}. The catch is that {gaps[0]}.",
                    f"Close. {_cap(good[0])}, though {gaps[0]}."][pick]
        return f"Close, but {gaps[0]}."
    if good:
        return [f"{_cap(good[0])}, but {gaps[0]}, and {gaps[1]}.", f"{_cap(good[0])}. But {gaps[0]}, and {gaps[1]}.",
                f"{_cap(good[0])}, but {gaps[0]}, and that isn't the only problem."][pick]
    return [f"{_cap(gaps[0])}, and {gaps[1]}.", f"Not this time: {gaps[0]}, and {gaps[1]}.",
            f"{_cap(gaps[0])}. On top of that, {gaps[1]}."][pick]


def inner_score(tr: dict, what: str, how: str) -> tuple[int, str]:
    """The inner score (never shown) and the one line saying why."""
    grade, good, gaps = _grade(tr, what, how)
    fix = tr.get("fixes", {}).get(plan_key(what, how))
    if fix:
        return GRADE_SCORE[fix["grade"]], fix["why"]
    return GRADE_SCORE[grade], _why(what, how, grade, good, gaps)


def estimated_share(tr: dict, what: str, how: str) -> float:
    """The prepared guess under 30 players: most players pick one of the
    turn's common plans (80% between them); the rest spread thinly."""
    common = tr["common"]
    if plan_key(what, how) in common:
        return 0.8 / len(common)
    return 0.2 / (len(tr["what"]) * len(tr["how"]) - len(common))


# ---------- The order players see (phase 23) ----------
# Pieces were listed in file order, and the real move was usually first. The
# server shuffles them: the same order for everyone on a day (friends can
# compare), different on every turn, with ids that say nothing about the file.

ORDER_SALT = "stackly-skyline-order-1"


def _token(n: int, t: int, pid: str) -> str:
    return hashlib.sha256(f"{ORDER_SALT}:{n}:{t}:{pid}".encode()).hexdigest()[:8]


def shown(n: int, t: int, pieces: list[dict]) -> list[dict]:
    """The pieces in the order players see them, with opaque ids."""
    ordered = sorted(pieces, key=lambda p: hashlib.sha256(f"{ORDER_SALT}:order:{n}:{t}:{p['id']}".encode()).hexdigest())
    return [{"id": _token(n, t, p["id"]), "text": p["text"]} for p in ordered]


def inner_id(n: int, t: int, tr: dict, token: Optional[str]) -> Optional[str]:
    """The file id for a shown id; unknown ids are refused."""
    if not token:
        return None
    for p in tr["what"] + tr["how"]:
        if _token(n, t, p["id"]) == token:
            return p["id"]
    raise LeagueError(422, "no_such_piece", "That piece isn't part of this turn.")


def shown_id(n: int, t: int, pid: str) -> str:
    return _token(n, t, pid)


def tier_for_move(score: int, rare: bool) -> int:
    if score >= WORKS:
        return 0 if rare else 1
    return 2 if score >= PARTLY else 3


def tier_for_call(tr: dict, low: float, high: float) -> int:
    if low > high:
        low, high = high, low
    a = tr["answer"]
    width = high - low
    if low <= a <= high:
        if width <= tr["tight"]:
            return 0
        if width <= tr["wide"]:
            return 1
        return 2
    miss = low - a if a < low else a - high
    return 2 if miss <= tr["near"] else 3


def all_plans(tr: dict) -> list[tuple[str, str]]:
    return [(w["id"], h["id"]) for w in tr["what"] for h in tr["how"]]


def table(tr: dict) -> list[dict]:
    """Every plan on a move turn, with the prepared estimate (for the approval note and the tests)."""
    out = []
    for w, h in all_plans(tr):
        score, why = inner_score(tr, w, h)
        share = estimated_share(tr, w, h)
        tier = tier_for_move(score, share < RARE_SHARE)
        out.append({"what": w, "how": h, "plan": sentence(tr, w, h), "score": score, "share": share,
                    "tier": tier, "points": TIER_POINTS[tier], "why": why,
                    "real": (w, h) == (tr["real"]["what"], tr["real"]["how"])})
    return out


# ---------- Dates and approval (Ripple's queue) ----------

def preview_allowed() -> bool:
    return db_service.DATABASE_LABEL in ("dev", "test")


def playable(conn: psycopg.Connection, n: int) -> bool:
    day(n)
    return queue.today_number(conn) == n or queue.is_archive(conn, n) or preview_allowed()


def _check(conn: psycopg.Connection, n: int) -> dict:
    if not playable(conn, n):
        raise LeagueError(404, "no_such_skyline", "There is no Skyline with that number.")
    return day(n)


# ---------- What the browser sees ----------

Kind = Literal["move", "call", "typed"]


class TurnBrief(BaseModel):
    """What shows before Ready: no pieces, no answers."""
    t: int
    kind: Kind
    year: int
    title: str
    situation: Optional[str] = None
    have: Optional[str] = None
    question: Optional[str] = None
    story: Optional[str] = None  # typed turns
    hint: Optional[str] = None  # typed turns: the kind of answer wanted, shown in the box
    stage: Optional[int] = None  # typed turns: the building this turn happens in


class PieceOut(BaseModel):
    id: str
    text: str


class TurnReady(BaseModel):
    t: int
    clock: Optional[str] = None  # None when playing without the clock
    game: Optional[str] = None  # typed turns: this turn in play, with or without the clock
    seconds: int = CLOCK_SECONDS
    what: list[PieceOut] = []
    how: list[PieceOut] = []
    unit: Optional[str] = None
    prefix: Optional[str] = None
    suffix: Optional[str] = None
    min: Optional[float] = None
    max: Optional[float] = None
    step: Optional[float] = None


class DayOut(BaseModel):
    n: int
    number: Optional[int] = None
    date: Optional[str] = None
    approved: bool
    archive: bool = False
    preview: bool
    format: Literal["company", "ideas"] = "company"
    trade: Literal["shop", "factory", "tech"]
    start_year: int
    scene: str
    turns: int
    kinds: list[Kind]
    place: skyline_places.PlaceOut  # where it happens (phase 36)
    played: Optional["PlayOut"] = None


def day_out(conn: psycopg.Connection, n: int, user: Optional[dict]) -> DayOut:
    d = _check(conn, n)
    when = queue.schedule(conn).get(n)
    live = queue.today_number(conn) == n
    old = not live and queue.is_archive(conn, n)
    mine = None
    if user:
        row = conn.execute("SELECT result FROM skyline_plays WHERE user_id = %s AND day_n = %s", (user["id"], n)).fetchone()
        if row:
            mine = PlayOut(**(json.loads(row["result"]) if isinstance(row["result"], str) else row["result"]))
            mine.best, mine.ideas = best_answers(n), ideas_of(d)
    return DayOut(n=n, number=queue.number_of(conn, n), date=when.isoformat() if when else None,
                  approved=n in queue.approved(conn), archive=old, preview=not (live or old),
                  format=d.get("format", "company"), trade=d["trade"], start_year=d["start_year"], scene=d["scene"],
                  turns=len(d["turns"]), kinds=[x["kind"] for x in d["turns"]], place=place_of(conn, d), played=mine)


def place_of(conn: psycopg.Connection, d: dict) -> skyline_places.PlaceOut:
    """A day of ideas has a place of its own; a company day is always in the village."""
    return skyline_places.of_day(conn, d["n"]) if is_ideas(d) else skyline_places.out(skyline_places.HOME)


def brief(conn: psycopg.Connection, n: int, t: int) -> TurnBrief:
    tr = turn(_check(conn, n), t)
    if tr["kind"] == "typed":
        return TurnBrief(t=t, kind="typed", year=tr["year"], title=tr["title"], story=tr["story"],
                         question=tr["question"], hint=tr.get("hint"), stage=tr.get("stage"))
    if tr["kind"] == "move":
        return TurnBrief(t=t, kind="move", year=tr["year"], title=tr["title"], situation=tr["situation"], have=tr["have"])
    return TurnBrief(t=t, kind="call", year=tr["year"], title=tr["title"], question=tr["question"])


# A turn played without the clock keeps the same kind of note (no user id, gone within the hour), so its wrong
# guesses can be counted too. Its time is never looked at.
FREE = "free-"


def in_play(conn: psycopg.Connection, game: Optional[str], n: int, t: int) -> bool:
    """True when this server gave out the note for this very turn, and the turn isn't over."""
    return bool(game) and conn.execute("SELECT 1 FROM skyline_clocks WHERE id = %s AND day_n = %s AND turn = %s",
                                       (game, n, t)).fetchone() is not None


def _sweep(conn: psycopg.Connection) -> None:
    conn.execute("DELETE FROM skyline_clocks WHERE started_at < now() - interval '1 hour'")


def ready(conn: psycopg.Connection, n: int, t: int, clocked: bool, wait: float = 0) -> TurnReady:
    """`wait`: what is left of the Ready button's countdown. The page asks for its clock as the countdown begins, so the box can
    open on time on a slow line; the clock is set to start when the countdown ends, and `begin` starts it sooner."""
    tr = turn(_check(conn, n), t)
    clock = None
    if clocked:
        _sweep(conn)
        clock = secrets.token_urlsafe(12)
        conn.execute("INSERT INTO skyline_clocks (id, day_n, turn, started_at) VALUES (%s, %s, %s, now() + make_interval(secs => %s))",
                     (clock, n, t, min(max(wait, 0), READY_SECONDS)))
    if tr["kind"] == "typed":
        if "idea" in tr:
            skyline_near.warm(n, t - 1)
        game = clock
        if game is None:
            _sweep(conn)
            game = FREE + secrets.token_urlsafe(12)  # a note without a time limit
            conn.execute("INSERT INTO skyline_clocks (id, day_n, turn) VALUES (%s, %s, %s)", (game, n, t))
        return TurnReady(t=t, clock=clock, game=game)
    if tr["kind"] == "move":
        return TurnReady(t=t, clock=clock, what=[PieceOut(**p) for p in shown(n, t, tr["what"])],
                         how=[PieceOut(**p) for p in shown(n, t, tr["how"])])
    return TurnReady(t=t, clock=clock, unit=tr["unit"], prefix=tr.get("prefix"), suffix=tr.get("suffix"),
                     min=tr["min"], max=tr["max"], step=tr["step"])


def begin(conn: psycopg.Connection, n: int, t: int, clock: str) -> None:
    """Ready was tapped before the countdown ended: the clock starts now. It can only be brought forward, never put back."""
    _check(conn, n)
    conn.execute("UPDATE skyline_clocks SET started_at = least(started_at, now()) WHERE id = %s AND day_n = %s AND turn = %s", (clock, n, t))


def _clock_late(conn: psycopg.Connection, clock: Optional[str], n: int, t: int) -> bool:
    """True when a clocked turn arrives after 30 seconds plus the allowance. The row goes either way."""
    if not clock:
        return False
    row = conn.execute("DELETE FROM skyline_clocks WHERE id = %s AND day_n = %s AND turn = %s RETURNING started_at",
                       (clock, n, t)).fetchone()
    if row is None:
        return False  # swept or already scored: judge the answer, as without the clock
    return datetime.now(timezone.utc) - row["started_at"] > timedelta(seconds=CLOCK_SECONDS + CLOCK_ALLOWANCE)


# ---------- Answers ----------

class AnswerIn(BaseModel):
    clock: Optional[str] = Field(default=None, max_length=40)
    game: Optional[str] = Field(default=None, max_length=40)  # typed: the turn in play, for the wrong-guess limit
    what: Optional[str] = Field(default=None, max_length=8)
    how: Optional[str] = Field(default=None, max_length=8)
    low: Optional[float] = None
    high: Optional[float] = None
    text: Optional[str] = Field(default=None, max_length=60)  # typed turns
    pick: Optional[str] = Field(default=None, max_length=8)  # typed: a "Did you mean" choice


class RealOut(BaseModel):
    plan: Optional[str] = None  # the real move as one of the plans (move turns)
    text: str
    source: Optional[str] = None  # sent only with the finished day: links can name the company
    also: list[str] = []  # more sources


class TurnResult(BaseModel):
    t: int
    kind: Kind
    tier: int  # 0 best .. 4 "Grounded"
    points: int
    why: str
    plan: Optional[str] = None  # your plan, as one sentence
    rare: Optional[bool] = None
    answer: Optional[str] = None  # a call's true figure, as shown
    idea: Optional[skyline_lessons.IdeaOut] = None  # days of ideas: named only once the turn is over
    link: Optional[str] = None  # days of ideas: one line from the question to its idea, the name between stars
    counted: bool = False  # True once the level comes from what players really answered, not from our estimate
    real: RealOut

    @computed_field  # type: ignore[prop-decorator]
    @property
    def level_move(self) -> int:
        """Phase 26: how far this answer moves the building up (0 for no answer)."""
        return level_move(self.tier)


def _counts(conn: psycopg.Connection, n: int, t: int) -> dict[str, int]:
    return {r["plan"]: r["n"] for r in conn.execute(
        "SELECT plan, n FROM skyline_plan_counts WHERE day_n = %s AND turn = %s", (n, t)).fetchall()}


def share_of(conn: Optional[psycopg.Connection], n: int, t: int, tr: dict, what: str, how: str) -> float:
    if conn is not None:
        counts = _counts(conn, n, t)
        total = sum(counts.values())
        if total >= REAL_SHARES_FROM:
            return counts.get(plan_key(what, how), 0) / total
    return estimated_share(tr, what, how)


def fmt(tr: dict, v: float) -> str:
    s = f"{v:,.2f}".rstrip("0").rstrip(".")
    return f"{tr.get('prefix') or ''}{s}{tr.get('suffix') or ''}" + ("" if tr.get("suffix") or tr.get("prefix") else f" {tr['unit']}")


def score_turn(conn: Optional[psycopg.Connection], n: int, t: int, body: AnswerIn, late: bool = False) -> TurnResult:
    d = day(n)
    tr = turn(d, t)
    if tr["kind"] == "typed":
        return score_typed(conn, n, t, tr, body, late)
    if tr["kind"] == "move":
        real = tr["real"]
        real_out = RealOut(plan=sentence(tr, real["what"], real["how"]), text=real["text"], source=real["source"])
        what, how = inner_id(n, t, tr, body.what), inner_id(n, t, tr, body.how)
        if late or not what or not how:
            return TurnResult(t=t, kind="move", tier=4, points=0, why="No plan was joined in time. The story carries on.", real=real_out)
        score, why = inner_score(tr, what, how)
        rare = score >= WORKS and share_of(conn, n, t, tr, what, how) < RARE_SHARE
        tier = tier_for_move(score, rare)
        return TurnResult(t=t, kind="move", tier=tier, points=TIER_POINTS[tier], why=why,
                          plan=sentence(tr, what, how), rare=rare if score >= WORKS else None,
                          real=real_out)
    real_out = RealOut(text=tr["explain"], source=tr["source"])
    if late or body.low is None or body.high is None:
        return TurnResult(t=t, kind="call", tier=4, points=0, why="No range was set in time. The story carries on.",
                          answer=fmt(tr, tr["answer"]), real=real_out)
    tier = tier_for_call(tr, body.low, body.high)
    lo, hi = sorted((body.low, body.high))
    why = {0: "Inside, with a tight range.", 1: "Inside, with a wider range.",
           2: "Inside, but the range was very wide." if lo <= tr["answer"] <= hi else "Just missed.",
           3: "Missed by a lot."}[tier]
    return TurnResult(t=t, kind="call", tier=tier, points=TIER_POINTS[tier], why=why, answer=fmt(tr, tr["answer"]),
                      real=real_out)


# ---------- Typed turns (phase 25) ----------

def typed_turns(n: int) -> list[dict]:
    """A typed day's turns as they are on file, whatever the settings (tests and scripts)."""
    return next(d for d in json.loads((DATA / "skyline_typed.json").read_text(encoding="utf-8"))["days"] if d["n"] == n)["turns"]


def read_typed(tr: dict, text: str) -> tuple[skyline_match.Match, dict[str, dict]]:
    """What the player meant, and every answer it could be by id: the question's own list first, then the dictionary."""
    if "idea" in tr:
        return skyline_lessons.read(tr, text)
    rule, year = tr["rule"], tr["year"]
    more, twist = skyline_rules.ideas(rule, year), skyline_rules.twisted(rule, year)
    common, rest = skyline_rules.real_words()
    m = skyline_match.grade(tr["answers"], more, (skyline_rules.TWISTS[rule][0], twist) if twist else None, text, common, rest, skyline_rules.blocked(), rule, _hints_of(tr), skyline_rules.kinds(rule), frozenset(tr.get("topic", ())))
    return m, _answers_of(rule, year) | {a["id"]: a for a in _own_answers(tr)}


def _hints_of(tr: dict) -> tuple:
    """A day with its own file brings its own hints; day 1's come with its rules."""
    return tuple((tuple(frozenset(p) for p in parts), target) for parts, target in tr["hints"]) if "hints" in tr else skyline_rules.hints(tr["rule"])


def _own_answers(tr: dict) -> list[dict]:
    """The question's list, with what it says to the right kind of idea that nobody wrote a line for."""
    broad = [{"id": f"s-{tr['rule']}", "tier": 3, "why": tr["broad"], "say": ["another idea"], "vague": True}] if "broad" in tr else []
    return [*tr["answers"], *broad]


@lru_cache(maxsize=16)
def _answers_of(rule: str, year: int) -> dict[str, dict]:
    return {a["id"]: a for a in skyline_rules.ideas(rule, year) + skyline_rules.twisted(rule, year) + skyline_rules.shapes()}


def _look_up(conn: Optional[psycopg.Connection], n: int, t: int, tr: dict, text: str, m: skyline_match.Match, by_id: dict[str, dict],
             live: bool) -> tuple[Optional[dict], float]:
    """An answer the list and the dictionary don't hold, or hold only part of, found by its name (services/skyline_lookup.py).
    A mistake with a reason of its own, and anything listed as it was typed, never gets here: our list wins."""
    part = skyline_lessons.only_part(m, text)
    if "idea" not in tr or m.status == "blocked" or m.answer in by_id and by_id[m.answer]["tier"] == skyline_lessons.WRONG or m.status == "accepted" and not part:
        return None, 0.0
    f, took = skyline_lookup.find(conn, n, t, tr, text, live)
    if f is None or f.status != "fits" or f.tier is None:
        return None, took
    tier = f.tier
    if part:  # the list knows the category's level better than the kind does
        tier = max(skyline_things.BEST, by_id[m.answer]["tier"] - (tr["kinds"]["fits"][f.kind] - f.tier))
    return {"id": f"w-{f.thing}", "tier": tier, "why": f.why, "say": [f.shown]}, took


def _typed_answer(conn: Optional[psycopg.Connection], n: int, t: int, tr: dict, body: AnswerIn, live: bool = False) -> tuple[Optional[dict], Optional[str]]:
    """The accepted answer for what was sent (a picked choice wins), and the player's way of saying it."""
    if body.pick:
        every = skyline_lessons.right_answers(tr) if "idea" in tr else [*_own_answers(tr), *_answers_of(tr["rule"], tr["year"]).values()]
        found = next((a for a in every if _token(n, t, a["id"]) == body.pick), None)
        if found is None:
            raise LeagueError(422, "no_such_choice", "That choice isn't part of this turn.")
        if "idea" not in tr:
            return found, None
        return skyline_lessons.lifted(tr, found, body.text), skyline_lessons.picked_words(body.text, found["say"][0])
    if not body.text:
        return None, None
    m, by_id = read_typed(tr, body.text)
    looked, _ = _look_up(conn, n, t, tr, body.text, m, by_id, live)
    if looked:
        return looked, looked["say"][0]
    return (by_id[m.answer], m.said) if m.status == "accepted" else (None, None)


# ---------- What players really answer (phase 38; switched off) ----------

COUNTS_FROM = 200  # plays of a question before its counts say anything
COMMON, SOME = 0.10, 0.03  # given by a tenth of players: 25; by three in a hundred: 50; by fewer: 85


def _count_key(tr: dict, found: dict, said: Optional[str]) -> str:
    """One name for an answer however it was said, so the same thing is counted once."""
    return found["say"][0] if any(a["id"] == found["id"] for a in tr["answers"]) else found["id"] if found["id"].startswith("w-") else skyline_lookup.key(said or found["say"][0])


def counted_tier(counts: dict[str, int], answer: str, ours: int) -> Optional[int]:
    """The level real answers give, or None below 200 plays. 100 stays a hand-picked level: it needs our list and few players."""
    total = sum(counts.values())
    if total < COUNTS_FROM:
        return None
    share = counts.get(answer, 0) / total
    return 3 if share >= COMMON else 2 if share >= SOME else 0 if ours == 0 else 1


def _real_tier(conn: Optional[psycopg.Connection], n: int, t: int, tr: dict, found: dict, said: Optional[str]) -> Optional[int]:
    """Only with SKYLINE_REAL_COUNTS on, and never for the day being played today: its scores must not move."""
    if conn is None or not get_settings().skyline_real_counts or queue.today_number(conn) == n:
        return None
    rows = conn.execute("SELECT answer, n FROM skyline_answer_counts WHERE day_n = %s AND turn = %s", (n, t)).fetchall()
    return counted_tier({r["answer"]: r["n"] for r in rows}, _count_key(tr, found, said), found["tier"])


def _real_answer(tr: dict) -> Optional[dict]:
    real = tr["real"].get("answer")
    return next((a for a in tr["answers"] if real in a["say"]), None) if real else None


def score_typed(conn: Optional[psycopg.Connection], n: int, t: int, tr: dict, body: AnswerIn, late: bool, live: bool = False) -> TurnResult:
    real = tr["real"]
    real_out = RealOut(text=real["text"], source=real["source"], also=real.get("also", []))
    idea = skyline_lessons.idea(tr["idea"]) if "idea" in tr else None
    found, said = (None, None) if late else _typed_answer(conn, n, t, tr, body, live)
    if found is None:
        return TurnResult(t=t, kind="typed", tier=4, points=0, why="No answer in time." if idea else "No answer in time. The story carries on.",
                          idea=idea, link=tr.get("link"), real=real_out)
    counted = _real_tier(conn, n, t, tr, found, said) if idea else None
    tier = found["tier"] if counted is None else counted
    return TurnResult(t=t, kind="typed", tier=tier, points=TIER_POINTS[tier], why=found["why"], plan=said or found["say"][0],
                      rare=tier == 0, idea=idea, link=tr.get("link"), counted=counted is not None, real=real_out)


class ChoiceOut(BaseModel):
    id: str
    text: str


class TryOut(BaseModel):
    """One typed try: scored (the turn is over); unsure (pick one of up to two); or try again, at no cost: real (it
    doesn't answer this question), unknown, or blocked (rude words, or a real person's name)."""
    status: Literal["scored", "unsure", "unknown", "real", "blocked"]
    reason: Optional[Literal["rude", "people"]] = None  # blocked only
    corrected: Optional[str] = None
    why: Optional[str] = None  # days of ideas: why a common mistake doesn't fit
    choices: list[ChoiceOut] = []
    result: Optional[TurnResult] = None


def _still_in_time(conn: psycopg.Connection, clock: Optional[str], n: int, t: int) -> bool:
    if not clock:
        return True
    row = conn.execute("SELECT started_at FROM skyline_clocks WHERE id = %s AND day_n = %s AND turn = %s",
                       (clock, n, t)).fetchone()
    if row is None:
        return True
    return datetime.now(timezone.utc) - row["started_at"] <= timedelta(seconds=CLOCK_SECONDS + TYPED_ALLOWANCE)


def _covered(r: TurnResult) -> TurnResult:
    """During play the company is covered, and source links often carry its name: they come with the finish.
    A day of ideas has nothing to cover."""
    if r.real is not None and r.idea is None:
        r.real = r.real.model_copy(update={"source": None, "also": []})
    return r


def try_typed(conn: psycopg.Connection, n: int, t: int, body: AnswerIn) -> TryOut:
    out = _try_typed(conn, n, t, body)
    if out.result is not None:
        out.result = _covered(out.result)
    return out


def _give_back(conn: psycopg.Connection, clock: Optional[str], seconds: float) -> None:
    """The turn's clock waits while we look something up."""
    if clock and seconds > 0:
        conn.execute("UPDATE skyline_clocks SET started_at = started_at + make_interval(secs => %s) WHERE id = %s", (seconds, clock))


def _try_typed(conn: psycopg.Connection, n: int, t: int, body: AnswerIn) -> TryOut:
    tr = turn(_check(conn, n), t)
    if tr["kind"] != "typed":
        raise LeagueError(422, "not_typed", "This turn isn't answered by typing.")
    if not _still_in_time(conn, body.clock, n, t) or (not body.text and not body.pick):
        _clock_late(conn, body.clock, n, t)  # the row goes; out of time or nothing sent scores 0
        return TryOut(status="scored", result=score_typed(conn, n, t, tr, body, late=True))
    if body.pick:
        _clock_late(conn, body.clock, n, t)
        return TryOut(status="scored", result=score_typed(conn, n, t, tr, body, late=False))
    text = body.text or ""
    m, by_id = read_typed(tr, text)
    if m.status == "blocked":
        return TryOut(status="blocked", reason="rude" if m.said == "rude" else "people")
    looked, took = _look_up(conn, n, t, tr, text, m, by_id, live=True)
    _give_back(conn, body.clock, took)
    if looked or m.status == "accepted":
        _clock_late(conn, body.clock, n, t)
        # Only what was looked up just now, or before: scoring reads the remembered result.
        return TryOut(status="scored", corrected=m.corrected if not looked and m.said != " ".join(text.split()) else None,
                      result=score_typed(conn, n, t, tr, body, late=False))
    if m.status == "unsure":
        return TryOut(status="unsure", choices=[ChoiceOut(id=_token(n, t, c), text=by_id[c]["say"][0]) for c in m.choices])
    if preview_allowed():
        conn.execute("INSERT INTO skyline_misses (day_n, turn, typed) VALUES (%s, %s, %s)", (n, t, text[:60]))
    return TryOut(status="real" if m.status == "real" else "unknown", why=skyline_lessons.why_not(m, by_id) if "idea" in tr else None)


LOW_KEPT = 300  # different answers kept for one question: plenty to read by hand


def too_low(conn: psycopg.Connection, n: int, t: int, text: str) -> None:
    """A player thinks this answer deserved more: it goes on the admin's list, without who sent it. No score moves, and only an
    answer that really was accepted for less than 100 is kept, so the list can't be filled with anything else."""
    tr = turn(_check(conn, n), t)
    if tr["kind"] != "typed" or not text.strip():
        return
    found, _ = _typed_answer(conn, n, t, tr, AnswerIn(text=text))
    if found is None or found["tier"] == 0:
        return
    conn.execute("""INSERT INTO skyline_too_low (day_n, turn, typed, tier)
                    SELECT %(n)s, %(t)s, %(typed)s, %(tier)s
                    WHERE (SELECT count(*) FROM skyline_too_low WHERE day_n = %(n)s AND turn = %(t)s) < %(kept)s
                       OR EXISTS (SELECT 1 FROM skyline_too_low WHERE day_n = %(n)s AND turn = %(t)s AND typed = %(typed)s)
                    ON CONFLICT (day_n, turn, typed) DO UPDATE SET times = skyline_too_low.times + 1, tier = EXCLUDED.tier, at = now()""",
                 {"n": n, "t": t, "typed": " ".join(text.lower().split())[:60], "tier": found["tier"], "kept": LOW_KEPT})


def answer(conn: psycopg.Connection, n: int, t: int, body: AnswerIn) -> TurnResult:
    _check(conn, n)
    late = _clock_late(conn, body.clock, n, t)
    return _covered(score_turn(conn, n, t, body, late))


# ---------- A finished day ----------

class FinishAnswer(AnswerIn):
    t: int = Field(ge=1, le=TURNS)
    timed_out: bool = False


class FinishIn(BaseModel):
    answers: list[FinishAnswer] = Field(min_length=1, max_length=TURNS)


class BestAnswer(BaseModel):
    text: str
    tier: int
    why: str


class BestQuestion(BaseModel):
    """One typed question, once the day is over: every answer on its list, best first, and where yours stands."""
    t: int
    title: str
    question: str
    answers: list[BestAnswer]
    mine: Optional[int] = None  # your answer's place in the list; None if the turn closed without one
    idea: Optional[skyline_lessons.IdeaOut] = None  # days of ideas
    real: RealOut


class PlayOut(BaseModel):
    n: int
    trade: str
    tiers: list[int]
    points: list[int]
    total: int
    company: str
    became: str
    background: list[str] = []  # phase 28: two short lines on the company card
    sources: list[str]
    turn_sources: list[list[str]] = []  # per turn, shown at the reveal
    levels: list[int] = []  # phase 26: the building's level after each turn
    building: Optional[str] = None  # the finished building's name
    league_text: Optional[str] = None
    league_href: Optional[str] = None
    saved: bool
    archive: bool = False
    not_saved_reason: Optional[str] = None
    points_balance: Optional[int] = None
    best: list[BestQuestion] = []  # typed days; sent with the finished day, never stored
    ideas: list[skyline_lessons.IdeaOut] = []  # days of ideas: the day's five, never stored


class StatsOut(BaseModel):
    players: int
    average: float


def ideas_of(d: dict) -> list[skyline_lessons.IdeaOut]:
    return [skyline_lessons.idea(t["idea"]) for t in d["turns"]] if is_ideas(d) else []


def best_answers(n: int, by_t: Optional[dict[int, FinishAnswer]] = None, conn: Optional[psycopg.Connection] = None) -> list[BestQuestion]:
    """Phase 30: the lists behind a typed day, best to weakest. Only for someone who has finished that day."""
    out = []
    for t, tr in enumerate(day(n)["turns"], 1):
        if tr["kind"] != "typed":
            continue
        body = (by_t or {}).get(t)
        found, said = _typed_answer(conn, n, t, tr, body) if body and not body.timed_out else (None, None)
        shown = [a for a in tr["answers"] if not a.get("vague") and a["tier"] < len(TIER_POINTS)]
        if found is not None and all(a["id"] != found["id"] for a in shown):
            shown = [found, *shown]  # an idea from the dictionary takes its place among them
        shown = sorted(shown, key=lambda a: a["tier"])  # (stable: within a level, the order they were written in)
        mine = next((i for i, a in enumerate(shown) if found is not None and a["id"] == found["id"]), None)
        real = tr["real"]
        out.append(BestQuestion(t=t, title=tr["title"], question=tr["question"], mine=mine,
                                idea=skyline_lessons.idea(tr["idea"]) if "idea" in tr else None,
                                answers=[BestAnswer(text=said if i == mine and said else a["say"][0], tier=a["tier"], why=a["why"])
                                         for i, a in enumerate(shown)],
                                real=RealOut(text=real["text"], source=real["source"], also=real.get("also", []))))
    return out


def finish(conn: psycopg.Connection, n: int, user: Optional[dict], body: FinishIn) -> PlayOut:
    d = _check(conn, n)
    by_t = {a.t: a for a in body.answers}
    count = len(d["turns"])
    if sorted(by_t) != list(range(1, count + 1)):
        raise LeagueError(422, "all_turns", "Send one answer for each turn.")
    results = [score_turn(conn, n, t, by_t[t], late=by_t[t].timed_out) for t in range(1, count + 1)]
    total = min(MAX_SCORE, sum(r.points for r in results))
    reason = progress.not_saved_reason(user)
    end = d["ending"]
    out = PlayOut(n=n, trade=d["trade"], tiers=[r.tier for r in results], points=[r.points for r in results],
                  total=total, company=d["company"], became=end["became"], background=end.get("background") or [],
                  sources=end["sources"],
                  turn_sources=[[r.real.source, *r.real.also] if r.real and r.real.source else [] for r in results],
                  levels=levels([r.tier for r in results]),
                  building=BUILDINGS[building_for(levels([r.tier for r in results])[-1])][1],
                  league_text=(end.get("league") or {}).get("text"),
                  league_href=(end.get("league") or {}).get("href"), saved=False, not_saved_reason=reason)
    kept = out.model_dump(exclude={"best", "ideas"})  # what is saved has no lists and no words of the player's
    out.best, out.ideas = best_answers(n, by_t, conn), ideas_of(d)
    live = queue.today_number(conn) == n
    old = not live and queue.is_archive(conn, n)
    out.archive = old
    if not (live or old):
        out.not_saved_reason = "preview"
        return out
    if reason is not None:
        return out
    row = conn.execute(
        """INSERT INTO skyline_plays (user_id, day_n, total, result, archive) VALUES (%s, %s, %s, %s, %s)
           ON CONFLICT (user_id, day_n) DO NOTHING RETURNING id""",
        (user["id"], n, total, json.dumps(kept | {"archive": old, "saved": True, "points_balance": None, "not_saved_reason": None}), old)).fetchone()
    if row is None:
        out.not_saved_reason = "already_played"
        return out
    out.saved = True
    if not old:
        conn.execute("""INSERT INTO points_ledger (user_id, source, ref, points) VALUES (%s, 'skyline', %s, %s)
                        ON CONFLICT (user_id, source, ref) DO NOTHING""", (user["id"], str(n), total))
        for t in range(1, count + 1):
            a = by_t[t]
            tr = d["turns"][t - 1]
            if "idea" in tr and not a.timed_out:
                # One more for this answer, and nothing about who gave it.
                found, said = _typed_answer(conn, n, t, tr, a)
                if found is not None:
                    conn.execute("""INSERT INTO skyline_answer_counts (day_n, turn, answer, n) VALUES (%s, %s, %s, 1)
                                    ON CONFLICT (day_n, turn, answer) DO UPDATE SET n = skyline_answer_counts.n + 1""",
                                 (n, t, _count_key(tr, found, said)))
            if tr["kind"] == "move" and a.what and a.how and not a.timed_out:
                # Totals per plan only: nothing here says who chose what.
                conn.execute("""INSERT INTO skyline_plan_counts (day_n, turn, plan, n) VALUES (%s, %s, %s, 1)
                                ON CONFLICT (day_n, turn, plan) DO UPDATE SET n = skyline_plan_counts.n + 1""",
                             (n, t, plan_key(inner_id(n, t, tr, a.what), inner_id(n, t, tr, a.how))))
        conn.execute("""INSERT INTO skyline_day_stats (day_n, players, score_sum) VALUES (%s, 1, %s)
                        ON CONFLICT (day_n) DO UPDATE SET players = skyline_day_stats.players + 1,
                            score_sum = skyline_day_stats.score_sum + EXCLUDED.score_sum""", (n, total))
        audit.write(conn, None, "award", "points", f"{user['id']}:skyline:{n}", {"points": total})
    out.points_balance = conn.execute("SELECT coalesce(sum(points), 0) AS p FROM points_ledger WHERE user_id = %s",
                                      (user["id"],)).fetchone()["p"]
    return out


def stats(conn: psycopg.Connection, n: int) -> Optional[StatsOut]:
    row = conn.execute("SELECT * FROM skyline_day_stats WHERE day_n = %s", (n,)).fetchone()
    if not row or row["players"] < STATS_MIN_PLAYERS:
        return None
    return StatsOut(players=row["players"], average=round(row["score_sum"] / row["players"], 1))


# ---------- Your street (#/me) ----------

class StreetHouse(BaseModel):
    n: int
    number: Optional[int]
    date: str
    trade: str
    tiers: list[int]
    total: int
    company: str  # empty on a day of ideas
    building: Optional[str] = None


def street(conn: psycopg.Connection, user: dict) -> list[StreetHouse]:
    rows = conn.execute(
        """SELECT day_n, result, (created_at AT TIME ZONE 'Asia/Kolkata')::date AS d FROM skyline_plays
           WHERE user_id = %s ORDER BY created_at""", (user["id"],)).fetchall()
    out = []
    for r in rows:
        res = json.loads(r["result"]) if isinstance(r["result"], str) else r["result"]
        out.append(StreetHouse(n=r["day_n"], number=queue.number_of(conn, r["day_n"]), date=r["d"].isoformat(),
                               trade=res["trade"], tiers=res["tiers"], total=res["total"], company=res["company"], building=res.get("building")))
    return out


# ---------- Your ideas (#/me, phase 33) ----------

class MetIdea(skyline_lessons.IdeaOut):
    date: str


def my_ideas(conn: psycopg.Connection, user: dict, sample: bool = False) -> list[MetIdea]:
    """Every idea on the days this player has finished, by family. Read from the days they finished: nothing new is kept.
    "sample" shows every idea in the days so far, on preview databases only (previews save nothing to show)."""
    if sample and preview_allowed():
        today = progress.today(conn).isoformat()
        return [MetIdea(**i) for i in skyline_lessons.met([(d["n"], today) for d in skyline_lessons.days()])]
    rows = conn.execute(
        """SELECT day_n, (created_at AT TIME ZONE 'Asia/Kolkata')::date AS d FROM skyline_plays
           WHERE user_id = %s ORDER BY created_at""", (user["id"],)).fetchall()
    return [MetIdea(**i) for i in skyline_lessons.met([(r["day_n"], r["d"].isoformat()) for r in rows])]


def my_places(conn: psycopg.Connection, user: dict, sample: bool = False) -> list[skyline_places.Visited]:
    """Every place this player has finished a day in. "sample", on previews only: every place that is made."""
    if sample and preview_allowed():
        today = progress.today(conn).isoformat()
        return [skyline_places.Visited(**p.model_dump(), date=today) for p in skyline_places.choices()]
    rows = conn.execute(
        """SELECT day_n, result, (created_at AT TIME ZONE 'Asia/Kolkata')::date AS d FROM skyline_plays
           WHERE user_id = %s ORDER BY created_at""", (user["id"],)).fetchall()
    ideas = {d["n"] for d in days() if is_ideas(d)}
    return skyline_places.visited(conn, [(r["day_n"], r["d"].isoformat()) for r in rows if r["day_n"] in ideas])


# ---------- Admin ----------

class AdminDayOut(BaseModel):
    n: int
    number: Optional[int] = None
    date: Optional[str] = None
    locked: bool = False
    origin: str
    company: str
    approved: bool
    scene: str
    place: str  # its id, and whether an admin chose it
    place_changed: bool = False


class ReviewRow(BaseModel):
    """An answer worth a look by hand: nobody knew it, or a lookup found it. Never who typed it."""
    n: int
    t: int
    question: str
    typed: str
    times: int = 1
    kind: Optional[str] = None
    points: Optional[int] = None


class ReviewOut(BaseModel):
    too_low: list[ReviewRow]  # a player asked for a second look at the score: most often asked first
    unknown: list[ReviewRow]  # most often typed first: add the good ones to the lists
    looked_up: list[ReviewRow]  # accepted by a lookup, best first: the best can be raised to 100 by hand


def review(conn: psycopg.Connection) -> ReviewOut:
    ask = {(d["n"], t): tr["question"] for d in days() for t, tr in enumerate(d["turns"], 1) if tr["kind"] == "typed"}
    misses = conn.execute("""SELECT day_n, turn, lower(btrim(typed)) AS typed, count(*) AS times FROM skyline_misses
                             GROUP BY 1, 2, 3 ORDER BY times DESC, day_n, turn, typed LIMIT 200""").fetchall()
    found = conn.execute("""SELECT day_n, turn, shown, kind, tier FROM skyline_lookups WHERE status = 'fits'
                            ORDER BY tier, at DESC LIMIT 200""").fetchall()
    low = conn.execute("""SELECT day_n, turn, typed, tier, times FROM skyline_too_low
                          ORDER BY times DESC, at DESC LIMIT 200""").fetchall()
    return ReviewOut(
        too_low=[ReviewRow(n=r["day_n"], t=r["turn"], question=ask[r["day_n"], r["turn"]], typed=r["typed"], times=r["times"], points=TIER_POINTS[r["tier"]])
                 for r in low if (r["day_n"], r["turn"]) in ask],
        unknown=[ReviewRow(n=r["day_n"], t=r["turn"], question=ask[r["day_n"], r["turn"]], typed=r["typed"], times=r["times"]) for r in misses if (r["day_n"], r["turn"]) in ask],
        looked_up=[ReviewRow(n=r["day_n"], t=r["turn"], question=ask[r["day_n"], r["turn"]], typed=r["shown"], kind=r["kind"], points=TIER_POINTS[r["tier"]])
                   for r in found if (r["day_n"], r["turn"]) in ask])


class AdminSkylineOut(BaseModel):
    start: Optional[str]
    today: str
    places: list[skyline_places.PlaceOut]
    days: list[AdminDayOut]


def admin_state(conn: psycopg.Connection) -> AdminSkylineOut:
    sched = queue.schedule(conn)
    today = progress.today(conn)
    start = queue.start_date(conn)
    mine = skyline_places.changed(conn)
    out = [AdminDayOut(n=d["n"], number=queue.number_of(conn, d["n"]),
                       date=sched[d["n"]].isoformat() if sched.get(d["n"]) else None,
                       locked=bool(sched.get(d["n"]) and sched[d["n"]] <= today), origin=d["origin"],
                       company=", ".join(i.name for i in ideas_of(d)) or d["company"], approved=d["n"] in sched, scene=d["scene"],
                       place=place_of(conn, d).id, place_changed=d["n"] in mine) for d in days()]
    return AdminSkylineOut(start=start.isoformat() if start else None, today=today.isoformat(), places=skyline_places.choices(),
                           days=sorted(out, key=lambda x: (x.date is None, x.date or "", x.n)))


def set_approved(conn: psycopg.Connection, admin: dict, n: int, on: bool) -> None:
    day(n)
    queue.set_approved(conn, admin, n, on)


def enabled() -> bool:
    return get_settings().skyline_enabled


DayOut.model_rebuild()
