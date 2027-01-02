"""
Skyline's days of ideas (phase 33): five everyday questions a day, each about one idea from economics or business.

An answer is right or it isn't, and a right one scores by how unusual it is (our estimate, never shown as a number):
100, 85, 50 or 25. An answer that doesn't fit is never scored, and a common mistake is told why. The idea's name is the
reward: it reaches the browser only with a turn's result, never before (tests/test_skyline_lessons.py).

The content is data/skyline_lessons.json, built by scripts/skyline_lessons_build.py. Matching is services/skyline_match.py,
the same as on company days: word lists only, no AI.
"""
import json
import re
from collections import Counter
from functools import lru_cache
from pathlib import Path
from typing import Optional

from pydantic import BaseModel

from app.services import skyline_match, skyline_meaning, skyline_near, skyline_rules, skyline_things

DATA = Path(__file__).resolve().parent.parent.parent / "data" / "skyline_lessons.json"
WRONG = 9  # the tier on file for a common mistake


@lru_cache(maxsize=1)
def book() -> dict:
    return json.loads(DATA.read_text(encoding="utf-8"))


class IdeaOut(BaseModel):
    """One idea, once it has been met."""
    id: str
    family: str
    name: str
    meaning: str
    example: Optional[str] = None
    source: Optional[str] = None


def idea(key: str) -> IdeaOut:
    x = book()["ideas"][key]
    return IdeaOut(id=key, family=x["family"], name=x["name"], meaning=x["meaning"], example=x.get("example"), source=x.get("source"))


@lru_cache(maxsize=1)
def days() -> list[dict]:
    """The days of ideas in the shape every other Skyline day has, with nobody's name in them."""
    return [{"n": d["n"], "format": "ideas", "trade": "factory", "origin": "Ideas", "company": "", "start_year": 0, "scene": "",
             "turns": [t | {"year": 0, "story": None, "day": d["n"]} for t in d["turns"]], "ending": {"became": "", "sources": []}} for d in book()["days"]]


# "No friends" is not "friends". A listed way of saying it may have these words in it ("no queues"); anything else may not.
NOT = frozenset("no not never without less fewer nobody none isnt doesnt dont cant wont".split())


_letters = skyline_meaning.letters
_root = skyline_meaning.root


# "Bottle maker", "making bottles", "a man who builds boats": what is made.
MAKING = re.compile(r"\b(?:make|makes|making|build|builds|building|manufactures|manufacturing|weaves|stitches|sews) (?:\w+ )*?(\w+)$|\b(\w+) (?:maker|makers|making|manufacturer|builder)$")


# Words that don't change which thing is meant.
PLAIN = frozenset("""good nice new old big small best better great more lots lot many much extra very really own use using need needs needed buy buying cost costs price pay paying
    money expensive cheap free every day daily today year month week one two first person people guy man men woman lady someone somebody who make makes making made maker makers get getting
    give giving have having all some different special like want wants work working job thing things stuff type kind brand famous fresh hot cold warm local too enough available proper
    company business shop owner customer customers thats its it""".split())


SLIGHT = frozenset(_root(w) for w in PLAIN)


@lru_cache(maxsize=128)
def _known(day_n: int, t: int) -> frozenset[str]:
    """Every word this question's right answers are made of."""
    return frozenset(r for roots, _, tier, _ in _by_roots(day_n, t) if tier != WRONG for r in roots) | SLIGHT


def _loose(tr: dict, text: str, m: skyline_match.Match) -> bool:
    """One listed word inside a phrase with a word this question never uses ("passengers sleep"): ask, don't assume."""
    way, typed = _roots(m.said or ""), _roots(text)
    if m.corrected or len(way) != 1 or not way < typed:
        return False
    return bool(typed - way - _known(tr["day"], tr["stage"]))


def _last_word(tr: dict, text: str) -> Optional[str]:
    """In "mango lassi" the lassi is the drink: the thing named last is the thing meant."""
    raw = [w for w in _letters(text) if w not in skyline_match.FILLER]
    for n in (2, 1):
        end = _roots(" ".join(raw[-n:]))
        for roots, a, tier, _ in _by_roots(tr["day"], tr["stage"]):
            if len(raw) > n and end == roots and tier != WRONG:
                return a
    return None


