"""
What kind of thing an answer is (phase 38). Nobody can list every answer, but everyday things belong to kinds: gazpacho is
a soup, a soup is a dish. A question names the kinds that fit it and the kinds that never do; the closest one decides.

This step uses no internet and no AI: data/skyline_things.json is built from WordNet, a free dictionary
(scripts/skyline_things_build.py). services/skyline_lookup.py does the same for names, such as LaFerrari.

An answer accepted this way is shown in the player's own words. Its level is its kind's level in this question, or one
level better when it isn't an everyday word. It can never earn 100: that comes only from a hand-written list.
"""
import json
import re
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Optional

from app.services import skyline_match, skyline_rules

DATA = Path(__file__).resolve().parent.parent.parent / "data" / "skyline_things.json"
BEST = 1  # 85: the most a looked-up answer can earn
# The words in front of these say what it is; the ones after them only say more ("villa in Tuscany").
AFTER = re.compile(r"\s(?:in|on|at|of|for|from|with|to|by|near|and|or)\s")
# A whole sentence is an idea, not a thing.
SENTENCE = frozenset("that which who when where so because if is are was were".split())
# Real words that are never what somebody means by an answer.
EMPTY = skyline_match.SHRUG | frozenset("""zero one two three four five six seven eight nine ten red blue green yellow black white pink purple brown grey gray orange
    thing things stuff something anything everything everyone people person man woman place time day it this that""".split()) - {"orange"}
NOT = frozenset("no not without never dont cant wont isnt nothing none".split())

# Somebody who types "mouldy cheese" doesn't mean cheese.
SPOILT = frozenset("""old mouldy moldy rotten broken used dead empty stale burnt dirty live fake torn second hand charity cheap plastic paper toy
    pretend stolen poor patched hired borrowed quality wrong bad leftover wet expired smelly""".split())


@lru_cache(maxsize=1)
def book() -> dict:
    return json.loads(DATA.read_text(encoding="utf-8"))


def kinds() -> dict:
    return book()["kinds"]


def _plain(text: str) -> str:
    return " ".join("".join(c if c.isalnum() or c in "'-" else " " for c in text.lower()).split())


def _singles(word: str) -> list[str]:
    out = [word]
    if word.endswith("ies") and len(word) > 4:
        out.append(word[:-3] + "y")
    if word.endswith("ves"):
        out += [word[:-3] + "f", word[:-3] + "fe"]
    if word.endswith("es"):
        out.append(word[:-2])
    if word.endswith("s") and not word.endswith("ss"):
        out.append(word[:-1])
    return out


@lru_cache(maxsize=4096)
def meanings(phrase: str) -> tuple[tuple[tuple[str, int], ...], ...]:
    """The kinds a word belongs to, for each of its common meanings: (kind, steps away), closest first."""
    names = list(kinds())
    for way in dict.fromkeys(s for w in (phrase, phrase.replace("-", " "), phrase.replace("'", "")) for s in _singles(w)):
        found = book()["words"].get(way)
        if found is not None:
            return tuple(tuple(sorted(((names[int(k)], int(n)) for k, n in (x.split(".") for x in told.split(",") if x)), key=lambda x: x[1]))
                         for told in found.split("|"))
    return ()


@dataclass(frozen=True)
class Verdict:
    fits: bool
    kind: str
    tier: int = 9
    steps: int = 0
    whole: bool = True  # the whole answer is one known thing, not only its last word


def closest(rule: dict, told: tuple[tuple[str, int], ...]) -> Optional[Verdict]:
    """The nearest kind this question names. When a kind that fits and one that never does are equally near, it doesn't fit."""
    fits, never = rule["fits"], set(rule["never"])
    named = sorted(((n, k in fits, k) for k, n in told if k in fits or k in never))
    if not named:
        return None
    steps, ok, kind = named[0]
    return Verdict(ok, kind, fits[kind] if ok else 9, steps)


def _judge(rule: dict, phrase: str) -> Optional[Verdict]:
    """Several meanings: the one that fits the question, unless one that never does is plainer (closer to its kind)."""
    said = [v for v in (closest(rule, m) for m in meanings(phrase)) if v]
    return min(said, key=lambda v: (v.steps, v.fits)) if said else None


def _somebody(words: list[str]) -> bool:
    """ "Growing rice" and "a farmer growing wheat" are about doing something, not about rice."""
    return any(w.endswith("ing") and len(w) > 5 or any(k in ("job", "person") and n < 6 for m in meanings(w)[:1] for k, n in m) for w in words)


def judge(rule: dict, text: str) -> Optional[Verdict]:
    """What a question's kinds say about an answer, or None when the dictionary doesn't know it."""
    phrase = _plain(text)
    words = phrase.split()
    if not words or phrase in EMPTY or SENTENCE & set(words) or NOT & {w.replace("'", "") for w in words}:
        return None
    for lead in ("a ", "an ", "the ", "some ", "my own ", "my ", "your ", "their "):
        if phrase.startswith(lead) and len(phrase) > len(lead):
            phrase = phrase[len(lead):]
            break
    whole = _judge(rule, phrase)
    if whole or meanings(phrase):
        return whole
    head = AFTER.split(phrase)[0]
    words = head.split()
    common, rest = skyline_rules.real_words()
    for i in range(len(words)):
        part = " ".join(words[i:])
        if part == phrase or SPOILT & set(words[:i]) or _somebody(words[:i]) or not all(skyline_match.is_real(w, common, rest) for w in words[:i]):
            continue
        v = _judge(rule, part)
        if v:
            return Verdict(v.fits, v.kind, v.tier, v.steps, whole=False)
    return None


def everyday(text: str) -> bool:
    """True when every word is one most people use every day."""
    common, _ = skyline_rules.real_words()
    return all(any(s in common for s in _singles(w)) for w in re.split(r"[ -]", _plain(text)) if w)


def another(text: str, said: str) -> bool:
    """True when what was typed is a thing of its own and only its first part was matched: "toilet paper" isn't a toilet."""
    words, way = _plain(text).split(), set(_plain(said).split())
    if skyline_match.raw_joined(text) == skyline_match.raw_joined(said):
        return False
    return len(words) > 1 and bool(meanings(" ".join(words))) and not {x for w in words[-1:] for x in _singles(w)} & {x for w in way for x in _singles(w)}


def level(v: Verdict, text: str) -> int:
    """The kind's level, or one better for a whole thing that isn't an everyday word."""
    return v.tier if not v.whole or everyday(text) else max(BEST, v.tier - 1)


def cap(s: str) -> str:
    return s[:1].upper() + s[1:]


def reason(rule: dict, kind: str, shown: str, name: bool = False) -> str:
    """One line about the thing that was typed: "Durian is a fruit, and hot countries grow plenty of that." """
    k = kinds()[kind]
    last = _plain(shown).split()[-1] if _plain(shown) else ""
    nouns = {*_plain(k["one"]).split(), *_plain(k["many"]).split()}
    if last in nouns or any(s in nouns for s in _singles(last)):
        return cap(rule["why"])
    many = last.endswith("s") and not last.endswith("ss") and last not in skyline_match.KEEP_S and any(meanings(s) for s in _singles(last)[1:]) and not name
    if many:
        return f"{cap(shown)} are {k['many']}, and {rule['why']}"
    first = "" if name or not k.get("count") or shown.split()[0].lower() in ("a", "an", "the", "my", "some") or shown[:1].isupper() else ("An " if shown[:1].lower() in "aeiou" else "A ")
    return f"{first + shown if first else cap(shown)} is {k['one']}, and {rule['why']}"
