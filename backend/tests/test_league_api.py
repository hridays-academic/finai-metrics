"""
Results League API (Phase 2): admin setup, profile/consent rules, forecast
validation and lock enforcement. Test-branch database only (conftest.py).
"""
import time
from datetime import datetime
from zoneinfo import ZoneInfo

import pytest

from conftest import give_league_pass

from app.config import get_settings
from future_dates import LOCK_DAY, RESULTS_DATE

ADMIN = "admin@example.com"


@pytest.fixture(autouse=True)
def admin_env(monkeypatch):
    monkeypatch.setenv("ADMIN_EMAILS", ADMIN)
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


def _signup(client, email):
    res = client.post("/api/auth/signup", json={"email": email, "name": "T", "password": "longenough1", "accept_terms": True})
    assert res.status_code == 200, res.text
    return {"Authorization": f"Bearer {res.json()['token']}"}


def _profile(client, headers, handle, age_band="18_plus"):
    res = client.patch("/api/league/me", json={"handle": handle, "age_band": age_band}, headers=headers)
    if res.status_code == 200:
        give_league_pass(client, headers)
    return res


def _quick(client, admin, **overrides):
    body = {
        "exchange": "NSE", "ticker": "DEMOCEM", "company_name": "Demo Cement (fictional)", "sector": "cement",
        "fiscal_year_label": "FY27", "fiscal_quarter": 2, "period_end_date": "2026-09-30",
        "results_date": RESULTS_DATE, "season_label": "Q2 FY27", "include_kpi": True,
        # Most tests want an open event; the hidden-by-default flow has its own tests.
        "open_now": True,
    }
    body.update(overrides)
    return client.post("/api/admin/events/quick", json=body, headers=admin)


def _values(kpi=True, rev=(4.0, 9.0), margin=(15.0, 19.0)):
    v = [{"metric_key": "revenue_growth_yoy", "low": rev[0], "high": rev[1]},
         {"metric_key": "operating_margin", "low": margin[0], "high": margin[1]}]
    if kpi:
        v.append({"metric_key": "sector_kpi", "low": 2.0, "high": 8.0})
    return v


@pytest.fixture
def setup(conn, client):
    admin = _signup(client, ADMIN)
    res = _quick(client, admin)
    assert res.status_code == 200, res.text
    user = _signup(client, "student@example.com")
    return {"admin": admin, "event": res.json()["id"], "user": user}


def _db_now_plus(conn, interval: str) -> str:
    return conn.execute(f"SELECT (now() + interval '{interval}')").fetchone()[0].isoformat()


# ---------- Admin setup ----------

def test_quick_event_snapshots_definitions_and_default_lock(conn, client, setup):
    row = conn.execute(
        "SELECT lock_at, status, metric_definitions FROM forecast_events WHERE id = %s", (setup["event"],)
    ).fetchone()
    lock_ist = row[0].astimezone(ZoneInfo("Asia/Kolkata"))
    assert (lock_ist.date().isoformat(), lock_ist.hour, lock_ist.minute) == (LOCK_DAY, 23, 59)
    assert row[1] == "open"
    keys = [m["definition_key"] for m in row[2]["metrics"]]
    assert keys == ["in.revenue_growth_yoy.v1", "in.operating_margin.v1", "in.cement.volume_growth_yoy.v1"]
    assert all(m["definition"] for m in row[2]["metrics"])


def test_quick_event_rejects_excluded_sectors(conn, client, setup):
    res = _quick(client, setup["admin"], ticker="DEMOBANK", company_name="Demo Bank", sector="banks")
    assert res.status_code == 422 and res.json()["detail"]["code"] == "sector_excluded"


def test_admin_endpoints_reject_non_admins(conn, client, setup):
    assert _quick(client, setup["user"], ticker="X").status_code == 403
    assert client.get("/api/admin/users", headers=setup["user"]).status_code == 403
    assert client.get("/api/admin/audit").status_code == 401


def test_draft_events_are_hidden_from_users(conn, client, setup):
    draft = _quick(client, setup["admin"], ticker="DRAFTCO", company_name="Draft Co", open_now=False).json()["id"]
    ids = [e["id"] for e in client.get("/api/league/events").json()]
    assert setup["event"] in ids and draft not in ids
    assert client.get(f"/api/league/events/{draft}").status_code == 404


# ---------- Profile and consent ----------

def test_forecast_requires_a_profile(conn, client, setup):
    res = client.put(f"/api/league/events/{setup['event']}/forecast", json={"values": _values()}, headers=setup["user"])
    assert res.status_code == 409 and res.json()["detail"]["code"] == "profile_required"


