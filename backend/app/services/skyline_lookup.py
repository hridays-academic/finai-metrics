"""
Looking up an answer that neither the list nor the dictionary knows (phase 38): names, brands, models, places.

Wikidata is a free, open encyclopedia of facts in which everything says what it is a kind of: LaFerrari, sports car, car,
vehicle. A question names the kinds that fit it (scripts/skyline_lessons/kinds.txt); the closest one decides. How well
known the thing is comes from how often its Wikipedia article was read in the last 12 months, compared with other things
of the same kind. No AI, no key, no cost.

- OFF unless SKYLINE_LOOKUP_CONTACT is set. Wikimedia asks every program for a way to reach its owner, and refuses ones
  without it, so the contact is Hriday's to choose. Only the typed answer is sent, never anything about who typed it.
- Gentle: one request at a time, at most five a second, and none at all for as long as they ask after a "slow down".
- 1.5 seconds at most. Late, down or unsure means "We don't know that one yet", never a wrong answer, and the turn's
  clock is moved on by the time it took (skyline.py).
- Every result is remembered (skyline_lookups: question, answer text, result; never who), so it is asked about once, and
  its score stays the same all day. Two names for one thing share one result.
- Our own list always wins, and the most a looked-up answer can earn is 85.
"""
import json
import threading
import time
from dataclasses import dataclass
from datetime import date
from functools import lru_cache
from typing import Callable, Optional
from urllib.parse import quote

import psycopg
import requests

from app.config import get_settings
from app.services import skyline_things

SECONDS = 1.5
GAP = 0.2
API = "https://www.wikidata.org/w/api.php"
VIEWS = "https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/all-access/user/{title}/monthly/{first}/{last}"
# Reads a year of an English Wikipedia article: from WELL on the thing is a famous one of its kind, under RARE few people
# look it up, and under FEW there is too little to judge by.
WELL, RARE, FEW = 1_000_000, 100_000, 3_000
CUTS_FILE = skyline_things.DATA.with_name("skyline_views.json")  # the same three numbers for each kind, once measured


@dataclass(frozen=True)
class Found:
    """What a lookup says about one answer to one question."""
    status: str  # fits, no (it's something else), unknown, late
    shown: str = ""
    thing: Optional[str] = None
    kind: Optional[str] = None
    tier: Optional[int] = None
    why: Optional[str] = None
    views: Optional[int] = None


def on() -> bool:
    return bool(get_settings().skyline_lookup_contact)


def key(text: str) -> str:
    return skyline_things._plain(text)


# ---------- How good is it ----------

@lru_cache(maxsize=1)
def _cuts() -> dict:
    return json.loads(CUTS_FILE.read_text(encoding="utf-8")) if CUTS_FILE.exists() else {}


def tier_for(level: int, views: Optional[int], kind: str) -> int:
    """The kind's level in this question, moved by how well known the thing is among its own kind."""
    well, rare, few = _cuts().get(kind, (WELL, RARE, FEW))
    up = 1 if views is None or views < few else 0 if views >= well else 2 if views < rare else 1
    return max(skyline_things.BEST, level - up)


# ---------- Asking Wikidata ----------

class Late(Exception):
    pass


_one = threading.Lock()
_last = 0.0
_quiet_until = 0.0
_session: Optional[requests.Session] = None


def _get(url: str, until: float, params: Optional[dict] = None) -> dict:
    """One polite request, or Late when there is no time left for it."""
    global _last, _quiet_until, _session
    if time.monotonic() < _quiet_until or not _one.acquire(timeout=max(0.0, until - time.monotonic())):
        raise Late
    try:
        time.sleep(max(0.0, _last + GAP - time.monotonic()))
        left = until - time.monotonic()
        if left < 0.05:
            raise Late
        if _session is None:
            _session = requests.Session()
        _last = time.monotonic()
        r = _session.get(url, params=params, timeout=left, headers={
            "User-Agent": f"SkylineAnswerBot/1.0 ({get_settings().skyline_lookup_contact})", "Accept-Encoding": "gzip"})
        if r.status_code == 404:
            return {}
        if r.status_code in (403, 429) or r.status_code >= 500:
            wait = r.headers.get("Retry-After", "")
            _quiet_until = time.monotonic() + (int(wait) if wait.isdigit() else 60)
            raise Late
        r.raise_for_status()
        return r.json()
    except (requests.RequestException, ValueError) as e:
        raise Late from e
    finally:
        _one.release()


