"""
Matching a typed Skyline answer against a turn's list (phase 25). No AI.

1. Normalise: lower case, punctuation to spaces, filler words dropped,
   plurals folded, word order ignored.
2. Exact: first the letters as typed ("at home" is not "homes"), then the
   words without filler (or with the spaces taken out, for "freesamples").
3. Contained: every word of one way of saying it appears in what was typed
   ("sell at the weekly haat" -> haat). The longest such way wins; a tie
   between two different answers is a question, never a guess. When more than
   two tie, the two that score least are offered, so typing a list of guesses
   gains nothing.
4. Close: a bounded edit distance on the joined letters, scaled to length.
   One clear winner is accepted and shown corrected; two answers equally
   close become "Did you mean ...?" with both. Short words must be exact,
   so one real word is never corrected into another.
"""
from dataclasses import dataclass, field
from functools import lru_cache
from typing import Literal, Optional

FILLER = frozenset("""a an the at in on to from my your our his her their some of for by with outside inside into
    around and or i we you he she it is are be selling sold give giving use using making do doing put
    place places area areas somewhere people s they them us if that so can could would will ll then just really
    there where
    who which when am im id want let lets""".split())

# Words that must stay plural or end in s naturally.
KEEP_S = frozenset("bus gas glass grass class mass press dress chess news series is was his this its us plus".split())


# Real words one slip from something on a list: never "corrected" into it.
REAL_WORDS = frozenset("money monkey cricket banana tiger house horse mouse beach peach bread broad phone stone".split())


def _fold(word: str) -> str:
    if word in KEEP_S or len(word) <= 3:
        return word
    if word.endswith("ies") and len(word) > 4:
        return word[:-3] + "y"
    if word.endswith(("ches", "shes", "sses", "xes")):
        return word[:-2]
    if word.endswith("s") and not word.endswith("ss"):
        return word[:-1]
    return word


def _letters(s: str) -> str:
    return "".join(ch if ch.isalnum() else " " for ch in s.lower())


def words(s: str) -> tuple[str, ...]:
    kept = [_fold(w) for w in _letters(s).split() if w not in FILLER]
    return tuple(sorted(w for w in kept if w))


def joined(s: str) -> str:
    """All letters, no spaces and no filler: catches "freesamples" and "doorto door"."""
    return "".join(_fold(w) for w in _letters(s).split() if w not in FILLER)


def raw_joined(s: str) -> str:
    return "".join(_letters(s).split())


def distance(a: str, b: str, cap: int) -> int:
    """Damerau-Levenshtein (adjacent swaps), stopping early once it passes cap."""
    if abs(len(a) - len(b)) > cap:
        return cap + 1
    prev2: list[int] = []
    prev = list(range(len(b) + 1))
    for i in range(1, len(a) + 1):
        cur = [i] + [0] * len(b)
        for j in range(1, len(b) + 1):
            cost = 0 if a[i - 1] == b[j - 1] else 1
            cur[j] = min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost)
            if i > 1 and j > 1 and a[i - 1] == b[j - 2] and a[i - 2] == b[j - 1]:
                cur[j] = min(cur[j], prev2[j - 2] + 1)
        if min(cur) > cap:
            return cap + 1
        prev2, prev = prev, cur
    return prev[-1]


def allowed(n: int) -> int:
    """How many slips a word of n letters may have."""
    return 0 if n <= 4 else 1 if n <= 7 else 2 if n <= 10 else 3


# A sentence longer than this isn't searched for an answer inside it.
MOST_WORDS = 9


@dataclass
class Match:
    status: Literal["accepted", "unsure", "unknown"]
    answer: Optional[str] = None  # the answer's id when accepted
    corrected: Optional[str] = None  # shown when we fixed the spelling
    said: Optional[str] = None  # the way of saying it that matched, in the player's words
    choices: list[str] = field(default_factory=list)  # answer ids when unsure (at most two)


@dataclass(frozen=True)
class _Way:
    answer: str
    text: str
    words: tuple[str, ...]
    joined: str


@lru_cache(maxsize=64)
def _index(key: tuple) -> tuple[_Way, ...]:
    out = []
    for aid, says in key:
        for s in says:
            out.append(_Way(aid, s, words(s), joined(s)))
    return tuple(out)


