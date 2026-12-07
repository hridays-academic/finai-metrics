"""
Pydantic request/response shapes for the Results League API
(routes/league.py, routes/admin.py). Kept apart from models.py, which covers
the original analyzer API.
"""
from __future__ import annotations

from datetime import date, datetime
from typing import Literal, Optional
from zoneinfo import ZoneInfo

from pydantic import BaseModel, Field, field_validator, model_validator


# ---------- Config ----------

class MetricDefinitionOut(BaseModel):
    key: str
    definition_key: str
    label: str
    unit: str
    definition: str
    min_value: float
    max_value: float


class ReasonTagOut(BaseModel):
    key: str
    label: str


class KpiTemplateOut(BaseModel):
    sector: str
    metric: MetricDefinitionOut
    source_hint: str
    non_disclosing_tickers: list[str]


class EquationTermOut(BaseModel):
    op: str
    label: str
    note: str


class SectorExplainerOut(BaseModel):
    sector: str
    display_name: str
    lead: str
    sells: str
    sales_drivers: str
    cost_drivers: str
    checklist: list[str]
    equation: list[EquationTermOut]
    key_insight: str


class LeagueConfigOut(BaseModel):
    market: str
    timezone: str
    confidence: float
    core_metrics: list[MetricDefinitionOut]
    kpi_templates: list[KpiTemplateOut]
    reason_tags: list[ReasonTagOut]
    excluded_sectors: list[str]
    note_max_chars: int
    sector_explainers: list[SectorExplainerOut]
    # 7 Dec: false while the live league is open to every signed-in student
    # (config.league_pass_required), so pages show no League pass prize.
    league_pass_required: bool = False


# ---------- Events ----------

class CompanyOut(BaseModel):
    id: int
    market_code: str
    exchange: str
    ticker: str
    name: str
    sector: str
    currency: str
    provider_symbol: Optional[str]
    description: Optional[str] = None  # one plain-English line for the home page card


class EventSummary(BaseModel):
    id: int
    company: CompanyOut
    fiscal_year_label: str
    fiscal_quarter: int
    period_end_date: date
    season_label: str
    results_date: date
    lock_at: datetime
    # draft | open | locked | scored -- "locked" is derived from lock_at vs.
    # the database clock, never trusted from the client.
    status: str
    submitted: bool = False  # the requesting user has a forecast here
    my_score: Optional[float] = None  # the requesting user's event score, once scored


class EventDetail(EventSummary):
    metrics: list[MetricDefinitionOut]
    research_notes: Optional[str]
    # The database's clock at response time, so the countdown can correct
    # for a wrong device clock.
    server_now: datetime


# ---------- Forecasts ----------

class ForecastValueIn(BaseModel):
    metric_key: str
    low: float
    high: float

    @model_validator(mode="after")
    def _ordered(self) -> "ForecastValueIn":
        if self.low > self.high:
            raise ValueError("low must not be greater than high")
        return self


