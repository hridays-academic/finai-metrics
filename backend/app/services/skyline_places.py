"""
Where each Skyline day happens (phase 36). A day of ideas is played in one of twenty invented places; only the scenery
changes, never a rule, a question or a score, and everybody gets the same one.

PLAN is the order: a place whose life suits the day's questions, none twice within twenty days, and never two alike in a
row (KIN; tests/test_skyline_places.py). All twenty are made (phase 41); one left out of MADE is stood in for by one of the first
four, under that one's own name. An admin may give a day another place: kept in site_switches, one row for each changed day,
so nothing new is needed in the database.
"""
from typing import Optional

import psycopg
from pydantic import BaseModel

from app.services import audit
from app.services.league_service import LeagueError

# id: (name as it reads after "Today: ", what it is like, for KIN). DRAFT names.
PLACES: dict[str, tuple[str, str]] = {
    "village": ("the green village", "green"),
    "harbour": ("the fishing harbour", "sea"),
    "snow": ("the snowy mountain town", "mountain"),
    "desert": ("the desert market town", "dry"),
    "island": ("the tropical island", "sea"),
    "moon": ("the moon base", "moon"),
    "blossom": ("the blossom town", "blossom"),
    "canals": ("the canal city", "town"),
    "domes": ("the underwater dome city", "under"),
    "canyon": ("the red canyon", "dry"),
    "fjord": ("the northern fjord", "mountain"),
    "skies": ("the sky islands", "sky"),
    "jungle": ("the jungle treehouse town", "jungle"),
    "cliffs": ("the white cliff town", "sea"),
    "rice": ("the monsoon rice valley", "green"),
    "crystal": ("the crystal cave town", "cave"),
    "savannah": ("the savannah town", "dry"),
    "autumn": ("the autumn hills", "hills"),
    "bay": ("the hill city by the bay", "hills"),
    "backwaters": ("the backwaters", "green"),
}
MADE = ("village", "harbour", "snow", "desert", "island", "moon", "blossom", "canals", "domes", "canyon", "fjord", "skies",
        "jungle", "cliffs", "rice", "crystal", "savannah", "autumn", "bay", "backwaters")
HOME = "village"
# If a place is taken out again (not in MADE), these stand in for it by turns (so no two days in a row look alike).
STAND_IN = ("village", "desert", "harbour", "snow")
# Day by day, a place that suits the questions: 2 asks what goes with a bike, 3 what grows in hot countries, 4 what is free in a town, 6 about jobs that take
# from nature, 7 what a house is built of, 8 what makes a street nicer, 9 about having too little.
PLAN = ("snow", "canals", "island", "blossom", "skies", "harbour", "canyon", "village", "desert", "fjord",
        "rice", "bay", "jungle", "cliffs", "autumn", "domes", "savannah", "crystal", "backwaters", "moon")
KEY = "skyline_place_"


class PlaceOut(BaseModel):
    id: str
    name: str


def planned(n: int) -> str:
    return PLAN[(n - 1) % len(PLAN)]


def changed(conn: psycopg.Connection) -> dict[int, str]:
    """The days an admin gave another place."""
    rows = conn.execute("SELECT key, value FROM site_switches WHERE key LIKE %s", (KEY.replace("_", r"\_") + "%",)).fetchall()
    return {int(r["key"][len(KEY):]): r["value"] for r in rows if r["value"] in PLACES}


def wanted(conn: psycopg.Connection, n: int) -> str:
    return changed(conn).get(n) or planned(n)


def out(place: str, n: int = 0) -> PlaceOut:
    """The place day n is really played in: one of the first four until its own is made."""
    at = place if place in MADE else STAND_IN[n % len(STAND_IN)]
    return PlaceOut(id=at, name=PLACES[at][0])


def of_day(conn: psycopg.Connection, n: int) -> PlaceOut:
    return out(wanted(conn, n), n)


def choices() -> list[PlaceOut]:
    return [PlaceOut(id=k, name=PLACES[k][0]) for k in MADE]


def choose(conn: psycopg.Connection, admin: dict, n: int, place: Optional[str]) -> None:
    """Give a day another place, or (None) the planned one again."""
    if place is not None and place not in MADE:
        raise LeagueError(422, "unknown_place", "That place isn't made yet.")
    if place is None or place == planned(n):
        conn.execute("DELETE FROM site_switches WHERE key = %s", (f"{KEY}{n}",))
    else:
        conn.execute("""INSERT INTO site_switches (key, value) VALUES (%s, %s)
                        ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()""", (f"{KEY}{n}", place))
    audit.write(conn, admin["id"], "update", "skyline_place", n, {"place": place or planned(n)})


class Visited(PlaceOut):
    date: str  # the first day played there


def visited(conn: psycopg.Connection, days: list[tuple[int, str]]) -> list[Visited]:
    """Every place these finished days were played in, once each, in the order they were met."""
    mine, seen = changed(conn), {}
    for n, day in days:
        p = out(mine.get(n) or planned(n), n)
        seen.setdefault(p.id, Visited(id=p.id, name=p.name, date=day))
    return list(seen.values())