def _denied(text: str, said: str) -> bool:
    """True for "no friends" when "friends" is what matched: one of the two words after a "no" is what counted."""
    raw, way = _letters(text.lower().replace("no wait", "")), _letters(said)
    if NOT & set(way):
        return False
    return any(w in NOT and {_root(x) for x in raw[i + 1 : i + 3]} & {_root(x) for x in way} for i, w in enumerate(raw))


@lru_cache(maxsize=128)
def _first_thoughts(day_n: int, t: int) -> frozenset[str]:
    """The words of this question's 25s. One of them in front of an answer doesn't make it a less usual one ("house with a pool")."""
    return frozenset(r for roots, _, tier, _ in _by_roots(day_n, t) if tier == 3 for r in roots)


def _roots(text: str) -> frozenset[str]:
    return frozenset(_root(w) for w in _letters(text) if w not in skyline_match.FILLER)


@lru_cache(maxsize=128)
def _by_roots(day_n: int, t: int) -> tuple[tuple[frozenset[str], str, int, str], ...]:
    tr = days_by_n()[day_n]["turns"][t]
    return tuple((_roots(s), a["id"], a["tier"], s) for a in tr["answers"] for s in a["say"] if _roots(s))


@lru_cache(maxsize=128)
def _by_meaning(day_n: int, t: int) -> tuple[dict[tuple[str, ...], str], dict[frozenset[str], str], dict[frozenset[str], str]]:
    """Every listed answer by what the whole of it means, after the ways this question keeps apart ("apart:" in the day file),
    which are found only as they are said. The question's own lines come before the dictionary's."""
    tr = days_by_n()[day_n]["turns"][t]
    alone, out, deeds = {}, {}, {}
    for a in (*tr["answers"], *tr["more"]):
        for s in a["say"]:
            if s in tr.get("apart", ()):
                alone[skyline_meaning.said(s)] = a["id"]
            elif skyline_meaning.meaning(s):
                out.setdefault(skyline_meaning.meaning(s), a["id"])
                # One word on its own is a deed when it says so: "dancing" is what a dancer does, "trains" isn't what trainers do.
                if s.endswith("ing"):
                    deeds.setdefault(skyline_meaning.meaning(s), a["id"])
                elif skyline_meaning.alone(s):
                    deeds.setdefault(skyline_meaning.alone(s), a["id"])
    return alone, out, deeds


def _whole(tr: dict, text: str) -> Optional[str]:
    """The answer that means the whole of what was typed, whatever its form: "cake tester" is "testing the cake"."""
    alone, held, deeds = _by_meaning(tr["day"], tr["stage"])
    if skyline_meaning.said(text) in alone:
        return alone[skyline_meaning.said(text)]
    ways = ((held, skyline_meaning.meaning(text)), (deeds, skyline_meaning.alone(text)), (held, skyline_meaning.meaning(text, person=True)))
    return next((book[m] for book, m in ways if m and m in book), None)


def _undone(m: skyline_match.Match, text: str) -> bool:
    """True when one bare word was matched and what is done to it was left out: "cake" found in "cake juggler"."""
    way = skyline_meaning.meaning(m.said or "")
    return not m.corrected and len(way) == 1 and way != skyline_meaning.meaning(text) and bool({w for w in skyline_meaning.doing(text) - way if _root(w) not in SLIGHT})


@lru_cache(maxsize=1)
def days_by_n() -> dict[int, dict]:
    return {d["n"]: d for d in days()}


def _same_roots(tr: dict, text: str) -> Optional[tuple[str, str]]:
    """"Sews the dresses" is "sewing dresses": the answer, and the way of saying it that matched. The most telling way
    wins, and a tie between a right answer and a mistake finds nothing."""
    typed = _roots(text)
    found = [(len(r), a, tier, s) for r, a, tier, s in _by_roots(tr["day"], tr["stage"]) if r <= typed and not r <= SLIGHT]
    best = [f for f in found if f[0] == max(x[0] for x in found)]
    return (best[0][1], best[0][3]) if best and len({f[2] == WRONG for f in best}) == 1 else None


