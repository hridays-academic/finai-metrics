"""Builds backend/data/skyline_things.json (phase 38): everyday words and what kind of thing each one is, from WordNet 3.1.
Run from backend/, with the unpacked WordNet "dict" folder: python scripts/skyline_things_build.py <folder>

WordNet is a free dictionary from Princeton (licence: data/WORDNET_LICENSE.txt) in which every noun says what it is a kind of:
gazpacho, soup, dish, food. We keep only the words that belong to a kind in skyline_lessons/kinds.txt, with how many steps
away each kind is. No AI, and nothing is looked up while somebody plays.
"""
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent / "skyline_lessons"
OUT = Path(__file__).resolve().parent.parent / "data" / "skyline_things.json"
SENSES = 2  # a word's commonest meanings come first


def load(folder: Path) -> tuple[dict, dict]:
    things, words = {}, {}
    for line in (folder / "data.noun").read_text().splitlines():
        if line.startswith("  "):
            continue
        p = line.partition(" | ")[0].split()
        at = 4 + 2 * int(p[3], 16)
        things[p[0]] = [p[at + 2 + 4 * i] for i in range(int(p[at])) if p[at + 1 + 4 * i] in ("@", "@i")]
    for line in (folder / "index.noun").read_text().splitlines():
        if not line.startswith("  "):
            p = line.split()
            words[p[0]] = p[-int(p[2]):]
    return things, words


def main() -> None:
    things, words = load(Path(sys.argv[1]))
    kinds, home, count = {}, {}, set()
    for line in (HERE / "kinds.txt").read_text(encoding="utf-8").splitlines():
        if line.startswith("countable: "):
            count = set(line.split()[1:])
        elif line.strip() and not line.startswith("#"):
            name, one, many, senses, items = [x.strip() for x in line.split("|")]
            kinds[name] = {"one": one, "many": many, "items": items.split()}
            for s in senses.split():
                word, n = s.split("#")
                home.setdefault(words[word][int(n) - 1], []).append(name)
    assert count <= set(kinds), count - set(kinds)
    for k in count:
        kinds[k]["count"] = True

    def climb(thing: str) -> dict[str, int]:
        found, edge, steps, seen = {}, [thing], 0, set()
        while edge:
            for x in edge:
                for k in home.get(x, ()):
                    found.setdefault(k, steps)
            seen |= set(edge)
            edge, steps = [y for x in edge for y in things[x] if y not in seen], steps + 1
        return found

    latin = {w for w in words if w.startswith(("genus_", "family_", "order_", "class_", "subfamily_"))}
    names, out = list(kinds), {}
    for word, senses in words.items():
        told = [climb(s) for s in senses[:SENSES]]
        # A name of two or three words is kept even with no kind of ours: "traffic jam" must not be read as a jam.
        if any(told) and word.count("_") < 4 or 0 < word.count("_") < 3 and word.replace("_", "").isalpha() and word not in latin:
            out[word.replace("_", " ")] = "" if not any(told) else "|".join(",".join(f"{names.index(k)}.{n}" for k, n in t.items()) for t in told)
    OUT.write_text(json.dumps({"note": "Built by scripts/skyline_things_build.py from WordNet 3.1 (data/WORDNET_LICENSE.txt).", "kinds": kinds, "words": out},
                              ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(len(kinds), "kinds;", len(out), "words;", OUT.stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main()
