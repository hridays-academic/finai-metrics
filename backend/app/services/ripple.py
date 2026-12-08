"""
Ripple (phase 18; vault: Areas/Ripple game plan, Areas/Ripple days).

One real event a day sent ripples around the world. The detective half finds
the event from up to five clues (200/150/100/60/30); the forecaster half
answers three forward ripples (a map tap, up or down, a range), up to 100
each. Max 500 a day.

- Content lives in backend/data/ripple_days.json (DRAFT, sourced). A day goes
  live only on its date (India time) and only once Hriday approves it in
  Admin > Ripple. Unapproved days are never served on production; preview
  databases (dev/test) may open any day for checking, saving nothing.
- The true event card and the forward answers stay on the server until the
  player has answered.
- Saved for signed-in players who may save (progress.may_save) only: their
  first play of a day, and its points in points_ledger. "How everyone did"
  shows totals only, and only once 30 or more players have a saved play.
- No timer, no streak, no random rewards: the six cards are in a fixed order.
"""
import json
import math
from functools import lru_cache
from pathlib import Path
from typing import Literal, Optional

import psycopg
from pydantic import BaseModel, Field

from app.config import get_settings
from app.services import audit, db as db_service, progress
from app.services.league_service import LeagueError

DATA = Path(__file__).resolve().parent.parent.parent / "data"
DETECTIVE = (200, 150, 100, 60, 30)
FORWARD_MAX = 100
MAX_SCORE = 500
STATS_MIN_PLAYERS = 30
MAP_FULL_KM = 0  # the right country scores 100
MAP_ZERO_KM = 5000  # 5,000 km or more away scores 0
RANGE_SPAN_POINTS = 30  # a range question's span counts as 30 league points


# ---------- Content ----------

@lru_cache(maxsize=1)
def days() -> list[dict]:
    return json.loads((DATA / "ripple_days.json").read_text(encoding="utf-8"))["days"]


@lru_cache(maxsize=1)
def centroids() -> dict[str, tuple[float, float, str]]:
    raw = json.loads((DATA / "ripple_centroids.json").read_text(encoding="utf-8"))["centroids"]
    return {k: (v[0], v[1], v[2]) for k, v in raw.items()}


def day(n: int) -> dict:
    found = next((d for d in days() if d["n"] == n), None)
    if found is None:
        raise LeagueError(404, "no_such_ripple", "There is no Ripple with that number.")
    return found


def country_name(code: Optional[str]) -> Optional[str]:
    if code is None:
        return None
    c = centroids().get(code)
    return c[2] if c else None


# ---------- Approval ----------

def approved(conn: psycopg.Connection) -> set[int]:
    return {r["day_n"] for r in conn.execute("SELECT day_n FROM ripple_approvals").fetchall()}


def set_approved(conn: psycopg.Connection, admin: dict, n: int, on: bool) -> None:
    day(n)
    if on:
        conn.execute("""INSERT INTO ripple_approvals (day_n, approved_by) VALUES (%s, %s)
                        ON CONFLICT (day_n) DO NOTHING""", (n, admin["id"]))
    else:
        conn.execute("DELETE FROM ripple_approvals WHERE day_n = %s", (n,))
    audit.write(conn, admin["id"], "update", "ripple_approval", n, {"approved": on})


def preview_allowed() -> bool:
    """Any day may be opened for checking on a dev or test database, never on production."""
    return db_service.DATABASE_LABEL in ("dev", "test")


def today_number(conn: psycopg.Connection) -> Optional[int]:
    """Today's Ripple (India time), if its day is approved."""
    today = progress.today(conn).isoformat()
    ok = approved(conn)
    return next((d["n"] for d in days() if d["date"] == today and d["n"] in ok), None)


def playable(conn: psycopg.Connection, n: int) -> bool:
    d = day(n)
    if n in approved(conn) and d["date"] <= progress.today(conn).isoformat():
        return True
    return preview_allowed()


# ---------- What the browser sees ----------

class ClueOut(BaseModel):
    country: Optional[str]
    country_name: Optional[str]
    text: str
    source: str


class ForwardOut(BaseModel):
    kind: Literal["map", "updown", "range"]
    question: str
    unit: Optional[str] = None
    min: Optional[float] = None
    max: Optional[float] = None


class DayOut(BaseModel):
    n: int
    date: str
    approved: bool
    preview: bool  # opened on a preview database before approval: nothing is saved
    event_where: str
    event_lat: float
    event_lon: float
    clues: list[ClueOut]
    cards: list[str]
    forward: list[ForwardOut]
    played: Optional["PlayOut"] = None  # your saved play, if you have one


