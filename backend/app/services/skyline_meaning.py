"""
What a whole answer means, whatever form it takes (after phase 38). "Testing the cake", "cake tester", "test the cakes" and
"the person who tests the cake" are one job, so they must score the same. No AI: word tables only (data/skyline_forms.json,
built from WordNet by scripts/skyline_forms_build.py).

meaning() turns an answer into its bare words: endings off, "tester" back to "test", small words and "a person who" gone, word
order ignored. Two answers with the same bare words mean the same. It is compared whole, before any single word is looked for.
"""
import json
import re
from functools import lru_cache
from pathlib import Path

from app.services import skyline_match, skyline_things

DATA = Path(__file__).resolve().parent.parent.parent / "data" / "skyline_forms.json"

# Words that change nothing: whose it is, one or some, and how a sentence is held together. "In", "out", "on", "from" and
# "with" do change it ("money in the bank", "money from the bank"), so they stay.
SMALL = frozenset("""a an the my our your his her its their some of for at to by and or i we you he she it is are be s they them us me if that so can could would will ll
    then just really there who which when im id want wants let lets please am was were being been has have had having need needs must should do does did done very""".split())
# "The person who ...", "the job of ...": neither changes what is done.
LEAD = re.compile(r"^(?:(?:the|a|an|my|our|your|some) )?(?:(?:job|role|duty|task|work) (?:of|is|to|for|where you)|(?:person|people|someone|somebody|anyone|friend|man|woman|guy|girl|boy|lady|one|kid|helper) (?:who|that|to|for|whose job is|in charge of|responsible for)|whoever|in charge of|responsible for|to|being the|be the|being a|be a) ")
# WordNet links these to a verb they have drifted away from.
APART = frozenset("referee waiter server entrance recipient minister officer customer passenger container partner sticker poster counter letter burner drawer computer matter number outdoors outdoor creature".split())

# Two everyday names for one thing, and (inside a longer answer only) two words for doing it. Kept short on purpose: a pair
# belongs here only when nobody could mean something else by it.
NAMES = {b: line.split()[0] for line in """bike bicycle
tv television telly
mum mom mother
dad father
plane aeroplane airplane
photo photograph
sofa couch settee
car automobile
film movie
phone mobile smartphone
friend mate pal buddy bestie chum
grandma gran nan granny grandmother nani dadi
grandpa grandad granddad grandfather
lorry truck""".split("\n") for b in line.split()[1:]}
DOINGS = {b: line.split()[0] for line in """make build create
test taste try sample
fix repair mend
reduce lower lessen decrease
rent hire
bike cycle
big large
small little
cookie biscuit""".split("\n") for b in line.split()[1:]}


@lru_cache(maxsize=1)
def forms() -> dict:
    raw = json.loads(DATA.read_text(encoding="utf-8"))
    return {"who": {k: v for k, v in raw["who"].items() if k not in APART}, "act": raw["act"], "verbs": frozenset(raw["verbs"].split())}


def root(word: str) -> str:
    """The bare word, roughly: sewing, sews and sewed are all "sew". Good enough inside a sentence; bare() is exact."""
    for end in ("ing", "ion", "ies", "ed", "es", "s", "e"):
        if word.endswith(end) and len(word) - len(end) >= 3:
            word = word[: -len(end)] + ("y" if end == "ies" else "")
            break
    return word[:-1] if len(word) > 3 and word[-1] == word[-2] and word[-1] not in "sl" else word.removesuffix("e")


def verb_of(word: str, ends: tuple[str, ...] = ("ing", "er", "or", "ed", "es", "s")) -> str | None:
    """The verb inside a word with an everyday ending: "blowing" and "blower" are "blow"."""
    verbs = forms()["verbs"]
    for end in ends:
        if word.endswith(end) and len(word) - len(end) >= 2:
            stem = word[: -len(end)]
            twin = len(stem) > 3 and stem[-1] == stem[-2]
            # "Hoping" is hope and "hopping" is hop; "baking" is bake, "asking" is ask.
            short = len(stem) > 1 and stem[-1] not in "aeiouwxy" and stem[-2] in "aeiou" and (len(stem) < 3 or stem[-3] not in "aeiou")
            for way in ((stem[:-1], stem, stem + "e") if twin else (stem + "e", stem) if short else (stem, stem + "e", stem[:-1] + "y" if stem.endswith("i") else stem)):
                if way in verbs:
                    return way
    return None