def index_key(answers: list[dict]) -> tuple:
    return tuple((a["id"], tuple(a["say"])) for a in answers)


@lru_cache(maxsize=64)
def _vocab(key: tuple) -> frozenset[str]:
    return frozenset(word for x in _index(key) for word in x.words)


def _fix_words(key: tuple, w: tuple[str, ...]) -> tuple[str, ...]:
    """Each typed word not in the list's vocabulary becomes its one clear closest word, if there is one."""
    vocab = _vocab(key)
    out = []
    for word in w:
        cap = allowed(len(word))
        if word in vocab or cap == 0 or word in REAL_WORDS:
            out.append(word)
            continue
        # The shorter word sets how many slips count, so "banana" never becomes "bania".
        near = sorted((distance(word, v, cap), v) for v in vocab if allowed(len(v)) > 0)
        near = [x for x in near if x[0] <= min(cap, allowed(len(x[1])))]
        out.append(near[0][1] if near and (len(near) == 1 or near[1][0] > near[0][0]) else word)
    return tuple(sorted(out))


def _exact(ways, w, j, rj) -> set[str]:
    return {x.answer for x in ways if (x.words and x.words == w) or (x.joined and x.joined == j) or raw_joined(x.text) == rj}


def _said(ways, aid: str, w: tuple[str, ...]) -> str:
    return next((x.text for x in ways if x.answer == aid and x.words == w), next(x.text for x in ways if x.answer == aid))


def match(answers: list[dict], typed: str) -> Match:
    key = index_key(answers)
    ways = _index(key)
    w, j, rj = words(typed), joined(typed), raw_joined(typed)
    # 2. Exact.
    as_typed = {x.answer for x in ways if raw_joined(x.text) == rj}
    if len(as_typed) == 1:
        aid = as_typed.pop()
        return Match("accepted", answer=aid, said=next(x.text for x in ways if x.answer == aid and raw_joined(x.text) == rj))
    if not j:
        return Match("unknown")
    exact = _exact(ways, w, j, rj)
    if len(exact) == 1:
        aid = exact.pop()
        return Match("accepted", answer=aid, said=_said(ways, aid, w))
    if len(exact) > 1:
        return Match("unsure", choices=sorted(exact)[:2])
    # Spelling fixed word by word, then exact again.
    fixed = _fix_words(key, w)
    if fixed != w:
        exact = _exact(ways, fixed, "".join(fixed), "")
        if len(exact) == 1:
            aid = exact.pop()
            return Match("accepted", answer=aid, corrected=_said(ways, aid, fixed), said=_said(ways, aid, fixed))
        if len(exact) > 1:
            return Match("unsure", choices=sorted(exact)[:2])
    w = fixed
    # 3. Contained.
    if len(w) <= MOST_WORDS:
        inside = [x for x in ways if x.words and set(x.words) <= set(w)]
        if inside:
            best = max(len(x.words) for x in inside)
            top = sorted({x.answer for x in inside if len(x.words) == best})
            if len(top) == 1:
                said = next(x.text for x in inside if x.answer == top[0] and len(x.words) == best)
                return Match("accepted", answer=top[0], said=said)
            if len(top) > 2:
                tier = {a["id"]: a["tier"] for a in answers}
                top = sorted(top, key=lambda aid: (-tier[aid], aid))
            return Match("unsure", choices=top[:2])
    # 4. Close.
    cap = allowed(len(j))
    if cap == 0 or (len(w) == 1 and w[0] in REAL_WORDS):
        return Match("unknown")
    scored: dict[str, tuple[int, str]] = {}
    for x in ways:
        if allowed(len(x.joined)) == 0:
            continue
        d = distance(j, x.joined, cap)
        if d <= min(cap, allowed(len(x.joined))) and (x.answer not in scored or d < scored[x.answer][0]):
            scored[x.answer] = (d, x.text)
    if not scored:
        return Match("unknown")
    ranked = sorted(scored.items(), key=lambda kv: (kv[1][0], kv[0]))
    if len(ranked) > 1 and ranked[1][1][0] == ranked[0][1][0]:
        return Match("unsure", choices=[ranked[0][0], ranked[1][0]])
    aid, (_, text) = ranked[0]
    return Match("accepted", answer=aid, corrected=text, said=text)