@lru_cache(maxsize=128)
def _tells(day_n: int, t: int) -> dict[str, str]:
    """Words that only one right answer uses, and no mistake does: "decorate" can only be the decorations."""
    at: dict[str, set[str]] = {}
    for roots, a, tier, _ in _by_roots(day_n, t):
        for r in roots - SLIGHT if len(roots - SLIGHT) < 3 or tier == WRONG else ():
            at.setdefault(r, set()).add("" if tier == WRONG else a)
    return {r: next(iter(a)) for r, a in at.items() if len(a) == 1 and "" not in a and len(r) > 2}


def _dressed(tr: dict, text: str) -> Optional[str]:
    """"A red ferrari", "a ripe mango": a listed right answer with nothing before it but a colour, a size or the like."""
    raw = [w for w in _letters(text) if w not in skyline_match.FILLER]
    for n in range(len(raw) - 1, 0, -1):
        if not {_root(w) for w in raw[:-n]} <= DULL | SLIGHT:
            break
        found = _by_length(tr["day"], tr["stage"]).get((_roots(" ".join(raw[-n:])), n))
        if found and found[1] != WRONG and not _roots(found[2]) <= SLIGHT:
            return found[0]
    return None


def _maybe(tr: dict, text: str) -> Optional[str]:
    """"Look after our cat" when the list says "feed our cat": the one answer its words point to, to ask about."""
    if (NOT | {"nothing"}) & set(_letters(text)):
        return None
    typed, tells = _roots(text) - SLIGHT, _tells(tr["day"], tr["stage"])
    hit = {tells[r] for r in typed if r in tells}
    return next(iter(hit)) if len(hit) == 1 and 2 * sum(r in tells for r in typed) >= len(typed) else None


@lru_cache(maxsize=128)
def _allowed(day_n: int, t: int) -> dict[str, frozenset[str]]:
    """Rude words and names, less the ones this question's own answers need ("killing fish")."""
    own = {w for a in days_by_n()[day_n]["turns"][t]["answers"] for s in a["say"] for w in _letters(s)}
    own |= {w + "s" for w in own}  # (More than one gate is not Bill Gates.)
    return {k: v - own for k, v in skyline_rules.blocked().items()}


def own_words(text: str, m: skyline_match.Match) -> str:
    """The answer as the player typed it (phase 38). Only a clear spelling slip is mended, letter by letter, to the word it
    was meant to be; a real word, and any word we aren't sure of, stays as it is."""
    kept = " ".join(text.split())
    common, rest = skyline_rules.real_words()
    aim = _letters(m.corrected or m.said or "")
    ones = sorted({*aim, *(skyline_match._fold(w) for w in aim)})  # "helmit" is one helmet, whatever the list says
    out, mended = [], False
    for word in kept.split(" "):
        bare = "".join(_letters(word))
        near = None if len(bare) < 4 or skyline_match.is_real(bare, common, rest) else skyline_match.closest(bare, ones)
        mended = mended or bool(near and near != bare)
        out.append(near if near and near != bare else word)
    if mended or not m.corrected:
        return " ".join(out)
    # One word written as two, or two as one ("tooth past"): the same letters, give or take a slip.
    a, b = "".join(_letters(kept)), "".join(aim)
    lost = any(len(w) > 3 and not skyline_match.is_real(w, common, rest) for w in _letters(kept))
    return m.corrected if lost and skyline_match.distance(a, b, 2) <= 2 else kept


# "Nearly everybody would say it": a reason that is only true of the common answer itself.
COMMON = re.compile(r"\bfirst (?:big )?(?:thing|packet)\b|\bfirst jobs\b|\bmost people (?:name|say|picture|think)\b|\bnearly everybody would\b|\beverybody can name\b", re.I)


# DRAFT. An answer on no list takes its level from the listed answers nearest to it. Their reasons are facts about them, not about it.
NEW_IDEA = "It fits, and not many people would think of it."


def _made(tr: dict, tier: int, why: str, shown: str, borrowed: bool = False) -> dict:
    """`borrowed`: the reason was written for another answer. A 100 or 85 never says something that is only true of that one."""
    if borrowed and tier <= 1:
        why = NEW_IDEA
    if tier == 2 and COMMON.search(why):
        by_why = Counter()
        for a in tr["answers"]:
            if a["tier"] == 2 and not COMMON.search(a["why"]):
                by_why[a["why"]] += len(a["say"])
        why = by_why.most_common(1)[0][0] if by_why else why
    return {"id": "k001", "tier": tier, "why": why, "say": [shown]}


