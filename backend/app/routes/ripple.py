"""Ripple (phase 18). See services/ripple.py. Every route is 404 while RIPPLE_ENABLED is off."""
from datetime import date
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.routes.deps import optional_user, require_admin, require_user
from app.services import ripple
from app.services.db import get_conn

router = APIRouter()


def _on() -> None:
    if not ripple.enabled():
        raise HTTPException(status_code=404, detail="Not found.")


class PastDay(BaseModel):
    n: int
    number: Optional[int]
    date: str
    played: bool  # signed in: you have a saved play of it


class TodayOut(BaseModel):
    n: Optional[int]
    number: Optional[int] = None
    # Dev and test databases only (never production): a day to try when
    # none is live today, opened as a preview that saves nothing.
    preview_n: Optional[int] = None
    # The last 7 live days, newest first (once each, no points).
    archive: list[PastDay] = []


@router.get("/api/ripple/today", response_model=TodayOut, dependencies=[Depends(_on)])
def today(user: Optional[dict] = Depends(optional_user)) -> TodayOut:
    with get_conn() as conn:
        n = ripple.today_number(conn)
        past = ripple.archive_days(conn)
        mine: set[int] = set()
        if user and past:
            mine = {r["day_n"] for r in conn.execute(
                "SELECT day_n FROM ripple_plays WHERE user_id = %s AND day_n = ANY(%s)",
                (user["id"], [k for k, _ in past])).fetchall()}
        return TodayOut(
            n=n, number=ripple.number_of(conn, n) if n is not None else None,
            preview_n=None if n is not None or not ripple.preview_allowed() else ripple.days()[0]["n"],
            archive=[PastDay(n=k, number=ripple.number_of(conn, k), date=d.isoformat(), played=k in mine) for k, d in past],
        )


@router.get("/api/ripple/days/{n}", response_model=ripple.DayOut, dependencies=[Depends(_on)])
def get_day(n: int, user: Optional[dict] = Depends(optional_user)) -> ripple.DayOut:
    with get_conn() as conn:
        return ripple.day_out(conn, n, user)


@router.post("/api/ripple/days/{n}/guess", response_model=ripple.GuessOut, dependencies=[Depends(_on)])
def guess(n: int, body: ripple.GuessIn) -> ripple.GuessOut:
    with get_conn() as conn:
        return ripple.guess(conn, n, body)


@router.post("/api/ripple/days/{n}/forward", response_model=ripple.ForwardResult, dependencies=[Depends(_on)])
def forward(n: int, body: ripple.ForwardIn) -> ripple.ForwardResult:
    with get_conn() as conn:
        return ripple.forward(conn, n, body)


@router.post("/api/ripple/days/{n}/finish", response_model=ripple.PlayOut, dependencies=[Depends(_on)])
def finish(n: int, body: ripple.FinishIn, user: Optional[dict] = Depends(optional_user)) -> ripple.PlayOut:
    with get_conn() as conn:
        return ripple.finish(conn, n, user, body)


@router.get("/api/ripple/days/{n}/stats", response_model=Optional[ripple.StatsOut], dependencies=[Depends(_on)])
def stats(n: int) -> Optional[ripple.StatsOut]:
    with get_conn() as conn:
        return ripple.stats(conn, n)


class BalanceOut(BaseModel):
    points: int


@router.get("/api/me/points", response_model=BalanceOut)
def my_points(user: dict = Depends(require_user)) -> BalanceOut:
    with get_conn() as conn:
        return BalanceOut(points=ripple.balance(conn, user["id"]))


@router.get("/api/admin/ripple", response_model=ripple.AdminRippleOut)
def admin_list(admin: dict = Depends(require_admin)) -> ripple.AdminRippleOut:
    with get_conn() as conn:
        return ripple.admin_state(conn)


class DateIn(BaseModel):
    date: date


class SwapIn(BaseModel):
    a: int
    b: int


@router.put("/api/admin/ripple/start", status_code=204)
def admin_start(body: DateIn, admin: dict = Depends(require_admin)) -> None:
    with get_conn() as conn:
        ripple.set_start(conn, admin, body.date)


@router.post("/api/admin/ripple/swap", status_code=204)
def admin_swap(body: SwapIn, admin: dict = Depends(require_admin)) -> None:
    with get_conn() as conn:
        ripple.swap(conn, admin, body.a, body.b)


@router.put("/api/admin/ripple/{n}/date", status_code=204)
def admin_move(n: int, body: DateIn, admin: dict = Depends(require_admin)) -> None:
    with get_conn() as conn:
        ripple.move(conn, admin, n, body.date)


class ApproveIn(BaseModel):
    approved: bool


@router.put("/api/admin/ripple/{n}", status_code=204)
def admin_approve(n: int, body: ApproveIn, admin: dict = Depends(require_admin)) -> None:
    with get_conn() as conn:
        ripple.set_approved(conn, admin, n, body.approved)
