"""Same meaning, same score. Run from backend/: python scripts/skyline_forms_check.py [out.json]

Says every answer on every list again in other forms (as something done, as the person who does it, as a short phrase, one or
many, with other small words) and marks each one. With a file name it saves every score, so two versions can be compared.
tests/test_skyline_meaning.py fails the build when two forms of one answer score differently.
"""
import json
import sys
from concurrent.futures import ProcessPoolExecutor
from functools import lru_cache

sys.path.insert(0, ".")
from app.services import skyline_lessons as lessons, skyline_match, skyline_meaning as sm, skyline_things  # noqa: E402

SCORE = {0: 100, 1: 85, 2: 50, 3: 25, lessons.WRONG: 0}
ARTICLES = ("the", "a", "an", "my", "our", "your", "some", "their")
JOINS = frozenset("in on at of for from with to by near and or up out off away down over around after before into about that who as".split())

# "Work faster", "play corner", "advertising space", "clean rivers", "be the dj": nothing is being done to the last word.
NOT_DONE = frozenset("faster fast quick quickly nice polite good better sick ill there me space date station company corner machine machines leader leaders well early late line executive co type you us it large outside something pi qa ui ux".split())
NOT_THINGS = frozenset("new good".split())  # "new trainers" are not trainers of the new
NO_DOER = frozenset("screen be do get have know keep say clean lead work executive line".split())


@lru_cache(maxsize=1)
def _person() -> dict[str, str]:
    out: dict[str, str] = {}
    for noun, verb in sm.forms()["who"].items():
        if noun.endswith(("er", "or")) and (verb not in out or len(noun) < len(out[verb])):
            out[verb] = noun
    return out


def _many(noun: str) -> str:
    if noun.endswith("s") or not noun.isalpha() or noun == "origami":
        return noun
    if noun.endswith("y") and noun[-2:-1] not in "aeiou":
        return noun[:-1] + "ies"
    return noun + ("es" if noun.endswith(("ch", "sh", "x", "z")) else "s")


def _does(verb: str) -> str:
    return {"do": "does", "be": "is", "have": "has", "go": "goes"}.get(verb) or _many(verb)


def _ing(verb: str) -> str:
    if verb.endswith("ie"):
        return verb[:-2] + "ying"
    if verb.endswith("e") and not verb.endswith("ee"):
        return verb[:-1] + "ing"
    double = len(verb) in (3, 4) and sum(c in "aeiou" for c in verb) == 1 and verb[-1] in "bdgmnprt" and verb[-2] in "aeiou" and verb[-3] not in "aeiou"
    return verb + (verb[-1] if double else "") + "ing"


def action(say: str, others: frozenset[str]) -> tuple[str, list[str]] | None:
    """(verb, the thing it is done to) when a listed way plainly says something done to something. others: the bare words of
    everything this question's lists say is done, so "bike speaker" is never taken for somebody who speaks."""
    w = sm.letters(say)
    while w and w[0] in ARTICLES:
        w = w[1:]
    if len(w) < 2 or not w[0].isalpha():
        return None
    verbs = sm.forms()["verbs"]
    rest = [x for x in w[1:] if x not in ARTICLES]
    if not rest or len(rest) > 2 or (JOINS | NOT_DONE) & set(rest) or not all(x.isalpha() for x in rest) or w[0] == "be" or w[0] in ("line", "executive", "co", "type") or rest[-1].endswith("ing") or w[0] == "dying":
        return None
    if w[0].endswith("ing") and len(w[0]) > 4:
        verb = sm.verb_of(w[0], ("ing",))
        # (Not "swimming pool" or "washing machine": a thing of its own.)
        return (verb, rest) if verb and not skyline_things.meanings(" ".join(w)) and _ing(verb) == w[0] else None
    if w[0] in verbs and (w[1] in ARTICLES or sm.bare(w[0]) in others) and not skyline_things.meanings(" ".join(w)):
        return w[0], rest
    who = sm.single(w[-1])
    if who in sm.forms()["who"] and len(w) == 2 and w[0] not in NOT_THINGS | NOT_DONE and sm.bare(sm.forms()["who"][who]) in others and not skyline_things.meanings(" ".join(w)):
        return sm.forms()["who"][who], w[:1]
    return None