@lru_cache(maxsize=128)
def _kind_levels(day_n: int, t: int) -> dict[str, Counter]:
    """How this question's own right answers were judged, by what kind of thing each is and whether it is an everyday word."""
    tr = days_by_n()[day_n]["turns"][t]
    out: dict[str, Counter] = {}
    for a in tr["answers"]:
        for s in a["say"] if a["tier"] != WRONG else ():
            v = skyline_things.judge(tr["kinds"], s)
            if v and v.fits:
                out.setdefault(v.kind, Counter())[max(skyline_things.BEST, a["tier"]), skyline_things.everyday(s)] += 1
    return out


def _kind_level(tr: dict, v: skyline_things.Verdict, text: str) -> int:
    """The level most answers of the same kind were judged at by hand; a tie goes to the lower one. A rare word is not a rare
    idea ("cupcakes", "scissors"), so nothing is worth 85 only because of how it is spelled."""
    plain, votes = skyline_things.everyday(text), Counter()
    for (tier, same), n in _kind_levels(tr["day"], tr["stage"]).get(v.kind, {}).items():
        votes[tier] += n * (KIND_SAME if same == plain else 1)
    if sum(votes.values()) < KIND_LEAST:
        return max(2, v.tier)
    return max(votes, key=lambda k: (votes[k], k))


KIND_SAME, KIND_LEAST = 3, 6


def _one_up(tier: int) -> int:
    """A word that narrows a listed answer makes a first thought a certain one (25 to 50). It never makes an 85: a longer answer
    isn't a cleverer one, and when unsure the lower level is given."""
    return max(skyline_things.BEST, min(tier, 2))


def by_kind(tr: dict, text: str, m: skyline_match.Match, by_id: dict[str, dict]) -> Optional[dict]:
    """The answer judged by what kind of thing it is, for one the list doesn't hold, or holds only part of ("vanilla ice
    cream" when the list says "ice cream"). None when the kinds have nothing to add."""
    rule = tr.get("kinds")
    if rule is None or m.status == "blocked" or m.answer and by_id[m.answer]["tier"] == WRONG:
        return None
    v = skyline_things.judge(rule, text)
    if v is None or not v.fits:
        return None
    shown = " ".join(text.split())
    why = skyline_things.reason(rule, v.kind, shown)
    if m.status != "accepted":
        return _made(tr, _kind_level(tr, v, text), why, shown)
    # The list knows the category; the whole phrase is a thing of its own, so it earns one level more.
    listed = by_id[m.answer]
    if v.whole and only_part(m, text) and listed["tier"] > skyline_things.BEST:
        return _made(tr, _one_up(listed["tier"]), why, shown)
    return None


# Words that describe a thing without making it another one: nobody's answer gets better for a colour or a size.
DULL = frozenset(_root(w) for w in """red blue green yellow black white pink purple orange brown grey gray huge tiny giant long short tall wide round square soft hard heavy
    normal usual basic simple regular random several few beautiful pretty lovely ugly cute amazing awesome cool perfect important useful boring modern old-fashioned main whole full empty
    fake broken dirty bad worst lazy silly stupid weird funny crazy really super mega ultra public common popular massive enormous mini bright mum mums dad dads bunch pair piece bit loads tons most many plenty other others another same any every each
    here there where when now always sometimes maybe also only even still again more less their everybody everyone young new ripe shiny""".split())
# What a word may be and still have nothing to do with the thing it stands before ("banana roads").
CLASH = frozenset("fruit vegetable root_vegetable legume nut sweet dessert snack foodstuff food_all dish cheese meat drink soft_drink animal pet livestock pest_thing toy cosmetic toiletry".split())


@lru_cache(maxsize=128)
def _by_length(day_n: int, t: int) -> dict[tuple[frozenset[str], int], tuple[str, int, str]]:
    """Every listed answer by its bare words and how many there are."""
    ways: dict = {}
    for roots, a, tier, s in _by_roots(day_n, t):
        ways.setdefault((roots, len([w for w in _letters(s) if w not in skyline_match.FILLER])), (a, tier, s))
    return ways


