"""Skyline (phase 22). See services/skyline.py. Every route is 404 while SKYLINE_ENABLED is off."""
from datetime import date
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel

from app.config import get_settings
from app.routes.deps import optional_user, require_admin, require_user
from app.services import rate_limit, skyline
from app.services.db import get_conn

router = APIRouter()


def _on() -> None:
    if not skyline.enabled():
        raise HTTPException(status_code=404, detail="Not found.")


class PastDay(BaseModel):
    n: int
    number: Optional[int]
    date: str
    played: bool


class TodayOut(BaseModel):
    n: Optional[int]
    number: Optional[int] = None
    # Dev and test databases only (never production): a day to try when none
    # is live today, opened as a preview that saves nothing.
    preview_n: Optional[int] = None
    preview_days: list[int] = []
    archive: list[PastDay] = []
    test_tools: bool = False  # preview databases only


@router.get("/api/skyline/today", response_model=TodayOut, dependencies=[Depends(_on)])
def today(user: Optional[dict] = Depends(optional_user)) -> TodayOut:
    with get_conn() as conn:
        q = skyline.queue
        n = q.today_number(conn)
        past = q.archive_days(conn)
        mine: set[int] = set()
        if user and past:
            mine = {r["day_n"] for r in conn.execute(
                "SELECT day_n FROM skyline_plays WHERE user_id = %s AND day_n = ANY(%s)",
                (user["id"], [k for k, _ in past])).fetchall()}
        preview = skyline.preview_allowed()
        return TodayOut(
            n=n, number=q.number_of(conn, n),
            preview_n=None if n is not None or not preview else skyline.days()[0]["n"],
            preview_days=[d["n"] for d in skyline.days()] if preview else [],
            archive=[PastDay(n=k, number=q.number_of(conn, k), date=d.isoformat(), played=k in mine) for k, d in past],
            test_tools=preview,
        )


@router.get("/api/skyline/days/{n}", response_model=skyline.DayOut, dependencies=[Depends(_on)])
def get_day(n: int, user: Optional[dict] = Depends(optional_user)) -> skyline.DayOut:
    with get_conn() as conn:
        return skyline.day_out(conn, n, user)


@router.get("/api/skyline/days/{n}/turns/{t}", response_model=skyline.TurnBrief, dependencies=[Depends(_on)])
def get_turn(n: int, t: int) -> skyline.TurnBrief:
    with get_conn() as conn:
        return skyline.brief(conn, n, t)


class ReadyIn(BaseModel):
    clocked: bool = True


@router.post("/api/skyline/days/{n}/turns/{t}/ready", response_model=skyline.TurnReady, dependencies=[Depends(_on)])
def ready(n: int, t: int, body: ReadyIn) -> skyline.TurnReady:
    with get_conn() as conn:
        return skyline.ready(conn, n, t, body.clocked)


@router.post("/api/skyline/days/{n}/turns/{t}/answer", response_model=skyline.TurnResult, dependencies=[Depends(_on)])
def answer(n: int, t: int, body: skyline.AnswerIn) -> skyline.TurnResult:
    with get_conn() as conn:
        return skyline.answer(conn, n, t, body)


# Phase 25: a typed try. Limited per IP so the answer list can't be harvested
# by guessing (generous enough for a classroom behind one address).
TRY_LIMITS = [(60, 60), (3600, 600)]


def _try_limit(request: Request) -> None:
    if not get_settings().auth_rate_limits_enabled:  # the test suite only
        return
    ip = rate_limit.client_ip(request.headers, request.client.host if request.client else None)
    result = rate_limit.check_key("skyline_try", ip, TRY_LIMITS)
    if not result.allowed:
        raise HTTPException(status_code=429, detail="Too many tries at once. Wait a moment and try again.",
                            headers={"Retry-After": str(result.retry_after)})


@router.post("/api/skyline/days/{n}/turns/{t}/try", response_model=skyline.TryOut,
             dependencies=[Depends(_on), Depends(_try_limit)])
def try_typed(n: int, t: int, body: skyline.AnswerIn) -> skyline.TryOut:
    with get_conn() as conn:
        return skyline.try_typed(conn, n, t, body)


@router.post("/api/skyline/days/{n}/name", response_model=skyline.NameOut, dependencies=[Depends(_on), Depends(_try_limit)])
def name(n: int, body: skyline.NameIn) -> skyline.NameOut:
    with get_conn() as conn:
        return skyline.name(conn, n, body)


@router.post("/api/skyline/days/{n}/finish", response_model=skyline.PlayOut, dependencies=[Depends(_on)])
def finish(n: int, body: skyline.FinishIn, user: Optional[dict] = Depends(optional_user)) -> skyline.PlayOut:
    with get_conn() as conn:
        return skyline.finish(conn, n, user, body)


@router.get("/api/skyline/days/{n}/stats", response_model=Optional[skyline.StatsOut], dependencies=[Depends(_on)])
def stats(n: int) -> Optional[skyline.StatsOut]:
    with get_conn() as conn:
        return skyline.stats(conn, n)


@router.get("/api/skyline/street", response_model=list[skyline.StreetHouse], dependencies=[Depends(_on)])
def my_street(user: dict = Depends(require_user)) -> list[skyline.StreetHouse]:
    with get_conn() as conn:
        return skyline.street(conn, user)


@router.get("/api/admin/skyline", response_model=skyline.AdminSkylineOut)
def admin_list(admin: dict = Depends(require_admin)) -> skyline.AdminSkylineOut:
    with get_conn() as conn:
        return skyline.admin_state(conn)


class DateIn(BaseModel):
    date: date


class SwapIn(BaseModel):
    a: int
    b: int


class ApproveIn(BaseModel):
    approved: bool


@router.put("/api/admin/skyline/start", status_code=204)
def admin_start(body: DateIn, admin: dict = Depends(require_admin)) -> None:
    with get_conn() as conn:
        skyline.queue.set_start(conn, admin, body.date)


@router.post("/api/admin/skyline/swap", status_code=204)
def admin_swap(body: SwapIn, admin: dict = Depends(require_admin)) -> None:
    with get_conn() as conn:
        skyline.queue.swap(conn, admin, body.a, body.b)


@router.put("/api/admin/skyline/{n}/date", status_code=204)
def admin_move(n: int, body: DateIn, admin: dict = Depends(require_admin)) -> None:
    with get_conn() as conn:
        skyline.day(n)
        skyline.queue.move(conn, admin, n, body.date)


@router.put("/api/admin/skyline/{n}", status_code=204)
def admin_approve(n: int, body: ApproveIn, admin: dict = Depends(require_admin)) -> None:
    with get_conn() as conn:
        skyline.set_approved(conn, admin, n, body.approved)
