"""Phase 43: what five people would type, run through the marker. Run from backend/:
    python scripts/skyline_people.py [before|after|...] [day.question]
Prints every answer that was refused or not known: a person decides if it was sensible."""
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from app.services import skyline_lessons as L  # noqa: E402

DIR = Path(__file__).resolve().parent.parent / "tests" / "skyline_lessons" / "people"


def main() -> None:
    args = sys.argv[1:]
    only = next((a for a in args if re.fullmatch(r"\d+\.\d", a)), None)
    name = next((a for a in args if a.isalpha()), "after")
    turns = {f"{d['n']}.{i}": tr for d in L.days() for i, tr in enumerate(d["turns"], 1)}
    now, said, bad = None, 0, 0
    for line in (DIR / f"{name}.txt").read_text(encoding="utf-8").splitlines():
        if head := re.match(r"(\d+\.\d)(\??) \| (.*)", line):
            now = head[1]
            continue
        if line.startswith("#") or now is None or (only and now != only):
            continue
        who, answers = line.split(" | ", 1)
        for x in answers.split(" ; "):
            m, by = L.read(turns[now], x)
            said += 1
            a = by.get(m.answer) if m.answer else None
            if m.status != "accepted":
                bad += 1
                print(f"{now} {who} {x!r:42} {m.status:9} {a['why'] if a else ' / '.join(by[c]['say'][0] for c in m.choices)}")
    print(f"{said} answers, {said - bad} accepted, {bad} not")


if __name__ == "__main__":
    main()
