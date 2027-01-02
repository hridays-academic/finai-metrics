"""Skyline (phase 22). See services/skyline.py. Every route is 404 while SKYLINE_ENABLED is off."""
from datetime import date
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field

from app.config import get_settings
from app.routes.deps import optional_user, require_admin, require_user
from app.services import rate_limit, skyline, skyline_places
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
    places: list[skyline_places.PlaceOut] = []  # preview databases only: what ?place= may ask for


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
            preview_n=None if n is not None or not preview else skyline.first_day(),
            preview_days=[d["n"] for d in skyline.days()] if preview else [],
            archive=[PastDay(n=k, number=q.number_of(conn, k), date=d.isoformat(), played=k in mine) for k, d in past],
            test_tools=preview, places=skyline_places.choices() if preview else [],
        )


class PreviewDay(BaseModel):
    n: int
    label: str  # the first question, or the company of a company day
    place: skyline_places.PlaceOut


@router.get("/api/skyline/preview-days", response_model=list[PreviewDay], dependencies=[Depends(_on)])
def preview_days() -> list[PreviewDay]:
    """Every day, by name, for the test tools. Previews only: a company's name is a secret everywhere else."""
    if not skyline.preview_allowed():
        raise HTTPException(status_code=404, detail="Not found.")
    with get_conn() as conn:
        return [PreviewDay(n=d["n"], label=d["turns"][0]["question"] if skyline.is_ideas(d) else d["company"], place=skyline.place_of(conn, d))
                for d in skyline.days()]


@router.get("/api/skyline/preview-places", response_model=list[skyline_places.PlaceOut], dependencies=[Depends(_on)])
def preview_places() -> list[skyline_places.PlaceOut]:
    """Every place that is made, for the test tools' picker. Previews only."""
    if not skyline.preview_allowed():
        raise HTTPException(status_code=404, detail="Not found.")
    return skyline_places.choices()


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
    wait: float = Field(default=0, ge=0, le=skyline.READY_SECONDS)  # what is left of the countdown on the Ready button


class BeginIn(BaseModel):
    clock: str = Field(max_length=40)


@router.post("/api/skyline/days/{n}/turns/{t}/ready", response_model=skyline.TurnReady, dependencies=[Depends(_on)])
def ready(n: int, t: int, body: ReadyIn) -> skyline.TurnReady:
    with get_conn() as conn:
        return skyline.ready(conn, n, t, body.clocked, body.wait)


@router.post("/api/skyline/days/{n}/turns/{t}/begin", status_code=204, dependencies=[Depends(_on)])
def begin(n: int, t: int, body: BeginIn) -> None:
    with get_conn() as conn:
        skyline.begin(conn, n, t, body.clock)


@router.post("/api/skyline/days/{n}/turns/{t}/answer", response_model=skyline.TurnResult, dependencies=[Depends(_on)])
def answer(n: int, t: int, body: skyline.AnswerIn) -> skyline.TurnResult:
    with get_conn() as conn:
        return skyline.answer(conn, n, t, body)


# Phase 27: Skyline's calls have their own per-IP limit, so 40 students behind
# one school connection can play at once (up to about 25 calls a minute each at a
# quick pace). Everything else keeps the app's usual limits.
PLAY_LIMITS = [(60, 1600), (3600, 12000)]
# Typed tries are held down where it matters: each turn in play (a note this
# server gave out) has its own small allowance of wrong guesses. A try that
# names no turn in play shares one allowance per IP. All tries from one IP
# together are capped too, so the list can't be harvested with fresh turns.
TURN_TRIES = [(60, 20), (3600, 60)]
LOOSE_TRIES = [(60, 60), (3600, 600)]
ALL_TRIES = [(60, 400), (3600, 4000)]
LOW_LIMITS = [(60, 40), (3600, 300)]


def _hold(scope: str, value: str, windows: list[tuple[int, int]]) -> None:
    result = rate_limit.check_key(scope, value, windows)
    if not result.allowed:
        raise HTTPException(status_code=429, detail="Too many tries at once. Wait a moment and try again.",
                            headers={"Retry-After": str(result.retry_after)})


def _ip(request: Request) -> str:
    return rate_limit.client_ip(request.headers, request.client.host if request.client else None)


def play_limit(request: Request) -> None:
    """Skyline's own per-IP limit, in place of the data limiter (main.py includes this router with it)."""
    if get_settings().auth_rate_limits_enabled:  # off in the test suite only
        _hold("skyline", _ip(request), PLAY_LIMITS)


def _try_limit(request: Request, n: int, t: int, body: skyline.AnswerIn) -> None:
    if not get_settings().auth_rate_limits_enabled:
        return
    ip = _ip(request)
    _hold("skyline_try", ip, ALL_TRIES)
    with get_conn() as conn:
        mine = skyline.in_play(conn, body.game or body.clock, n, t)
    if mine:
        _hold("skyline_turn", body.game or body.clock or "", TURN_TRIES)
    else:
        _hold("skyline_loose", ip, LOOSE_TRIES)


@router.post("/api/skyline/days/{n}/turns/{t}/try", response_model=skyline.TryOut,
             dependencies=[Depends(_on)])
def try_typed(n: int, t: int, body: skyline.AnswerIn, request: Request) -> skyline.TryOut:
    _try_limit(request, n, t, body)
    with get_conn() as conn:
        return skyline.try_typed(conn, n, t, body)


class LowIn(BaseModel):
    text: str = Field(min_length=1, max_length=60)


@router.post("/api/skyline/days/{n}/turns/{t}/too-low", status_code=204, dependencies=[Depends(_on)])
def too_low(n: int, t: int, body: LowIn, request: Request) -> None:
    """Always the same empty reply: it says nothing about the answer."""
    if get_settings().auth_rate_limits_enabled:
        _hold("skyline_low", _ip(request), LOW_LIMITS)
    with get_conn() as conn:
        skyline.too_low(conn, n, t, body.text)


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


@router.get("/api/skyline/ideas", response_model=list[skyline.MetIdea], dependencies=[Depends(_on)])
def my_ideas(sample: bool = False, user: dict = Depends(require_user)) -> list[skyline.MetIdea]:
    with get_conn() as conn:
        return skyline.my_ideas(conn, user, sample)


@router.get("/api/skyline/places", response_model=list[skyline_places.Visited], dependencies=[Depends(_on)])
def my_places(sample: bool = False, user: dict = Depends(require_user)) -> list[skyline_places.Visited]:
    with get_conn() as conn:
        return skyline.my_places(conn, user, sample)


@router.get("/api/admin/skyline", response_model=skyline.AdminSkylineOut)
def admin_list(admin: dict = Depends(require_admin)) -> skyline.AdminSkylineOut:
    with get_conn() as conn:
        return skyline.admin_state(conn)


@router.get("/api/admin/skyline/review", response_model=skyline.ReviewOut)
def admin_review(admin: dict = Depends(require_admin)) -> skyline.ReviewOut:
    with get_conn() as conn:
        return skyline.review(conn)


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


class PlaceIn(BaseModel):
    place: Optional[str] = None  # None: the planned one again


@router.put("/api/admin/skyline/{n}/place", status_code=204)
def admin_place(n: int, body: PlaceIn, admin: dict = Depends(require_admin)) -> None:
    with get_conn() as conn:
        skyline.day(n)
        skyline_places.choose(conn, admin, n, body.place)


@router.put("/api/admin/skyline/{n}", status_code=204)
def admin_approve(n: int, body: ApproveIn, admin: dict = Depends(require_admin)) -> None:
    with get_conn() as conn:
        skyline.set_approved(conn, admin, n, body.approved)
