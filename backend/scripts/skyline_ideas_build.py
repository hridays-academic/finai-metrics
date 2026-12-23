"""Builds backend/data/skyline_ideas.json and skyline_words.txt: the ideas a player might type, with simple facts (phase 28).

Hand-written families are in scripts/skyline_ideas/. Everyday nouns are added from WordNet 3.1 (Princeton University,
open licence: docs/claude/assets.md), which also gives the list of real words that tells "real, but not an answer"
from nonsense. No AI.

Run from backend/: python scripts/skyline_ideas_build.py <WordNet dict folder>
"""
import json
import re
import sys
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
from app.services.skyline_match import raw_joined  # noqa: E402

SRC = Path(__file__).resolve().parent / "skyline_ideas"
SMALL = set("of for in to with a an the by from at on that and no my their".split())

# Nouns with no plural of their own, although the family's first word is a plural.
MASS = set("""luggage cutlery crockery machinery foil jewellery furniture equipment electricity glassware cookware innerwear
    underwear wool yarn thread rope wax cotton paper chess carrom ludo lego glitter gulal chalk water milk sand gravel lime
    plaster gypsum concrete asphalt tar stone marble granite gold silver coal charcoal petrol diesel fuel firewood hay fodder
    paan ice metal copper zinc uranium lithium bauxite aluminum aluminium steel fabric denim silk batik leather brine sauerkraut
    kimchi slime enamel glaze porcelain pottery soda acid lye alkali sodium hydrogen rubber plastic vinyl polythene silicone
    pvc cloth textile ammunition tuna meat chicken mutton ham bacon beef pork fish seafood vermicelli sevai semiya poha daliya
    sev chivda bhujia farsan mixture namkeen achar achaar ketchup mustard chutney mayonnaise maggi pasta macaroni spaghetti cereal
    porridge muesli paneer cheese margarine popcorn soup pizza fast music coaching training travel tourism farming ai upi crypto
    bitcoin wifi money cash currency beer wine alcohol whisky whiskey rum liquor vodka daru weed opium bhang poison""".split())


def plural(w: str) -> str:
    head, _, last = w.rpartition(" ")
    if last in ("sheep", "deer", "fish"):
        return w
    if last.endswith("y") and last[-2:-1] not in "aeiou":
        last = last[:-1] + "ies"
    elif last.endswith(("s", "x", "ch", "sh")):
        last += "es"
    elif last.endswith("fe"):
        last = last[:-2] + "ves"
    else:
        last += "s"
    return f"{head} {last}".strip()


ENDS_S = set("glass gas brass dress canvas asparagus molasses compass harness mattress hibiscus citrus ibis chess grass moss".split())
NO_S = set("sheep fish salmon people women men children mice teeth geese police cattle crockery noodles".split())


def is_plural(w: str) -> bool:
    last = w.split()[-1]
    return last in ("sheep", "deer", "people", "women", "men", "children", "police", "cattle") or (last.endswith("s") and not last.endswith("ss") and last not in ENDS_S)


BUYERS = set("company companies factory factories makers maker mill mills industry units people sellers exporters plant plants farms".split())
COUNTED = set("cloth metal wood electric machine toy instrument jewel leather glass animal clay".split())


def labels(words: list[str], facts: list[str]) -> list[str]:
    """What each way of saying it is called in a sentence: itself, in the plural when it has one."""
    head, have = words[0], set(words)
    counted = not facts or bool(COUNTED & set(facts[1:2]))
    out = []
    for w in words:
        parts = w.split()
        if w != head and BUYERS & set(parts) and not ("buyers" in facts and is_plural(w)):
            out.append(head)
        elif {"salt", "stables", "zoos"} & set(parts) and "animal" in facts:
            out.append(head)
        elif len(parts) > 3 or SMALL & set(parts) or parts[-1] in ("wala", "wale"):
            out.append(head)
        elif is_plural(w) or parts[-1] in MASS or w in MASS:
            out.append(w)
        elif plural(w) in have:
            out.append(plural(w))
        elif is_plural(head) and counted:
            out.append(plural(w))
        else:
            out.append(w)
    return out


def header(line: str) -> tuple[list[str], str]:
    facts, _, phrase = line[1:].partition(" : ")
    return facts.replace(":", " ").split(), phrase.strip()


def groups(name: str):
    facts, phrase, ideas = [], "", []
    for line in (SRC / f"{name}.txt").read_text(encoding="utf-8").splitlines():
        if not line.strip() or line.startswith("#"):
            continue
        if line.startswith("@"):
            if ideas:
                yield facts, phrase, ideas
            facts, phrase = header(line)
            ideas = []
        else:
            ideas.append(line.strip())
    yield facts, phrase, ideas


def since_of(facts: list[str]) -> int:
    return int(facts[facts.index("since") + 1]) if "since" in facts else 0


