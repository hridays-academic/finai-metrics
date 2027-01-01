"""
Matching a typed Skyline answer (phases 25 and 28). No AI: word lists only.

grade() looks for an answer in three places, in this order: the lines written
by hand for this question, the shared dictionary with this question's rule
(services/skyline_rules.py), then the hints (an action and a thing, such as
"cut" + "packet").

1. Normalise: lower case, punctuation to spaces, filler words dropped,
   plurals folded, word order ignored, Hindi and everyday spellings swapped.
2. Exact, then with the spelling fixed word by word, by letters or by sound.
   A real word is never corrected into another one.
3. Contained: every word of one way of saying it is in what was typed
   ("sell at the weekly haat" -> haat). The longest way wins.
4. Hints, then close by letters. Two answers equally close become
   "Did you mean ...?".
5. The right kind of thing with no line of its own is graded low (25).

The outcomes: accepted; unsure; real (a real thing that doesn't answer this
question); unknown; blocked (rude words, or a real person's name).
"""
import re
from dataclasses import dataclass, field
from functools import lru_cache
from typing import Literal, Optional

FILLER = frozenset("""a an the at in on to from my your our his her their some of for by with outside inside into
    around and or i we you he she it is are be selling sold give giving use using making do doing put
    place places area areas somewhere people s they them us if that so can could would will ll then just really
    there where
    who which when am im id want let lets""".split())

# The small words of any sentence. The word lists leave them out, so without this "what" was mended into "wheat".
SMALL = frozenset("""against although among anybody anyone anything because been began beside came cannot did does during else
    everybody everyone everything gave goes got had has hers herself him himself how its itself myself neither nor onto
    ought ours ourselves seen shall should since something than theirs themselves these this those told took toward
    towards tried unless until upon was went were what whatever whenever whether while whom whose why without yours yourself""".split())

# Words that must stay plural or end in s naturally.
KEEP_S = frozenset("bus gas glass grass class mass press dress chess news series is was his this its us plus".split())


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


@dataclass
class Match:
    status: Literal["accepted", "unsure", "unknown", "real", "blocked"]
    answer: Optional[str] = None  # the answer's id when accepted
    corrected: Optional[str] = None  # shown when we fixed the spelling
    said: Optional[str] = None  # the way of saying it that matched, in the player's words
    choices: list[str] = field(default_factory=list)  # answer ids when unsure (at most two)
    way: Optional[str] = None  # days of ideas: the listed words that matched, when "said" is what the player typed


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


# ---------- Grading ----------

# The same thing in other words: Hindi and everyday spellings, before matching.
SAME = {
    "sabun": "soap", "saboon": "soap", "nahane": "bath", "kapda": "clothes", "kapde": "clothes", "kapdo": "clothes", "bartan": "utensil", "pani": "water",
    "paani": "water", "dukan": "shop", "dukaan": "shop", "shoppe": "shop", "ghar": "home", "gaon": "village", "gao": "village", "sasta": "cheap", "chotu": "small",
    "wale": "seller", "wala": "seller", "walla": "seller", "wali": "seller", "bai": "maid", "bacche": "children", "bachche": "children", "muft": "free",
    "nd": "and", "thru": "through", "ppl": "people", "pple": "people", "frnds": "friends", "frnd": "friend", "nite": "night", "adverts": "ads",
    "advert": "ad", "advertisement": "ad", "advertisements": "ads", "advertising": "ads", "packing": "packaging", "lorry": "truck", "lorries": "trucks",
    "godown": "warehouse", "labor": "labour", "color": "colour", "coler": "colour", "colors": "colours", "neighbor": "neighbour", "neighbors": "neighbours",
    "fertilizer": "fertiliser", "manufacture": "make", "manufacturing": "making", "produce": "make", "decrease": "reduce", "lessen": "reduce", "lower": "reduce",
    "tv": "tv", "television": "tv", "telly": "tv", "washerman": "dhobi", "washermen": "dhobi", "vs": "with", "ki": "of", "ke": "of", "ka": "of", "se": "from", "mein": "in", "ko": "to",
}
# Someone with nothing to say yet: never an answer.
SHRUG = frozenset("dont know|do not know|i dont know|i do not know|dunno|no idea|i have no idea|not sure|im not sure|no clue|nothing|pass|skip|help|help me|hint|give me a hint|i give up|give up|what|why|who cares|whatever|nope|no|yes|ok|okay|hi|hello".split("|"))
NONSENSE = frozenset("blah bla lol lmao rofl idk dunno hmm umm test testing haha hehe yada".split())
NOTHING = frozenset("ka ke ki se mein ko something anything stuff thing things kind kinds type types sort some any very really maybe think would like small big little good nice best new own less more no not stop fewer make use buy sell get have go take".split())

