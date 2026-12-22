"""
Launch numbers (phase 19, Part E): which of Ripple and the league people use
and come back to. Admin only.

Aggregate only. Daily totals come from page_visits_daily, event_counts_daily
(a few counted actions, no ids) and rows the site already saves. Weekly
numbers count signed-in players from saved Ripple plays and league forecasts
at query time and return totals only; any group under MIN_GROUP is returned
as None ("fewer than 10"). Nothing here is per student, nothing is stored,
and none of it changes what a student sees.

Needs the lawyer check under DPDP s.9 before launch (vault: Decisions note).
"""
from datetime import date, timedelta
from typing import Optional

import psycopg
from pydantic import BaseModel

from app.services import progress
from app.services.db import get_conn

EVENTS = frozenset({"ripple_start", "ripple_finish", "share_ripple", "share_results",
                    "skyline_start", "skyline_finish", "share_skyline"})
MIN_GROUP = 10


def count(event: str) -> None:
    if event not in EVENTS:
        raise ValueError(f"unknown event {event!r}")
    with get_conn() as conn:
        conn.execute(
            """INSERT INTO event_counts_daily (day, event, count)
               VALUES ((now() AT TIME ZONE 'Asia/Kolkata')::date, %s, 1)
               ON CONFLICT (day, event) DO UPDATE SET count = event_counts_daily.count + 1""",
            (event,),
        )


def _small(n: int) -> Optional[int]:
    return n if n >= MIN_GROUP else None


class DayRow(BaseModel):
    day: str
    visits: int
    ripple_started: int
    ripple_finished: int
    forecasts: int
    practice_rounds: int
    shop_purchases: int
    shares: int


class WeekRow(BaseModel):
    week: str  # Monday, India time
    ripple_players: Optional[int]
    league_players: Optional[int]
    both: Optional[int]
    # Of the players active this week, how many were active again the next
    # week (None for the current week or a group under 10).
    ripple_returned: Optional[int] = None
    league_returned: Optional[int] = None


class LaunchNumbers(BaseModel):
    days: list[DayRow]
    weeks: list[WeekRow]
    min_group: int = MIN_GROUP


def _daily(conn: psycopg.Connection, start: date, end: date) -> list[DayRow]:
    def by_day(sql: str) -> dict[date, int]:
        return {r["d"]: r["n"] for r in conn.execute(sql, (start, end)).fetchall()}
    ist = "AT TIME ZONE 'Asia/Kolkata'"
    visits = by_day("SELECT day AS d, sum(count) AS n FROM page_visits_daily WHERE day BETWEEN %s AND %s GROUP BY day")
    ev = {(r["day"], r["event"]): r["count"] for r in conn.execute(
        "SELECT day, event, count FROM event_counts_daily WHERE day BETWEEN %s AND %s", (start, end)).fetchall()}
    forecasts = by_day(f"""SELECT (f.submitted_at {ist})::date AS d, count(*) AS n FROM forecasts f
                          JOIN forecast_events e ON e.id = f.event_id AND e.kind = 'league'
                          WHERE (f.submitted_at {ist})::date BETWEEN %s AND %s GROUP BY 1""")
    practice = by_day(f"""SELECT (created_at {ist})::date AS d, count(*) AS n FROM practice_attempts
                         WHERE (created_at {ist})::date BETWEEN %s AND %s GROUP BY 1""")
    shop = by_day(f"""SELECT (created_at {ist})::date AS d, count(*) AS n FROM points_ledger
                     WHERE source = 'shop' AND (created_at {ist})::date BETWEEN %s AND %s GROUP BY 1""")
    out = []
    d = end
    while d >= start:
        out.append(DayRow(
            day=d.isoformat(), visits=visits.get(d, 0),
            # Phase 22: the daily game's columns count Ripple and Skyline together.
            ripple_started=ev.get((d, "ripple_start"), 0) + ev.get((d, "skyline_start"), 0),
            ripple_finished=ev.get((d, "ripple_finish"), 0) + ev.get((d, "skyline_finish"), 0),
            forecasts=forecasts.get(d, 0), practice_rounds=practice.get(d, 0), shop_purchases=shop.get(d, 0),
            shares=ev.get((d, "share_ripple"), 0) + ev.get((d, "share_results"), 0) + ev.get((d, "share_skyline"), 0),
        ))
        d -= timedelta(days=1)
    return out


def _weekly(conn: psycopg.Connection, first_monday: date, this_monday: date) -> list[WeekRow]:
    ist = "AT TIME ZONE 'Asia/Kolkata'"
    # Totals per week only; the sets below never leave this function.
    rows = conn.execute(f"""
        WITH r AS (SELECT DISTINCT user_id, date_trunc('week', created_at {ist})::date AS w
                   FROM (SELECT user_id, created_at FROM ripple_plays UNION ALL SELECT user_id, created_at FROM skyline_plays) g
                   WHERE (created_at {ist})::date >= %(s)s),
             l AS (SELECT DISTINCT f.user_id, date_trunc('week', f.submitted_at {ist})::date AS w FROM forecasts f
                   JOIN forecast_events e ON e.id = f.event_id AND e.kind = 'league'
                   WHERE (f.submitted_at {ist})::date >= %(s)s),
             weeks AS (SELECT generate_series(%(s)s::date, %(e)s::date, interval '7 days')::date AS w)
        SELECT weeks.w,
               (SELECT count(*) FROM r WHERE r.w = weeks.w) AS ripple,
               (SELECT count(*) FROM l WHERE l.w = weeks.w) AS league,
               (SELECT count(*) FROM r JOIN l USING (user_id, w) WHERE r.w = weeks.w) AS both_,
               (SELECT count(*) FROM r a JOIN r b ON b.user_id = a.user_id AND b.w = a.w + 7 WHERE a.w = weeks.w) AS r_back,
               (SELECT count(*) FROM l a JOIN l b ON b.user_id = a.user_id AND b.w = a.w + 7 WHERE a.w = weeks.w) AS l_back
        FROM weeks ORDER BY weeks.w DESC""", {"s": first_monday, "e": this_monday}).fetchall()
    out = []
    for r in rows:
        done = r["w"] < this_monday  # the next week has been seen
        ripple, league = _small(r["ripple"]), _small(r["league"])
        out.append(WeekRow(
            week=r["w"].isoformat(), ripple_players=ripple, league_players=league, both=_small(r["both_"]),
            ripple_returned=_small(r["r_back"]) if done and ripple is not None else None,
            league_returned=_small(r["l_back"]) if done and league is not None else None,
        ))
    return out


def numbers(conn: psycopg.Connection, days: int = 14, weeks: int = 8) -> LaunchNumbers:
    today = progress.today(conn)
    this_monday = today - timedelta(days=today.weekday())
    return LaunchNumbers(days=_daily(conn, today - timedelta(days=days - 1), today),
                         weeks=_weekly(conn, this_monday - timedelta(weeks=weeks - 1), this_monday))