class ForecastIn(BaseModel):
    values: list[ForecastValueIn] = Field(min_length=1, max_length=5)
    reason_tags: list[str] = Field(default_factory=list, max_length=8)
    note: Optional[str] = Field(default=None, max_length=140)

    @field_validator("note")
    @classmethod
    def _blank_note_is_none(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        return v.strip() or None


class ForecastValueOut(BaseModel):
    metric_key: str
    low: float
    high: float
    confidence: float


class ForecastOut(BaseModel):
    event_id: int
    submitted_at: datetime
    updated_at: datetime
    reason_tags: list[str]
    note: Optional[str]
    values: list[ForecastValueOut]
    locked: bool


# ---------- Profile ----------

class ProfileIn(BaseModel):
    handle: str = Field(min_length=3, max_length=20)
    age_band: str
    school_name: Optional[str] = Field(default=None, max_length=80)

    @field_validator("handle")
    @classmethod
    def _handle_chars(cls, v: str) -> str:
        v = v.strip()
        if not v.replace("_", "").isalnum() or not v.isascii():
            raise ValueError("Handles can use letters, numbers and underscores only.")
        return v

    @field_validator("age_band")
    @classmethod
    def _age_band(cls, v: str) -> str:
        if v not in ("under_18", "18_plus"):
            raise ValueError("age_band must be under_18 or 18_plus")
        return v


# ---------- Research panel ----------

class QuarterRow(BaseModel):
    period_end_date: date
    revenue: Optional[float] = None  # in the company's currency, as reported
    operating_margin_pct: Optional[float] = None
    net_income: Optional[float] = None  # Yahoo's Net Income (profit after tax)


class ResearchHistoryOut(BaseModel):
    # yfinance: Total Revenue and Operating Income / Total Revenue -- its own
    # definitions, labelled as such in the UI, never passed off as the
    # event's metric definitions.
    provider_rows: list[QuarterRow]
    provider_source: str
    provider_definition: str
    provider_as_of: Optional[datetime]
    # Admin-entered actuals for this company's past periods, under the
    # league's own versioned definitions.
    actuals: list["ActualOut"]


# ---------- Admin ----------

class QuickEventIn(BaseModel):
    """Everything needed to set up one event in a single form."""

    market_code: str = "IN"
    exchange: str = Field(min_length=2, max_length=10)
    ticker: str = Field(min_length=1, max_length=20)
    company_name: str = Field(min_length=2, max_length=120)
    description: Optional[str] = Field(default=None, max_length=140)
    sector: str = Field(min_length=2, max_length=30)
    provider_symbol: Optional[str] = Field(default=None, max_length=30)
    fiscal_year_end_month: int = Field(default=3, ge=1, le=12)
    fiscal_year_label: str = Field(min_length=3, max_length=10)
    fiscal_quarter: int = Field(ge=1, le=4)
    period_end_date: date
    results_date: date
    lock_at: Optional[datetime] = None  # default: 23:59 local, day before results
    include_kpi: bool = True
    research_notes: Optional[str] = Field(default=None, max_length=2000)
    season_label: str = Field(min_length=2, max_length=20)
    # New events stay hidden (draft) until last year's numbers are entered,
    # which opens them (league_admin.put_last_year). The admin page never
    # sends this; it's for tests and seed scripts.
    open_now: bool = False


class EventPatch(BaseModel):
    results_date: Optional[date] = None
    lock_at: Optional[datetime] = None
    research_notes: Optional[str] = Field(default=None, max_length=2000)
    status: Optional[str] = None

    @field_validator("status")
    @classmethod
    def _status(cls, v: Optional[str]) -> Optional[str]:
        if v is not None and v not in ("draft", "open"):
            raise ValueError("status can only be set to draft or open here (scoring sets 'scored')")
        return v


class PeriodIn(BaseModel):
    company_id: int
    fiscal_year_label: str = Field(min_length=3, max_length=10)
    fiscal_quarter: int = Field(ge=1, le=4)
    period_end_date: date


class ActualIn(BaseModel):
    metric_key: str
    definition_key: str
    value: float
    source_url: str = Field(min_length=10, max_length=500)

    @field_validator("source_url")
    @classmethod
    def _http_url(cls, v: str) -> str:
        v = v.strip()
        if not (v.startswith("https://") or v.startswith("http://")) or " " in v:
            raise ValueError("source_url must be a full http(s) link to the source document")
        return v


class ActualOut(BaseModel):
    period_id: int
    fiscal_year_label: str
    fiscal_quarter: int
    period_end_date: date
    metric_key: str
    definition_key: str
    value: float
    source_url: str
    entered_at: datetime


class BaselineIn(BaseModel):
    metric_key: str
    lazy_value: Optional[float] = None
    analyst_value: Optional[float] = None
    ai_value: Optional[float] = None
    source_notes: Optional[str] = Field(default=None, max_length=500)


class ConsentIn(BaseModel):
    status: str
    # Required when granting (2026-11): who consented, how, and on what day.
    parent_name: Optional[str] = Field(default=None, max_length=80)
    method: Optional[str] = None
    consent_date: Optional[date] = None

    @field_validator("status")
    @classmethod
    def _status(cls, v: str) -> str:
        if v not in ("pending", "granted"):
            raise ValueError("status must be pending or granted")
        return v

    @model_validator(mode="after")
    def _granted_needs_details(self) -> "ConsentIn":
        if self.status == "granted":
            self.parent_name = (self.parent_name or "").strip() or None
            if not self.parent_name:
                raise ValueError("Enter the parent or guardian's name.")
            if self.method not in ("signed_form", "parent_email"):
                raise ValueError("Choose how consent was given: signed form or parent email.")
            if self.consent_date is None:
                raise ValueError("Enter the date consent was given.")
            # India's date, not the server's (UTC on Vercel).
            if self.consent_date > datetime.now(ZoneInfo("Asia/Kolkata")).date():
                raise ValueError("The consent date can't be in the future.")
        return self


# ---------- Scoring and results ----------

class ScoreRunOut(BaseModel):
    scored: int  # forecasts scored in this run


class MetricResultOut(BaseModel):
    metric_key: str
    label: str
    unit: str
    low: float
    high: float
    actual: float
    lazy: Optional[float]  # None -> N/A, no bonus possible
    crowd_median: Optional[float]  # None below the minimum crowd size
    interval_score: float
    points: float
    hit: bool
    beat_lazy: Optional[bool]
    explanations: list[str]
    note: Optional[str] = None  # like-for-like note for students (proposal student_note)
    # Phase 16 (live league only): included in `points`; 0 when not earned.
    contrarian_bonus: float = 0.0
    # Phase 16: % of the other ranges that caught it and were wider (5+ players, 50%+).
    rare_catch: Optional[int] = None


class OutcomeMetricOut(BaseModel):
    """How one metric turned out, for everyone (no forecast needed)."""

    metric_key: str
    label: str
    unit: str
    actual: Optional[float]
    lazy: Optional[float]  # last year's value, the lazy guess
    source_url: Optional[str]
    crowd_median: Optional[float]  # None below the minimum crowd size
    note: Optional[str] = None


class EventOutcomeOut(BaseModel):
    event: EventSummary
    forecasters: int
    crowd_shown: bool
    crowd_explanation: str
    metrics: list[OutcomeMetricOut]


class RecentResultOut(BaseModel):
    """A scored company on Home: the event and its actual numbers."""

    event: EventSummary
    metrics: list[OutcomeMetricOut]
    # S4 (master plan): Yahoo's cached quarters for the difficulty colour, so
    # Home needs no extra history request per company. Cache only, never fetched.
    provider_rows: list[QuarterRow] = []


class ResultOut(BaseModel):
    event: EventSummary
    event_score: float
    event_score_explanation: str
    forecasters: int
    crowd_shown: bool
    crowd_explanation: str
    lock_at: datetime
    metrics: list[MetricResultOut]


class SeasonOut(BaseModel):
    events_scored: int
    average_score: Optional[float]
    scored_metrics: int
    hits: int
    calibration: Optional[float]  # None until min_scored_metrics_for_calibration
    min_metrics_for_calibration: int


class AdminBoardRow(BaseModel):
    """One event on the admin Companies list, with its next step."""

    id: int
    company_id: int
    company_name: str
    ticker: str
    sector: str
    season_label: str
    fiscal_year_label: str
    fiscal_quarter: int
    period_end_date: date
    results_date: date
    lock_at: datetime
    lock_passed: bool
    forecasts: int
    raw_status: str
    # needs_last_year | hidden | open | results_due | ready_to_score | scored | rescore_needed
    status: str
    year_ago_label: str
    metrics: list[MetricDefinitionOut]
    missing_last_year: list[str]  # metric keys
    missing_results: list[str]
    research_notes: Optional[str]
    # Lock passed, nothing saved yet, and a committed proposal matches this
    # event (services/result_proposals.py): the board offers "Review results".
    has_proposal: bool = False


class ProposalMetricOut(BaseModel):
    """One proposed result, with what the reviewer needs to check it."""

    metric_key: str
    definition_key: str
    label: str
    unit: str
    value: float
    last_year_value: Optional[float]  # year-ago actual under the same definition
    source_url: str
    page: str
    working: str
    flag: Optional[str]
    note: Optional[str]


class ResultProposalOut(BaseModel):
    event_id: int
    file: str
    prepared_on: str
    metrics: list[ProposalMetricOut]


class AdminUserOut(BaseModel):
    id: int
    email: str
    name: str
    handle: Optional[str]
    age_band: Optional[str]
    guardian_consent_status: Optional[str]
    school_name: Optional[str]
    guardian_consent_by: Optional[str] = None
    guardian_consent_method: Optional[str] = None
    guardian_consent_date: Optional[date] = None
    role: str = "student"  # phase 8


class AuditEntryOut(BaseModel):
    id: int
    at: datetime
    actor_user_id: Optional[int]
    action: str
    entity: str
    entity_id: str
    details: Optional[dict]



# ---------- Practice (2026-11-18) ----------
# Everything a practice page gets is already cut to the moment forecasts for
# that quarter closed. In Mystery mode nothing identifies the company: no
# name, ticker, season, results date, source link or research tip, and dates
# are on a relative calendar (see practice.py: the quarter being forecast is
# placed in year 100, so months and quarter order stay true but the year is
# hidden). Revenue and the share price are always indexed (first = 100).

class PracticeCardOut(BaseModel):
    code: str
    sector: str
    sector_name: str
    difficulty: Optional[str]  # "easy" | "medium" | "hard" | None (too little data)
    mystery_line: Optional[str]  # Mystery mode only
    name: Optional[str] = None  # the rest only when Mystery mode is off
    ticker: Optional[str] = None
    season_label: Optional[str] = None
    description: Optional[str] = None
    first_score: Optional[float] = None  # signed in, after a saved first try
    attempts: int = 0
    locked: bool = False  # phase 6: Hard quarters unlock at Level 2


class PracticeQuarterOut(BaseModel):
    period_end_date: str
    revenue_index: Optional[float]  # first quarter shown = 100
    operating_margin_pct: Optional[float]


class PracticeActualOut(BaseModel):
    period_end_date: str
    metric_key: str
    value: float
    source_url: Optional[str]  # None in Mystery mode


class PracticeCaseOut(BaseModel):
    code: str
    mystery: bool
    sector: str
    sector_name: str
    description: Optional[str]
    name: Optional[str]
    ticker: Optional[str]
    season_label: Optional[str]
    results_date: Optional[date]
    period_end_date: str
    metrics: list[MetricDefinitionOut]
    research_notes: Optional[str]
    quarters: list[PracticeQuarterOut]
    actuals: list[PracticeActualOut]
    provider_source: str
    provider_definition: str
    provider_as_of: Optional[datetime]  # None in Mystery mode


class PracticePricePoint(BaseModel):
    date: str
    index: float


class PracticePricesOut(BaseModel):
    points: list[PracticePricePoint]  # weekly, up to a year, before the cut


class PracticeRangeIn(BaseModel):
    metric_key: str
    low: float
    high: float

    @model_validator(mode="after")
    def _ordered(self):
        if self.low > self.high:
            raise ValueError("low must not be above high")
        return self


class PracticeAttemptIn(BaseModel):
    ranges: list[PracticeRangeIn]
    mystery: bool = True


class PracticeRevealOut(BaseModel):
    name: str
    ticker: str
    season_label: str
    results_date: date
    sources: dict[str, str]  # metric_key -> the filing the result came from


class PracticeAttemptOut(BaseModel):
    metrics: list[MetricResultOut]
    event_score: float
    event_score_explanation: str
    reveal: PracticeRevealOut
    saved: bool
    # "signed_out" | "consent_pending" | "profile_required" | "terms_required" when not saved
    not_saved_reason: Optional[str]
    is_replay: bool
    first_score: Optional[float]  # the saved first try's score, on a replay
    xp_gained: int = 0  # phase 6: XP from a first attempt (capped per day)


class PracticeMineOut(BaseModel):
    code: str
    first_score: Optional[float]
    attempts: int


ResearchHistoryOut.model_rebuild()


# ---------- Older quarters (Review results, batch approval) ----------

class OlderMetricOut(BaseModel):
    metric_key: str
    definition_key: str
    label: str
    unit: str
    value: float  # proposed
    saved: Optional[float]  # what Stackly holds now under the same definition, if anything
    source_url: str
    page: str
    working: str
    flag: Optional[str]
    note: Optional[str]


class OlderQuarterOut(BaseModel):
    fiscal_year_label: str
    fiscal_quarter: int
    use: Literal["practice", "last_year"]
    results_date: Optional[date]
    file: str
    status: Literal["new", "saved", "differs"]
    archive_event: bool  # a practice quarter that already has its archive event
    metrics: list[OlderMetricOut]


class OlderCompanyOut(BaseModel):
    ticker: str
    company: str
    in_stackly: bool  # the company exists (it's added with its first league event)
    quarters: list[OlderQuarterOut]


class OlderValueIn(BaseModel):
    metric_key: str
    definition_key: str
    value: float


class OlderQuarterIn(BaseModel):
    fiscal_year_label: str = Field(min_length=3, max_length=8)
    fiscal_quarter: int = Field(ge=1, le=4)
    metrics: list[OlderValueIn] = Field(min_length=1, max_length=5)


class OlderApproveIn(BaseModel):
    quarters: list[OlderQuarterIn] = Field(min_length=1, max_length=16)


class OlderApproveOut(BaseModel):
    quarters_saved: int
    archive_events_created: int