# One sound said three times or more ("lalala", "hahaha"). It is no slip for a word that looks like it, such as the halala, a coin.
BABBLE = re.compile(r"(\w{1,3}?)\1{2,}\w?")


@lru_cache(maxsize=20000)
def sounds(s: str) -> str:
    """Roughly how it sounds, so "skool" and "sope" find their word."""
    s = raw_joined(s)
    for a, b in (("eigh", "e"), ("igh", "i"), ("augh", "a"), ("ph", "f"), ("sch", "sk"), ("ck", "k"), ("tch", "ch"), ("sh", "S"), ("ch", "C"), ("th", "t"), ("dh", "d"), ("kh", "k"), ("gh", "g"), ("bh", "b"), ("wr", "r"), ("kn", "n"),
                 ("ce", "s"), ("ci", "s"), ("cy", "s"), ("tion", "Sn"), ("sion", "Sn"), ("shun", "Sn"), ("q", "k"), ("c", "k"), ("x", "ks"), ("z", "s"), ("w", "v"), ("y", "i")):
        s = s.replace(a, b)
    first = "a" if s[:1] in "aeiou" else s[:1]
    out = first
    for ch in s[1:]:
        if ch not in "aeiouh" and ch != out[-1:]:
            out += ch
    return out


def swap(s: str) -> str:
    return " ".join(SAME.get(w, w) for w in _letters(s).split())


@dataclass(frozen=True)
class Shelf:
    """A list of answers, ready to be searched."""
    ways: tuple[_Way, ...]
    by_words: dict
    by_joined: dict
    by_raw: dict
    by_sound: dict
    by_word: dict
    vocab: frozenset
    vague: frozenset


@lru_cache(maxsize=32)
def _shelf_of(key: tuple, vague: frozenset) -> Shelf:
    ways = _index(key)
    by_words, by_joined, by_raw, by_sound, by_word = {}, {}, {}, {}, {}
    for w in ways:
        if w.words:
            by_words.setdefault(w.words, w)
            by_sound.setdefault(sounds(w.joined), []).append(w)
        if w.joined:
            by_joined.setdefault(w.joined, w)
        by_raw.setdefault(raw_joined(w.text), w)
        for word in set(w.words):
            by_word.setdefault(word, []).append(w)
        # "toothpowder" is "tooth powder".
        if len(w.words) == 2 and len(w.joined) > 6:
            by_word.setdefault(w.joined, []).append(_Way(w.answer, w.text, (w.joined,), w.joined))
    return Shelf(ways, by_words, by_joined, by_raw, by_sound, by_word, frozenset(by_word), vague)


def shelf(answers) -> Shelf:
    return _shelf_of(index_key(answers), frozenset(a["id"] for a in answers if a.get("vague")))


def _closest(word: str, vocab: list[str], real: bool = False) -> Optional[str]:
    cap = 0 if real else allowed(len(word))
    best, tie = None, False
    snd = sounds(word)
    for v in vocab:
        limit = min(cap, allowed(len(v)))
        same = len(word) >= 4 and len(v) >= 4 and len(snd) >= 2 and sounds(v) == snd  # (one sound is no word: "zzzz" isn't Zizzi)
        if same:
            limit = max(limit, 4 if len(snd) >= 3 else 2)
        if limit == 0 or abs(len(v) - len(word)) > limit:
            continue
        d = distance(word, v, limit)
        if d > limit:
            continue
        d = (d * 0.3 if same else d) + (0 if v[0] == word[0] else 0.3)
        if best is None or d < best[0]:
            best, tie = (d, v), False
        elif d == best[0]:
            tie = True
    return best[1] if best and not tie else None


