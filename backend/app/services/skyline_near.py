"""
The closest whole answers (phase 42). When a question's list doesn't hold an answer, this finds the listed answers whose whole meaning
is nearest and takes the level from them: "the people who guard the border" is nearest to "border guards" and "customs officers".

One shared word is never enough: at least two words that matter must be shared, or mean nearly the same (data/skyline_near.json, from
WordNet). A word that turns up in many questions counts for little, a rare one for a lot. No AI and no internet.
"""
import json
import math
import re
from collections import Counter
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Optional

from app.services import skyline_match, skyline_meaning

DATA = Path(__file__).resolve().parent.parent.parent / "data" / "skyline_near.json"
WRONG = 9
NEAR = 0.6  # below this the nearest answer is too far away to say anything
PATCH = 0.7  # how much of what was said must be this question's own words
ASKING = re.compile(r"(?:what|how|why|who|where|when) (?:is|are|am|was|were|do|does|did|can|should) ")  # a question is nobody's answer
NOT = frozenset("no not never without dont cant wont isnt doesnt didnt nobody none nothing".split())
# Words that hold a sentence together or say how much: they carry no meaning here.
EMPTY = frozenset("""in on at up down out off over under with from into about after before while during between without within through like as than too also only even more most less least all any every each
    this that these those here there now ever never no not dont cant wont isnt doesnt didnt one two three thing things stuff something someone somebody anyone people person man woman guy lady kid
    lot lots load loads bit really so such own other another good nice new old big small little great best better make made making get got getting go going come take put keep have use used using
    be being buy buying sell selling want need give giving look because when where how what who which whose""".split())


@lru_cache(maxsize=1)
def table() -> dict[str, tuple[frozenset[int], frozenset[int]]]:
    return {w: (frozenset(a), frozenset(b)) for w, (a, b) in json.loads(DATA.read_text(encoding="utf-8"))["words"].items()}


def alike(a: str, b: str) -> float:
    """How nearly two bare words mean the same: 1 the same word, less for the same meaning or the same kind of thing, or 0."""
    if a == b or skyline_meaning.root(a) == skyline_meaning.root(b):
        return 1.0
    x, y = table().get(a), table().get(b)
    if not x or not y:
        return 0.0
    if x[0] & y[0]:
        return 0.85
    if x[0] & y[1] or y[0] & x[1]:
        return 0.7
    both = x[1] & y[1]
    return 0.7 if any(k < 0 for k in both) else 0.5 if both else 0.0  # (to chat and to talk are closer than a dog and a wolf)


# "Bottles of milk" are milk.
HOLDS = re.compile(r"\b(?:bottles?|cups?|mugs?|glass(?:es)?|cans?|tins?|jars?|bags?|box(?:es)?|cartons?|packets?|packs?|plates?|bowls?|trays?|bars?|slices?|pieces?|pairs?|piles?|kilos?|litres?|sacks?|tubs?|buckets?|bunch(?:es)?|sort|kind|type) of (?=\w)")


@lru_cache(maxsize=50000)
def words(text: str) -> tuple[str, ...]:
    """The bare words of an answer that carry its meaning."""
    text = HOLDS.sub("", " ".join(skyline_meaning.letters(text)))
    raw = [w for w in text.split() if w not in EMPTY and w not in skyline_meaning.SMALL and w not in skyline_match.FILLER]
    held = skyline_meaning.meaning(" ".join(raw)) if raw else frozenset()
    return tuple(sorted(w for w in held if w not in EMPTY and len(w) > 1))


@dataclass(frozen=True)
class Near:
    fits: bool
    tier: int
    like: str        # the nearest listed way of saying it
    answer: str      # its id
    score: float     # 0 to 1
    shared: int      # how many of the typed words are in it
    pieces: bool = False  # put together from several answers: enough to settle a doubt, not to overrule a "no"
    itself: bool = False  # the listed answer is what was typed, with more said about it: its reason is true here too


