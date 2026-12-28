"""Builds backend/data/skyline_forms.json: words that name the same action. "Tester" is somebody who tests, "decoration" is what
you do when you decorate. From WordNet 3.1, like skyline_things.json (licence: data/WORDNET_LICENSE.txt).
Run from backend/, with the unpacked WordNet "dict" folder: python scripts/skyline_forms_build.py <folder>
"""
import json
import sys
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "data" / "skyline_forms.json"
ACT, PERSON = "04", "18"  # WordNet's own shelves: things done, and people


def main() -> None:
    folder = Path(sys.argv[1])
    verbs = {}
    for line in (folder / "data.verb").read_text().splitlines():
        if not line.startswith("  "):
            p = line.partition(" | ")[0].split()
            verbs[p[0]] = [p[4 + 2 * i].lower() for i in range(int(p[3], 16))]
    out: dict[str, dict[str, str]] = {ACT: {}, PERSON: {}}
    for line in (folder / "data.noun").read_text().splitlines():
        if line.startswith("  "):
            continue
        p = line.partition(" | ")[0].split()
        if p[1] not in out:
            continue
        n = int(p[3], 16)
        nouns = [p[4 + 2 * i].lower() for i in range(n)]
        at = 5 + 2 * n
        for i in range(int(p[at - 1])):
            sign, where, pos, which = p[at + 4 * i : at + 4 * i + 4]
            if sign != "+" or pos != "v" or which == "0000":
                continue
            noun, verb = nouns[int(which[:2], 16) - 1], verbs[where][int(which[2:], 16) - 1]
            # Only a word made from the verb ("tester" from "test"), never one that merely has to do with it.
            if noun.isalpha() and verb.isalpha() and noun != verb and noun[:3] == verb[:3] and len(noun) > len(verb) - 2 and not noun.endswith("ing"):
                best = out[p[1]].get(noun)
                if best is None or len(verb) < len(best):
                    out[p[1]][noun] = verb
    one = sorted({v for vs in verbs.values() for v in vs if v.isalpha()})
    OUT.write_text(json.dumps({"note": "Built by scripts/skyline_forms_build.py from WordNet 3.1.", "who": dict(sorted(out[PERSON].items())), "act": dict(sorted(out[ACT].items())), "verbs": " ".join(one)},
                              ensure_ascii=False, indent=0) + "\n", encoding="utf-8")
    print(len(out[PERSON]), "people,", len(out[ACT]), "things done,", len(one), "verbs,", OUT.stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main()