def day_out(conn: psycopg.Connection, n: int, user: Optional[dict]) -> DayOut:
    if not playable(conn, n):
        raise LeagueError(404, "no_such_ripple", "There is no Ripple with that number.")
    d = day(n)
    ok = n in approved(conn)
    mine = None
    if user:
        row = conn.execute("SELECT * FROM ripple_plays WHERE user_id = %s AND day_n = %s", (user["id"], n)).fetchone()
        if row:
            mine = PlayOut(**json.loads(row["result"]) if isinstance(row["result"], str) else row["result"])
    return DayOut(
        n=n, date=d["date"], approved=ok, preview=not ok,
        event_where=d["event"]["where"], event_lat=d["event"]["lat"], event_lon=d["event"]["lon"],
        clues=[ClueOut(country=c["country"], country_name=country_name(c["country"]), text=c["text"], source=c["source"])
               for c in d["clues"]],
        cards=d["cards"],
        forward=[ForwardOut(kind=f["kind"], question=f["question"], unit=f.get("unit"), min=f.get("min"), max=f.get("max"))
                 for f in d["forward"]],
        played=mine,
    )


# ---------- Scoring (pure) ----------

def detective_points(clues_shown: int, wrong_cards: int) -> int:
    """Found on clue 1 = 200, 2 = 150, 3 = 100, 4 = 60, 5 = 30; each wrong card
    costs one step too. Five or more steps: 0."""
    steps = max(0, clues_shown - 1) + max(0, wrong_cards)
    return DETECTIVE[steps] if steps < len(DETECTIVE) else 0


