import sys
# Run from backend/: .venv/bin/python scripts/skyline_days_note.py > "<vault>/Areas/Skyline days (for approval).md"
sys.path.insert(0, ".")
from app.services import skyline as sk

L = []
w = L.append
w("# Skyline days (for approval)")
w("")
w("Phase 22, rebalanced in phase 23 (22 Dec 2026). **Everything here is DRAFT** until Hriday approves it: the company, every line of text, the pieces, the scores and the tier names. Generated from `backend/data/skyline_days.json` with the game's own scoring (`services/skyline.py`), so these tables are exactly what the game scores.")
w("")
w("How a turn scores: a **move** joins one What and one How piece. Phase 23 judges it by gaps: each turn lists what it needs and its limits; a plan with no gap **works** (inner 60), a reasonable plan with one gap (a need it misses or a limit it runs into) is **partly** (40), two or more gaps is **weak** (10), and a few hand-written fixes override pairs that work better or worse together. Works and rare (under 10% of players) = **100**; works and common = **85**; partly = **50**; weak = **25**; no answer in 30 seconds = **0** (\"Shop shut\"). Until 30 people have played, \"rare\" uses the prepared estimate below (each turn's list of common plans share 80% of players between them; the rest share 20%); after that, real totals per plan. A **call** is a range on the slab: tight and right = 100, wider = 85, very wide or just missed = 50, a lot = 25. Naming the company: 100 before turn 2, then 80, 60, 40, 20. Best possible day: 600.")
w("")
w("**Which plans are common is my judgement** (the `common` list), set so about 3 or 4 plans score 100, 5 to 7 score 85, 10 to 12 score 50 and the rest 25, and the real move lands on 85 on about half the turns. Players see the pieces in a shuffled order (the same for everyone that day, different each turn) with ids that say nothing about the file order; the `w1`/`h1` ids below are only for this note.")
w("")
w("Reason lines (DRAFT) are built from each need's \"yes\" and \"no\" phrase and each limit's line: what works, then the one thing missing.")
w("")
for d in sk.days():
    w(f"## Day {d['n']}: {d['company']} ({d['origin']}, trade: {d['trade']})")
    w("")
    w(f"**Opening scene:** {d['scene']}")
    w("")
    w(f"**Tier names:** {' / '.join(d['tiers'])} / Shop shut (100 / 85 / 50 / 25 / 0)")
    w("")
    w(f"**Secret words** (the leak test fails if any appears before the ending): {', '.join(d['secret'])}")
    w("")
    for i, t in enumerate(d["turns"], 1):
        w(f"### Turn {i} ({t['year']}): {t['title']} ({'move' if t['kind']=='move' else 'call'})")
        w("")
        if t.get("situation"): w(f"> {t['situation']}")
        if t.get("have"): w(f"> **You have:** {t['have']}")
        if t.get("question"): w(f"> **Question:** {t['question']}")
        w("")
        if t["kind"] == "move":
            w("**What:** " + "; ".join(f"`{p['id']}` {p['text']}" for p in t["what"]))
            w("")
            w("**How:** " + "; ".join(f"`{p['id']}` {p['text']}" for p in t["how"]))
            w("")
            order = [sk.inner_id(d["n"], i, t, p["id"]) for p in sk.shown(d["n"], i, t["what"])]
            order_h = [sk.inner_id(d["n"], i, t, p["id"]) for p in sk.shown(d["n"], i, t["how"])]
            w(f"**Order players see:** What {', '.join(order)}; How {', '.join(order_h)}.")
            w("")
            rows = sk.table(t)
            from collections import Counter
            c = Counter(r["points"] for r in rows)
            w(f"**Tiers:** {c[100]} at 100, {c[85]} at 85, {c[50]} at 50, {c[25]} at 25.")
            w("")
            avg = sum(r["points"] for r in rows) / len(rows)
            w(f"Random play averages **{avg:.0f}** points on this turn. Real move: `{t['real']['what']}+{t['real']['how']}`.")
            w("")
            w("| Plan | Inner | Est. share | Points | Why (shown to the player) |")
            w("|---|---|---|---|---|")
            for r in sorted(rows, key=lambda r: (-r["points"], -r["score"])):
                mark = " **(real)**" if r["real"] else ""
                w(f"| {r['plan']}{mark} | {r['score']} | {r['share']*100:.1f}% | {r['points']} | {r['why']} |")
            w("")
        else:
            unit = t.get("unit") or ""
            w(f"**Answer:** {t['answer']} ({unit}). Scale {t['min']} to {t['max']}, step {t['step']}. Tight (100) = width up to {t['tight']}; wider (85) up to {t['wide']}; just missed (50) = within {t['near']} of the answer.")
            w("")
        real = t.get("real") or {"text": t.get("explain", ""), "source": t.get("source", "")}
        w(f"**What really happened:** {real['text']}")
        w("")
        w(f"Source: {real['source']}")
        w("")
    e = d["ending"]
    w(f"### Ending")
    w("")
    w(f"{e.get('became', '')}")
    w("")
    w("Sources: " + ", ".join(e.get("sources", [])))
    w("")
