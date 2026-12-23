"""
Grading ideas nobody wrote a line for (phase 28). No AI.

data/skyline_ideas.json holds everyday ideas in families, each with simple
facts: who is found there or who buys it, how often, what it's made from,
what it costs to use, when it began. Each question has one rule below that
turns those facts into the same three checks the hand-written lists use:

  G  it reaches the question's goal
  C  this company can do it with what it has
  K  it keeps working

All three is 85, or 100 when few people would think of it ("rare", our
estimate); two is 50; one or none is 25. The reason is built from the same
facts, so it is about that idea. Hand-written answers always win over these
(services/skyline_match.py). Every sentence here is DRAFT wording.
"""
import json
import zlib
from functools import lru_cache
from pathlib import Path
from typing import Callable, Optional

DATA = Path(__file__).resolve().parent.parent.parent / "data"


@lru_cache(maxsize=1)
def book() -> dict:
    return json.loads((DATA / "skyline_ideas.json").read_text(encoding="utf-8"))


@lru_cache(maxsize=1)
def real_words() -> tuple[frozenset[str], frozenset[str]]:
    """Everyday words (never "corrected" into something else), and every other real word."""
    common, rest = (DATA / "skyline_words.txt").read_text(encoding="utf-8").split("\n")[:2]
    return frozenset(common.split()), frozenset(rest.split())


@lru_cache(maxsize=1)
def blocked() -> dict[str, frozenset[str]]:
    return {k: frozenset(book()["lists"][k]) for k in ("people", "rude")}


def _pick(key: str, *lines: str) -> str:
    """One of a few ways to put it, always the same one for the same idea."""
    return lines[zlib.crc32(key.encode()) % len(lines)]


def _cap(s: str) -> str:
    return s[:1].upper() + s[1:]


ENDS_S = ("glass", "gas", "brass", "dress", "canvas", "chess", "grass", "moss", "mattress", "pus")


def many(x: str) -> bool:
    last = x.split()[-1]
    return last in ("people", "women", "men", "children", "police", "cattle", "mice", "deer", "sheep", "geese") or (
        last.endswith("s") and not last.endswith("ss") and last not in ENDS_S)


class Words:
    """An idea's name in a sentence, with the verbs that go with it."""

    def __init__(self, x: str):
        self.x, self.X = x, _cap(x)
        p = self.p = many(x)
        self.it, self.they, self.are, self.s, self.do, self.were = ("them", "they", "are", "", "do", "were") if p else ("it", "it", "is", "s", "does", "was")


def _tier(checks: int, rare: bool) -> int:
    return (0 if rare else 1) if checks == 3 else 2 if checks == 2 else 3


def _whole(phrase: str) -> bool:
    """The family's own sentence already says what's wrong with it."""
    return any(w in phrase for w in (", but ", ", and it isn't", ", and you'd", ", and even", ", and the", " and don't", ", and Stackly"))


def _there(g: dict, item: list) -> str:
    """The family's sentence with this idea in it: "Families wait at flour mills while their grain is ground"."""
    if "from there" in g["p"]:
        return g["p"].replace("from there", f"from {item[1]}", 1)
    if g["p"].startswith(("Nobody lives there", "Wealthy homes")):
        return g["p"]
    where = f"{'in' if 'in' in g['f'] else 'at'} {item[1]}"
    return g["p"].replace("there", where, 1) if " there" in g["p"] else g["p"]


# ---------- "Where could you sell it first?" ----------

WASHERS = ("homes", "workers", "farmers", "guests")


