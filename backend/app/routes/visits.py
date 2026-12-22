from fastapi import APIRouter, HTTPException, Response
from pydantic import BaseModel, Field

from app.services import launch_numbers, visits

router = APIRouter()


class VisitRequest(BaseModel):
    page: str = Field(max_length=40)


@router.post("/api/visit", status_code=204)
def record_visit(request: VisitRequest) -> Response:
    """Aggregate page-load count; see services/visits.py for what is (and
    deliberately isn't) stored."""
    try:
        visits.record(request.page)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail="Unknown page.") from exc
    return Response(status_code=204)


class CountRequest(BaseModel):
    event: str = Field(max_length=40)


@router.post("/api/count", status_code=204)
def record_count(request: CountRequest) -> Response:
    """A daily total of one action (Ripple started or finished, a share tap);
    see services/launch_numbers.py. No ids, no IPs."""
    try:
        launch_numbers.count(request.event)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail="Unknown event.") from exc
    return Response(status_code=204)