def km_between(a: tuple[float, float], b: tuple[float, float]) -> float:
    lat1, lon1, lat2, lon2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    h = math.sin((lat2 - lat1) / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin((lon2 - lon1) / 2) ** 2
    return 2 * 6371 * math.asin(math.sqrt(h))


def map_points(tapped: Optional[str], answer: str) -> tuple[int, Optional[float]]:
    if tapped == answer:
        return FORWARD_MAX, 0.0
    c = centroids()
    if tapped not in c or answer not in c:
        return 0, None
    km = km_between(c[tapped][:2], c[answer][:2])
    return max(0, round(FORWARD_MAX * (1 - km / MAP_ZERO_KM))), round(km)


def range_points(low: float, high: float, actual: float, lo: float, hi: float) -> int:
    """The league's rule, simplified: start at 100, lose 2 per point of width
    and 20 per point missed by, where the question's span counts as 30 league
    points. Never below 0."""
    if low > high:
        low, high = high, low
    unit = (hi - lo) / RANGE_SPAN_POINTS
    width = (high - low) / unit
    miss = (low - actual if actual < low else actual - high if actual > high else 0) / unit
    return max(0, round(FORWARD_MAX - 2 * width - 20 * miss))


# ---------- Answers ----------

class GuessIn(BaseModel):
    card: int = Field(ge=0, le=5)


class GuessOut(BaseModel):
    right: bool
    # Only once found: the event and the reveal line.
    event: Optional[str] = None
    reveal: Optional[str] = None
    event_source: Optional[str] = None


def guess(conn: psycopg.Connection, n: int, body: GuessIn) -> GuessOut:
    if not playable(conn, n):
        raise LeagueError(404, "no_such_ripple", "There is no Ripple with that number.")
    d = day(n)
    if body.card != d["answer_card"]:
        return GuessOut(right=False)
    return GuessOut(right=True, event=d["event"]["text"], reveal=d["reveal"], event_source=d["event"]["source"])


class ForwardIn(BaseModel):
    index: int = Field(ge=0, le=2)
    country: Optional[str] = Field(default=None, max_length=8)
    direction: Optional[Literal["up", "down"]] = None
    low: Optional[float] = None
    high: Optional[float] = None


class ForwardResult(BaseModel):
    index: int
    points: int
    answer: str  # the right answer, as shown: a country name, "up"/"down" or a number
    explain: str
    source: str
    km: Optional[float] = None


def score_forward(d: dict, body: ForwardIn) -> ForwardResult:
    f = d["forward"][body.index]
    if f["kind"] == "map":
        pts, km = map_points(body.country, f["answer"])
        return ForwardResult(index=body.index, points=pts, answer=country_name(f["answer"]) or f["answer"],
                             explain=f["explain"], source=f["source"], km=km)
    if f["kind"] == "updown":
        pts = FORWARD_MAX if body.direction == f["answer"] else 0
        return ForwardResult(index=body.index, points=pts, answer=f["answer"], explain=f["explain"], source=f["source"])
    if body.low is None or body.high is None:
        raise LeagueError(422, "range_needed", "Set a low and a high.")
    pts = range_points(body.low, body.high, f["answer"], f["min"], f["max"])
    return ForwardResult(index=body.index, points=pts, answer=f"{f['answer']:g}{f.get('unit') or ''}", explain=f["explain"],
                         source=f["source"])


def forward(conn: psycopg.Connection, n: int, body: ForwardIn) -> ForwardResult:
    if not playable(conn, n):
        raise LeagueError(404, "no_such_ripple", "There is no Ripple with that number.")
    return score_forward(day(n), body)


# ---------- A finished day ----------

class FinishIn(BaseModel):
    clues_shown: int = Field(ge=1, le=5)
    wrong_cards: list[int] = Field(default_factory=list, max_length=5)
    found_card: int = Field(ge=0, le=5)
    answers: list[ForwardIn] = Field(min_length=3, max_length=3)


class PlayOut(BaseModel):
    n: int
    clues_shown: int
    wrong_cards: int
    detective: int
    forward: list[int]
    total: int
    saved: bool
    not_saved_reason: Optional[str] = None
    points_balance: Optional[int] = None


class StatsOut(BaseModel):
    players: int
    average: float
    found_on_clue: list[int]  # how many found it on clue 1..5 (totals only)


def finish(conn: psycopg.Connection, n: int, user: Optional[dict], body: FinishIn) -> PlayOut:
    if not playable(conn, n):
        raise LeagueError(404, "no_such_ripple", "There is no Ripple with that number.")
    d = day(n)
    if body.found_card != d["answer_card"] or d["answer_card"] in body.wrong_cards:
        raise LeagueError(422, "not_found_yet", "Find the event before the forecasts.")
    wrong = len(set(body.wrong_cards))
    det = detective_points(body.clues_shown, wrong)
    fwd = [score_forward(d, a).points for a in sorted(body.answers, key=lambda a: a.index)]
    total = min(MAX_SCORE, det + sum(fwd))
    reason = progress.not_saved_reason(user)
    out = PlayOut(n=n, clues_shown=body.clues_shown, wrong_cards=wrong, detective=det, forward=fwd, total=total,
                  saved=False, not_saved_reason=reason)
    if n not in approved(conn):
        out.not_saved_reason = "preview"
        return out
    if reason is not None:
        return out
    row = conn.execute(
        """INSERT INTO ripple_plays (user_id, day_n, total, result) VALUES (%s, %s, %s, %s)
           ON CONFLICT (user_id, day_n) DO NOTHING RETURNING id""",
        (user["id"], n, total, json.dumps(out.model_dump() | {"saved": True})),
    ).fetchone()
    if row is None:
        out.not_saved_reason = "already_played"
        return out
    conn.execute("""INSERT INTO points_ledger (user_id, source, ref, points) VALUES (%s, 'ripple', %s, %s)
                    ON CONFLICT (user_id, source, ref) DO NOTHING""", (user["id"], str(n), total))
    found_step = min(5, max(1, body.clues_shown))
    conn.execute(
        """INSERT INTO ripple_day_stats (day_n, players, score_sum, found_on_clue)
           VALUES (%s, 1, %s, %s)
           ON CONFLICT (day_n) DO UPDATE SET players = ripple_day_stats.players + 1,
               score_sum = ripple_day_stats.score_sum + EXCLUDED.score_sum,
               found_on_clue = ARRAY(SELECT a + b FROM unnest(ripple_day_stats.found_on_clue, EXCLUDED.found_on_clue) AS t(a, b))""",
        (n, total, [1 if i + 1 == found_step else 0 for i in range(5)]),
    )
    audit.write(conn, None, "award", "points", f"{user['id']}:ripple:{n}", {"points": total})
    out.saved = True
    out.points_balance = balance(conn, user["id"])
    return out


def stats(conn: psycopg.Connection, n: int) -> Optional[StatsOut]:
    row = conn.execute("SELECT * FROM ripple_day_stats WHERE day_n = %s", (n,)).fetchone()
    if not row or row["players"] < STATS_MIN_PLAYERS:
        return None
    return StatsOut(players=row["players"], average=round(row["score_sum"] / row["players"], 1),
                    found_on_clue=list(row["found_on_clue"]))


def balance(conn: psycopg.Connection, user_id: int) -> int:
    return conn.execute("SELECT coalesce(sum(points), 0) AS p FROM points_ledger WHERE user_id = %s",
                        (user_id,)).fetchone()["p"]


# ---------- Admin ----------

class AdminDayOut(BaseModel):
    n: int
    date: str
    origin: str
    event: str
    approved: bool
    clues: list[dict]
    cards: list[str]
    answer_card: int
    reveal: str
    forward: list[dict]
    event_source: str


def admin_days(conn: psycopg.Connection) -> list[AdminDayOut]:
    ok = approved(conn)
    return [AdminDayOut(n=d["n"], date=d["date"], origin=d["origin"], event=d["event"]["text"], approved=d["n"] in ok,
                        clues=d["clues"], cards=d["cards"], answer_card=d["answer_card"], reveal=d["reveal"],
                        forward=d["forward"], event_source=d["event"]["source"]) for d in days()]


def enabled() -> bool:
    return get_settings().ripple_enabled


DayOut.model_rebuild()