def sell(g: dict, item: list, year: int) -> Optional[tuple[int, str]]:
    kind, f, phrase, way = g["k"], g["f"], g["p"], item[0]
    if kind == "animal":
        w = Words(item[-1])
        return 3, _pick(way, f"{w.X} don't wash clothes or carry coins, so you'd sell nothing.", f"{w.X} would be fun to meet, but they never buy washing powder.")
    if kind == "place":
        since = (item[2] if len(item) > 2 else 0) or g["y"]
        if since > year:
            return 3, _pick(way, f"Not in {year}! India had nothing like that yet, so you'd sell to people face to face.",
                            f"Not in {year}! That came to India much later, and people shopped in the street and the market.")
        who, phrase = f[0], _there(g, item)
        ok = [who in WASHERS, "open" in f and "high" not in f, "back" in f]
        tier = _tier(sum(ok), "rare" in f)
        if _whole(phrase):
            return tier, phrase + "."
        if tier == 0:
            return tier, phrase + _pick(way, ", so the same buyers would see you again and again.", ", so one happy buyer would soon tell the rest.", ", and few sellers would think of it.")
        if tier == 1:
            return tier, phrase + _pick(way, ", so a good powder would bring them back to you.", ", so you could sell a little and come back next week.", ", so your low price would soon be known.")
        if tier == 2:
            return tier, phrase + ", so you'd rarely meet the same buyer twice."
        return tier, phrase + (", so a cheap powder won't tempt them." if who == "rich" else ", so few of them would want to carry powder.")
    if kind == "people":
        ok = [f[0] in ("home", "work"), "easy" in f, "back" in f]
        tier = _tier(sum(ok), "rare" in f)
        if _whole(phrase):
            return tier, phrase + "."
        if tier == 0:
            return tier, phrase + _pick(way, ", so one who likes it would tell many more.", ", so they'd know a good powder at once and buy it again.")
        return tier, phrase + _pick(way, ", so they'd buy from you again.", ", so a fair price would keep them coming back.")
    return None


# ---------- "How would you get strangers to try it?" ----------

def win(g: dict, item: list, year: int) -> Optional[tuple[int, str]]:
    kind, f, phrase, way = g["k"], g["f"], g["p"], item[0]
    if kind == "way":
        if g["y"] > year:
            return 3, _pick(way, f"Not in {year}! Nothing like that existed yet, but telling people in person worked well.",
                            f"Not in {year}! It came many years later, so you'd need to meet people yourself.")
        proof, cheap, lasts = f[0] == "yes", f[2] == "low", f[3] == "yes"
        tier = _tier(proof + cheap + lasts, "rare" in f)
        if _whole(phrase):
            return tier, phrase + "."
        if tier == 0:
            return tier, phrase + _pick(way, ", and few rivals would think of it.", ", and it costs you almost nothing.")
        if tier == 1:
            return tier, phrase + _pick(way, ", and it costs very little.", ", and they'd tell their friends.", ", so the doubt goes away.")
        if tier == 2:
            return tier, phrase + (_pick(way, ", but many would try it once and forget.", ", but the first try is all it wins.") if proof else _pick(way, ", but it doesn't show that the powder works.", ", but it can't end the doubt on its own."))
        return tier, phrase + (", so it won't end their doubts." if cheap else ", and it costs far more than you have.")
    if kind == "place":
        since = (item[2] if len(item) > 2 else 0) or g["y"]
        if since > year or f[0] == "nobody":
            return None
        if "closed" in f or f[0] in ("offices", "crowd", "travellers", "rich"):
            return 3, f"People {'in' if 'in' in f else 'at'} {item[1]} have other things on their minds, so few would stop to watch you wash a shirt."
        base = _there(g, item).split(", but ")[0]
        if "back" in f:
            return 1, base + _pick(way, ", so washing one dirty shirt in front of them would end the doubt.", ", so you could show it working and come back to answer questions.")
        return 2, _pick(way, "You could show many people that it works there, but they'd soon be gone.", "A stall there could show it working, but you'd meet each stranger only once.")
    if kind == "people":
        if "hard" in f:
            return 3, "Strangers would listen to them, but you'd never get close enough to ask."
        if "yes" in f:
            base = phrase.split(", but ")[0]
            return 1, base + _pick(way, ", so a good word from them would count.", ", so if they use it, others will ask about it.")
        return 2, _pick(way, "They'd try it if you asked nicely, but few strangers would copy them.", "It's easy to give them a packet, but their word won't reach many homes.")
    return None