def forms(say: str, others: frozenset[str]) -> list[str]:
    """The same answer, said in other ways."""
    out: list[str] = []
    got = action(say, others)
    if got:
        verb, rest = got
        thing = " ".join(rest)
        many = " ".join([*rest[:-1], _many(rest[-1])]) if rest[-1] not in ("no", "r", "sushi") else thing  # nobody says "say nos"
        out += [f"{_ing(verb)} the {thing}", f"{_ing(verb)} {thing}", f"{verb} the {thing}", f"{verb} {many}", f"{_ing(verb)} {many}",
                f"someone to {verb} the {thing}", f"a person who {_does(verb)} the {thing}", f"the job of {_ing(verb)} the {thing}"]
        who = None if verb in NO_DOER else _person().get(verb)
        if who and len(rest) == 1 and thing not in ("them", "it", "me", "you", "us"):
            one = sm.single(thing)
            out += [f"{one} {who}", f"a {one} {who}", f"{one} {who}s", f"{one} {_ing(verb)}", f"{who} of the {thing}"]
    else:
        w = sm.letters(say)
        if len(w) <= 3 and w and w[0] not in ARTICLES and w[-1].isalpha():
            out += [f"the {say}", f"my {say}"]
        if len(w) == 1 and w[0] in sm.forms()["who"]:
            out += [f"a {say}", _many(w[0])]
    # Another everyday word for the same thing or the same doing.
    w = [x for x in sm.letters(say) if x not in ARTICLES]
    for i, one in enumerate(w if len(w) > 1 and w[0] not in ("let", "people") else []):
        for table in (sm.NAMES, sm.DOINGS):
            for other, first in table.items():
                if one in (other, first):
                    out.append(" ".join([*w[:i], first if one == other else other, *w[i + 1:]]))
    return list(dict.fromkeys(o for o in out if o != say))


def mark(tr: dict, text: str) -> int | str:
    m, by_id = lessons.read(tr, text)
    if m.status == "accepted":
        return SCORE[by_id[m.answer]["tier"]]
    return "asks" if m.status == "unsure" else m.status if m.status == "blocked" else 0


def turns():
    for d in lessons.days():
        for i, tr in enumerate(d["turns"], 1):
            yield f"{d['n']}.{i}", tr


def every(tr: dict):
    """(the listed way, its score, [(another form, its score)]) for each way of each answer."""
    others = frozenset(r for a in tr["answers"] for s in a["say"] for r in sm.doing(s) if not s.split()[-1].endswith(("er", "ers", "or", "ors")))
    for a in tr["answers"]:
        for say in a["say"]:
            apart = say in tr.get("apart", ())
            ways = [f"the {say}", f"my {say}"] if apart and say.split()[0] not in ARTICLES else [] if apart else forms(say, others)
            # (A form that is itself listed apart is another answer: "pizza cutter" of "cutting pizza".)
            # (A refused answer said ruder is still refused.)
            yield say, SCORE[a["tier"]], [(f, 0 if a["tier"] == lessons.WRONG and got == "blocked" else got) for f in ways for got in [mark(tr, f)] if sm.said(f) not in {sm.said(x) for x in tr.get("apart", ())} - ({sm.said(say)} if apart else set())]


def _one(q: str) -> list:
    tr = dict(turns())[q]
    return [(say, score, got, mark(tr, say)) for say, score, got in every(tr)]


def main() -> None:
    saved, bad = {}, 0
    names = [q for q, _ in turns()]
    with ProcessPoolExecutor(4) as pool:
        done = list(zip(names, pool.map(_one, names)))
    for q, rows in done:
        for say, score, got, own in rows:
            for form, s in got:
                saved[f"{q}|{form}"] = s
                if s != score:
                    bad += 1
                    print(q, f"{say} ({score}) but {form} ({s})")
            saved[f"{q}|{say}"] = own
    print(len(saved), "forms marked,", bad, "score differently from the answer they repeat")
    if len(sys.argv) > 1:
        json.dump(saved, open(sys.argv[1], "w"), indent=0)


if __name__ == "__main__":
    main()