def test_under_18_blocked_until_admin_records_consent(conn, client, setup):
    assert _profile(client, setup["user"], "young_one", "under_18").json()["guardian_consent_status"] == "pending"
    url = f"/api/league/events/{setup['event']}/forecast"
    res = client.put(url, json={"values": _values()}, headers=setup["user"])
    assert res.status_code == 403 and res.json()["detail"]["code"] == "guardian_consent_pending"

    uid = conn.execute("SELECT id FROM users WHERE email = 'student@example.com'").fetchone()[0]
    assert client.put(f"/api/admin/users/{uid}/guardian-consent", json={"status": "granted", "parent_name": "A Parent",
                      "method": "signed_form", "consent_date": "2026-11-01"},
                      headers=setup["admin"]).status_code == 204
    assert client.put(url, json={"values": _values()}, headers=setup["user"]).status_code == 200


def test_age_band_can_only_be_set_once_by_the_user(conn, client, setup):
    _profile(client, setup["user"], "young_one", "under_18")
    res = _profile(client, setup["user"], "young_one", "18_plus")
    assert res.status_code == 409 and res.json()["detail"]["code"] == "age_band_locked"


def test_handles_are_unique_case_insensitively(conn, client, setup):
    assert _profile(client, setup["user"], "Asha").status_code == 200
    other = _signup(client, "other@example.com")
    res = _profile(client, other, "asha")
    assert res.status_code == 409 and res.json()["detail"]["code"] == "handle_taken"


# ---------- Forecast validation ----------

@pytest.fixture
def ready(conn, client, setup):
    assert _profile(client, setup["user"], "forecaster").status_code == 200
    return setup


@pytest.mark.parametrize(
    "values,code",
    [
        (_values(kpi=False), "missing_metric"),
        (_values(rev=(-150.0, 5.0)), "out_of_bounds"),
        (_values() + [{"metric_key": "net_profit", "low": 1, "high": 2}], "unknown_metric"),
    ],
)
def test_forecast_validation(conn, client, ready, values, code):
    res = client.put(f"/api/league/events/{ready['event']}/forecast", json={"values": values}, headers=ready["user"])
    assert res.status_code == 422 and res.json()["detail"]["code"] == code


def test_low_above_high_rejected(conn, client, ready):
    res = client.put(f"/api/league/events/{ready['event']}/forecast",
                     json={"values": _values(rev=(9.0, 4.0))}, headers=ready["user"])
    assert res.status_code == 422


def test_unknown_reason_tag_and_long_note_rejected(conn, client, ready):
    url = f"/api/league/events/{ready['event']}/forecast"
    assert client.put(url, json={"values": _values(), "reason_tags": ["insider_tip"]},
                      headers=ready["user"]).json()["detail"]["code"] == "unknown_reason_tag"
    assert client.put(url, json={"values": _values(), "note": "x" * 141}, headers=ready["user"]).status_code == 422


def test_save_then_edit_before_lock_is_audited(conn, client, ready):
    url = f"/api/league/events/{ready['event']}/forecast"
    first = client.put(url, json={"values": _values(), "reason_tags": ["more_volume"], "note": "dealer checks"},
                       headers=ready["user"])
    assert first.status_code == 200 and first.json()["locked"] is False
    second = client.put(url, json={"values": _values(rev=(5.0, 7.0)), "reason_tags": ["more_volume"]},
                        headers=ready["user"])
    assert second.status_code == 200
    rev = next(v for v in second.json()["values"] if v["metric_key"] == "revenue_growth_yoy")
    assert (rev["low"], rev["high"], rev["confidence"]) == (5.0, 7.0, 0.8)
    assert second.json()["note"] is None
    actions = [r[0] for r in conn.execute("SELECT action FROM audit_log WHERE entity = 'forecast' ORDER BY id")]
    assert actions == ["create", "update"]
    listed = client.get("/api/league/events", headers=ready["user"]).json()
    assert next(e for e in listed if e["id"] == ready["event"])["submitted"] is True


# ---------- Lock enforcement ----------

