"""The answers worth judging after launch: what nobody's list knew, and what players thought was scored too low, most common first
(phase 42). There is never a player in it: only the question, the words and how often they came. Run from backend/:

    python scripts/skyline_review.py review.json > judge.txt     # the admin's review, saved from the site (see the recipe)
    python scripts/skyline_review.py > judge.txt                 # or the local test database (LEAGUE_TEST_DATABASE_URL)
    python scripts/skyline_review.py --add judge.txt             # after judging: puts the finished rows in the wide lists

Each row starts "? | Why. | the answer". Judging a row means putting 25, 50, 85 or no for the "?", and one short reason for "Why.".
Rows still starting with "?" are left alone by --add. Then run skyline_lessons_build.py."""
import json
import os
import sys
from collections import defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
WIDE = HERE / "skyline_lessons" / "wide"


def read(saved: str | None) -> dict:
    if saved:
        return json.loads(Path(saved).read_text(encoding="utf-8"))
    url = os.environ.get("LEAGUE_TEST_DATABASE_URL", "")
    if "localhost" not in url and "127.0.0.1" not in url:
        sys.exit("Give a saved review file, or set LEAGUE_TEST_DATABASE_URL to the local test database. This never reads the live one.")
    import psycopg
    from psycopg.rows import dict_row

    from app.services import skyline
    with psycopg.connect(url, row_factory=dict_row) as conn:
        return skyline.review(conn).model_dump()


def sheet(found: dict) -> str:
    by_q, ask = defaultdict(list), {}
    for part, said in (("unknown", "nobody's list knew it"), ("too_low", "a player asked for more than {points}")):
        for r in found[part]:
            ask[r["n"], r["t"]] = r["question"]
            by_q[r["n"], r["t"]].append((r["times"], said.format(points=r.get("points")), r["typed"]))
    out = []
    for q in sorted(by_q, key=lambda q: -sum(x[0] for x in by_q[q])):
        out.append(f"[{q[0]}.{q[1]}] {ask[q]}")
        for times, said, typed in sorted(by_q[q], reverse=True):
            out += [f"# {times} x, {said}", f"? | Why. | {typed.lower().replace('|', ' ')}"]
        out.append("")
    return "\n".join(out)


def add(judged: Path) -> None:
    at, n = None, 0
    for line in judged.read_text(encoding="utf-8").splitlines():
        if line.startswith("["):
            at = line[1:line.index("]")].split(".")
        elif line.strip() and line[0] not in "#?":
            level, why, said = [x.strip() for x in line.split(" | ")]
            assert at and level in ("25", "50", "85", "no") and why != "Why." and said, line
            p = WIDE / f"day{at[0]}.txt"
            if not p.exists():  # the first answers from players for this day
                p.parent.mkdir(exist_ok=True)
                p.write_text("".join(f"[{t}]\n\n" for t in range(1, 6)), encoding="utf-8")
            s = "\n" + p.read_text(encoding="utf-8")
            i = s.index(f"\n[{at[1]}]")
            j = s.find("\n[", i + 2)
            j = len(s) if j < 0 else j
            p.write_text((s[:j].rstrip("\n") + f"\n{level} | {why} | {said}\n\n" + s[j:].lstrip("\n")).lstrip("\n"), encoding="utf-8")
            n += 1
    print(n, "rows added. Now run: python scripts/skyline_lessons_build.py")


if __name__ == "__main__":
    args = sys.argv[1:]
    if args[:1] == ["--add"]:
        add(Path(args[1]))
    else:
        print(sheet(read(args[0] if args else None)))