@lru_cache(maxsize=20000)
def single(word: str) -> str:
    """One of them: potatoes, cookies, boxes and stories are potato, cookie, box and story."""
    if re.fullmatch(r"[^aeiou]{2}s", word):  # tvs, djs, pcs
        return word[:-1] if word != "css" else word
    known = skyline_things.book()["words"]
    if word.endswith("us") and word not in known and word[:-1] in known:  # menus
        return word[:-1]
    if word in skyline_match.KEEP_S or word in ("clothes", "news", "goods", "scissors", "trousers", "glasses") or len(word) <= 3 or not word.endswith("s") or word.endswith(("ss", "ous", "us", "is")):
        return word
    ways = [word[:-1]]
    if word.endswith("ies"):
        ways = [word[:-1], word[:-3] + "y"]
    elif word.endswith("ves"):
        ways = [word[:-1], word[:-3] + "f", word[:-3] + "fe"]
    elif word.endswith("es"):
        ways = [word[:-1], word[:-2]]
    verbs = forms()["verbs"]
    likely = next((w for w in ways if w in known or w in verbs), None)
    return likely or (word[:-3] + "y" if word.endswith("ies") else word[:-2] if word.endswith(("ches", "shes", "sses", "xes", "oes")) else word[:-1])


@lru_cache(maxsize=20000)
def bare(word: str) -> str:
    """The exact bare word: planes are a plane, planning is to plan."""
    one = {"dying": "die", "lying": "lie", "tying": "tie"}.get(word) or single(word)
    if one.endswith(("ing", "ed")) and len(one) > 4:
        one = verb_of(one, ("ing", "ed")) or one
    for end in ("ize", "izer", "yze"):
        if one.endswith(end) and len(one) > 5:
            one = one.replace("iz", "is").replace("yz", "ys")
    return one


def letters(s: str) -> list[str]:
    return "".join(c if c.isalnum() else " " for c in s.lower().replace("'", "").replace("’", "")).split()


@lru_cache(maxsize=20000)
def said(text: str) -> tuple[str, ...]:
    """The words that count, as they were typed: "my trainer" is "trainer". For the ways a question keeps apart."""
    raw = letters(text)
    return tuple([w for w in raw if w not in SMALL] or raw[-1:])


@lru_cache(maxsize=20000)
def meaning(text: str, person: bool = False) -> frozenset[str]:
    """The bare words of a whole answer; empty when nothing is left. person: take the last word for somebody who does it even
    when it is a thing of its own too ("dish washer")."""
    raw = letters(text)
    held = LEAD.sub("", " ".join(raw) + " ").split() or raw
    told = len(held) < len(raw) and raw[0] not in ("the", "to", "being", "be") or "who" in raw[:3]  # "a person who hangs the banner"
    several = len([w for w in held if w not in SMALL]) > 1
    kept = [w for w in (w if w.endswith("ing") and several else skyline_match.SAME.get(w, w) for w in held) if w not in SMALL] or held[-1:]  # ("the can")
    who, act, known = forms()["who"], forms()["act"], skyline_things.book()["words"]
    # In "hanging the banner" what is done has been said, so a banner is not somebody who bans.
    said_done = len(kept) > 1 and (kept[0] in forms()["verbs"] or bool(kept[0].endswith("ing") and verb_of(kept[0], ("ing",))) or told and bool(verb_of(kept[0], ("es", "s"))))
    # Who does it comes last, or first in "taster of the cake".
    doer = max(0, len([w for w in held[:held.index("of")] if w not in SMALL]) - 1) if "of" in held else len(kept) - 1
    out = []
    for i, w in enumerate(kept):
        one = single(w)
        # "Cake tester", "ribbon cutters": somebody who does that to it, unless it is a thing of its own ("hair dryer").
        # A word alone stays itself: "trainers" are shoes too, and a "presenter" isn't a present.
        verb = None
        if len(kept) > 1:
            verb = act.get(one) if told and said_done and i == doer and one in known else who.get(one) or act.get(one)
            if not verb and i == doer and one not in APART and one.endswith(("er", "or")) and (person or not said_done and one not in known):
                verb = verb_of(one, ("er", "or"))
        out.append(bare(verb or w))
    out = [NAMES.get(w, DOINGS.get(w, w) if len(kept) > 1 else w) for w in out]
    # "Doing yoga" is "do yoga", and both are "yoga".
    return frozenset([w for w in out if w not in SMALL] or out)


@lru_cache(maxsize=20000)
def alone(text: str) -> frozenset[str]:
    """For one word on its own: "dancer" and "decorations" as what is done, dance and decorate. Looked for only after meaning()."""
    kept = [w for w in letters(text) if w not in SMALL]
    if len(kept) != 1:
        return frozenset()
    one = single(kept[0])
    verb = forms()["who"].get(one) or forms()["act"].get(one)
    return frozenset({bare(verb)}) if verb else frozenset()


def doing(text: str) -> frozenset[str]:
    """The bare words in an answer that say what is done, when the form shows it: "tester", "testing", "someone to test"."""
    raw = letters(text)
    who, verbs = forms()["who"], forms()["verbs"]
    out = set()
    for i, w in enumerate(raw):
        one = single(w)
        if one in who:
            out.add(bare(who[one]))
        elif w.endswith("ing") and len(w) > 5 and verb_of(w, ("ing",)):
            out.add(bare(w))
        elif len(raw) > 1 and w in verbs and (i == 0 and raw[1] in ("the", "a", "an", "my", "our", "your", "some") or i and raw[i - 1] == "to"):
            out.add(w)
    return frozenset(out)
