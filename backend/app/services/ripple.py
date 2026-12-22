"""
Ripple (phase 18; vault: Areas/Ripple game plan, Areas/Ripple days).

One real event a day sent ripples around the world. The detective half finds
the event from up to five clues (200/150/100/60/30); the forecaster half
answers three forward ripples (a map tap, up or down, a range), up to 100
each. Max 500 a day.

- Content lives in backend/data/ripple_days.json (DRAFT, sourced). A day goes
  live only once Hriday approves it in Admin > Ripple, on the date the queue
  gives it (phase 19: next free date from RIPPLE_START, India time); the last
  7 live days stay playable once each, for no points. Unapproved days are never served on production; preview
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
from datetime import date, timedelta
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


# ---------- Approval and dates ----------
#
# Dates are not in the content file (phase 19). An approved day takes the
# next free date on or after max(RIPPLE_START, today); before a start date is
# set, approved days wait in the queue without a date. Days whose date is
# today or earlier are history: they can't be moved or swapped.

ARCHIVE_DAYS = 7
START_KEY = "ripple_start"


def approved(conn: psycopg.Connection) -> set[int]:
    return {r["day_n"] for r in conn.execute("SELECT day_n FROM ripple_approvals").fetchall()}


def schedule(conn: psycopg.Connection) -> dict[int, Optional[date]]:
    """Every approved day and its date (None while it waits for a start date)."""
    return {r["day_n"]: r["live_on"] for r in conn.execute("SELECT day_n, live_on FROM ripple_approvals").fetchall()}


def start_date(conn: psycopg.Connection) -> Optional[date]:
    row = conn.execute("SELECT value FROM site_switches WHERE key = %s", (START_KEY,)).fetchone()
    return date.fromisoformat(row["value"]) if row else None


def _queue(conn: psycopg.Connection) -> None:
    """Give every approved day without a date the next free date, in the order approved."""
    start = start_date(conn)
    if start is None:
        return
    taken = {r["live_on"] for r in conn.execute("SELECT live_on FROM ripple_approvals WHERE live_on IS NOT NULL").fetchall()}
    slot = max(start, progress.today(conn))
    for r in conn.execute("SELECT day_n FROM ripple_approvals WHERE live_on IS NULL ORDER BY approved_at, day_n").fetchall():
        while slot in taken:
            slot += timedelta(days=1)
        conn.execute("UPDATE ripple_approvals SET live_on = %s WHERE day_n = %s", (slot, r["day_n"]))
        taken.add(slot)


def set_approved(conn: psycopg.Connection, admin: dict, n: int, on: bool) -> None:
    day(n)
    if on:
        conn.execute("""INSERT INTO ripple_approvals (day_n, approved_by) VALUES (%s, %s)
                        ON CONFLICT (day_n) DO NOTHING""", (n, admin["id"]))
        _queue(conn)
    else:
        conn.execute("DELETE FROM ripple_approvals WHERE day_n = %s", (n,))
    audit.write(conn, admin["id"], "update", "ripple_approval", n, {"approved": on})


def set_start(conn: psycopg.Connection, admin: dict, start: date) -> None:
    """Set RIPPLE_START and re-queue every day not yet live from it, keeping their order."""
    today = progress.today(conn)
    conn.execute("""INSERT INTO site_switches (key, value) VALUES (%s, %s)
                    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()""",
                 (START_KEY, start.isoformat()))
    order = [r["day_n"] for r in conn.execute(
        """SELECT day_n FROM ripple_approvals WHERE live_on IS NULL OR live_on > %s
           ORDER BY live_on NULLS LAST, approved_at, day_n""", (today,)).fetchall()]
    conn.execute("UPDATE ripple_approvals SET live_on = NULL WHERE live_on IS NULL OR live_on > %s", (today,))
    taken = {r["live_on"] for r in conn.execute("SELECT live_on FROM ripple_approvals WHERE live_on IS NOT NULL").fetchall()}
    slot = max(start, today)
    for n in order:
        while slot in taken:
            slot += timedelta(days=1)
        conn.execute("UPDATE ripple_approvals SET live_on = %s WHERE day_n = %s", (slot, n))
        taken.add(slot)
    audit.write(conn, admin["id"], "update", "site_switch", START_KEY, {"value": start.isoformat()})


def _movable(conn: psycopg.Connection, n: int) -> Optional[date]:
    sched = schedule(conn)
    if n not in sched:
        raise LeagueError(422, "not_approved", f"Day {n} isn't approved, so it has no date.")
    current = sched[n]
    if current is not None and current <= progress.today(conn):
        raise LeagueError(422, "already_live", f"Day {n} has already been live, so its date can't change.")
    return current


def move(conn: psycopg.Connection, admin: dict, n: int, to: date) -> None:
    before = _movable(conn, n)
    if to < progress.today(conn):
        raise LeagueError(422, "date_passed", "Pick today or a later date.")
    holder = conn.execute("SELECT day_n FROM ripple_approvals WHERE live_on = %s", (to,)).fetchone()
    if holder and holder["day_n"] != n:
        raise LeagueError(409, "date_taken", f"Day {holder['day_n']} already has that date. Swap the two days instead.")
    conn.execute("UPDATE ripple_approvals SET live_on = %s WHERE day_n = %s", (to, n))
    audit.write(conn, admin["id"], "update", "ripple_date", n,
                {"from": before.isoformat() if before else None, "to": to.isoformat()})


def swap(conn: psycopg.Connection, admin: dict, a: int, b: int) -> None:
    if a == b:
        raise LeagueError(422, "same_day", "Pick two different days.")
    da, db_ = _movable(conn, a), _movable(conn, b)
    conn.execute("UPDATE ripple_approvals SET live_on = NULL WHERE day_n IN (%s, %s)", (a, b))
    conn.execute("UPDATE ripple_approvals SET live_on = %s WHERE day_n = %s", (db_, a))
    conn.execute("UPDATE ripple_approvals SET live_on = %s WHERE day_n = %s", (da, b))
    audit.write(conn, admin["id"], "update", "ripple_swap", f"{a}:{b}",
                {"a": a, "b": b, "a_now": db_.isoformat() if db_ else None, "b_now": da.isoformat() if da else None})


def preview_allowed() -> bool:
    """Any day may be opened for checking on a dev or test database, never on production."""
    return db_service.DATABASE_LABEL in ("dev", "test")


def today_number(conn: psycopg.Connection) -> Optional[int]:
    """Today's Ripple (India time): the approved day dated today, if any."""
    row = conn.execute("SELECT day_n FROM ripple_approvals WHERE live_on = %s", (progress.today(conn),)).fetchone()
    return row["day_n"] if row else None