def closest(word: str, vocab: list[str]) -> Optional[str]:
    """The word a misspelt one was meant to be, or None when nothing is close or two are."""
    return _closest(word, vocab)


@lru_cache(maxsize=8)
def _by_length(vocab: frozenset) -> dict:
    out: dict[int, list[str]] = {}
    for v in sorted(vocab):
        out.setdefault(len(v), []).append(v)
    return out


def _spell(typed: list[str], vocab: frozenset, common: frozenset, rest: frozenset) -> list[str]:
    """Each word nobody knows becomes the closest one on the lists. The order stays."""
    lengths = _by_length(vocab)
    out = []
    for w in typed:
        f = _fold(w)
        if f in vocab or f in common or w in common or w in SMALL or len(w) < 4 or w in rest or f in rest or BABBLE.fullmatch(w):  # a real word is never mended
            out.append(f)
            continue
        near = [v for n in range(len(w) - 4, len(w) + 5) for v in lengths.get(n, ())]
        real = is_real(w, common, rest)  # an everyday ending ("acter"): only a word that sounds the same
        out.append(_closest(w, near, real) or _closest(f, near, real) or f)
    return out


def _same(shelves, w, j, rj) -> Optional[tuple[_Way, Shelf]]:
    for s in shelves:
        hit = s.by_raw.get(rj) or s.by_words.get(w) or s.by_joined.get(j)
        if hit:
            return hit, s
    return None


def is_real(w: str, common: frozenset, rest: frozenset) -> bool:
    """A word in the lists, or one with an everyday ending ("shouting", "nicer")."""
    if w in SMALL or w in common or w in rest or _fold(w) in common or _fold(w) in rest:
        return True
    for end in ("ing", "ed", "er", "est", "ly", "es", "ies", "ness"):
        if w.endswith(end) and len(w) - len(end) >= 3:
            stem = w[: -len(end)]
            if any(x in common or x in rest for x in (stem, stem + "e", stem + "y", stem[:-1] if stem[-1] == stem[-2] else stem)):
                return True
    return False


def _strength(x: _Way) -> int:
    n = len([q for q in x.words if q not in NOTHING])
    return max(n, 2) if len(x.words) == 1 and " " in x.text and len(x.joined) > 6 else n


HOLLOW = frozenset("how much place places area areas people them inside by where when with".split())


@lru_cache(maxsize=20000)
def _hollow(text: str, kept: int) -> bool:
    """"washing place" is only "washing" once its small words are gone: too little to find inside a sentence."""
    return kept == 1 and bool(HOLLOW & set(_letters(text).split()))


def _inside(shelves, w: tuple[str, ...], order: Optional[list[str]] = None, weak: frozenset = frozenset()) -> list[tuple[_Way, Shelf]]:
    """Every way of saying something whose words are all in what was typed. First the most telling, then the first said."""
    have = set(w)
    order = order or []
    found = []
    for rank, s in enumerate(shelves):
        for x in {x for word in have for x in s.by_word.get(word, ()) if set(x.words) <= have}:
            if set(x.words) <= NOTHING or _hollow(x.text, len(x.words)) or any(x.words.count(q) > w.count(q) for q in x.words):
                continue
            at = min((order.index(q) for q in x.words if q in order), default=99)
            found.append(((x.answer in s.vague or set(x.words) <= weak, -_strength(x), at, rank, -len(x.joined), x.answer, x.text), x, s))
    found.sort(key=lambda f: f[0])
    return [(x, s) for _, x, s in found]


HEADS = {"monthly": ("for", "like", "to", "that"), "use": ()}
WEAK = {"use": frozenset("salt soda ash sell selling export".split())}


def _head(typed: str, rule: str) -> Optional[str]:
    """What comes before "for" or "like" ("starch for cotton clothes"), when that part can stand alone."""
    raw = _letters(typed).split()
    at = next((i for i, x in enumerate(raw) if x in HEADS.get(rule, ()) and i), None)
    return " ".join(raw[:at]) if at else None


