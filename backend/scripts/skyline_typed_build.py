"""Builds backend/data/skyline_typed.json (phase 25; questions and lists from the phase 27 add-on, DRAFT wording).
Run from backend/: python scripts/skyline_typed_build.py

The lists and their three checks are in skyline_typed_lists.py. A score follows from the checks, never from what the
real company did.
"""
import json
from pathlib import Path

try:
    from scripts.skyline_typed_lists import COSTS, INDUSTRY, PLACES, PRODUCTS, TRY_IT
except ModuleNotFoundError:  # run as a script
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


def main():
    data = {
        "note": "Typed turns (DRAFT wording; vault: Areas/Skyline days (for approval)). Day 1 only. Built by scripts/skyline_typed_build.py from skyline_typed_lists.py; edit there.",
        "days": [{"n": 1, "turns": TURNS}],
    }
    out = Path(__file__).resolve().parent.parent / "data" / "skyline_typed.json"
    out.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    for t in TURNS:
        tiers = [sum(1 for a in t["answers"] if a["tier"] == k) for k in range(4)]
        real = next(a for a in t["answers"] if t["real"]["answer"] in a["say"])
        print(t["title"], len(t["answers"]), "answers, 100/85/50/25:", tiers, "| real:", [100, 85, 50, 25][real["tier"]])


if __name__ == "__main__":
    main()