w("## Sources (phase 23)")
w("")
w("Wikipedia is no longer the only source for any fact except one: **day 3, turn 2** (at least 600,000 packs of character cards in a year). No company, news or official source for that figure was found; it stays on Wikipedia until Hriday decides (keep, or change the question). Replaced: day 1 turn 2 (Business Standard), day 1 ending (The Better India), day 2 ending (Fortune), day 3 turn 1 and ending (Nintendo's own company history), day 3 turn 3 (SlashGear).")
w("")
w("## 20 more company ideas")
w("")
w("Two thirds global, one third Indian; each a family business with a clear first stall or workshop and public sources. None chosen for a scandal. DRAFT, for Hriday to pick from. Phase 23 check: Heineken removed (alcohol) and replaced by Bata; Titan replaced by Godrej (Titan began as a joint venture, not a family's first workshop). The other 18 make toys, furniture, cars, sweets, electronics, tyres, clothes, instruments, cameras, snacks, paint, biscuits, bicycles, scooters or herbal products: no alcohol, tobacco, gambling or weapons.")
w("")
ideas = [
 ("LEGO", "Denmark", "a carpenter's wooden toys, 1932"), ("IKEA", "Sweden", "a teenager's mail-order business, 1943"),
 ("Toyota", "Japan", "automatic looms before cars"), ("Haribo", "Germany", "a sweet maker's kitchen, 1920"),
 ("Sony", "Japan", "a radio repair shop in a bombed department store, 1946"), ("Honda", "Japan", "engines bolted to bicycles"),
 ("Michelin", "France", "a rubber workshop and a detachable bike tyre"), ("Bata", "Czech Republic", "a family shoemaker in Zlín, 1894"),
 ("Lindt", "Switzerland", "a small chocolate shop and the conche"), ("Levi Strauss", "USA", "a dry-goods store in gold-rush San Francisco"),
 ("Hershey", "USA", "caramels before chocolate"), ("Yamaha", "Japan", "a reed organ repair"), ("Canon", "Japan", "a small camera workshop, 1933"),
 ("Haldiram's", "India", "a namkeen shop in Bikaner, 1937"), ("Godrej", "India", "a lock maker in Bombay, 1897"),
 ("Asian Paints", "India", "four friends in a garage, 1942"), ("Parle", "India", "a confectionery factory in Vile Parle, 1929"),
 ("Hero Cycles", "India", "bicycle parts in Ludhiana"), ("Bajaj Auto", "India", "scooters, 1945"), ("Dabur", "India", "a doctor's Ayurvedic medicines in Kolkata, 1884"),
]
for i, (n, c, s) in enumerate(ideas, 1):
    w(f"{i}. **{n}** ({c}): {s}.")
w("")
print("\n".join(L))
