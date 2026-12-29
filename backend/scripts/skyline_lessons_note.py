"""Writes the approval note for Skyline's days of ideas (phase 33) from data/skyline_lessons.json. Run from backend/:
    .venv/bin/python scripts/skyline_lessons_note.py "<note file>"
"""
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from app.services import skyline_lessons as L  # noqa: E402
from app.services import skyline_places as places  # noqa: E402
from app.services.skyline_things import kinds  # noqa: E402

HERE = Path(__file__).resolve().parent / "skyline_lessons"
LEVELS = ((0, "100 Skyline"), (1, "85 Soaring"), (2, "50 Airborne"), (3, "25 Lift-off"))
COURSE = {"IGCSE": "Cambridge IGCSE", "A": "Cambridge A level", "IB": "IB", "CBSE": "CBSE"}
SUBJECT = {"E": "Economics", "B": "Business"}


def rows(name: str) -> list[list[str]]:
    lines = (HERE / name).read_text(encoding="utf-8").splitlines()
    return [[x.strip() for x in line.split(" | ")] for line in lines if line.strip() and not line.startswith(("#", "["))]


def course(mark: str) -> str:
    a, b = mark.split("-")
    return f"{COURSE[a]} {SUBJECT[b]}"


def top(n: int, t: int, tr: dict) -> list[str]:
    said = lambda tier: ", ".join(a["say"][0] for a in tr["answers"] if a["tier"] == tier)
    return [f"**{n}.{t} {tr['question']}**", f"- Skyline: {said(0)}", f"- Soaring: {said(1)}", ""]


def main() -> None:
    pages = {r[0]: r[2].split("||")[1].split() for r in rows("examples.txt")}
    first: dict[str, int] = {}
    table = []
    for d in L.days():
        for t, tr in enumerate(d["turns"], 1):
            back = f"day {first[tr['idea']]}" if tr["idea"] in first else ""
            first.setdefault(tr["idea"], d["n"])
            table.append((d["n"], f"| {d['n']}.{t} | {places.out(places.planned(d['n']), d['n']).name} | {tr['question']} | {L.idea(tr['idea']).name} | {back} |"))
    head = ["", "| | Place | Question | Idea | Comes back from |", "|---|---|---|---|---|"]
    out = ["# Skyline questions (for approval)", "", "## New: days 11 to 20", *head, *(r for n, r in table if n > 10), "",
           "## Days 1 to 10", *head, *(r for n, r in table if n <= 10), "",
           "Everything here is DRAFT until Hriday approves it. It is written by `backend/scripts/skyline_lessons_note.py` from the same file the game uses, so what you read is what players get.", "",
           *(f"- [ ] Day {d['n']} approved" for d in L.days()), "",
           "## The line on the result card", "", "One line takes the player from the question to the idea, with the idea in bold.", "",
           *(f"- {d['n']}.{t} {tr['link'].replace('*', '**')}" for d in L.days() for t, tr in enumerate(d["turns"], 1)), "",
           "## Every Skyline (100) and Soaring (85) answer", "", "These are the hard ones to get. At most 5 Skylines for each question, and about one answer in ten is a Soaring. Tell Claude about any that would come to mind quickly.", "",
           *(line for d in L.days() for t, tr in enumerate(d["turns"], 1) for line in top(d["n"], t, tr)),
           "## Please check these first", "", "Things that are arguable, or that we couldn't read on the page itself.", "",
           *(f"- **{w}**: {why}" for w, why in rows("unsure.txt"))]
    for d in L.days():
        out += ["", f"## Day {d['n']}"]
        for t, tr in enumerate(d["turns"], 1):
            x = L.idea(tr["idea"])
            good = [a for a in tr["answers"] if a["tier"] != L.WRONG]
            out += ["", f"### {d['n']}.{t} {tr['question']}", "", f"**The idea:** **{x.name}.** {x.meaning} (Family: {x.family}.)", "",
                    f"**In real life:** {x.example} [Source]({x.source})", "",
                    "**Meaning checked against:** " + ", ".join(f"[{re.sub(r'^https?://(www.)?', '', u).split('/')[0]}]({u})" for u in pages[tr["idea"]]), "",
                    f"**{len(good)} right answers.** Each level is our estimate."]
            for tier, name in LEVELS:
                by_why: dict[str, list[str]] = {}
                for a in good:
                    if a["tier"] == tier:
                        by_why.setdefault(a["why"], []).append(a["say"][0])
                out += ["", f"**{name}**", ""] + [f"- {', '.join(v)}: *{why}*" for why, v in by_why.items()]
            wrong: dict[str, list[str]] = {}
            for a in tr["answers"]:
                if a["tier"] == L.WRONG:
                    wrong.setdefault(a["why"], []).append(", ".join(a["say"][:6]))
            out += ["", "**Common mistakes** (no score, try again)", ""] + [f"- {'; '.join(v)}: *{why}*" for why, v in wrong.items()]
            if "kinds" in tr:
                out += ["", f"**Anything else is judged by what it is.** \"A ... is a (kind), and {tr['kinds']['why']}\" Fits: {', '.join(sorted(kinds()[k]['many'] for k in tr['kinds']['fits']))}. Never: {', '.join(sorted(kinds()[k]['many'] for k in tr['kinds']['never'])) or 'nothing listed'}."]
            if tr["more"] or "makes" in tr:
                out += ["", f"It also accepts {len([a for a in tr['more'] if a['tier'] != L.WRONG])} everyday things by their facts" + (", and anything somebody can make." if "makes" in tr else ".")]
    used = {tr["idea"] for d in L.days() for tr in d["turns"]}
    out += ["", "## The subject map", "", f"{len(L.book()['ideas'])} ideas from school economics and business, in our own words. **Bold** ones are used so far. The course marks need a teacher's check.", ""]
    family = None
    for k, x in L.book()["ideas"].items():
        if x["family"] != family:
            family = x["family"]
            out += ["", f"### {family}", ""]
        name = f"**{x['name']}**" if k in used else x["name"]
        out.append(f"- {name}: {x['meaning']} ({', '.join(course(m) for m in x['taught'])})")
    Path(sys.argv[1]).write_text("\n".join(out) + "\n", encoding="utf-8")
    print(len(out), "lines written")


if __name__ == "__main__":
    main()