class Book:
    """One question's answers, ready to be compared."""

    def __init__(self, tr: dict, rare: Counter, total: int):
        self.asked = frozenset(words(tr["question"]))
        self.rare, self.total = rare, total
        self.ways = [(words(s), a["id"], a["tier"], s, bool(NOT & set(skyline_meaning.letters(s))), len(words(s)) == 1) for a in tr["answers"] for s in a["say"]]
        self.ways = [w for w in self.ways if w[0]]
        self.heavy = [sum(self.weight(v) for v in w[0]) for w in self.ways]
        self.at: dict[str, list[int]] = {}  # which ways each word is in
        for i, w in enumerate(self.ways):
            for v in w[0]:
                self.at.setdefault(v, []).append(i)
        self.kin: dict[str, list[tuple[str, float]]] = {}

    def related(self, w: str) -> list[tuple[str, float]]:
        """This question's words that mean the same as this one, or nearly."""
        if w not in self.kin:
            self.kin[w] = [(v, a) for v in self.at if (a := alike(w, v))]
        return self.kin[w]

    def weight(self, w: str) -> float:
        return (0.35 if w in self.asked else 1.0) * math.log(1 + self.total / (1 + self.rare[w])) / math.log(1 + self.total)

    def closest(self, text: str) -> Optional[Near]:
        typed = words(text)
        if not typed or len(skyline_meaning.said(text)) < 2 or ASKING.match(" ".join(skyline_meaning.letters(text))):
            return None
        weight = {w: self.weight(w) for w in typed}
        whole = sum(weight.values())
        refused = bool(NOT & set(skyline_meaning.letters(text)))
        near: dict[int, dict[str, float]] = {}      # way: each typed word's best match in it
        inside: dict[int, dict[str, float]] = {}    # way: each of its own words' best match
        for t in typed:
            for v, how in self.related(t):
                for i in self.at[v]:
                    x, y = near.setdefault(i, {}), inside.setdefault(i, {})
                    x[t], y[v] = max(x.get(t, 0), how), max(y.get(v, 0), how)
        found = []
        for i, hits in near.items():
            way, a, tier, s, lacks, bare = self.ways[i]
            shared = sum(h >= 0.7 for h in hits.values())
            # Two words at least; or one, when it is all that was said and all that is listed ("loads of cheese").
            if shared < 2 and not (len(typed) == 1 and bare and max(hits.values()) == 1) or refused != lacks and tier != WRONG:
                continue
            of_typed = sum(h * weight[t] for t, h in hits.items()) / whole
            of_way = sum(h * self.weight(v) for v, h in inside[i].items()) / self.heavy[i]
            found.append((2 * of_typed * of_way / (of_typed + of_way), tier, s, a, shared))
        best = max(found, key=lambda f: (f[0], -f[1]), default=(0,))
        if best[0] < NEAR:
            return None if refused else self.patchwork(typed, weight)
        wrong = max((f[0] for f in found if f[1] == WRONG), default=0)
        right = [f for f in found if f[1] != WRONG]
        top = max(right, key=lambda f: (f[0], f[1]), default=None)
        if top is None or wrong >= top[0]:
            return Near(False, WRONG, best[2], best[3], best[0], best[4])
        # The nearest answers vote on the level; the nearer, the more it counts, and a tie goes to the lower level.
        votes: Counter = Counter()
        for score, tier, _, _, _ in right:
            if score >= 0.8 * top[0]:
                votes[tier] += score ** 6
        tier = max(votes, key=lambda t: (round(votes[t], 6), t))
        # (The reason shown is the nearest answer's of that same level: a 25 never gives a 100's reason.)
        own = max((f for f in right if f[1] == max(1, tier)), key=lambda f: f[0], default=top)
        return Near(True, max(1, tier), own[2], own[3], top[0], top[4])


    def patchwork(self, typed: tuple[str, ...], weight: dict[str, float]) -> Optional[Near]:
        """No single answer holds all of it, but nearly every word that matters is one of this question's own: "school dinners for
        poor children". The answers those words come from vote on the level."""
        if len(typed) < 2:
            return None
        known, votes, best = 0.0, Counter(), {}
        for t in typed:
            at = [(how, i) for v, how in self.related(t) if how >= 0.85 for i in self.at[v]]
            good = [(how, i) for how, i in at if self.ways[i][2] != WRONG]
            if len(good) * 3 < len(at) * 2 or not good:
                continue  # as much at home among the mistakes
            known += 1
            weight_known = weight[t]
            for how, i in good:
                share = how * self.weight(t) / self.heavy[i]
                level = self.ways[i][2]
                votes[level] += weight_known * share ** 2
                if level not in best or weight_known * share > best[level][0]:
                    best[level] = (weight_known * share, i)
        told = sum(weight[t] for t in typed if any(how >= 0.85 for _, how in self.related(t)))
        if known < 2 or known < len(typed) - 1 or told < PATCH * sum(weight.values()):
            return None
        tier = max(votes, key=lambda t: (round(votes[t], 6), t))
        way = self.ways[best.get(max(1, tier), best[tier])[1]]
        return Near(True, max(1, tier), way[3], way[1], told / sum(weight.values()), int(known), pieces=True)


@lru_cache(maxsize=256)
def shelf(day_n: int, stage: int) -> Book:
    from app.services import skyline_lessons
    held = skyline_lessons.book()
    return Book(skyline_lessons.days_by_n()[day_n]["turns"][stage], Counter(held["rare"]), held["rare_of"])


def warm(day_n: int, stage: int) -> None:
    """Gets a question's answers ready while it is being read, so the first try is marked as fast as the rest."""
    table()
    shelf(day_n, stage)


def closest(tr: dict, text: str) -> Optional[Near]:
    return shelf(tr["day"], tr["stage"]).closest(text)