def test_lock_boundary(conn, client, ready):
    url = f"/api/league/events/{ready['event']}/forecast"
    # Generous window: from India each request is several ~0.3s round trips.
    lock_at = _db_now_plus(conn, "20 seconds")
    assert client.patch(f"/api/admin/events/{ready['event']}", json={"lock_at": lock_at},
                        headers=ready["admin"]).status_code == 204
    assert client.put(url, json={"values": _values()}, headers=ready["user"]).status_code == 200

    # Wait on the database's own clock -- the one the lock is enforced by.
    while conn.execute("SELECT now() <= %s::timestamptz", (lock_at,)).fetchone()[0]:
        time.sleep(1)
    res = client.put(url, json={"values": _values(rev=(1.0, 2.0))}, headers=ready["user"])
    assert res.status_code == 409 and res.json()["detail"]["code"] == "forecast_locked"
    mine = client.get(f"/api/league/events/{ready['event']}/my-forecast", headers=ready["user"]).json()
    assert mine["locked"] is True
    assert next(v for v in mine["values"] if v["metric_key"] == "revenue_growth_yoy")["low"] == 4.0
    event = client.get(f"/api/league/events/{ready['event']}").json()
    assert event["status"] == "locked"
    # ...and nobody can reopen it by moving the lock time.
    res = client.patch(f"/api/admin/events/{ready['event']}", json={"lock_at": _db_now_plus(conn, "1 day")},
                       headers=ready["admin"])
    assert res.status_code == 409 and res.json()["detail"]["code"] == "lock_time_passed"


def test_new_forecast_after_lock_rejected(conn, client, ready):
    client.patch(f"/api/admin/events/{ready['event']}", json={"lock_at": _db_now_plus(conn, "-1 second")},
                 headers=ready["admin"])
    res = client.put(f"/api/league/events/{ready['event']}/forecast", json={"values": _values()}, headers=ready["user"])
    assert res.status_code == 409


def test_event_detail_reports_server_time(conn, client, ready):
    detail = client.get(f"/api/league/events/{ready['event']}").json()
    assert abs((datetime.fromisoformat(detail["server_now"]) - datetime.now(ZoneInfo("UTC"))).total_seconds()) < 120
    assert [m["key"] for m in detail["metrics"]] == ["revenue_growth_yoy", "operating_margin", "sector_kpi"]


# ---------- Actuals ----------

def _period(conn, event_id):
    return conn.execute("SELECT period_id FROM forecast_events WHERE id = %s", (event_id,)).fetchone()[0]


def test_actuals_need_a_source_link(conn, client, setup):
    url = f"/api/admin/periods/{_period(conn, setup['event'])}/actuals"
    item = {"metric_key": "operating_margin", "definition_key": "in.operating_margin.v1", "value": 18.2}
    assert client.put(url, json=[item], headers=setup["admin"]).status_code == 422
    assert client.put(url, json=[{**item, "source_url": "see filing"}], headers=setup["admin"]).status_code == 422


def test_actuals_must_match_a_definition_for_that_metric(conn, client, setup):
    url = f"/api/admin/periods/{_period(conn, setup['event'])}/actuals"
    wrong = {"metric_key": "operating_margin", "definition_key": "in.revenue_growth_yoy.v1", "value": 18.2,
             "source_url": "https://www.nseindia.com/filing.pdf"}
    assert client.put(url, json=[wrong], headers=setup["admin"]).json()["detail"]["code"] == "unknown_definition"
    kpi = {"metric_key": "sector_kpi", "definition_key": "in.it.cc_revenue_growth_yoy.v1", "value": 5.0,
           "source_url": "https://www.nseindia.com/filing.pdf"}
    assert client.put(url, json=[kpi], headers=setup["admin"]).json()["detail"]["code"] == "wrong_sector_kpi"


def test_past_period_actuals_feed_the_research_history(conn, client, setup):
    company = conn.execute("SELECT id FROM companies WHERE ticker = 'DEMOCEM'").fetchone()[0]
    past = client.post("/api/admin/periods", json={"company_id": company, "fiscal_year_label": "FY26",
                                                   "fiscal_quarter": 2, "period_end_date": "2025-09-30"},
                       headers=setup["admin"]).json()["id"]
    item = {"metric_key": "operating_margin", "definition_key": "in.operating_margin.v1", "value": 17.4,
            "source_url": "https://www.bseindia.com/xml-data/corpfiling/AttachLive/q2fy26.pdf"}
    assert client.put(f"/api/admin/periods/{past}/actuals", json=[item], headers=setup["admin"]).status_code == 204
    history = client.get(f"/api/league/companies/{company}/history").json()
    assert history["provider_rows"] == []  # no provider_symbol -> no network call
    assert [(a["fiscal_year_label"], a["value"]) for a in history["actuals"]] == [("FY26", 17.4)]
    assert conn.execute("SELECT count(*) FROM audit_log WHERE entity = 'actual'").fetchone()[0] == 1


def test_demo_companies_hidden_on_vercel(conn, client, setup, monkeypatch):
    conn.execute("UPDATE companies SET is_demo = TRUE")
    monkeypatch.setenv("VERCEL", "1")
    assert client.get("/api/league/events").json() == []
    monkeypatch.delenv("VERCEL")
    assert len(client.get("/api/league/events").json()) == 1