CLASSES_FILE = skyline_things.DATA.with_name("skyline_classes.json")
IS_A, KIND_OF, PERSON = "P31", "P279", "Q5"


@lru_cache(maxsize=1)
def _told() -> dict:
    """Each kind's Wikidata classes, and which kinds are wider than which, worked out once (scripts/skyline_classes_build.py): walking up their tree live is slow."""
    told = json.loads(CLASSES_FILE.read_text(encoding="utf-8")) if CLASSES_FILE.exists() else {}
    wider = told.pop("_wider", {})
    return {"wider": wider, "classes": {kind: f" {ids} " for kind, ids in told.items()}}


@lru_cache(maxsize=4096)
def _kinds_of(q: str) -> tuple[str, ...]:
    """The kinds one class belongs to. (Searched as text, a few milliseconds: unpacked, 350,000 of them would fill the memory.)"""
    return tuple(kind for kind, ids in _told()["classes"].items() if f" {q[1:]} " in ids)


@dataclass
class Thing:
    id: str
    name: str
    kinds: set[str]
    title: Optional[str]
    human: bool
    known: int = 0  # how many languages' Wikipedias have an article on it


def _called(name: str, typed: str) -> bool:
    """Only a thing really called this counts: a search also finds longer names that start the same way."""
    n, typed = key(name).replace("-", " "), typed.replace("-", " ")
    return bool(n) and (n == typed or n.replace(" ", "") == typed.replace(" ", "") or typed.endswith(" " + n) or n.endswith(" " + typed) and len(typed) > 3)


def _points_to(claims: dict, prop: str) -> list[str]:
    said = [c.get("mainsnak", {}).get("datavalue", {}).get("value", {}) for c in claims.get(prop, []) if c.get("rank") != "deprecated"]
    return [v["id"] for v in said if isinstance(v, dict) and "id" in v]


def search(text: str, until: float) -> list[Thing]:
    """Things called this, best known first, with the kinds each belongs to: two small requests."""
    found = _get(API, until, {"action": "wbsearchentities", "search": text, "language": "en", "uselang": "en", "limit": "10", "format": "json"}).get("search", [])
    named = {f["id"]: f.get("match", {}).get("text") or f.get("label", "") for f in found}
    ids = [q for q, name in named.items() if _called(name, key(text)) or _called(next((f.get("label", "") for f in found if f["id"] == q), ""), key(text))][:6]
    if not ids:
        return []
    got = _get(API, until, {"action": "wbgetentities", "ids": "|".join(ids), "props": "labels|claims|sitelinks", "languages": "en", "format": "json"}).get("entities", {})
    out = []
    for q in ids:
        e = got.get(q, {})
        links, claims = e.get("sitelinks", {}), e.get("claims", {})
        is_a = _points_to(claims, IS_A)
        label = e.get("labels", {}).get("en", {}).get("value") or named[q]
        out.append(Thing(q, label if _called(label, key(text)) else named[q], {k for c in [q, *is_a, *_points_to(claims, KIND_OF)] for k in _kinds_of(c)},
                         links.get("enwiki", {}).get("title"), PERSON in is_a, sum(1 for w in links if w.endswith("wiki"))))
    return sorted(out, key=lambda t: -t.known)  # (equal ones keep Wikidata's own order)


def views(title: str, until: float, today: Optional[date] = None) -> Optional[int]:
    """How often the English Wikipedia article was read by people in the last 12 whole months."""
    d = today or date.today()
    last = date(d.year, d.month, 1)
    first = date(last.year - 1, last.month, 1)
    end = date(last.year - (last.month == 1), 12 if last.month == 1 else last.month - 1, 28)
    got = _get(VIEWS.format(title=quote(title.replace(" ", "_"), safe=""), first=first.strftime("%Y%m01"), last=end.strftime("%Y%m%d")), until)
    return sum(x["views"] for x in got.get("items", [])) or None


@lru_cache(maxsize=1)
def _above() -> dict[str, frozenset[str]]:
    """For each kind, the wider kinds it is inside ("sports car" is inside "car" and "vehicle")."""
    out = {}
    for name, k in skyline_things.kinds().items():
        told = {x for word in (k["one"], k["many"]) for w in (word.split(" ", 1)[-1], word) for m in skyline_things.meanings(w)[:1]
                for x, n in m if n and any(y == name for y, _ in m)}
        out[name] = frozenset((told | set(_told()["wider"].get(name, []))) - {name})
    return out