PERSON = re.compile(r"(workers?|men|man|people|families|couples?|brides?|mothers?|parents|ists?|ers|masons|bachelors|tenants|mechanics?|sonar|mochi|cobbler"
                    r"|nai|rafugar|rangrez|sellers?|merchants?|vendors?|dyer|mender|weds|wala|ghosts?|units|lines|camp|hero|weaver)$")


def place_name(way: str, name: str) -> str:
    """What a place is called after "at": itself, unless it's a person or a whole phrase."""
    parts = way.split()
    if len(parts) > 3 or SMALL & set(parts) or {"where", "when", "under", "outside", "inside", "main", "public", "bottom"} & set(parts) or (PERSON.search(way) and "quarters" not in way and "corner" not in way):
        return name
    return way if is_plural(way) else plural(way)


def spoken(kind: str) -> list[dict]:
    """Places and people: "name | other ways", the name is used in sentences."""
    out = []
    for facts, phrase, rows in groups(kind + "s" if kind == "place" else kind):
        g = {"k": kind, "f": [x for x in facts if not x.isdigit() and x != "since"], "y": since_of(facts), "p": phrase, "i": []}
        for row in rows:
            name, _, rest = row.partition("|")
            name = name.strip()
            for way in [name] + [x.strip() for x in rest.split(",") if x.strip()]:
                way, _, year = way.partition("@")
                item = [way.strip(), place_name(way.strip(), name) if kind == "place" and facts[0] != "nobody" else name]
                if year:
                    item.append(int(year))
                g["i"].append(item)
        out.append(g)
    return out


def listed(kind: str) -> list[dict]:
    """Products, ways and savings: "a=b=c", each its own idea."""
    out = []
    for facts, phrase, rows in groups(kind + "s"):
        g = {"k": kind, "f": [x for x in facts if not x.isdigit() and x != "since"], "y": since_of(facts), "p": phrase, "i": []}
        for row in rows:
            for item in row.split(", ") if kind == "product" else [row]:
                words = [w.strip() for w in item.split("=") if w.strip()]
                names = labels(words, facts) if kind in ("product", "animal") else words
                g["i"] += [[w, n] if w != n else [w] for w, n in zip(words, names)]
        out.append(g)
    return out


# ---------- WordNet ----------

# A family of nouns -> the facts its members share. The first (commonest) meaning of a word must be in the family.
FAMILIES = [
    ("foodstuff.n food_product.n baked_goods.n dish.n meat.n", "day food many yes"),
    ("edible_fruit.n vegetable.n condiment.n sweet.n nut.n cheese.n", "day food many yes"),
    ("beverage.n", "day drink strong yes"),
    ("footwear.n", "years leather many yes"),
    ("clothing.n headdress.n garment.n", "years cloth many yes"),
    ("bedclothes.n linen.n", "years cloth many yes"),
    ("furniture.n", "years wood many yes"),
    ("musical_instrument.n", "years instrument many some"),
    ("toiletry.n cosmetic.n", "month mix strong some"),
    ("jewelry.n gem.n", "years jewel many some"),
    ("kitchen_utensil.n crockery.n cutlery.n cooking_utensil.n", "years metal many yes"),
    ("hand_tool.n power_tool.n", "years metal many some"),
    ("electronic_equipment.n home_appliance.n", "years electric strong some"),
    ("wheeled_vehicle.n craft.n", "years machine strong some"),
    ("weapon.n", "years machine strong no"),
    ("sports_equipment.n plaything.n", "years toy many some"),
    ("medicine.n", "month medicine strong some"),
    ("book.n", "years print many some"),
]


class WordNet:
    def __init__(self, folder: Path):
        self.hyper, self.first, self.tags = {}, {}, defaultdict(int)
        self.where = {}
        for line in (folder / "data.noun").read_text().splitlines():
            if line.startswith(" "):
                continue
            p = line.split(" | ")[0].split()
            n = int(p[3], 16)
            at = 4 + 2 * n
            ptrs = [(p[at + 1 + 4 * i], p[at + 2 + 4 * i]) for i in range(int(p[at]))]
            self.hyper[p[0]] = [o for s, o in ptrs if s in ("@", "@i")]
            for i in range(n):
                self.where.setdefault(p[4 + 2 * i].lower(), []).append(p[0])
        for line in (folder / "index.noun").read_text().splitlines():
            if not line.startswith(" "):
                p = line.split()
                self.first[p[0]] = p[-int(p[2])]
        self.pos = {}
        for line in (folder / "index.sense").read_text().splitlines():
            key, _, _, tag = line.split()
            lemma, _, sense = key.partition("%")
            self.tags[lemma] += int(tag)
            if sense[0] == "1":
                self.pos[lemma] = self.pos.get(lemma, 0) + int(tag)

    def under(self, synset: str) -> set[str]:
        seen, todo = set(), [synset]
        while todo:
            s = todo.pop()
            if s not in seen:
                seen.add(s)
                todo += self.hyper.get(s, [])
        return seen