# ---------- Admin board: hidden until last year's numbers, results after lock ----------

SRC = "https://www.bseindia.com/xml-data/corpfiling/AttachLive/q2.pdf"
CEMENT_DEFS = {
    "revenue_growth_yoy": "in.revenue_growth_yoy.v1",
    "operating_margin": "in.operating_margin.v1",
    "sector_kpi": "in.cement.volume_growth_yoy.v1",
}


def _items(keys):
    return [{"metric_key": k, "definition_key": CEMENT_DEFS[k], "value": 5.0, "source_url": SRC} for k in keys]


def _board_row(client, admin, event_id):
    return next(r for r in client.get("/api/admin/events", headers=admin).json() if r["id"] == event_id)


def test_new_company_hidden_until_last_years_numbers_then_opens(conn, client, setup):
    admin = setup["admin"]
    body = {
        "exchange": "NSE", "ticker": "HIDDENCO", "company_name": "Hidden Co", "sector": "cement",
        "fiscal_year_label": "FY27", "fiscal_quarter": 2, "period_end_date": "2026-09-30",
        "results_date": RESULTS_DATE, "season_label": "Q2 FY27", "include_kpi": True,
    }
    event = client.post("/api/admin/events/quick", json=body, headers=admin).json()["id"]
    row = _board_row(client, admin, event)
    assert (row["status"], row["year_ago_label"]) == ("needs_last_year", "FY26")
    assert client.get(f"/api/league/events/{event}").status_code == 404

    url = f"/api/admin/events/{event}/last-year"
    assert client.put(url, json=_items(["revenue_growth_yoy", "operating_margin"]), headers=admin).json() == {"opened": False}
    assert _board_row(client, admin, event)["missing_last_year"] == ["sector_kpi"]
    assert client.put(url, json=_items(["sector_kpi"]), headers=admin).json() == {"opened": True}
    assert _board_row(client, admin, event)["status"] == "open"
    assert client.get(f"/api/league/events/{event}").json()["status"] == "open"
    period = conn.execute(
        "SELECT p.period_end_date FROM fiscal_periods p JOIN companies c ON c.id = p.company_id "
        "WHERE c.ticker = 'HIDDENCO' AND p.fiscal_year_label = 'FY26'").fetchone()[0]
    assert period.isoformat() == "2025-09-30"


def test_last_year_numbers_must_use_the_events_definitions(conn, client, setup):
    wrong = [{"metric_key": "sector_kpi", "definition_key": "in.it.cc_revenue_growth_yoy.v1", "value": 3.0,
              "source_url": SRC}]
    res = client.put(f"/api/admin/events/{setup['event']}/last-year", json=wrong, headers=setup["admin"])
    assert res.status_code == 422 and res.json()["detail"]["code"] == "wrong_definition"


def test_results_only_after_lock_then_ready_to_score(conn, client, setup):
    admin, event = setup["admin"], setup["event"]
    url = f"/api/admin/events/{event}/results"
    res = client.put(url, json=_items(CEMENT_DEFS), headers=admin)
    assert res.status_code == 409 and res.json()["detail"]["code"] == "results_before_lock"
    client.patch(f"/api/admin/events/{event}", json={"lock_at": _db_now_plus(conn, "-1 second")}, headers=admin)
    assert _board_row(client, admin, event)["status"] == "results_due"
    assert client.put(url, json=_items(CEMENT_DEFS), headers=admin).status_code == 204
    assert _board_row(client, admin, event)["status"] == "ready_to_score"


# ---------- Scoring and results ----------

def _actual(key, value):
    return {"metric_key": key, "definition_key": CEMENT_DEFS[key], "value": value, "source_url": SRC}


