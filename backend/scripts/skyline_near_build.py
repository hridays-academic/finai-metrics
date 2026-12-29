"""Builds backend/data/skyline_near.json (phase 42): which everyday words mean nearly the same, from WordNet 3.1 (a free dictionary;
licence: data/WORDNET_LICENSE.txt). Run from backend/, with the unpacked WordNet "dict" folder:

    python scripts/skyline_near_build.py <folder>

Each word keeps the numbers of its commonest meanings and of what each is a kind of. Two words with a meaning in common are the same
thing said twice ("lorry", "truck"); two with the same parent are close ("mug", "cup"). services/skyline_near.py uses it. No AI."""
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from app.services import skyline_rules  # noqa: E402
from app.services.skyline_meaning import bare  # noqa: E402

OUT = HERE.parent / "data" / "skyline_near.json"
SENSES = {"noun": 2, "verb": 2, "adj": 1}
WIDE = 40  # a parent with more children than this says too little ("artifact", "device")


def main() -> None:
    folder = Path(sys.argv[1])
    common, rest = skyline_rules.real_words()
    parents, children = {}, {}
    for pos in SENSES:
        for line in (folder / f"data.{pos}").read_text().splitlines():
            if line.startswith("  "):
                continue
            p = line.partition(" | ")[0].split()
            at = 4 + 2 * int(p[3], 16)
            up = [pos[0] + p[at + 2 + 4 * i] for i in range(int(p[at])) if p[at + 1 + 4 * i] in ("@", "@i", "&")]
            parents[pos[0] + p[0]] = up
            for u in up:
                children[u] = children.get(u, 0) + 1
    ids, out = {}, {}
    for pos, most in SENSES.items():
        for line in (folder / f"index.{pos}").read_text().splitlines():
            p = line.split()
            if line.startswith("  ") or "_" in p[0] or p[0] not in common and p[0] not in rest:
                continue
            same, up = out.setdefault(bare(p[0]), (set(), set()))
            for s in [pos[0] + x for x in p[-int(p[2]):][:most]]:
                sign = -1 if pos == "verb" else 1  # (doing words have numbers below zero)
                same.add(sign * ids.setdefault(s, len(ids) + 1))
                up |= {sign * ids.setdefault(u, len(ids) + 1) for u in parents[s] if children.get(u, 0) <= WIDE}
    OUT.write_text(json.dumps({"note": "Built by scripts/skyline_near_build.py from WordNet 3.1.", "words": {w: [sorted(a), sorted(b)] for w, (a, b) in sorted(out.items())}},
                              separators=(",", ":")) + "\n", encoding="utf-8")
    print(len(out), "words")


if __name__ == "__main__":
    main()