def _narrowed(tr: dict, text: str) -> Optional[tuple[str, str, bool]]:
    """A listed right answer with a word that makes it another thing: "poverty benefits" are benefits, but not any benefits.
    What the thing is stands last, or before "for", "in" and the like. Returns the answer, the way of saying it that stands there,
    and whether the added word belongs (a "banana road" is asked about)."""
    raw = _letters(text)
    if not 2 <= len(raw) <= 9 or NOT & set(raw) or skyline_things.SPOILT & set(raw) or skyline_things.SENTENCE & set(raw):
        return None
    head = [w for w in _letters(skyline_things.AFTER.split(" ".join(raw))[0]) if w not in skyline_match.FILLER]
    ways = _by_length(tr["day"], tr["stage"])
    hit = next((h for n in range(min(4, len(head)), 0, -1) if (h := ways.get((_roots(" ".join(head[-n:])), n))) and not _roots(h[2]) <= SLIGHT), None)
    if not hit or hit[1] == WRONG:
        return None
    asked = _roots(tr["question"])
    added = [w for w in raw if w not in skyline_match.FILLER and w not in skyline_meaning.SMALL and _root(w) not in _roots(hit[2]) | SLIGHT | DULL | asked | _first_thoughts(tr["day"], tr["stage"])]
    common, rest = skyline_rules.real_words()
    if not added or not all(len(w) > 2 and any(skyline_match.is_real(x, common, rest) for x in (w, *skyline_things._singles(w), _root(w))) for w in added):
        return None
    known = _known(tr["day"], tr["stage"])
    odd = any(_root(w) not in known and any(k in CLASH and n < 4 for m in skyline_things.meanings(w)[:2] for k, n in m) for w in added)
    return hit[0], hit[2], not odd or bool(skyline_things.meanings(" ".join(raw)))


def lifted(tr: dict, found: dict, text: Optional[str]) -> dict:
    """The answer picked after "Did you mean": still what the player typed, so a word that narrows it counts here too."""
    near = _narrowed(tr, text) if text and found["tier"] != WRONG else None
    if not near or near[0] != found["id"] or not near[2] or found["tier"] <= skyline_things.BEST:
        return found
    return _made(tr, _one_up(found["tier"]), found["why"], picked_words(text, found["say"][0]), borrowed=True)


@lru_cache(maxsize=128)
def _listed(day_n: int, t: int) -> frozenset[tuple[str, ...]]:
    """Every listed way of saying something, right or wrong, as it is typed."""
    return frozenset(tuple(_letters(s)) for a in days_by_n()[day_n]["turns"][t]["answers"] for s in a["say"])


MORE = re.compile(r"\s(?:who|that|which|for|to|with|on|in|at|from|because|so|where|when)\s")


def _said_first(tr: dict, text: str) -> Optional[skyline_near.Near]:
    """"A Ferrari to be built", "a burglar who has to be quiet": the listed answer comes first, whole, and the rest says more about it."""
    raw = " ".join(_letters(text))
    parts = MORE.split(raw, maxsplit=1)
    if len(parts) < 2 or NOT & set(raw.split()) or not skyline_near.words(parts[0]):
        return None
    found = _whole(tr, parts[0])
    a = found and next((x for x in tr["answers"] if x["id"] == found), None)
    if not a or a["tier"] == WRONG or skyline_meaning.meaning(parts[0]) <= SLIGHT:
        return None
    return skyline_near.Near(True, max(skyline_things.BEST, a["tier"]), a["say"][0], a["id"], 1.0, 1, itself=True)