def test_scoring_flow_results_page_rescore_and_refusals(conn, client, ready):
    admin, user, event = ready["admin"], ready["user"], ready["event"]
    values = [{"metric_key": "revenue_growth_yoy", "low": 6.0, "high": 10.0},
              {"metric_key": "operating_margin", "low": 18.0, "high": 22.0},
              {"metric_key": "sector_kpi", "low": 2.0, "high": 8.0}]
    assert client.put(f"/api/league/events/{event}/forecast", json={"values": values}, headers=user).status_code == 200
    # Last year's numbers: revenue growth 13 -> lazy 13; no KPI -> lazy N/A.
    client.put(f"/api/admin/events/{event}/last-year",
               json=[_actual("revenue_growth_yoy", 13.0), _actual("operating_margin", 25.0)], headers=admin)

    score_url = f"/api/admin/events/{event}/score"
    res = client.post(score_url, headers=admin)
    assert res.status_code == 409 and res.json()["detail"]["code"] == "not_locked"
    client.patch(f"/api/admin/events/{event}", json={"lock_at": _db_now_plus(conn, "-1 second")}, headers=admin)
    client.put(f"/api/admin/events/{event}/results",
               json=[_actual("revenue_growth_yoy", 8.0), _actual("operating_margin", 21.0)], headers=admin)
    res = client.post(score_url, headers=admin)
    assert res.status_code == 409 and res.json()["detail"]["code"] == "results_missing"
    assert "Sales volume growth" in res.json()["detail"]["message"]
    assert client.get(f"/api/league/events/{event}/my-result", headers=user).json()["detail"]["code"] == "not_scored"

    client.put(f"/api/admin/events/{event}/results", json=[_actual("sector_kpi", 9.0)], headers=admin)
    assert client.post(score_url, headers=admin).json() == {"scored": 1}

    result = client.get(f"/api/league/events/{event}/my-result", headers=user).json()
    rev, margin, kpi = result["metrics"]
    assert (rev["points"], rev["hit"], rev["beat_lazy"], rev["lazy"]) == (102.0, True, True, 13.0)
    assert rev["explanations"][0].endswith("100 - 8 = 92.") and rev["explanations"][1].endswith("92 + 10 = 102.")
    assert margin["beat_lazy"] is True and margin["points"] == 102.0  # mid 20 vs lazy 25, actual 21
    assert (kpi["hit"], kpi["lazy"], kpi["beat_lazy"], kpi["points"]) == (False, None, None, 68.0)  # 9 vs 2-8
    assert result["event_score"] == pytest.approx((102 + 102 + 68) / 3)
    assert result["crowd_shown"] is False and rev["crowd_median"] is None
    listed = client.get("/api/league/events?scope=scored", headers=user).json()
    assert listed[0]["my_score"] == pytest.approx(result["event_score"])
    season = client.get("/api/league/me/season", headers=user).json()
    assert (season["events_scored"], season["scored_metrics"], season["hits"], season["calibration"]) == (1, 3, 2, None)

    # Correct a typo after scoring -> board asks for a re-score -> scores replaced, not duplicated.
    client.put(f"/api/admin/events/{event}/results", json=[_actual("revenue_growth_yoy", 12.0)], headers=admin)
    assert _board_row(client, admin, event)["status"] == "rescore_needed"
    assert client.post(score_url, headers=admin).json() == {"scored": 1}
    assert _board_row(client, admin, event)["status"] == "scored"
    rev = client.get(f"/api/league/events/{event}/my-result", headers=user).json()["metrics"][0]
    assert (rev["actual"], rev["hit"]) == (12.0, False)
    assert conn.execute("SELECT count(*) FROM scores").fetchone()[0] == 3
    runs = [r[0] for r in conn.execute(
        "SELECT action FROM audit_log WHERE entity = 'forecast_event' AND action IN ('score', 'rescore') ORDER BY id")]
    assert runs == ["score", "rescore"]


# ---------- Reviewing and approving proposed results ----------

def _proposal(values=(12.5, 17.0, 9.0)):
    from app.services.result_proposals import Proposal, ProposedEvent, ProposedMetric

    metrics = [
        ProposedMetric(metric_key=k, definition_key=CEMENT_DEFS[k], value=v, source_url=SRC, page="PDF p7",
                       working="worked", flag="Check this" if k == "sector_kpi" else None, note=None)
        for k, v in zip(CEMENT_DEFS, values)
    ]
    return Proposal(file="FY27-Q2.json", prepared_on="2026-11-12",
                    event=ProposedEvent(ticker="DEMOCEM", company="Demo Cement", metrics=metrics))


@pytest.fixture
def proposed(monkeypatch):
    from app.services import result_proposals

    monkeypatch.setattr(result_proposals, "all_proposals", lambda: {("DEMOCEM", "FY27", 2): _proposal()})


def _approve_items(values):
    return [{"metric_key": k, "definition_key": CEMENT_DEFS[k], "value": v, "source_url": SRC}
            for k, v in zip(CEMENT_DEFS, values)]


def _approvals(conn):
    return [r[0] for r in conn.execute(
        "SELECT details FROM audit_log WHERE action = 'approve' AND entity = 'result_proposal' ORDER BY id")]


