"""Builds backend/data/skyline_typed.json (phase 25; questions and lists from the phase 27 add-on, DRAFT wording).
Run from backend/: python scripts/skyline_typed_build.py

Day 1's lists and their three checks are in skyline_typed_lists.py. Every later day is one text file in skyline_days/
(phase 30; the recipe is docs/claude/skyline-day-recipe.md). A score follows from the checks, never from what the real
company did.
"""
import json
import re
from pathlib import Path

try:
    from scripts.skyline_ideas_build import hints
    from scripts.skyline_typed_lists import COSTS, INDUSTRY, PLACES, PRODUCTS, TRY_IT
except ModuleNotFoundError:  # run as a script
    from skyline_ideas_build import hints
    from skyline_typed_lists import COSTS, INDUSTRY, PLACES, PRODUCTS, TRY_IT


def tier(checks: str) -> int:
    """0 = 100 (all three, and few would think of it), 1 = 85 (all three), 2 = 50 (two), 3 = 25 (one, none or too vague)."""
    passed = sum(c in checks for c in "GCK")
    return (0 if "+" in checks else 1) if passed == 3 else 2 if passed == 2 else 3


def answers(rows):
    out = []
    for i, (checks, why, *says) in enumerate(rows, 1):
        assert checks == "GCK+" or "+" not in checks, says[0]
        out.append({"id": f"a{i:02d}", "tier": tier(checks), "why": why, "say": list(dict.fromkeys(says)), **({"vague": True} if "?" in checks else {})})
    return out


OUTLOOK_97 = "https://www.outlookindia.com/business/soap-wars-two-news-204470"
BS_2016 = "https://www.business-standard.com/article/companies/can-nirma-repeat-1980s-success-with-cement-116071800891_1.html"

TURNS = [
    {
        "kind": "typed", "rule": "sell", "year": 1969, "title": "The first packets", "stage": 0,
        "story": "You make washing powder at home. It costs about a quarter of the big brand's. You have no shop and no money.",
        "question": "Where could you sell it first?",
        "hint": "Type a place",
        "answers": answers(PLACES),
        "real": {
            "answer": "door to door",
            "text": "He went door to door around his town with a money-back promise. A kilo cost about ₹3.50, when other brands cost ₹13 or more.",
            "source": "https://www.thebetterindia.com/171504/gujarat-nirma-karsanbhai-patel-make-in-india/",
            "also": [OUTLOOK_97],
        },
    },
    {
        "kind": "typed", "rule": "win", "year": 1975, "title": "Beyond home", "stage": 1,
        "story": "People near home love it. Strangers don't trust a cheap powder they've never heard of.",
        "question": "How would you get strangers to try it?",
        "hint": "Type an idea",
        "answers": answers(TRY_IT),
        "real": {
            "answer": "jingle",
            "text": "A short, catchy jingle with the brand's name went out on the radio in 1975 and later on TV. It ran for decades.",
            "source": "https://www.afaqs.com/news/advertising/50-years-on-nirma-reworks-its-iconic-jingle-for-a-changed-india-10910320",
        },
    },
    {
        "kind": "typed", "rule": "monthly", "year": 1992, "title": "One more product", "stage": 2,
        "story": "Shops everywhere sell your powder. Your factory has room for one more product.",
        "question": "What else could it make that families buy every month?",
        "hint": "Type a product",
        "answers": answers(PRODUCTS),
        "real": {
            "answer": "bath soap",
            "text": "In 1992 it launched a bath soap and a beauty soap at low prices, through the same shops as its powder.",
            "source": "https://outlookbusiness.com/strategy-4/feature-17/the-soap-opera-begins-1195",
        },
    },
    {
        "kind": "typed", "rule": "save", "year": 1997, "title": "The cheapest powder", "stage": 3,
        "story": "Big rivals now sell cheap powders of their own, to match yours.",
        "question": "How could you make your powder cheaper, but not worse?",
        "hint": "Type an idea",
        "answers": answers(COSTS),
        "real": {
            "answer": "make own raw materials",
            "text": "It decided to make its own main chemicals. In 1997 one plant was starting up near Vadodara, and a soda ash plant was planned near Bhavnagar.",
            "source": OUTLOOK_97,
            "also": [BS_2016],
        },
    },
    {
        "kind": "typed", "rule": "use", "year": 2016, "title": "Beyond powder", "stage": 4,
        "story": "Rivals are taking your powder's buyers. Your plants also make soda ash and salt, which other industries need.",
        "question": "What could you make or sell with them?",
        "hint": "Type a product or a buyer",
        "answers": answers(INDUSTRY),
        "real": {
            "answer": "cement",
            "text": "It went into something else: in 2016 it agreed to buy Lafarge's Indian cement business for about 1.4 billion dollars, mostly with loans.",
            "source": "https://www.business-standard.com/article/companies/nirma-cements-1-4-bn-lafarge-india-buyout-116071100403_1.html",
            "also": [BS_2016, "https://qz.com/india/729444/why-an-iconic-indian-detergent-maker-has-made-a-billion-dollar-bet-on-cement"],
        },
    },
]