def archive_days(conn: psycopg.Connection) -> list[tuple[int, date]]:
    """The last 7 days that were live before today, newest first. Playable once each, no points."""
    rows = conn.execute(
        """SELECT day_n, live_on FROM ripple_approvals WHERE live_on < %s ORDER BY live_on DESC LIMIT %s""",
        (progress.today(conn), ARCHIVE_DAYS)).fetchall()
    return [(r["day_n"], r["live_on"]) for r in rows]


def number_of(conn: psycopg.Connection, n: int) -> Optional[int]:
    """The public number (Ripple #4): the day's place among dated days, oldest first."""
    row = conn.execute(
        """SELECT (SELECT count(*) FROM ripple_approvals b WHERE b.live_on <= a.live_on) AS k
           FROM ripple_approvals a WHERE a.day_n = %s AND a.live_on IS NOT NULL""", (n,)).fetchone()
    return row["k"] if row else None


def is_archive(conn: psycopg.Connection, n: int) -> bool:
    return any(k == n for k, _ in archive_days(conn))


def playable(conn: psycopg.Connection, n: int) -> bool:
    day(n)
    return today_number(conn) == n or is_archive(conn, n) or preview_allowed()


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
    number: Optional[int] = None  # the public number, once the day has a date
    date: Optional[str] = None
    approved: bool
    archive: bool = False  # one of the last 7 days: playable once, no points
    preview: bool  # opened on a preview database, not live: nothing is saved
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
    when = schedule(conn).get(n)
    live = today_number(conn) == n
    old = not live and is_archive(conn, n)
    mine = None
    if user:
        row = conn.execute("SELECT * FROM ripple_plays WHERE user_id = %s AND day_n = %s", (user["id"], n)).fetchone()
        if row:
            mine = PlayOut(**json.loads(row["result"]) if isinstance(row["result"], str) else row["result"])
    return DayOut(
        n=n, number=number_of(conn, n), date=when.isoformat() if when else None, approved=ok, archive=old,
        preview=not (live or old),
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
    archive: bool = False  # a past day: no points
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
    live = today_number(conn) == n
    old = not live and is_archive(conn, n)
    out.archive = old
    if not (live or old):
        out.not_saved_reason = "preview"
        return out
    if reason is not None:
        return out
    row = conn.execute(
        """INSERT INTO ripple_plays (user_id, day_n, total, result, archive) VALUES (%s, %s, %s, %s, %s)
           ON CONFLICT (user_id, day_n) DO NOTHING RETURNING id""",
        (user["id"], n, total, json.dumps(out.model_dump() | {"saved": True}), old),
    ).fetchone()
    if row is None:
        out.not_saved_reason = "already_played"
        return out
    if old:
        # The last 7 days: saved once so it can't be replayed, but no points
        # and no part in that day's "How everyone did".
        out.saved = True
        out.points_balance = balance(conn, user["id"])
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


# ---------- Me (phase 19) ----------

class LedgerRow(BaseModel):
    source: str  # ripple, league, practice, shop
    ref: str
    points: int
    day: str
    ripple_number: Optional[int] = None
    item: Optional[str] = None  # a shop item's name


class MetCompany(BaseModel):
    company: str
    ripple_number: Optional[int]
    day_n: int


class MePoints(BaseModel):
    points: int
    history: list[LedgerRow]  # newest first, the last 20
    ripple_days_this_month: int  # never a streak: a count that can't be lost
    collection: list[MetCompany]  # companies met at the end of a Ripple you played


def me_points(conn: psycopg.Connection, user: dict) -> MePoints:
    from app.services import shop  # the shop imports progress; keep this module light
    uid = user["id"]
    rows = conn.execute(
        """SELECT source, ref, points, (created_at AT TIME ZONE 'Asia/Kolkata')::date AS d
           FROM points_ledger WHERE user_id = %s ORDER BY created_at DESC, id DESC LIMIT 20""", (uid,)).fetchall()
    history = []
    for r in rows:
        row = LedgerRow(source=r["source"], ref=r["ref"], points=r["points"], day=r["d"].isoformat())
        if r["source"] == "ripple" and r["ref"].isdigit():
            row.ripple_number = number_of(conn, int(r["ref"]))
        if r["source"] == "shop" and r["ref"] in shop.BY_ID:
            row.item = shop.BY_ID[r["ref"]].name
        history.append(row)
    today = progress.today(conn)
    month = conn.execute(
        """SELECT count(*) AS n FROM ripple_plays WHERE user_id = %s AND NOT archive
           AND (created_at AT TIME ZONE 'Asia/Kolkata')::date >= %s""", (uid, today.replace(day=1))).fetchone()["n"]
    played = [r["day_n"] for r in conn.execute(
        "SELECT day_n FROM ripple_plays WHERE user_id = %s ORDER BY created_at", (uid,)).fetchall()]
    by_n = {d["n"]: d for d in days()}
    collection = [MetCompany(company=by_n[n]["company"], ripple_number=number_of(conn, n), day_n=n)
                  for n in played if n in by_n and by_n[n].get("company")]
    return MePoints(points=balance(conn, uid), history=history, ripple_days_this_month=month, collection=collection)


# ---------- Admin ----------

class AdminDayOut(BaseModel):
    n: int
    number: Optional[int] = None
    date: Optional[str] = None
    locked: bool = False  # live today or earlier: the date can't change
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
    sched = schedule(conn)
    today = progress.today(conn)
    ok = set(sched)
    return [AdminDayOut(n=d["n"], number=number_of(conn, d["n"]),
                        date=sched[d["n"]].isoformat() if sched.get(d["n"]) else None,
                        locked=bool(sched.get(d["n"]) and sched[d["n"]] <= today),
                        origin=d["origin"], event=d["event"]["text"], approved=d["n"] in ok,
                        clues=d["clues"], cards=d["cards"], answer_card=d["answer_card"], reveal=d["reveal"],
                        forward=d["forward"], event_source=d["event"]["source"]) for d in days()]


class AdminRippleOut(BaseModel):
    start: Optional[str]
    today: str
    days: list[AdminDayOut]


def admin_state(conn: psycopg.Connection) -> AdminRippleOut:
    start = start_date(conn)
    return AdminRippleOut(start=start.isoformat() if start else None, today=progress.today(conn).isoformat(),
                          days=sorted(admin_days(conn), key=lambda d: (d.date is None, d.date or "", d.n)))


def enabled() -> bool:
    return get_settings().ripple_enabled


DayOut.model_rebuild()