def gift(g: dict, item: list, year: int) -> Optional[tuple[int, str]]:
    """Something given away with the powder ("a free towel")."""
    if g["k"] != "product" or "magic" in g["f"] or "service" in g["f"]:
        return None
    w = Words(item[-1])
    if g["y"] > year or g["f"][0] == "years" or "no" in g["f"][3:4]:
        return 3, f"Giving away {w.x} would cost far more than the powder earns."
    return 2, _pick(item[0], f"Free {w.x} would get a first try, but you can't keep paying for {w.it}.", f"People like free {w.x}, but they may come back only for {w.it}.")


# ---------- "What else could it make that families buy every month?" ----------

HOW_MADE = {
    "food": "food can't be made next to washing powder", "drink": "drinks need bottling machines, not powder mixers",
    "cloth": "weaving and sewing are nothing like mixing powder", "metal": "{x} need{s} metalwork, not powder mixers",
    "plastic": "moulding plastic is a different trade", "paper": "{x} need{s} paper machines you don't have",
    "wood": "woodwork is nothing like mixing powder", "electric": "{x} need{s} an electrical factory",
    "machine": "{x} need{s} a huge new factory", "plant": "{x} come{s} from farms, far from your factory",
    "animal": "a factory can't make {x}", "jewel": "{x} need{s} a goldsmith, not a powder factory",
    "leather": "leather work is nothing like mixing powder", "medicine": "medicines need licences and years of tests",
    "glass": "glass needs furnaces, not powder mixers", "clay": "{x} need{s} clay and hot ovens",
    "stone": "{x} need{s} a very different factory", "fuel": "fuel can't be mixed like powder",
    "instrument": "{x} need{s} craft workers, not powder mixers", "toy": "{x} need{s} a workshop, not powder mixers",
    "print": "{x} need{s} a printing press", "ice": "{x} need{s} cold rooms you don't have", "chem": "{x} {are} sold to factories",
}
LASTS_YEARS = ("{X} last{s} for years, so families wouldn't buy {it} every month.", "A family buys {x} once in many years, not every month.",
               "Homes may want {x}, but not a new lot each month.")


def _say(line: str, w: Words) -> str:
    for k, v in (("{x}", w.x), ("{X}", w.X), ("{s}", w.s), ("{it}", w.it), ("{they}", w.they), ("{are}", w.are), ("{do}", w.do)):
        line = line.replace(k, v)
    return line


def _made(made: str, w: Words) -> str:
    """How it's made, after a sentence that has already named it."""
    line = HOW_MADE[made]
    return _say(line.replace("{x}", "{they}") if line.startswith("{x}") else line.replace("{x}", "{it}"), w)


def monthly(g: dict, item: list, year: int) -> Optional[tuple[int, str]]:
    if g["k"] == "animal":
        return 3, _say("{X} are lovely to have, but no factory can make {it}.", Words(item[-1]))
    if g["k"] != "product":
        return None
    f, way, w = g["f"], item[0], Words(item[-1])
    often, made, rivals, home = f[:4]
    if "+" in f and any(t in f" {way} " for t in (" company ", " companies ", " makers ", " factory ", " factories ", " mill ", " mills ")):
        return None
    if made == "magic":
        return 3, _say("Everyone would want {it}, but nobody knows how to make {it}.", w)
    if made == "service":
        return 3, _say(_pick(way, "{X} {are} work done by people, so a factory can't put {it} in a packet.", "Families may pay for {x}, but a powder factory can't make {it}."), w)
    if g["y"] > year:
        return 3, _say(f"Not in {year}! Indian homes didn't have {{x}} yet.", w)
    goal = home == "yes" and often in ("day", "week", "month")
    can = made in ("mix", "soap")
    keeps = rivals == "few" or made == "soap"
    if goal and can and keeps:
        return _tier(3, "rare" in f), _say(_pick(way, "Homes use up {x} every few weeks, and your factory already mixes cleaning powder.",
                                                  "It fits the same factory, and homes that buy your powder need {x} too.",
                                                  "Shops could sell {x} right beside your powder, and homes need more each month."), w)
    if goal and can:
        return 2, _say(_pick(way, "Your factory could mix {it}, but strong old brands already sell {x}.", "Homes do buy {x}, but they stay with the brand they know."), w)
    if goal:
        seen = "often" if often == "day" else "every week" if often == "week" else "every month"
        keep = often == "day" or rivals == "strong" or made in ("plant", "food")
        why = _made(made, w)
        if keep:
            return 2, _say(_pick(way, f"{{X}} would sell {seen}, but {why}.", f"Many families buy {{x}} {seen}, but {why}."), w)
        return 3, _say(f"Some homes buy {{x}} {seen}, but {why}.", w)
    if can:
        return 2, _say(_pick(way, "Your factory could make {it}, but only a few homes buy {x} every month.", "It's a mix like your powder, but most families never buy {x}."), w)
    if often == "years":
        return 3, _say(_pick(way, *LASTS_YEARS), w)
    if often == "year":
        return 3, _say("One lot of {x} lasts a home most of a year, and " + _made(made, w) + ".", w)
    if often == "season":
        return 3, _say("Families buy {x} for a few weeks of the year, not every month.", w)
    return 3, _say("Only some homes buy {x}, and " + _made(made, w) + ".", w)


