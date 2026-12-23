"""How the matcher treats 750 typed answers from different kinds of players (phase 28).
The answers in tests/skyline_players/ were written before the dictionary was; those in second/ to fifth/ after it, unseen, to
check it wasn't only tuned to the first set. day2/ and day3/ (phase 30) hold 150 a question for the later days, written
before their lists.
Run from backend/: python scripts/skyline_players.py [question] [--day2] [--all] [--grades]
"""
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
BAD = ("nonsense", "offtopic")


def players(q: int, folder: str = "") -> list[tuple[str, str]]:
    out, kind = [], ""
    for line in (ROOT / "tests" / "skyline_players" / folder / f"q{q}.txt").read_text(encoding="utf-8").splitlines():
        if line.startswith("#"):
            kind = line[1:].strip()
        elif line.strip():
            out.append((kind, line.strip()))
    return out


def check(q: int, outcome, folder: str = "") -> tuple[Counter, list[tuple[str, str, str]]]:
    """outcome(question, text) -> "graded" | "unsure" | "real" | "unknown" | "blocked"."""
    n, wrong = Counter(), []
    for kind, text in players(q, folder):
        got = outcome(q, text)
        good = kind not in BAD
        n["sensible" if good else kind] += 1
        # "Did you mean" one tap away from a grade counts as taken.
        if good and got in ("graded", "unsure"):
            n["sensible taken"] += 1
        elif good or got in ("graded", "unsure"):
            wrong.append((kind, text, got))
            n["wrong " + ("sensible" if good else kind)] += 1
    return n, wrong


if __name__ == "__main__":
    from app.services import skyline

    n_day = next((int(a[5:]) for a in sys.argv if a.startswith("--day")), 1)
    turns = skyline.typed_turns(n_day)

    def outcome(q, text):
        m, _ = skyline.read_typed(turns[q - 1], text)
        return "graded" if m.status == "accepted" else m.status

    folder = next((f for f in ("second", "third", "fourth", "fifth") if f"--{f}" in sys.argv), "" if n_day == 1 else f"day{n_day}" + ("-second" if "--unseen" in sys.argv else ""))
    for q in [int(a) for a in sys.argv[1:] if a.isdigit()] or range(1, 6):
        n, wrong = check(q, outcome, folder)
        print(f"Q{q}: {n['sensible taken']} of {n['sensible']} sensible taken; nonsense graded {n['wrong nonsense']} of {n['nonsense']}, off-topic graded {n['wrong offtopic']} of {n['offtopic']}")
        if "--grades" in sys.argv:
            for kind, text in players(q, folder):
                m, by = skyline.read_typed(turns[q - 1], text)
                a = by.get(m.answer) if m.answer else None
                print("   ", kind[:7], text, f"{[100, 85, 50, 25][a['tier']]} [{m.said}] {a['why']}" if a else f"{m.status} {[by[c]['say'][0] for c in m.choices]}", sep=" | ")
        if "--all" in sys.argv:
            for w in wrong:
                print("   ", *w, sep=" | ")