DAYS = Path(__file__).resolve().parent / "skyline_days"
LEAST = 60  # answers written by hand for each question
BANNED = re.compile("[\u2014\u2013!]")  # dashes and shouting: docs/claude/voice.md


def read_day(path: Path) -> dict:
    """One day file: its scene, the two lines for the company card, and five turns. Checked line by line so a slip is found here and not by a player."""
    turns, part, top = [], None, {"scene": "", "background": []}
    for no, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        at = f"{path.name}:{no}"
        if not line.strip() or line.startswith("#"):
            continue
        head = re.fullmatch(r"\[(\d)\] (\d{4}) (\w+) \| (.+)", line)
        if head:
            assert int(head[1]) == len(turns) + 1, at
            turns.append({"kind": "typed", "rule": head[3], "year": int(head[2]), "title": head[4], "stage": len(turns), "rows": [], "hints": []})
            part = None
            continue
        if not turns:
            key, _, value = line.partition(": ")
            assert key in top and value and not BANNED.search(value), at
            top[key] = [*top[key], value] if key == "background" else value
            continue
        tr = turns[-1]
        if line in ("answers:", "hints:"):
            part = line[:-1]
        elif part == "answers":
            cells = [c.strip() for c in line.split(" | ")]
            assert len(cells) == 3 and re.fullmatch(r"GCK\+?|GC|GK|CK|[GCK]|[-?]", cells[0]), at
            assert cells[1][0].isupper() and cells[1][-1] in ".?" and len(cells[1].split()) <= 32 and not BANNED.search(cells[1]), at
            tr["rows"].append(("" if cells[0] == "-" else cells[0], cells[1], *[w.strip() for w in cells[2].split(" = ")]))
        elif part == "hints":
            assert " => " in line, at
            tr["hints"].append(line)
        else:
            key, _, value = line.partition(": ")
            assert key in ("story", "question", "hint", "checks", "real", "broad", "topic") and value and not BANNED.search(value), at
            tr[key] = value.split(" | ") if key in ("checks", "real") else value.split() if key == "topic" else value
    assert len(turns) == 5 and top["scene"] and len(top["background"]) == 2, path.name
    out = []
    for tr in turns:
        where = f"{path.name} [{tr['stage'] + 1}]"
        assert len(tr["checks"]) == 3 and len(tr["rows"]) >= LEAST, (where, len(tr["rows"]), "answers")
        seen = {}
        for _, _, *says in tr["rows"]:
            for s in says:
                assert s == s.lower().strip() and s, (where, s)
                assert seen.setdefault(s, says[0]) == says[0], (where, "twice", s)
        answer, text, source, *also = tr["real"]
        assert answer in seen, (where, answer)
        out.append({k: tr[k] for k in ("kind", "rule", "year", "title", "stage", "story", "question", "hint", "checks", "broad")} | {
            "topic": tr.get("topic", []), "hints": hints("\n".join(["[day]", *tr["hints"]]))["day"], "answers": answers(tr["rows"]),
            "real": {"answer": answer, "text": text, "source": source, **({"also": also} if also else {})}})
    return top | {"turns": out}


def main():
    days = [{"n": 1, "turns": TURNS}] + [{"n": int(p.stem.removeprefix("day")), **read_day(p)} for p in sorted(DAYS.glob("day*.txt"))]
    data = {
        "note": "Typed turns (DRAFT wording; vault: Areas/Skyline days (for approval)). Built by scripts/skyline_typed_build.py; edit skyline_typed_lists.py (day 1) and skyline_days/ (the rest).",
        "days": days,
    }
    out = Path(__file__).resolve().parent.parent / "data" / "skyline_typed.json"
    out.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    for t in [t for d in days for t in d["turns"]]:
        tiers = [sum(1 for a in t["answers"] if a["tier"] == k) for k in range(4)]
        real = next(a for a in t["answers"] if t["real"]["answer"] in a["say"])
        print(t["title"], len(t["answers"]), "answers, 100/85/50/25:", tiers, "| real:", [100, 85, 50, 25][real["tier"]])


if __name__ == "__main__":
    main()