def grade(hand: list[dict], more, twist, typed: str, common: frozenset, rest: frozenset, blocked: dict, rule: str = "", hints: tuple = (), kinds: frozenset = frozenset(), topic: frozenset = frozenset()) -> Match:
    """hand: this question's own answers. more: the dictionary's. twist: (words, answers) that change what is asked of an idea."""
    raw = _letters(typed).split()
    if not raw or " ".join(raw).replace("don t", "dont").replace("i m ", "im ") in SHRUG or set(raw) <= NONSENSE - {"test", "testing"}:
        return Match("unknown")
    for why in ("rude", "people"):
        if any(x in blocked[why] for x in raw):
            return Match("blocked", said=why)
    own, wide = shelf(hand), shelf(more)
    shelves = [own, wide]
    # 1. Exactly one of the ways on file, letters first, then words.
    for t in dict.fromkeys((typed, swap(typed))):
        for s in shelves:
            hit = s.by_raw.get(raw_joined(t))
            if hit:
                return Match("accepted", answer=hit.answer, said=hit.text)
    for t in dict.fromkeys((typed, swap(typed))):
        exact = {x.answer for x in own.ways if x.words and x.words == words(t)}
        if len(exact) > 1:
            return Match("unsure", choices=sorted(exact)[:2])
        hit = _same(shelves, words(t), joined(t), "") if joined(t) else None
        if hit:
            return Match("accepted", answer=hit[0].answer, said=hit[0].text)
    if BABBLE.fullmatch(raw_joined(typed)) or BABBLE.fullmatch(joined(typed)):
        return Match("unknown")
    # 2. The same after spelling is mended, word by word.
    text = swap(typed)
    vocab = own.vocab | wide.vocab
    order = [SAME.get(x, x) for x in _spell([x for x in _letters(text).split() if x not in FILLER], vocab, common, rest)]
    w = tuple(sorted(order))
    lost = [x for x in raw if x not in FILLER and len(x) > 3 and x not in SAME and _fold(x) not in vocab and not is_real(x, common, rest)]
    fixed = w != words(text)
    if order:
        hit = _same(shelves, w, "".join(order), "")
        if hit:
            return Match("accepted", answer=hit[0].answer, corrected=hit[0].text if fixed else None, said=hit[0].text)
    # 3. Something given away, or done without.
    plain = _inside(shelves, w, order) if len(raw) <= 14 else []
    if twist and twist[0] & (set(raw) | set(order)):
        kept = tuple(x for x in w if x not in twist[0])
        inside = _inside([shelf(twist[1])], kept, order) if kept else []
        if inside and (not plain or _strength(plain[0][0]) <= _strength(inside[0][0]) and plain[0][0].answer in plain[0][1].vague):
            return Match("accepted", answer=inside[0][0].answer, said=typed.strip().lower())
    # 4. A known idea inside a longer sentence.
    head = _head(typed, rule)
    if head:
        lead = [_fold(SAME.get(x, x)) for x in _spell([x for x in _letters(swap(head)).split() if x not in FILLER], vocab, common, rest)]
        first = [f for f in _inside(shelves, tuple(sorted(lead)), lead) if f[0].answer not in f[1].vague]
        if first:
            plain = first
    inside = _inside(shelves, w, order, WEAK.get(rule, frozenset())) if rule in WEAK and plain else plain
    strong = [f for f in inside if f[0].answer not in f[1].vague and not set(f[0].words) <= WEAK.get(rule, frozenset())]
    # 5. The whole thing misspelt in one go ("tooth past", "hare oil", "hand wach").
    best_inside = _strength(strong[0][0]) if strong else 0
    if len(order) <= 4 and (lost or not strong or len(order) == 2 > best_inside):
        near = _near(shelves, joined(text), not lost) if lost or len(order) > 1 else []
        near = [n for n in near if _strength(n[1]) > best_inside or not strong]
        if near:
            if len(near) > 1 and near[1][0] == near[0][0] and near[1][1].answer != near[0][1].answer:
                return Match("unsure", choices=[near[0][1].answer, near[1][1].answer])
            x = near[0][1]
            return Match("accepted", answer=x.answer, corrected=x.text, said=x.text)
    # 6. What is done to what ("reduce" + "managers").
    hint, parts = _hint(hints, set(raw) | set(order) | {_fold(x) for x in raw}, shelves, best_inside)
    if hint is not None and (parts > best_inside or not strong):
        return Match("accepted", answer=hint, said=typed.strip().lower())
    if inside:
        found = strong or inside
        best, home = found[0]
        # Several different ideas, equally well named, from the question's own list: ask, never guess.
        ids = [best.answer] + [x.answer for x, s in found if s is home and _strength(x) == _strength(best)]
        ids = list(dict.fromkeys(ids))
        tier = {a["id"]: a["tier"] for a in hand}
        if home is own and len(ids) > 1 and len({tier[i] for i in ids}) > 1:
            if len(ids) > 2:
                ids = sorted(ids, key=lambda a: (-tier[a], a))
            return Match("unsure", choices=ids[:2])
        return Match("accepted", answer=best.answer, said=best.text)
    known = [x for x in raw if x not in FILLER]
    # 7. The right kind of thing with no line of its own, or a whole plan nobody foresaw: broad, so it scores low.
    plans = len(raw) >= 3 and (rule in ("win", "save", "plan") and DOING & set(raw) or len(known) >= 2 and topic & {*raw, *(_fold(x) for x in raw)})
    if any(x in kinds or _fold(x) in kinds for x in known) or (plans and all(is_real(x, common, rest) or _fold(x) in vocab for x in known)):
        return Match("accepted", answer=f"s-{rule}", said=typed.strip().lower())
    if not known or sum(is_real(x, common, rest) or _fold(x) in vocab for x in known) * 2 > len(known):
        return Match("real")
    return Match("unknown")