# ---------- "How could you make your powder cheaper, but not worse?" ----------

def save(g: dict, item: list, year: int) -> Optional[tuple[int, str]]:
    if g["k"] != "saving":
        return None
    f, phrase, way = g["f"], g["p"], item[0]
    if g["y"] > year:
        return 3, f"{phrase}, but in {year} it cost far too much to build."
    big, can, lasts = f[0] == "big", f[1] == "yes", f[2] == "yes" and "worse" not in f
    tier = 3 if "worse" in f else _tier(big + can + lasts, "rare" in f)
    if _whole(phrase):
        return tier, phrase + "."
    if tier == 0:
        return tier, phrase + _pick(way, ", and it saves money on every packet.", ", and few rivals would think of it.")
    return tier, phrase + "."


def less(g: dict, item: list, year: int) -> Optional[tuple[int, str]]:
    """Doing without something ("no free tea", "fewer cars"): a small, sensible saving."""
    if g["k"] == "way" and "yes" not in g["f"][:1]:
        return 2, "Spending less on that saves some money, but it's a small part of what a packet costs."
    if g["k"] == "product" and "magic" not in g["f"] and "+" not in g["f"]:
        w = Words(item[-1])
        return 2, f"Spending less on {w.x} is sensible, but the chemicals cost far more."
    return None


# ---------- "What could you make or sell with them?" (soda ash and salt) ----------

NO_USE = {
    "food": "{X} need{s} farms and kitchens, and hardly any salt or soda ash.", "drink": "{X} {are} mostly water and flavour, so your salt and soda ash wouldn't help.",
    "cloth": "{X} {are} cut and sewn from cloth, and your plants can't help with that.", "metal": "{X} {are} made of metal, which needs ore and furnaces, not salt.",
    "plastic": "{X} {are} moulded from plastic, and your plants don't make it.", "paper": "{X} {are} made from paper, which starts in a mill far from yours.",
    "wood": "{X} {are} made mostly of wood, so your salt and soda ash have no part in {it}.", "electric": "{X} need{s} electronics, and your plants make chemicals.",
    "machine": "{X} need{s} thousands of parts, and none of them is salt or soda ash.", "plant": "{X} grow{s} on farms, where too much salt does harm.",
    "animal": "Animals need a farmer, not a chemical plant.", "jewel": "{X} come{s} from mines and workshops, and use{s} no salt or soda ash.",
    "leather": "{X} use{s} no salt or soda ash.", "medicine": "{X} need{s} licences and years of tests, and very little of your salt.",
    "fuel": "{X} use{s} nothing that your plants make.", "stone": "{X} use{s} almost no salt or soda ash.", "service": "{X} need{s} people and skill, not soda ash or salt.",
    "magic": "That would be wonderful, but nobody knows how to make {it}.", "instrument": "{X} {are} made by craft workers, and need{s} no salt or soda ash.",
    "toy": "{X} {are} made in workshops, and need{s} no salt or soda ash.", "print": "{X} need{s} writers and printers, not soda ash or salt.",
    "mix": "Your plants could mix {it}, but {x} hardly use{s} any salt or soda ash.", "soap": "", "ice": "", "clay": "", "glass": "", "chem": "",
}