def _nearest(tr: dict, text: str, m: skyline_match.Match, by_id: dict[str, dict]) -> Optional[tuple[skyline_match.Match, dict[str, dict]]]:
    """The listed answers whose whole meaning is closest (phase 42), when the list doesn't hold these words or their exact meaning."""
    if m.status == "blocked" or m.corrected or _letters(m.said or "") == _letters(text) or tuple(_letters(text)) in _listed(tr["day"], tr["stage"]):
        return None
    if m.answer and _whole(tr, text) == m.answer:
        return None
    near = skyline_near.closest(tr, text)
    if m.status == "unsure" and (near is None or near.pieces and near.fits):
        # ("A flat in town" is a flat: a word further on never makes it worth more.)
        first = _said_first(tr, text)
        near = first if near is None or first and first.tier > near.tier else near
    if near is None or near.pieces and m.status not in ("unsure", "accepted"):
        return None
    if near.pieces:
        # Two or three words that make a 25 a certain one ("cancer hospitals") are one level up, and an odd doer at the end
        # ("cake juggler") is asked about: the steps after this know both better.
        raw = _letters(text)
        one = _narrowed(tr, text) if len(raw) <= 3 and "and" not in raw else None
        if one and one[2] and by_id[one[0]]["tier"] == 3 or m.status == "unsure" and len(raw) == 2 and skyline_meaning.single(raw[-1]) in skyline_meaning.forms()["who"] and len(m.choices) == 1:
            return None
    if not near.fits:
        return skyline_match.Match("real", answer=near.answer), by_id
    shown = " ".join(text.split())
    made = _made(tr, near.tier, by_id[near.answer]["why"], shown, borrowed=not near.itself)
    return skyline_match.Match("accepted", answer=made["id"], said=shown), by_id | {made["id"]: made}


@lru_cache(maxsize=128)
def _takes_questions(day_n: int, t: int) -> bool:
    """"Name something you'd ask a friend": the answers are questions themselves."""
    asked = [s for a in days_by_n()[day_n]["turns"][t]["answers"] for s in a["say"] if skyline_near.ASKING.match(" ".join(_letters(s)))]
    return len(asked) >= 3


def read(tr: dict, text: str) -> tuple[skyline_match.Match, dict[str, dict]]:
    """What the player meant: the question's own list, then everyday things by what they are (phase 38). What comes back is
    said in the player's own words. A mistake comes back as "real", with its answer's id when there is a reason to give."""
    m, by_id = _read(tr, text)
    if m.status in ("accepted", "unsure") and skyline_near.ASKING.match(" ".join(_letters(text)) + " ") and tuple(_letters(text)) not in _listed(tr["day"], tr["stage"]) and not _takes_questions(tr["day"], tr["stage"]):
        return skyline_match.Match("real"), by_id  # a question to us ("what is the idea") is nobody's answer
    near = _nearest(tr, text, m, by_id)
    if near:
        return near
    if m.status == "accepted" and not m.corrected and skyline_things.another(text, m.said or ""):
        m = skyline_match.Match("real")
    made = by_kind(tr, text, m, by_id)
    # The list answers only when it means the whole of what was typed (phase 41): a word that narrows it earns one level more.
    if (m.status == "accepted" or made) and not m.corrected and not (m.answer and _whole(tr, text) == m.answer) and _letters(m.said or "") != _letters(text):
        near = _narrowed(tr, text)
        if near and near[2]:
            tier = _one_up(by_id[near[0]]["tier"])
            if not made or made["tier"] >= tier:  # (as good a level, and a truer reason)
                made = _made(tr, tier, by_id[near[0]]["why"], " ".join(text.split()), borrowed=True)
        elif near:
            return skyline_match.Match("unsure", choices=[near[0]]), by_id
    if made:
        return skyline_match.Match("accepted", answer=made["id"], said=made["say"][0]), by_id | {made["id"]: made}
    if m.status == "accepted":
        m.way, m.said = m.said, own_words(text, m)
    return m, by_id


def only_part(m: skyline_match.Match, text: str) -> bool:
    """True when the list knows the category and the player said more ("Ferrari LaFerrari" when the list has "ferrari")."""
    if skyline_match.raw_joined(m.way or m.said or "") == skyline_match.raw_joined(text):
        return False
    return m.status == "accepted" and not m.corrected and _roots(m.way or m.said or "") < _roots(text)


def picked_words(text: Optional[str], choice: str) -> str:
    """What to show after "Did you mean": still the player's words, unless they can't be read."""
    if not text:
        return choice
    kept = own_words(text, skyline_match.Match("accepted", corrected=choice))
    common, rest = skyline_rules.real_words()
    known = [w for w in _letters(kept) if len(w) > 3]
    return kept if all(skyline_match.is_real(w, common, rest) for w in known) else choice


