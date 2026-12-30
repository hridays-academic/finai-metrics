"""Phase 36: a new place every day. Only the scenery changes: which place a day has, who may change it, what is remembered."""
from collections import Counter

import pytest

from app.services import skyline_lessons as lessons, skyline_places as places
from tests.test_practice import ADMIN, _signup, admin_env  # noqa: F401 -- fixtures
from tests.test_skyline_lessons import on  # noqa: F401 -- fixture


@pytest.fixture(autouse=True)
def four_made(monkeypatch):
    monkeypatch.setattr(places, "MADE", ("village", "harbour", "snow", "desert"))


def test_no_place_comes_back_within_fifteen_days_and_no_two_alike_follow():
    run = [places.planned(n) for n in range(1, 61)]
    assert Counter(places.PLAN) == Counter(places.PLACES.keys()) and len(places.PLAN) == 15
    assert all(len(set(run[i:i + 15])) == 15 for i in range(45))
    kin = [places.PLACES[p][1] for p in run]
    assert not [i for i in range(59) if kin[i] == kin[i + 1]]
    assert run[14] == "moon"  # the last day of each round


def test_the_first_places_come_on_their_days():
    assert [places.planned(n) for n in range(1, 7)] == ["snow", "canals", "jungle", "blossom", "skies", "harbour"]
    assert places.planned(16) == "snow"  # and it starts again


def test_one_of_the_first_four_stands_in_for_a_place_not_made_yet_under_its_own_name():
    assert places.out("moon").model_dump() == {"id": "village", "name": "the green village"}
    shown = [places.out(places.planned(n), n).id for n in range(1, 16)]
    assert not [i for i in range(14) if shown[i] == shown[i + 1]]
    assert places.out("harbour").id == "harbour"


def test_a_day_says_its_place_and_an_admin_can_change_it(client, on, conn, admin_env):  # noqa: F811
    assert client.get("/api/skyline/days/1").json()["place"] == {"id": "snow", "name": "the snowy mountain town"}
    admin = _signup(client, ADMIN)
    change = lambda n, place, who=admin: client.put(f"/api/admin/skyline/{n}/place", json={"place": place}, headers=who).status_code
    assert change(1, "desert") == 204
    assert client.get("/api/skyline/days/1").json()["place"]["id"] == "desert"
    row = next(d for d in client.get("/api/admin/skyline", headers=admin).json()["days"] if d["n"] == 1)
    assert row["place"] == "desert" and row["place_changed"]
    assert change(1, "moon") == 422 and change(1, "nowhere") == 422 and change(999, "desert") == 404
    assert change(1, None) == 204
    assert client.get("/api/skyline/days/1").json()["place"]["id"] == "snow"
    student = _signup(client, "notadmin@example.com")
    assert change(1, "desert", student) == 403 and change(1, "desert", {}) == 401


def test_the_place_never_changes_a_question_or_a_score(client, on, conn, admin_env):  # noqa: F811
    was = client.get("/api/skyline/days/1").json()
    client.put("/api/admin/skyline/1/place", json={"place": "desert"}, headers=_signup(client, ADMIN))
    now = client.get("/api/skyline/days/1").json()
    assert was.pop("place") != now.pop("place") and was == now


def test_places_played_in_only_grow_and_need_an_account(client, on, conn):  # noqa: F811
    assert client.get("/api/skyline/places").status_code == 401
    got = places.visited(conn, [(6, "2026-12-01"), (1, "2026-12-02"), (21, "2026-12-21"), (8, "2026-12-22")])
    assert [(p.id, p.date) for p in got] == [("harbour", "2026-12-01"), ("snow", "2026-12-02"), ("village", "2026-12-22")]
    me = _signup(client, "places@example.com")
    assert client.get("/api/skyline/places", headers=me).json() == []


def test_the_pickers_list_is_for_previews_only(client, on, monkeypatch):  # noqa: F811
    from app.services import skyline
    assert [p["id"] for p in client.get("/api/skyline/preview-places").json()] == list(places.MADE)
    monkeypatch.setattr(skyline, "preview_allowed", lambda *a, **k: False)
    assert client.get("/api/skyline/preview-places").status_code == 404