def use(g: dict, item: list, year: int) -> Optional[tuple[int, str]]:
    if g["k"] == "animal":
        w = Words(item[-1])
        return 3, _say("{X} may like to lick salt, but there's no steady business in {it}.", w)
    if g["k"] != "product":
        return None
    f, phrase, way, w = g["f"], g["p"], item[0], Words(item[-1])
    often, made, rivals = f[:3]
    if made == "soap":
        return 1, _say("Soap is made with your chemicals, and homes buy {x} all year.", w)
    if phrase:
        line = _say(phrase, w)
        if "+" in f:
            tier = 2 if rivals == "few" and "rare" not in f else _tier(3, "rare" in f)
            if tier == 2:
                return 2, line + ", but only a few people buy that."
            return tier, line + _pick(way, ", and that need comes back all year.", ", so they'd order from you again and again.", ", and you have plenty of it.")
        tail = {"food": "cooking is a new trade for you", "clay": "the clay and ovens would be new to you", "metal": "a metal plant costs a fortune", "plastic": "giant companies already make it far more cheaply", "leather": "stitching leather is a new trade for you", "stone": "it's a very small use"}.get(made, "it's a very small use")
        return 2, f"{line}, but {tail}."
    why = _say(NO_USE[made], w)
    return (2 if made == "mix" and rivals != "few" else 3), why


# ---------- "What could you mix in?" and "What could you sell it as?" (days with their own file, phase 30) ----------

def mix(g: dict, item: list, year: int) -> Optional[tuple[int, str]]:
    """Something to stretch a sweet with. The good ones are written by hand, so what is left here is a stretch itself."""
    if g["k"] not in ("animal", "product"):
        return None
    w, way = Words(item[-1]), item[0]
    if g["k"] == "animal":
        return 3, _say("{X} belong on the farm, not in a sweet.", w)
    made = g["f"][1]
    if made == "magic":
        return 3, _say("Everyone would buy a sweet with {it}, but nobody knows how to make {it}.", w)
    if made == "food":
        return 3, _say(_pick(way, "You could mix {it} in, but {x} and chocolate would taste odd together.", "{X} could fill the mix, but a little cocoa would get lost in {it}."), w)
    if made in ("drink", "plant"):
        return 3, _say("{X} with a little cocoa would taste odd, and it wouldn't keep for weeks.", w)
    if made in ("mix", "soap", "chem", "medicine"):
        return 3, _say("Nobody should eat {x}, so it can't go in a sweet.", w)
    return None


def reach(g: dict, item: list, year: int) -> Optional[tuple[int, str]]:
    """What a stretching arm could be sold as, for whom, or where."""
    way = item[0]
    if g["k"] in ("animal", "product"):
        w = Words(item[-1])
        if g["k"] == "animal":
            return 3, _say("It could reach {x}, but few homes would buy an arm for that.", w)
        if g["f"][1] in ("food", "drink", "plant", "service", "jewel", "fuel"):
            return None
        return 3, _say(_pick(way, "People may want {x}, but this arm can't do that job.", "It would be a poor choice for {x}, because all it does is stretch and grab."), w)
    if g["k"] == "people" and "hard" not in g["f"]:
        return 2, "They might find it handy, but that's far fewer buyers than all the homes with children."
    if g["k"] == "place" and g["f"][0] != "nobody" and not g["y"] and "closed" not in g["f"]:
        return 2, "It could be handy there, but each one needs only one or two."
    return None


def plan(g: dict, item: list, year: int) -> Optional[tuple[int, str]]:
    """A question about what to do: its own list and hints answer it, and the dictionary has nothing to add."""
    return None