def test_review_offered_only_after_lock_and_before_any_result(conn, client, setup, proposed):
    admin, event = setup["admin"], setup["event"]
    assert _board_row(client, admin, event)["has_proposal"] is False  # still open
    client.patch(f"/api/admin/events/{event}", json={"lock_at": _db_now_plus(conn, "-1 second")}, headers=admin)
    row = _board_row(client, admin, event)
    assert (row["status"], row["has_proposal"]) == ("results_due", True)
    # One result typed by hand: the event is no longer "nothing saved yet".
    client.put(f"/api/admin/events/{event}/results", json=_items(["revenue_growth_yoy"]), headers=admin)
    assert _board_row(client, admin, event)["has_proposal"] is False


def test_proposal_endpoint_shows_last_year_and_needs_admin(conn, client, setup, proposed):
    admin, event = setup["admin"], setup["event"]
    client.put(f"/api/admin/events/{event}/last-year", json=_items(["revenue_growth_yoy", "operating_margin"]),
               headers=admin)
    body = client.get(f"/api/admin/events/{event}/proposal", headers=admin).json()
    assert [m["metric_key"] for m in body["metrics"]] == list(CEMENT_DEFS)
    assert [m["last_year_value"] for m in body["metrics"]] == [5.0, 5.0, None]
    assert body["metrics"][2]["flag"] == "Check this" and body["metrics"][0]["label"]
    assert client.get(f"/api/admin/events/{event}/proposal", headers=setup["user"]).status_code == 403


def test_no_proposal_is_404_and_cannot_be_approved(conn, client, setup):
    admin, event = setup["admin"], setup["event"]
    res = client.get(f"/api/admin/events/{event}/proposal", headers=admin)
    assert res.status_code == 404 and res.json()["detail"]["code"] == "no_proposal"
    client.patch(f"/api/admin/events/{event}", json={"lock_at": _db_now_plus(conn, "-1 second")}, headers=admin)
    res = client.put(f"/api/admin/events/{event}/results?from_proposal=true", json=_approve_items((1, 2, 3)),
                     headers=admin)
    assert res.status_code == 409 and res.json()["detail"]["code"] == "no_proposal"
    assert conn.execute("SELECT count(*) FROM actuals").fetchone()[0] == 0


def test_approve_saves_through_the_normal_checks_and_never_scores(conn, client, setup, proposed):
    admin, event = setup["admin"], setup["event"]
    url = f"/api/admin/events/{event}/results?from_proposal=true"
    res = client.put(url, json=_approve_items((12.5, 17.0, 9.0)), headers=admin)
    assert res.status_code == 409 and res.json()["detail"]["code"] == "results_before_lock"
    client.patch(f"/api/admin/events/{event}", json={"lock_at": _db_now_plus(conn, "-1 second")}, headers=admin)
    # An out-of-bounds or wrong-definition value is refused as for a hand-typed one; nothing is saved.
    res = client.put(url, json=_approve_items((12.5, 17.0, 900.0)), headers=admin)
    assert res.status_code == 422 and res.json()["detail"]["code"] == "out_of_bounds"
    wrong = _approve_items((12.5, 17.0, 9.0))
    wrong[2]["definition_key"] = "in.it.cc_revenue_growth_yoy.v1"
    res = client.put(url, json=wrong, headers=admin)
    assert res.status_code == 422 and res.json()["detail"]["code"] == "wrong_definition"
    assert _approvals(conn) == []
    assert conn.execute("SELECT count(*) FROM actuals").fetchone()[0] == 0


def test_approve_unchanged_then_board_moves_to_score(conn, client, setup, proposed):
    admin, event = setup["admin"], setup["event"]
    client.patch(f"/api/admin/events/{event}", json={"lock_at": _db_now_plus(conn, "-1 second")}, headers=admin)
    res = client.put(f"/api/admin/events/{event}/results?from_proposal=true", json=_approve_items((12.5, 17.0, 9.0)),
                     headers=admin)
    assert res.status_code == 204
    row = _board_row(client, admin, event)
    assert (row["status"], row["has_proposal"]) == ("ready_to_score", False)
    assert conn.execute("SELECT count(*) FROM scores").fetchone()[0] == 0
    assert conn.execute("SELECT status FROM forecast_events WHERE id = %s", (event,)).fetchone()[0] != "scored"
    [entry] = _approvals(conn)
    assert entry["edited"] is False and entry["ticker"] == "DEMOCEM" and entry["file"] == "FY27-Q2.json"
    assert [m["edited"] for m in entry["metrics"]] == [False, False, False]