# What people write when they have a plan.
DOING = frozenset("""use using let start make get put keep share move change sell buy pack ask give offer show tell take add try send bring hire build find work
    do help go open run write play set pay teach check join stop turn have be become mix order plan spend hold call visit invite wear hand hang throw drop""".split())


def _hint(hints: tuple, have: set[str], shelves, floor: int) -> tuple[Optional[str], int]:
    last = None
    for parts, target in hints:
        used: set[str] = set()
        fits = True
        for p in parts:
            hit = (have - used - FILLER - NOTHING) if "*" in p else (have & p) - used
            if not hit:
                fits = False
                break
            used.add(sorted(hit)[0]) if "*" not in p else None
        if not fits:
            continue
        if target.startswith("..."):
            last = last or target[3:]
            continue
        if last is None or len(parts) > 1:
            return _target(target, shelves), len(parts)
    if last is None:
        return None, 0
    if last.startswith("@"):
        return f"s-{last[1:]}", 1
    return _target(last.lstrip("?"), shelves), 1


def _target(way: str, shelves) -> str:
    return next(s.by_raw[raw_joined(way)].answer for s in shelves if raw_joined(way) in s.by_raw)


def _near(shelves, typed: str, real: bool) -> list[tuple[float, _Way]]:
    """Ways whose letters, taken together, are a slip or two away from what was typed; the closest first."""
    cap = min(1, allowed(len(typed))) if real else allowed(len(typed))
    key = sounds(typed)
    near: dict[str, tuple[float, _Way]] = {}
    for rank, s in enumerate(shelves):
        for x in s.ways:
            n = abs(len(x.joined) - len(typed))
            if n > 3 or not x.joined:
                continue
            same = len(key) >= 3 and len(typed) >= 5 and sounds(x.joined) == key
            limit = max(min(cap, allowed(len(x.joined))), (2 if real else 3) if same else 0)
            if limit == 0 or n > limit:
                continue
            d = distance(typed, x.joined, limit)
            if d <= limit:
                d = d - (0.5 if same else 0) + rank * 0.1
                if x.answer not in near or d < near[x.answer][0]:
                    near[x.answer] = (d, x)
    return sorted(near.values(), key=lambda v: (v[0], v[1].answer))
