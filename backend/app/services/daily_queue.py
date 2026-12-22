"""The approval queue and start date of a daily game, as Ripple's (phase 19),
for any table shaped like ripple_approvals (day_n, approved_by, approved_at,
live_on). Skyline uses it; Ripple keeps its own copy in ripple.py unchanged.

An approved day takes the next free date on or after max(start, today);
before a start date is set, approved days wait without a date. Days dated
today or earlier are history: they can't be moved or swapped."""
from datetime import date, timedelta
from typing import Optional

import psycopg

from app.services import audit, progress
from app.services.league_service import LeagueError

ARCHIVE_DAYS = 7


class Queue:
    def __init__(self, table: str, start_key: str):
        self.table = table
        self.start_key = start_key

    def approved(self, conn: psycopg.Connection) -> set[int]:
        return {r["day_n"] for r in conn.execute(f"SELECT day_n FROM {self.table}").fetchall()}

    def schedule(self, conn: psycopg.Connection) -> dict[int, Optional[date]]:
        return {r["day_n"]: r["live_on"] for r in conn.execute(f"SELECT day_n, live_on FROM {self.table}").fetchall()}

    def start_date(self, conn: psycopg.Connection) -> Optional[date]:
        row = conn.execute("SELECT value FROM site_switches WHERE key = %s", (self.start_key,)).fetchone()
        return date.fromisoformat(row["value"]) if row else None

    def _fill(self, conn: psycopg.Connection, order: list[int], start: date) -> None:
        taken = {r["live_on"] for r in conn.execute(f"SELECT live_on FROM {self.table} WHERE live_on IS NOT NULL").fetchall()}
        slot = max(start, progress.today(conn))
        for n in order:
            while slot in taken:
                slot += timedelta(days=1)
            conn.execute(f"UPDATE {self.table} SET live_on = %s WHERE day_n = %s", (slot, n))
            taken.add(slot)

    def _queue(self, conn: psycopg.Connection) -> None:
        start = self.start_date(conn)
        if start is None:
            return
        order = [r["day_n"] for r in conn.execute(
            f"SELECT day_n FROM {self.table} WHERE live_on IS NULL ORDER BY approved_at, day_n").fetchall()]
        self._fill(conn, order, start)

    def set_approved(self, conn: psycopg.Connection, admin: dict, n: int, on: bool) -> None:
        if on:
            conn.execute(f"""INSERT INTO {self.table} (day_n, approved_by) VALUES (%s, %s)
                             ON CONFLICT (day_n) DO NOTHING""", (n, admin["id"]))
            self._queue(conn)
        else:
            conn.execute(f"DELETE FROM {self.table} WHERE day_n = %s", (n,))
        audit.write(conn, admin["id"], "update", self.table, n, {"approved": on})

    def set_start(self, conn: psycopg.Connection, admin: dict, start: date) -> None:
        today = progress.today(conn)
        conn.execute("""INSERT INTO site_switches (key, value) VALUES (%s, %s)
                        ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()""",
                     (self.start_key, start.isoformat()))
        order = [r["day_n"] for r in conn.execute(
            f"""SELECT day_n FROM {self.table} WHERE live_on IS NULL OR live_on > %s
                ORDER BY live_on NULLS LAST, approved_at, day_n""", (today,)).fetchall()]
        conn.execute(f"UPDATE {self.table} SET live_on = NULL WHERE live_on IS NULL OR live_on > %s", (today,))
        self._fill(conn, order, start)
        audit.write(conn, admin["id"], "update", "site_switch", self.start_key, {"value": start.isoformat()})

    def _movable(self, conn: psycopg.Connection, n: int) -> Optional[date]:
        sched = self.schedule(conn)
        if n not in sched:
            raise LeagueError(422, "not_approved", f"Day {n} isn't approved, so it has no date.")
        current = sched[n]
        if current is not None and current <= progress.today(conn):
            raise LeagueError(422, "already_live", f"Day {n} has already been live, so its date can't change.")
        return current

    def move(self, conn: psycopg.Connection, admin: dict, n: int, to: date) -> None:
        before = self._movable(conn, n)
        if to < progress.today(conn):
            raise LeagueError(422, "date_passed", "Pick today or a later date.")
        holder = conn.execute(f"SELECT day_n FROM {self.table} WHERE live_on = %s", (to,)).fetchone()
        if holder and holder["day_n"] != n:
            raise LeagueError(409, "date_taken", f"Day {holder['day_n']} already has that date. Swap the two days instead.")
        conn.execute(f"UPDATE {self.table} SET live_on = %s WHERE day_n = %s", (to, n))
        audit.write(conn, admin["id"], "update", f"{self.table}_date", n,
                    {"from": before.isoformat() if before else None, "to": to.isoformat()})

    def swap(self, conn: psycopg.Connection, admin: dict, a: int, b: int) -> None:
        if a == b:
            raise LeagueError(422, "same_day", "Pick two different days.")
        da, db_ = self._movable(conn, a), self._movable(conn, b)
        conn.execute(f"UPDATE {self.table} SET live_on = NULL WHERE day_n IN (%s, %s)", (a, b))
        conn.execute(f"UPDATE {self.table} SET live_on = %s WHERE day_n = %s", (db_, a))
        conn.execute(f"UPDATE {self.table} SET live_on = %s WHERE day_n = %s", (da, b))
        audit.write(conn, admin["id"], "update", f"{self.table}_swap", f"{a}:{b}", {"a": a, "b": b})

    def today_number(self, conn: psycopg.Connection) -> Optional[int]:
        row = conn.execute(f"SELECT day_n FROM {self.table} WHERE live_on = %s", (progress.today(conn),)).fetchone()
        return row["day_n"] if row else None

    def archive_days(self, conn: psycopg.Connection) -> list[tuple[int, date]]:
        rows = conn.execute(f"SELECT day_n, live_on FROM {self.table} WHERE live_on < %s ORDER BY live_on DESC LIMIT %s",
                            (progress.today(conn), ARCHIVE_DAYS)).fetchall()
        return [(r["day_n"], r["live_on"]) for r in rows]

    def number_of(self, conn: psycopg.Connection, n: Optional[int]) -> Optional[int]:
        if n is None:
            return None
        row = conn.execute(
            f"""SELECT (SELECT count(*) FROM {self.table} b WHERE b.live_on <= a.live_on) AS k
                FROM {self.table} a WHERE a.day_n = %s AND a.live_on IS NOT NULL""", (n,)).fetchone()
        return row["k"] if row else None

    def is_archive(self, conn: psycopg.Connection, n: int) -> bool:
        return any(k == n for k, _ in self.archive_days(conn))