def test_an_edited_value_is_saved_and_logged_as_different(conn, client, setup, proposed):
    admin, event = setup["admin"], setup["event"]
    client.patch(f"/api/admin/events/{event}", json={"lock_at": _db_now_plus(conn, "-1 second")}, headers=admin)
    res = client.put(f"/api/admin/events/{event}/results?from_proposal=true", json=_approve_items((12.5, 16.8, 9.0)),
                     headers=admin)
    assert res.status_code == 204
    saved = conn.execute("SELECT value FROM actuals WHERE metric_key = 'operating_margin'").fetchone()[0]
    assert saved == 16.8
    [entry] = _approvals(conn)
    margin = next(m for m in entry["metrics"] if m["metric_key"] == "operating_margin")
    assert entry["edited"] is True and (margin["proposed"], margin["saved"], margin["edited"]) == (17.0, 16.8, True)


# ---------- How a scored company turned out (everyone, forecast or not) ----------

def _outcome_proposal(rev_value, margin_value):
    from app.services.result_proposals import Proposal, ProposedEvent, ProposedMetric

    vals = {"revenue_growth_yoy": rev_value, "operating_margin": margin_value, "sector_kpi": 8.0}
    metrics = [ProposedMetric(metric_key=k, definition_key=CEMENT_DEFS[k], value=v, source_url=SRC, page="p1",
                              working="w", student_note=f"Like for like note on {k}.")
               for k, v in vals.items()]
    return Proposal(file="FY27-Q2.json", prepared_on="2026-11-12",
                    event=ProposedEvent(ticker="DEMOCEM", company="Demo", metrics=metrics))


def _score_demo(conn, client, setup, forecasters, actual=(12.0, 14.0, 8.0)):
    admin, event = setup["admin"], setup["event"]
    client.put(f"/api/admin/events/{event}/last-year",
               json=[_actual(k, v) for k, v in zip(CEMENT_DEFS, (10.0, 15.0, 5.0))], headers=admin)
    for i, headers in enumerate(forecasters):
        assert _profile(client, headers, f"fc{i}").status_code == 200
        res = client.put(f"/api/league/events/{event}/forecast", headers=headers, json={"values": [
            {"metric_key": "revenue_growth_yoy", "low": 10.0 + i, "high": 14.0 + i},
            {"metric_key": "operating_margin", "low": 13.0, "high": 15.0},
            {"metric_key": "sector_kpi", "low": 7.0, "high": 9.0}]})
        assert res.status_code == 200, res.text
    client.patch(f"/api/admin/events/{event}", json={"lock_at": _db_now_plus(conn, "-1 second")}, headers=admin)
    client.put(f"/api/admin/events/{event}/results", json=[_actual(k, v) for k, v in zip(CEMENT_DEFS, actual)],
               headers=admin)
    return client.post(f"/api/admin/events/{event}/score", headers=admin)


def test_recheck_script_finds_an_old_decimal_tie_bonus(conn, client, setup):
    # 2026-11-24: midpoint 38.9 and lazy 13.1 are both 12.9 from 26. Today's
    # scorer gives no bonus; plant the old +10 and the read-only recheck
    # script (scripts/recheck_lazy_ties.py) must report it.
    import importlib.util
    from pathlib import Path

    spec = importlib.util.spec_from_file_location(
        "recheck_lazy_ties", Path(__file__).resolve().parent.parent / "scripts" / "recheck_lazy_ties.py")
    recheck = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(recheck)

    admin, event, user = setup["admin"], setup["event"], setup["user"]
    client.put(f"/api/admin/events/{event}/last-year",
               json=[_actual(k, v) for k, v in zip(CEMENT_DEFS, (13.1, 15.0, 5.0))], headers=admin)
    assert _profile(client, user, "tied").status_code == 200
    assert client.put(f"/api/league/events/{event}/forecast", headers=user, json={"values": [
        {"metric_key": "revenue_growth_yoy", "low": 36.9, "high": 40.9},
        {"metric_key": "operating_margin", "low": 13.0, "high": 15.0},
        {"metric_key": "sector_kpi", "low": 7.0, "high": 9.0}]}).status_code == 200
    client.patch(f"/api/admin/events/{event}", json={"lock_at": _db_now_plus(conn, "-1 second")}, headers=admin)
    client.put(f"/api/admin/events/{event}/results", json=[_actual(k, v) for k, v in zip(CEMENT_DEFS, (26.0, 14.0, 8.0))],
               headers=admin)
    assert client.post(f"/api/admin/events/{event}/score", headers=admin).json() == {"scored": 1}
    rev = conn.execute("SELECT points, beat_lazy FROM scores WHERE metric_key = 'revenue_growth_yoy'").fetchone()
    assert rev[1] is False  # the fixed rule: a tie, no bonus

    from psycopg.rows import dict_row

    conn.row_factory = dict_row
    assert recheck.find_changes(conn)[2] == []
    conn.execute("UPDATE scores SET points = points + 10, beat_lazy = TRUE WHERE metric_key = 'revenue_growth_yoy'")
    rows, forecasts, [change] = recheck.find_changes(conn)
    assert (rows, forecasts) == (3, 1)
    assert (change["company"], change["quarter"], change["handle"]) == ("Demo Cement (fictional)", "FY27 Q2", "tied")
    assert change["old"] - change["new"] == pytest.approx(10 / 3)
    assert [(m["metric"], m["old"] - m["new"]) for m in change["metrics"]] == [("revenue_growth_yoy", pytest.approx(10))]