Rule = Callable[[dict, list, int], Optional[tuple[int, str]]]
RULES: dict[str, Rule] = {"sell": sell, "win": win, "monthly": monthly, "save": save, "use": use, "mix": mix, "reach": reach, "plan": plan}
# A few words change what is being asked of an idea.
TWISTS: dict[str, tuple[frozenset[str], Rule]] = {
    "win": (frozenset("free gift gifts give giving with inside".split()), gift),
    "save": (frozenset("no less fewer stop without cut remove reduce cheaper save".split()), less),
}


def cities(rule: str) -> list[tuple[str, int, str]]:
    if rule != "sell":
        return []
    lists = book()["lists"]
    return [(c, 3, _pick(c, f"{_cap(c)} is a big place, so you'd still need to choose one street to start on.", f"Where in {_cap(c)}? A good plan names one spot.")) for c in lists["india"]] + [
        (c, 3, "It's too far to send powder when nobody at home knows it yet.") for c in lists["world"]]


VAGUE = ("That points the right way, but what exactly would you do first?", "A good start, but a plan needs one clear step.")


def _answers(rule: Rule, year: int, mark: str) -> list[dict]:
    out = []
    n = 0
    for g in book()["groups"]:
        for item in g["i"]:
            n += 1
            vague = item[0].startswith("?")
            item = [item[0].lstrip("?"), *item[1:]]
            got = rule(g, item, year)
            if got is not None and vague:
                got = 2, _pick(item[0], *VAGUE)
            if got is not None:
                why = got[1] if got[1].endswith((".", "!", "?")) else got[1] + "."
                out.append({"id": f"{mark}{n}", "tier": got[0], "why": why, "say": [item[0]], "name": item[-1] if g["k"] in ("product", "animal") else item[0], **({"vague": True} if vague else {})})
    return out


@lru_cache(maxsize=16)
def ideas(rule: str, year: int) -> tuple[dict, ...]:
    """Every idea this question can grade, with its score and its reason."""
    out = _answers(RULES[rule], year, "x")
    out += [{"id": f"c{i}", "tier": t, "why": why, "say": [c], "name": c.title(), "vague": True} for i, (c, t, why) in enumerate(cities(rule))]
    return tuple(out)


# When only the shape of the sentence is known: "reduce the ...", "our own ...".
SHAPES = {
    "cut": (2, "Every small saving helps, but the chemicals are most of what a packet costs."),
    "own": (2, "Doing it yourself keeps a supplier's profit, but it only helps if the powder needs a lot of it."),
    "people": (3, "Fewer people can't run the same factory for long."),
    # The right kind of idea, with no line of its own: broad, so 25.
    "sell": (3, "You might sell a few packets that way, but a good plan names a place where many families meet."),
    "win": (3, "That could help a little, but what would make a stranger stop doubting?"),
    "monthly": (3, "Some homes do buy that, but it's far from what a washing powder factory can make."),
    "save": (3, "That might help a little, but which cost of the packet would it cut?"),
    "use": (3, "Someone does buy that, but salt and soda ash are no real part of it."),
}


@lru_cache(maxsize=8)
def kinds(rule: str) -> frozenset[str]:
    """Everyday nouns of the kind this question asks for."""
    lists = book()["lists"]
    want = {"sell": ("who", "where"), "monthly": ("what",), "use": ("what", "where")}.get(rule, ())
    return frozenset(w for k in want for w in lists[k])


def shapes() -> tuple[dict, ...]:
    return tuple({"id": f"s-{k}", "tier": t, "why": why, "say": [f"shape {k}"], "vague": True} for k, (t, why) in SHAPES.items())


@lru_cache(maxsize=16)
def hints(rule: str) -> tuple:
    return tuple((tuple(frozenset(p) for p in parts), target) for parts, target in book()["hints"].get(rule, []))


@lru_cache(maxsize=16)
def twisted(rule: str, year: int) -> tuple[dict, ...]:
    return tuple(_answers(TWISTS[rule][1], year, "t")) if rule in TWISTS else ()
