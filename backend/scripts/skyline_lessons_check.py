"""How well Skyline's idea questions mark typed answers (phase 33). Run from backend/:
    python scripts/skyline_lessons_check.py [day.question] [--all] [--grades]

tests/skyline_lessons/day<n>/q<t>.txt holds answers written before the lists, under "# right" and "# wrong" headings.
--all lists every miss; --grades prints every answer with its score and reason, to be read by a person.
"""
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from app.services import skyline_lessons as L  # noqa: E402

TESTS = Path(__file__).resolve().parent.parent / "tests" / "skyline_lessons"


def typed(path: Path) -> dict[str, list[str]]:
    out: dict[str, list[str]] = {"right": [], "wrong": []}
    part = None
    for line in path.read_text(encoding="utf-8").splitlines():
        head = re.match(r"# (right|wrong)", line)
        if head:
            part = head[1]
        elif line.strip() and not line.startswith("#") and part:
            out[part] += [x.strip() for x in line.split(" | ") if x.strip()]
    return out


def check(n: int, t: int, folder: str = "day") -> dict:
    tr = next(d for d in L.days() if d["n"] == n)["turns"][t - 1]
    path = TESTS / f"{folder}{n}" / f"q{t}.txt"
    said = typed(path)
    out = {"n": n, "t": t, "right": len(said["right"]), "wrong": len(said["wrong"]), "missed": [], "let_in": [], "asked": 0, "grades": []}
    for kind in ("right", "wrong"):
        for x in said[kind]:
            m, by_id = L.read(tr, x)
            a = by_id.get(m.answer) if m.answer else None
            # "Did you mean" counts as accepted for a right answer (one tap away), never for a wrong one.
            ok = m.status in ("accepted", "unsure")
            out["grades"].append((kind, x, m.status, [100, 85, 50, 25][a["tier"]] if m.status == "accepted" else "-", (a["say"][0] + ": " + a["why"]) if a else " / ".join(by_id[c]["say"][0] for c in m.choices)))
            if kind == "right" and not ok:
                out["missed"].append((x, a["why"] if a else m.status))
            out["asked"] += m.status == "unsure" and kind == "right"
            if kind == "wrong" and m.status == "accepted":
                out["let_in"].append((x, out["grades"][-1][4]))
    return out


def main() -> None:
    args = sys.argv[1:]
    only = next((a for a in args if re.fullmatch(r"\d+\.\d", a)), None)
    folder = "niche" if "--niche" in args else "fresh" if "--fresh" in args else "unseen" if "--unseen" in args else "last" if "--last" in args else "final" if "--final" in args else "day"
    total = [0, 0, 0, 0]
    for d in L.days():
        for t in range(1, 6):
            if only and only != f"{d['n']}.{t}" or not (TESTS / f"{folder}{d['n']}" / f"q{t}.txt").exists():
                continue
            r = check(d["n"], t, folder)
            for i, v in enumerate((r["right"], len(r["missed"]), r["wrong"], len(r["let_in"]))):
                total[i] += v
            print(f"{d['n']}.{t} {d['turns'][t - 1]['idea']:<24} right {r['right'] - len(r['missed'])}/{r['right']} ({100 - 100 * len(r['missed']) / r['right']:.1f}%)  asked {r['asked']}  wrong let in {len(r['let_in'])}/{r['wrong']}")
            if "--all" in args:
                for x, why in r["missed"]:
                    print("   missed:", x, "|", why)
                for x, why in r["let_in"]:
                    print("   LET IN:", x, "|", why)
            if "--grades" in args:
                for g in r["grades"]:
                    print("   ", " | ".join(map(str, g)))
    print(f"all: {100 - 100 * total[1] / total[0]:.1f}% of {total[0]} right answers accepted; {100 * total[3] / total[2]:.1f}% of {total[2]} wrong ones let in")


if __name__ == "__main__":
    main()
