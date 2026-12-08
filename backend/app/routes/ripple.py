"""Ripple (phase 18). See services/ripple.py. Every route is 404 while RIPPLE_ENABLED is off."""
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


class TodayOut(BaseModel):
    n: Optional[int]
    # Dev and test databases only (never production): a day to try when
    # none is live today, opened as a preview that saves nothing.
    preview_n: Optional[int] = None


@router.get("/api/ripple/today", response_model=TodayOut, dependencies=[Depends(_on)])
def today() -> TodayOut:
    with get_conn() as conn:
        n = ripple.today_number(conn)
        return TodayOut(n=n, preview_n=None if n is not None or not ripple.preview_allowed() else ripple.days()[0]["n"])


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


@router.get("/api/admin/ripple", response_model=list[ripple.AdminDayOut])
def admin_list(admin: dict = Depends(require_admin)) -> list[ripple.AdminDayOut]:
    with get_conn() as conn:
        return ripple.admin_days(conn)


class ApproveIn(BaseModel):
    approved: bool


@router.put("/api/admin/ripple/{n}", status_code=204)
def admin_approve(n: int, body: ApproveIn, admin: dict = Depends(require_admin)) -> None:
    with get_conn() as conn:
        ripple.set_approved(conn, admin, n, body.approved)
