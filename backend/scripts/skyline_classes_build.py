"""Builds backend/data/skyline_classes.json (phase 41): which of Wikidata's classes belong to which of our kinds of thing.
Run from backend/: SKYLINE_LOOKUP_CONTACT=https://... .venv/bin/python scripts/skyline_classes_build.py [work folder]

On Wikidata a Pagani Huayra is a "car model", and that a car model is a car, a vehicle and so on is a long walk up a tree.
Doing the walk live took six seconds; done once here, the live look-up needs two small requests (services/skyline_lookup.py).
Only classes with an article in some Wikipedia, or that something with one is an example of, are kept. Free, no key; one request at a time.
"""
import json
import os
import sys
import time
from pathlib import Path

import requests

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / "data" / "skyline_classes.json"
ASK = "SELECT DISTINCT ?c WHERE { ?c wdt:P279* wd:%s. %s }"
KEEP = ("?c wikibase:sitelinks ?n. FILTER(?n > 0 || EXISTS { ?x wdt:P31 ?c })", "?c wikibase:sitelinks ?n. FILTER(?n > 0)", "?c wikibase:sitelinks ?n. FILTER(?n > 4)", "?c wikibase:sitelinks ?n. FILTER(?n > 25)")


def ask(q: str, item: str, agent: str) -> list[str]:
    r = None
    for keep in KEEP:  # everything; if that is too much for one request, only what has articles
        for _ in range(4):
            try:
                r = requests.get("https://query.wikidata.org/sparql", params={"query": ASK % (item, keep), "format": "json"}, headers={"User-Agent": agent}, timeout=70)
            except requests.RequestException:
                break  # too much for one request: ask for less
            if r.status_code == 429:
                time.sleep(int(r.headers.get("Retry-After", "10")))
                continue
            break
        if r is not None and r.status_code == 200:
            try:
                return [b["c"]["value"].rsplit("/", 1)[-1] for b in r.json()["results"]["bindings"]]
            except ValueError:
                pass  # cut off half-way: too much
        time.sleep(2)
    print(f"{q}: {item} is too big to ask for, so only things that are directly one count")
    return [item]


def main() -> None:
    work = Path(sys.argv[1]) if len(sys.argv) > 1 else HERE / ".classes"
    work.mkdir(exist_ok=True)
    agent = f"SkylineAnswerBot/1.0 ({os.environ['SKYLINE_LOOKUP_CONTACT']})"
    kinds: dict[str, list[str]] = {}
    for line in (HERE / "skyline_lessons" / "kinds.txt").read_text(encoding="utf-8").splitlines():
        p = [x.strip() for x in line.split("|")]
        if not line.startswith("#") and len(p) > 4 and p[4]:
            kinds[p[0]] = p[4].split()
    for name, items in kinds.items():
        for item in items:
            f = work / f"{item}.json"
            if not f.exists():
                began = time.monotonic()
                f.write_text(json.dumps(ask(name, item, agent)))
                print(f"{name} {item} {len(json.loads(f.read_text()))} in {time.monotonic() - began:.1f}s", flush=True)
                time.sleep(0.5)
    inside = {name: {q for item in items for q in json.loads((work / f"{item}.json").read_text())} for name, items in kinds.items()}
    told: dict = {name: " ".join(sorted((q[1:] for q in qs), key=int)) for name, qs in inside.items()}
    # Which kinds are wider than which: everything a drink can be is also inside food, so "drink" says more than "food".
    told["_wider"] = {name: wider for name, items in kinds.items() if (wider := [o for o in kinds if o != name and set(items) <= inside[o] and not set(kinds[o]) <= inside[name]])}
    OUT.write_text(json.dumps(told, separators=(",", ":")) + "\n")
    print(f"{OUT.name}: {len({q for qs in inside.values() for q in qs})} classes, {OUT.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
