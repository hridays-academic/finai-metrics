"""Writes the typed days that have their own file (phase 30) into the vault note "Skyline days (for approval)". Run from
backend/: python scripts/skyline_day_files_note.py [day ...]. Day 1's part comes from skyline_typed_note.py."""
import re
import sys

sys.path[:0] = [".", "scripts"]
from app.services import skyline  # noqa: E402
from scripts.skyline_typed_build import DAYS, read_day  # noqa: E402
from skyline_players import players  # noqa: E402

NOTE = "/Users/hriday/Documents/Second Brain - Obsidian/Second Brain/Areas/Skyline days (for approval).md"
POINTS = [100, 85, 50, 25]
NONE = ("nonsense", "offtopic")


def tested(n: int, q: int, tr: dict) -> str:
    rows = players(q, f"day{n}") + players(q, f"day{n}-second")
    status = {x: skyline.read_typed(tr, x)[0].status for _, x in rows}
    ok = ("accepted", "unsure")
    good = [x for k, x in rows if k not in NONE]
    lost = [x for x in good if status[x] not in ok]
    bad = [x for k, x in rows if k in NONE]
    slipped = [x for x in bad if status[x] in ok]
    return (f"**Test answers:** {len(rows)}: {len(players(q, f"day{n}"))} written before the list, the rest after it, without checking them against it first. {len(good) - len(lost)} of {len(good)} sensible ones graded"
            f"{' (missed: ' + ', '.join(lost) + ')' if lost else ''}. {len(slipped)} of {len(bad)} nonsense ones graded{' (' + ', '.join(slipped) + ')' if slipped else ''}.")


def section(n: int) -> str:
    day = read_day(DAYS / f"day{n}.txt")
    with_name = next(d for d in __import__("json").loads((skyline.DATA / "skyline_days.json").read_text(encoding="utf-8"))["days"] if d["n"] == n)
    o = [f"<!-- typed day {n}: start -->", f"## Day {n} as it plays now: {with_name['company']} ({with_name['origin']})", "",
         f"Everything here is **DRAFT**. To change something, edit it here or tell Claude which row: the day is one text file, `backend/scripts/skyline_days/day{n}.txt`.", "",
         f"**First screen:** {day['scene']}", "", "**The two lines on the company card:**", "", *[f"- {x}" for x in day["background"]], "",
         "| Question | Answers | 100 | 85 | 50 | 25 | What it really did |", "|---|---|---|---|---|---|---|"]
    for i, t in enumerate(day["turns"], 1):
        c = [sum(a["tier"] == k for a in t["answers"]) for k in range(4)]
        o.append(f"| {i}. {t['question']} | {len(t['answers'])} | {c[0]} | {c[1]} | {c[2]} | {c[3]} | {t['real']['answer']}: **{POINTS[skyline._real_answer(t)['tier']]}** |")
    for i, t in enumerate(day["turns"], 1):
        best = [a["say"][0] for a in t["answers"] if a["tier"] == 0]
        o += ["", f"### {n}.{i} ({t['year']}): {t['title']}", "", f"> {t['story']}", f"> **{t['question']}**", f"> In the empty box: *{t['hint']}*", "",
              f"**Best answers (100):** {', '.join(best)}.", "", f"**What actually happened:** {t['real']['text']}", "",
              "**Sources:** " + ", ".join([t["real"]["source"], *t["real"].get("also", [])]), "",
              f"**The three checks:** (1) {t['checks'][0]} (2) {t['checks'][1]} (3) {t['checks'][2]}", "", tested(n, i, t), "",
              "| Score | Answer | Why (shown to the player) | Also accepted |", "|---|---|---|---|"]
        for a in sorted(t["answers"], key=lambda a: a["tier"]):
            more = a["say"][1:]
            o.append(f"| {POINTS[a['tier']]} | {a['say'][0]} | {a['why']} | {', '.join(more[:8])}{f' and {len(more) - 8} more' if len(more) > 8 else ''} |")
        o += ["", f"A sensible idea that fits no row gets 25: *{t['broad']}*"]
    return "\n".join([*o, "", f"<!-- typed day {n}: end -->"])


def main() -> None:
    s = open(NOTE, encoding="utf-8").read()
    for n in [int(a) for a in sys.argv[1:]] or sorted(int(p.stem.removeprefix("day")) for p in DAYS.glob("day*.txt")):
        a, z, text = f"<!-- typed day {n}: start -->", f"<!-- typed day {n}: end -->", section(n)
        if a in s:
            s = s[: s.index(a)] + text + s[s.index(z) + len(z):]
        else:
            before = f"<!-- typed day {n - 1}: end -->"
            at = s.index(before) + len(before)
            s = s[:at] + "\n\n" + text + s[at:]
        company = re.search(rf"^## Day {n}: (.+)$", s, re.M)
        if company and "older format" not in company[1]:
            s = s.replace(company[0], f"{company[0]}, the older format (switched off)", 1)
    open(NOTE, "w", encoding="utf-8").write(s)
    print("written to", NOTE)


if __name__ == "__main__":
    main()