def from_wordnet(wn: WordNet, taken: set[str]) -> list[dict]:
    roots = []
    for names, facts in FAMILIES:
        roots.append(({wn.first[n[:-2]] for n in names.split() if n[:-2] in wn.first}, facts))
    skip = set((SRC / "skip.txt").read_text(encoding="utf-8").split("\n")) if (SRC / "skip.txt").exists() else set()
    found = defaultdict(list)
    for lemma, syn in sorted(wn.first.items()):
        text = lemma.replace("_", " ")
        if len(text) < 3 or not re.fullmatch(r"[a-z]+( [a-z]+)?", text) or text in skip or raw_joined(text) in taken:
            continue
        # Everyday words only: seen at least once in WordNet's counted texts, and mostly as a noun.
        if not wn.tags[lemma] or wn.pos.get(lemma, 0) * 2 < wn.tags[lemma]:
            continue
        up = wn.under(syn)
        for root, facts in roots:
            if up & root:
                found[facts].append(text)
                break
    out = []
    for facts, words in found.items():
        mass = " food " in f" {facts} " or " drink " in facts or " mix " in facts or " medicine " in facts
        out.append({"k": "product", "f": facts.split(), "y": 0, "p": "", "wn": 1,
                    "i": [[w] if mass or is_plural(w) else [w, plural(w)] for w in words]})
    return out


def hints(extra: str = "") -> dict[str, list]:
    """rule -> [[word lists...], target] with the classes written out. extra: a typed day's own hints, which may use them."""
    classes, out, rule = {}, {}, ""
    for line in [*(SRC / "hints.txt").read_text(encoding="utf-8").splitlines(), *extra.splitlines()]:
        if not line or line.startswith("#"):
            continue
        if line.startswith("*") and " = " in line:
            name, _, words = line.partition(" = ")
            classes[name] = words.split()
        elif line.startswith("["):
            rule = line.strip("[]")
            out[rule] = []
        else:
            left, _, target = line.partition(" => ")
            parts = []
            for part in left.split(","):
                parts.append(sorted({x for w in part.split() for x in ([w] if w == "*" or not w.startswith("*") else classes[w])}))
            out[rule].append([parts, target.strip()])
    return out


def main() -> None:
    wn = WordNet(Path(sys.argv[1]))
    out = spoken("place") + spoken("people") + listed("product") + listed("way") + listed("saving") + listed("animal")
    taken = {raw_joined(i[0]) for g in out for i in g["i"]}
    out += from_wordnet(wn, taken)
    lists = {}
    for name in ("cities", "blocked"):
        key = None
        for line in (SRC / f"{name}.txt").read_text(encoding="utf-8").splitlines():
            if line.startswith("@"):
                key = line[1:].strip()
                lists[key] = []
            elif line and not line.startswith("#"):
                lists[key] += [w.replace("_", " ") for w in line.split()]
    # Everyday nouns by what they are, for ideas with no line of their own.
    kinds = {}
    for name, roots in (("who", "person.n"), ("where", "structure.n building.n way.n vehicle.n facility.n geographical_area.n"), ("what", "artifact.n substance.n food.n")):
        want = {wn.first[r[:-2]] for r in roots.split()}
        kinds[name] = sorted(w for w, syn in wn.first.items() if re.fullmatch(r"[a-z]{3,}", w) and wn.pos.get(w, 0) and wn.pos[w] * 2 >= wn.tags[w] and wn.under(syn) & want)
    kinds["what"] = [w for w in kinds["what"] if w not in set(kinds["where"])]
    data = {"note": "Built by scripts/skyline_ideas_build.py; edit scripts/skyline_ideas/. Reasons are written by app/services/skyline_rules.py. DRAFT.",
            "groups": out, "hints": hints(), "lists": {k: sorted(set(v)) for k, v in (lists | kinds).items()}}
    path = ROOT / "data" / "skyline_ideas.json"
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace('{"k"', '\n{"k"') + "\n", encoding="utf-8")
    real = sorted(w for w, n in wn.tags.items() if n and re.fullmatch(r"[a-z]{3,}", w))
    # The second line: every other single word in WordNet, for telling a real word from nonsense.
    rest = sorted(w for w in wn.tags if re.fullmatch(r"[a-z]{4,}", w) and not wn.tags[w])
    (ROOT / "data" / "skyline_words.txt").write_text(" ".join(real) + "\n" + " ".join(rest) + "\n", encoding="utf-8")
    count = defaultdict(int)
    for g in out:
        count[g["k"] + (" (WordNet)" if g.get("wn") else "")] += len(g["i"])
    print({k: len(v) for k, v in kinds.items()}, dict(count), "total", sum(count.values()), "| real words", len(real), "|", path.stat().st_size // 1000, "KB")


if __name__ == "__main__":
    main()