def _read(tr: dict, text: str) -> tuple[skyline_match.Match, dict[str, dict]]:
    """The question's own list, then the everyday things with facts."""
    Match = skyline_match.Match
    common, rest = skyline_rules.real_words()
    by_id = {a["id"]: a for a in (*tr["answers"], *tr["more"], *([tr["makes"]] if "makes" in tr else []))}
    m = skyline_match.grade(tr["answers"], tr["more"], None, text, common, rest, _allowed(tr["day"], tr["stage"]))
    # The whole meaning first, before any single word of it.
    whole = None if m.status == "blocked" or _letters(m.said or "") == _letters(text) else _whole(tr, text)
    if whole:
        wrong = by_id[whole]["tier"] == WRONG
        return Match("real" if wrong else "accepted", answer=whole, said=None if wrong else " ".join(text.split())), by_id
    if m.status in ("real", "unknown") or m.status == "accepted" and by_id[m.answer]["tier"] == WRONG and _roots(m.said or "") != _roots(text):
        near = _same_roots(tr, text)
        if near:
            m = Match("accepted", answer=near[0], said=near[1])
    if m.status == "accepted" and m.answer.startswith("t") and by_id[m.answer]["tier"] == WRONG and _roots(m.said or "") < _roots(text):
        end = _last_word(tr, text)
        if end:
            return Match("accepted", answer=end, said=text.strip().lower()), by_id
    if "makes" in tr and (m.status in ("real", "unknown") or m.status == "accepted" and _loose(tr, text, m)):
        made = MAKING.search(" ".join(_letters(text)))
        thing = made and (made[1] or made[2])
        if thing and thing not in tr["makes"]["but"] and thing not in PLAIN and skyline_match.is_real(thing, common, rest):
            return Match("accepted", answer=tr["makes"]["id"], said=text.strip().lower()), by_id
    dressed = _dressed(tr, text) if m.status in ("real", "unknown", "unsure") or m.status == "accepted" and _loose(tr, text, m) else None
    if dressed:
        return Match("accepted", answer=dressed, said=" ".join(text.split())), by_id
    # "A washing machine" is a thing of its own, not a slip for "a karaoke machine".
    own_thing = len(_roots(text)) > 1 and bool(skyline_things.meanings(" ".join(_letters(text))))
    if m.status == "unsure" and own_thing and not any(_roots(s) and _roots(s) < _roots(text) for c in m.choices for s in by_id[c]["say"]):
        return Match("real"), by_id
    if m.status == "unsure" and all(by_id[c]["tier"] == WRONG for c in m.choices):
        return Match("real"), by_id
    if m.status == "unsure":
        return Match("unsure", choices=[c for c in m.choices if by_id[c]["tier"] != WRONG]), by_id
    if m.status in ("real", "unknown"):
        may = None if own_thing else _maybe(tr, text)
        return (Match("unsure", choices=[may]) if may else m), by_id
    if m.status != "accepted":
        return m, by_id
    if not tr.get("lack") and _denied(text, m.said or ""):
        return Match("real"), by_id
    if by_id[m.answer]["tier"] == WRONG:
        # The reason is given only when the mistake is most of what was typed.
        mostly = len(_roots(m.said or "")) * 2 >= len(_roots(text))
        return Match("real", answer=m.answer if mostly else None), by_id
    if _loose(tr, text, m) or _undone(m, text):
        return Match("unsure", choices=[m.answer]), by_id
    return m, by_id


def right_answers(tr: dict) -> list[dict]:
    """Everything a "Did you mean" choice could stand for."""
    return [a for a in (*tr["answers"], *tr["more"], *([tr["makes"]] if "makes" in tr else [])) if a["tier"] != WRONG]


def why_not(m: skyline_match.Match, by_id: dict[str, dict]) -> Optional[str]:
    """The reason a common mistake doesn't fit, or None when nobody wrote one."""
    return by_id[m.answer]["why"] if m.answer else None


def met(plays: list[tuple[int, str]]) -> list[dict]:
    """Every idea on the days finished so far, by family in the map's order: (day, date) pairs in, ideas out."""
    by_n = days_by_n()
    seen: dict[str, str] = {}
    for n, on in plays:
        for t in by_n.get(n, {"turns": []})["turns"]:
            seen.setdefault(t["idea"], on)
    return [idea(k).model_dump() | {"date": seen[k]} for k in book()["ideas"] if k in seen]