def _closest(rule: dict, kinds: set[str]) -> Optional[str]:
    """The narrowest kind this question names. "Never" wins a tie."""
    named = {k for k in kinds if k in rule["fits"] or k in rule["never"]}
    narrow = [k for k in named if not any(k in _above()[o] for o in named - {k})]
    return min(narrow, key=lambda k: (k in rule["fits"], k)) if narrow else None


def ask(tr: dict, text: str, seconds: float = SECONDS) -> Found:
    """One live lookup for one answer to one question. Never raises."""
    rule, until = tr.get("kinds"), time.monotonic() + seconds
    if rule is None:
        return Found("unknown")
    typed = key(text)
    try:
        things = search(text, until)
        # What most people mean by a name decides. Another meaning counts only when it is nearly as well known.
        meant = [t for t in things if t.known * 3 >= things[0].known]
        fits = [(t, k) for t in meant if not t.human and (k := _closest(rule, t.kinds)) and k in rule["fits"]]
        if not fits:
            # (Something else only when it is surely that: Wikidata's own labels are too loose to refuse an answer by silence.)
            return Found("no" if any(t.human or _closest(rule, t.kinds) for t in meant) else "unknown")
        thing, kind = fits[0]  # several meanings: the first that fits the question
    except Late:
        return Found("late")
    seen = None
    if thing.title:
        try:
            seen = views(thing.title, until)
        except Late:
            pass  # no count in time: judged as having too few
    # The name's own capital letters, when it is the same name.
    shown = thing.name if key(thing.name) == typed else " ".join(text.split())
    proper = thing.name[:1].isupper()
    return Found("fits", shown, thing.id, kind, tier_for(rule["fits"][kind], seen, kind),
                 skyline_things.reason(rule, kind, shown, name=proper), seen)


# ---------- Remembering ----------

def remembered(conn: Optional[psycopg.Connection], n: int, t: int, text: str) -> Optional[Found]:
    if conn is None:
        return None
    r = conn.execute("SELECT * FROM skyline_lookups WHERE day_n = %s AND turn = %s AND typed = %s", (n, t, key(text))).fetchone()
    return Found(r["status"], r["shown"], r["thing"], r["kind"], r["tier"], r["why"], r["views"]) if r else None


def remember(conn: psycopg.Connection, n: int, t: int, text: str, f: Found) -> Found:
    """Kept once and never changed. A second name for a thing already looked up here takes that thing's score."""
    if f.thing:
        r = conn.execute("SELECT tier FROM skyline_lookups WHERE day_n = %s AND turn = %s AND thing = %s ORDER BY at LIMIT 1", (n, t, f.thing)).fetchone()
        if r:
            f = Found(f.status, f.shown, f.thing, f.kind, r["tier"], f.why, f.views)
    conn.execute("""INSERT INTO skyline_lookups (day_n, turn, typed, status, shown, thing, kind, tier, why, views)
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s) ON CONFLICT (day_n, turn, typed) DO NOTHING""",
                 (n, t, key(text), f.status, f.shown, f.thing, f.kind, f.tier, f.why, f.views))
    return remembered(conn, n, t, text) or f


# ---------- A smarter grader, one day (OFF; docs/claude/skyline-smart-grader.md) ----------

# Takes the question and the answer, nothing else, and says what a lookup would say. There is no such grader: nothing is
# connected, no key exists and nothing is ever called. It needs Hriday to approve an exact amount a month first.
Grader = Callable[[str, str], Found]
GRADER: Optional[Grader] = None


def smarter(tr: dict, text: str) -> Optional[Found]:
    if not get_settings().skyline_smart_grader or GRADER is None:
        return None
    f = GRADER(tr["question"], text)
    return f if f.tier is None or f.tier >= skyline_things.BEST else Found("unknown")


# ---------- The whole step ----------

def find(conn: Optional[psycopg.Connection], n: int, t: int, tr: dict, text: str, live: bool) -> tuple[Optional[Found], float]:
    """What is known about an answer, and how many seconds a live lookup took. "live" is False when a day is added up at
    the end: then only what was found during play counts."""
    known = remembered(conn, n, t, text)
    if known or not live or conn is None or len(key(text)) < 2:
        return known, 0.0
    began, f = time.monotonic(), None
    if on():
        f = ask(tr, text)
    if f is None or f.status in ("unknown", "late"):
        f = smarter(tr, text) or f
    took = time.monotonic() - began if f else 0.0
    if f is None or f.status == "late":
        return None, took
    return remember(conn, n, t, text, f), took
