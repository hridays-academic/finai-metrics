from typing import Optional

from fastapi import APIRouter, Depends, Path, Query
from pydantic import BaseModel

from app.league_models import (
    ActualIn,
    ActualOut,
    AdminBoardRow,
    AdminUserOut,
    AuditEntryOut,
    BaselineIn,
    ConsentIn,
    EventPatch,
    OlderApproveIn,
    OlderApproveOut,
    OlderCompanyOut,
    PeriodIn,
    QuickEventIn,
    ResultProposalOut,
    ScoreRunOut,
)
from app.routes.deps import require_admin
from app.services import audit, launch_numbers, league_admin, league_scoring, older_results, visits
from app.services.db import get_conn

router = APIRouter(prefix="/api/admin", dependencies=[Depends(require_admin)])


class DailyVisits(BaseModel):
    day: str  # YYYY-MM-DD, India time
    page: str
    count: int


class VisitsResponse(BaseModel):
    days: int
    rows: list[DailyVisits]


class IdOut(BaseModel):
    id: int


@router.get("/launch-numbers", response_model=launch_numbers.LaunchNumbers)
def get_launch_numbers() -> launch_numbers.LaunchNumbers:
    with get_conn() as conn:
        return launch_numbers.numbers(conn)


@router.get("/visits", response_model=VisitsResponse)
def get_visits(days: int = Query(30, ge=1, le=366)) -> VisitsResponse:
    return VisitsResponse(days=days, rows=visits.daily_counts(days))


class OpenedOut(BaseModel):
    opened: bool


@router.get("/events", response_model=list[AdminBoardRow])
def list_events() -> list[AdminBoardRow]:
    with get_conn() as conn:
        return league_admin.admin_board(conn)


@router.put("/events/{event_id}/last-year", response_model=OpenedOut)
def put_last_year(event_id: int, body: list[ActualIn], admin: dict = Depends(require_admin)) -> OpenedOut:
    with get_conn() as conn:
        return OpenedOut(opened=league_admin.put_last_year(conn, admin, event_id, body))


@router.post("/events/{event_id}/score", response_model=ScoreRunOut)
def score_event(event_id: int, admin: dict = Depends(require_admin)) -> ScoreRunOut:
    with get_conn() as conn:
        return ScoreRunOut(scored=league_scoring.score_event(conn, admin, event_id))


@router.put("/events/{event_id}/results", status_code=204)
def put_results(event_id: int, body: list[ActualIn], from_proposal: bool = Query(False),
                admin: dict = Depends(require_admin)) -> None:
    with get_conn() as conn:
        league_admin.put_results(conn, admin, event_id, body, from_proposal=from_proposal)


@router.get("/events/{event_id}/proposal", response_model=ResultProposalOut)
def get_proposal(event_id: int) -> ResultProposalOut:
    with get_conn() as conn:
        return league_admin.get_proposal(conn, event_id)


@router.get("/older-results", response_model=list[OlderCompanyOut])
def list_older_results() -> list[OlderCompanyOut]:
    with get_conn() as conn:
        return older_results.list_companies(conn)


@router.post("/older-results/{ticker}/approve", response_model=OlderApproveOut)
def approve_older_results(body: OlderApproveIn, ticker: str = Path(pattern=r"^[A-Za-z0-9&-]{1,20}$"),
                          admin: dict = Depends(require_admin)) -> OlderApproveOut:
    with get_conn() as conn:
        return older_results.approve(conn, admin, ticker, body)


@router.post("/events/quick", response_model=IdOut)
def quick_event(body: QuickEventIn, admin: dict = Depends(require_admin)) -> IdOut:
    with get_conn() as conn:
        return IdOut(id=league_admin.quick_event(conn, admin, body))


@router.patch("/events/{event_id}", status_code=204)
def update_event(event_id: int, body: EventPatch, admin: dict = Depends(require_admin)) -> None:
    with get_conn() as conn:
        league_admin.update_event(conn, admin, event_id, body)


@router.put("/events/{event_id}/baselines", status_code=204)
def put_baselines(event_id: int, body: list[BaselineIn], admin: dict = Depends(require_admin)) -> None:
    with get_conn() as conn:
        league_admin.put_baselines(conn, admin, event_id, body)


@router.post("/periods", response_model=IdOut)
def create_period(body: PeriodIn, admin: dict = Depends(require_admin)) -> IdOut:
    with get_conn() as conn:
        return IdOut(id=league_admin.create_period(conn, admin, body))


@router.put("/periods/{period_id}/actuals", status_code=204)
def put_actuals(period_id: int, body: list[ActualIn], admin: dict = Depends(require_admin)) -> None:
    with get_conn() as conn:
        league_admin.put_actuals(conn, admin, period_id, body)


@router.get("/companies/{company_id}/actuals", response_model=list[ActualOut])
def company_actuals(company_id: int) -> list[ActualOut]:
    with get_conn() as conn:
        return league_admin.list_actuals(conn, company_id)


@router.get("/users", response_model=list[AdminUserOut])
def find_users(q: Optional[str] = Query(None, max_length=80)) -> list[AdminUserOut]:
    with get_conn() as conn:
        return league_admin.find_users(conn, q)


@router.put("/users/{user_id}/guardian-consent", status_code=204)
def set_consent(user_id: int, body: ConsentIn, admin: dict = Depends(require_admin)) -> None:
    with get_conn() as conn:
        league_admin.set_guardian_consent(conn, admin, user_id, body)


@router.get("/audit", response_model=list[AuditEntryOut])
def audit_log(limit: int = Query(100, ge=1, le=500), entity: Optional[str] = Query(None, max_length=40)) -> list[AuditEntryOut]:
    with get_conn() as conn:
        return [AuditEntryOut(**r) for r in audit.recent(conn, limit, entity)]
