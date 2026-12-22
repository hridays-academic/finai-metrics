"""Writes the vault note "Ripple days (for approval)" from backend/data/ripple_days.json.

Usage (from the repo root): python3 backend/scripts/ripple_days_note.py <path to the note>
The "facts sources disagree on" list is kept from the existing note (everything
from its heading to the end), so re-running after a content change keeps it.
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
days = json.loads((ROOT / "backend/data/ripple_days.json").read_text(encoding="utf-8"))["days"]
names = {k: v[2] for k, v in json.loads((ROOT / "backend/data/ripple_centroids.json").read_text())["centroids"].items()}
out_path = Path(sys.argv[1])
tail = ""
if out_path.exists():
    old = out_path.read_text(encoding="utf-8")
    i = old.find("## Facts I couldn't fully source")
    tail = old[i:] if i >= 0 else ""

origins = {o: sum(d["origin"] == o for d in days) for o in ("global", "us-europe", "india")}
lines = [
    "# Ripple days (for approval)",
    "",
    f"Drafted by Claude Code: days 1 to 7 in phase 18 (8 to 16 Dec 2026), days 8 to {len(days)} in phase 19 (22 Dec). Every line is **DRAFT**. "
    "Approve a day at a time in **Admin → Ripple** (the same text and sources are there). An unapproved day never goes live; on the preview (dev database) any day can be played as a preview, which saves nothing.",
    "",
    "Content file: `backend/data/ripple_days.json`. **Dates are no longer in the file (phase 19):** set a start date in Admin → Ripple; each approved day takes the next free date from it, in the order you approve them, and you can move a day or swap two until they've been live. "
    f"Mix: {origins['global']} global, {origins['us-europe']} US/Europe, {origins['india']} India ({len(days)} days, three weeks).",
    "",
    "Rules checked by tests: 5 clues, 6 cards and 3 forward ripples (map, up/down, range) a day; every fact has an https source; no war, attack, death or grim words; no em dashes or exclamation marks; map answers are on the map.",
    "",
]
for d in days:
    lines += [f"## #{d['n']} · {d['origin']}", "",
              f"**Event:** {d['event']['text']} ([source]({d['event']['source']}))",
              f"**Reveal:** {d['reveal']}", "", "Clues:"]
    for i, c in enumerate(d["clues"], 1):
        lines.append(f"{i}. {names.get(c['country'], 'Around the world') if c['country'] else 'Around the world'}: {c['text']} ([source]({c['source']}))")
    lines += ["", "Cards (the right one in bold): " + " · ".join(f"**{c}**" if i == d["answer_card"] else c for i, c in enumerate(d["cards"])), "", "Forward ripples:"]
    for f in d["forward"]:
        if f["kind"] == "map":
            ans = names.get(f["answer"], f["answer"])
        elif f["kind"] == "range":
            ans = f"{f['answer']:g}{f.get('unit') or ''} (scale {f['min']:g} to {f['max']:g})"
        else:
            ans = f["answer"]
        lines.append(f"- [{f['kind']}] {f['question']} **{ans}**. {f['explain']} ([source]({f['source']}))")
    lines.append("")
out_path.write_text("\n".join(lines) + "\n" + tail, encoding="utf-8")
print(f"wrote {len(days)} days to {out_path}")