def test_outcome_for_everyone_after_scoring(conn, client, setup, monkeypatch):
    from app.services import result_proposals

    # Revenue saved exactly as proposed -> its note shows; margin saved differently -> hidden.
    monkeypatch.setattr(result_proposals, "all_proposals",
                        lambda: {("DEMOCEM", "FY27", 2): _outcome_proposal(12.0, 99.0)})
    admin, event, forecaster = setup["admin"], setup["event"], setup["user"]
    url = f"/api/league/events/{event}/outcome"
    assert client.get(url).json()["detail"]["code"] == "not_scored"
    assert _score_demo(conn, client, setup, [forecaster]).json() == {"scored": 1}

    anon = client.get(url).json()  # signed out
    assert (anon["event"]["submitted"], anon["event"]["my_score"], anon["forecasters"], anon["crowd_shown"]) == \
        (False, None, 1, False)
    rev, margin, kpi = anon["metrics"]
    assert (rev["actual"], rev["lazy"], rev["source_url"], rev["crowd_median"]) == (12.0, 10.0, SRC, None)
    assert (margin["actual"], margin["lazy"], kpi["actual"], kpi["lazy"]) == (14.0, 15.0, 8.0, 5.0)
    assert rev["note"] == "Like for like note on revenue_growth_yoy." and margin["note"] is None
    assert "points" not in rev and "low" not in rev  # nobody's forecast in a public outcome

    bystander = _signup(client, "bystander@example.com")  # signed in, no forecast
    mine = client.get(url, headers=bystander).json()
    assert (mine["event"]["submitted"], mine["event"]["my_score"]) == (False, None)
    assert client.get(f"/api/league/events/{event}/my-result", headers=bystander).json()["detail"]["code"] == \
        "no_forecast"
    theirs = client.get(url, headers=forecaster).json()
    assert theirs["event"]["submitted"] is True and theirs["event"]["my_score"] == pytest.approx((102 + 106 + 106) / 3)
    result = client.get(f"/api/league/events/{event}/my-result", headers=forecaster).json()
    assert [m["note"] for m in result["metrics"]] == ["Like for like note on revenue_growth_yoy.", None,
                                                      "Like for like note on sector_kpi."]

    recent = client.get("/api/league/recent-results").json()
    assert [r["event"]["id"] for r in recent] == [event]
    assert [m["actual"] for m in recent[0]["metrics"]] == [12.0, 14.0, 8.0]
    # S4: cached Yahoo quarters ride along (none cached in this test); never fetched here.
    assert recent[0]["provider_rows"] == []


def test_outcome_shows_crowd_median_from_five_forecasters(conn, client, setup):
    users = [setup["user"]] + [_signup(client, f"crowd{i}@example.com") for i in range(4)]
    assert _score_demo(conn, client, setup, users).json() == {"scored": 5}
    body = client.get(f"/api/league/events/{setup['event']}/outcome").json()
    assert (body["forecasters"], body["crowd_shown"]) == (5, True)
    # Revenue midpoints 12..16 -> median 14; the others are all 14 and 8.
    assert [m["crowd_median"] for m in body["metrics"]] == [14.0, 14.0, 8.0]


def test_whats_next_gives_the_opening_day_and_three_results_days(client, monkeypatch):
    """A22 (7 Dec audit)."""
    from app.config import get_settings

    monkeypatch.setenv("SEASON_OPENS", "2027-01-04")
    get_settings.cache_clear()
    try:
        out = client.get("/api/league/next").json()
        assert out["season_opens"] == "2027-01-04"
        assert len(out["results"]) <= 3
        dates = [r["results_date"] for r in out["results"]]
        assert dates == sorted(dates)
    finally:
        monkeypatch.delenv("SEASON_OPENS")
        get_settings.cache_clear()
    assert client.get("/api/league/next").json()["season_opens"] is None
