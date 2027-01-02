"""Builds backend/data/skyline_lessons.json (phase 33; DRAFT wording). Run from backend/: python scripts/skyline_lessons_build.py

Since phase 45 the days being played are day<n>.txt here; the first twenty days (100 questions) are kept in old/, switched off:
old_days() builds them for the marking tests, numbered from 101, and nothing sends them to a player.

A day of ideas is one text file, scripts/skyline_lessons/day<n>.txt: five everyday questions, each about one idea on the
subject map (subject.txt), with true examples in examples.txt. things.txt is the shared dictionary of everyday things
with facts; a question's "facts:" lines say what each fact means for it. The recipe: docs/claude/skyline-day-recipe.md.
"""
import json
import re
import sys
from collections import Counter
from pathlib import Path

HERE = Path(__file__).resolve().parent / "skyline_lessons"
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from app.services.skyline_meaning import meaning  # noqa: E402
from app.services.skyline_near import words as near_words  # noqa: E402

OUT = Path(__file__).resolve().parent.parent / "data" / "skyline_lessons.json"
LEVELS = {"100": 0, "85": 1, "50": 2, "25": 3, "no": 9}
MISTAKE = 9
AGAIN = 10  # days before an idea comes back, with a new question (phase 42: the map has 86 ideas and twenty days ask 100 questions)
LEAST = 60  # right answers for each question



LEAST_AT = {0: 2, 1: 6, 2: 15}  # answers a question needs at each level
MOST_AT = {0: 0.072, 1: 0.26}  # the share of a question's right ways of saying something that may be worth 100, and 85
# (Counted in ways of saying, not in rows, since 2 Jan 2027: a row is split whenever its reason isn't true of every answer in it,
# and that must not use up the room for another 100. These are the highest shares the questions had before the rows were split.)


BANNED = re.compile("[—–!]")
SYLLABUSES = {"IGCSE-E", "IGCSE-B", "A-E", "A-B", "IB-E", "IB-B", "CBSE-E", "CBSE-B"}


def lines(path: Path):
    for no, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        if line.strip() and not line.startswith("#"):
            yield f"{path.name}:{no}", line.strip()


WRONG: list[tuple] = []


def must(ok: object, *what: object) -> None:
    """Every mistake in the lists is written down, and the build stops at the end with all of them."""
    if not ok:
        WRONG.append(what)


def sentence(s: str, at: str, most: int = 32) -> str:
    must((s[0].isupper() or s[0].isdigit()) and s[-1] in ".?)" and len(s.split()) <= most and not BANNED.search(s), at, "not a short, plain sentence", s)
    return s


# Phase 45: a question is only a category of things. These words turn it into a worksheet.
WORKSHEET = re.compile(r"even if|besides|that would|might|reason|way to|trick|problem|nicer|better|too much", re.I)


def subject() -> dict:
    out, family = {}, None
    for at, line in lines(HERE / "subject.txt"):
        if line.startswith("["):
            family = line[1:-1]
            continue
        key, name, meaning, taught = line.split(" | ")
        assert family and key not in out and set(taught.split()) <= SYLLABUSES | {"none"}, at
        out[key] = {"id": key, "family": family, "name": name, "meaning": sentence(meaning, at, 22), "taught": [x for x in taught.split() if x != "none"]}
    return out


def examples() -> dict:
    out = {}
    for at, line in lines(HERE / "examples.txt"):
        said, checked = line.split(" || ")
        key, text, source = said.split(" | ")
        checked = checked.split()
        assert len(checked) >= 2 and all(u.startswith("https://") for u in (source, *checked)), at
        out[key] = {"text": sentence(text, at, 34), "source": source, "checked": checked}
    return out


def ways(cell: str) -> list[str]:
    return list(dict.fromkeys(w.strip().lower() for w in cell.split(" = ")))


def kinds() -> set[str]:
    """The kinds of thing a question may name (kinds.txt; the words themselves are built by skyline_things_build.py)."""
    return {line.split(" | ")[0] for _, line in lines(HERE / "kinds.txt") if " | " in line}


def link(line: str, idea: dict, at: str) -> str:
    """One line about what was typed that ends at the idea, with the idea's name between stars."""
    named = re.findall(r"\*([^*]+)\*", line)
    assert len(named) == 1 and named[0].rstrip("s") in idea["name"].lower(), (at, "the link names its idea once, between stars")
    for part in re.split(r"(?<=[.?]) ", line.replace("*", "")):
        sentence(part, at)
    return line


def things() -> list[tuple[list[str], set[str]]]:
    return [(ways(line.split(" | ")[0]), set(line.split(" | ")[1].split())) for _, line in lines(HERE / "things.txt")]


NOTES: list[str] = []


def wide(path: Path, turns: list[dict]) -> set[int]:
    """More answers for each question, judged by hand (phase 42): wide/day<n>.txt, the same rows under [1] to [5]. Every way of saying
    something is judged on its own. What the day's own file already has, in these words or others, keeps its reason and takes the
    level given here, because these were all judged by one written rule; a 100 and a mistake stay what they are. --notes lists
    where the two differed."""
    more = path.parent / "wide" / path.name
    if not more.exists():
        return set()
    tr, apart, by_say, by_meaning = None, set(), {}, {}
    settled: set[int] = set()  # (judged here once: the first level given stands)
    for at, line in lines(more):
        head = re.fullmatch(r"\[(\d)\]", line)
        if head:
            tr = turns[int(head[1]) - 1]
            apart = {w for w in tr.get("apart", "").split(" ; ") if w}
            by_say = {s: a for a in tr["answers"] for s in a["say"]}
            by_meaning = {}
            for s, a in by_say.items():
                if s not in apart and meaning(s):
                    by_meaning.setdefault(meaning(s), a)
            continue
        if line.startswith("apart: "):
            apart |= set(line.removeprefix("apart: ").split(" ; "))
            tr["apart"] = " ; ".join(sorted(apart))
            continue
        level, why, cells = line.split(" | ")
        sentence(why, at)
        for cell in cells.split(" ; "):
            fresh: list[tuple[set, dict]] = []      # the answers this cell adds: ways that share a word are one answer
            for s in dict.fromkeys(ways(cell)):
                known = by_say.get(s) or (None if s in apart else by_meaning.get(meaning(s)))
                words = set(meaning(s.replace("'", "")) or s.split())
                if known and known["tier"] != LEVELS[level]:
                    NOTES.append(f"{at} {s!r} is {level} here and {next(k for k, v in LEVELS.items() if v == known['tier'])} as {known['say'][0]!r}")
                    if known["tier"] not in (0, MISTAKE) and level != "no" and id(known) not in settled:
                        # Judged again by the question's own rule (the notes under [n]): the level changes, the reason stays.
                        same = [x for x in known["say"] if x == s or s not in apart and x not in apart and meaning(x) == meaning(s)]
                        if len(same) == len(known["say"]):
                            known["tier"] = LEVELS[level]
                        elif same:
                            known["say"] = [x for x in known["say"] if x not in same]
                            known = {"id": f"a{len(tr['answers']) + 1:03d}", "tier": LEVELS[level], "why": known["why"], "say": same}
                            tr["answers"].append(known)
                            by_say |= {x: known for x in same}
                            by_meaning[meaning(s)] = known
                        settled.add(id(known))
                if not known:
                    known = next((a for w, a in fresh if w & words), None)
                if not known:
                    known = {"id": f"a{len(tr['answers']) + 1:03d}", "tier": LEVELS[level], "why": why, "say": []}
                    tr["answers"].append(known)
                    fresh.append((words, known))
                settled.add(id(known))
                if s not in by_say:
                    known["say"].append(s)
                    by_say[s] = known
                if meaning(s) and s not in apart:
                    by_meaning.setdefault(meaning(s), known)
    return settled


def agree(tr: dict, settled: set[int]) -> None:
    """Same meaning, same score: where two ways with one meaning ended on two levels, the one judged by the written rule stands,
    or else the lower one, and the others move to an answer of their own with their reason kept."""
    apart = {w for w in tr.get("apart", "").split(" ; ") if w}
    groups: dict = {}
    for a in tr["answers"]:
        for s in a["say"]:
            if s not in apart and meaning(s) and a["tier"] not in (0, MISTAKE):
                groups.setdefault(meaning(s), []).append((s, a))
    for held in groups.values():
        tiers = {a["tier"] for _, a in held}
        if len(tiers) < 2:
            continue
        aim = max({a["tier"] for _, a in held if id(a) in settled} or tiers)
        home = next(a for _, a in held if a["tier"] == aim)
        for s, a in held:
            if a["tier"] == aim:
                continue
            a["say"].remove(s)
            home["say"].append(s)
    tr["answers"] = [a for a in tr["answers"] if a["say"]]


def read_day(path: Path, ideas: dict, real: dict, book) -> dict:
    turns, part, known, old = [], None, kinds(), path.parent.name == "old"
    for at, line in lines(path):
        head = re.fullmatch(r"\[(\d)\] ([\w-]+) \| (.+)", line)
        if head:
            assert int(head[1]) == len(turns) + 1 and head[2] in ideas and head[2] in real, at
            turns.append({"idea": head[2], "title": head[3], "facts": [], "answers": [], "fits": {}, "never": []})
            part = None
            continue
        tr = turns[-1]
        if line in ("facts:", "answers:"):
            part = line[:-1]
        elif re.match(r"(fits \d+|never): ", line):
            head, _, names = line.partition(": ")
            assert set(names.split()) <= known, (at, set(names.split()) - known)
            if head == "never":
                tr["never"] = names.split()
            else:
                level = LEVELS[head.split()[1]]
                assert level >= 2, (at, "a kind gives 50 at most")
                tr["fits"] |= {k: level for k in names.split()}
        elif part == "facts":
            tag, _, rest = line.partition(" => ")
            level, why = rest.split(" | ")
            assert LEVELS[level] >= 2, (at, "a dictionary rule gives 50 at most: 85 and 100 are picked by hand")
            tr["facts"].append((tag, LEVELS[level], sentence(why, at)))
        elif part == "answers":
            level, why, cells, *page = line.split(" | ")
            sentence(why, at)
            must(old or level not in ("100", "85") or (page and " ~ " in page[0]), at, "no page behind a 100 or an 85 (scripts/skyline_facts.py)")
            tr.setdefault("said", {})
            for cell in cells.split(" ; ") if old else re.split(r"\s*[;,]\s+", cells):
                if old:
                    tr["answers"].append({"id": f"a{len(tr['answers']) + 1:03d}", "tier": LEVELS[level], "why": why, "say": ways(cell)})
                    continue
                # The same words twice at one level are one answer; at two levels the build stops and somebody chooses. At 100 and 85 the
                # ways between " = " are one answer; below that they only share a reason, and those with a word in common are one answer.
                fresh: list[tuple[set, dict]] = []
                for s in (w for w in ways(cell) if tr["said"].setdefault(w, (level, None))[1] is None or tr["said"][w][0] != level):
                    words = set(meaning(s.replace("'", "")) or s.split())
                    a = next((a for w, a in fresh if level in ("100", "85") or w & words), None)
                    if a is None:
                        a = {"id": f"a{len(tr['answers']) + 1:03d}", "tier": LEVELS[level], "why": why, "say": []}
                        tr["answers"].append(a)
                        fresh.append((words, a))
                    a["say"].append(s)
                    tr["said"].setdefault(s, (level, None))
                    tr["said"][s] = (tr["said"][s][0], a)
        else:
            key, _, value = line.partition(": ")
            assert key in ("question", "hint", "lack", "makes", "link", "kinds", "apart") and value and not BANNED.search(value), at
            tr[key] = value
    assert len(turns) == 5, path.name
    settled = wide(path, turns)
    for tr in turns:
        agree(tr, settled)
    assert len({ideas[t["idea"]]["family"] for t in turns}) >= (5 if old else 4), (path.name, "too few different families")
    out = []
    for i, tr in enumerate(turns):
        where = f"{path.name} [{i + 1}]"
        idea = ideas[tr["idea"]]
        assert old or 3 <= len(tr["question"].split()) <= 9 and not WORKSHEET.search(tr["question"]), (where, "3 to 9 words, and only a kind of thing")
        assert len(tr["question"].split()) <= 13 and tr["question"].startswith("Name ") and tr["question"].count(".") == 1, (where, "one short sentence that starts with Name")
        said = " ".join([tr["title"], tr["question"], tr["hint"], *(a["why"] for a in tr["answers"] if a["tier"] == 9)]).lower()
        assert not set(tr["fits"]) & set(tr["never"]), (where, set(tr["fits"]) & set(tr["never"]))
        assert idea["name"].lower() not in said, (where, "the idea is named before the answer")
        seen: dict[str, str] = {}
        for a in tr["answers"]:
            for s in a["say"]:
                must(seen.setdefault(s, a["id"]) == a["id"], where, "twice", s)
        # Said another way, an answer means the same and must score the same. "apart:" names the ways that only look the same
        # ("pizza cutter" is a tool, "cutting pizza" a job); they are matched just as they are said.
        apart = [w for w in tr.get("apart", "").split(" ; ") if w]
        listed = {s for a in tr["answers"] for s in a["say"]}
        assert set(apart) <= listed, (where, "apart, but not an answer", set(apart) - listed)
        held: dict[frozenset, tuple[int, str]] = {}
        for a in tr["answers"]:
            for s in a["say"]:
                m = meaning(s)
                if m and s not in apart:
                    level, first = held.setdefault(m, (a["tier"], s))
                    must(level == a["tier"], where, f"the same meaning with two scores: {first!r} and {s!r}")
        more = []
        for says, facts in book:
            rule = next((r for r in tr["facts"] if r[0] in facts), None)
            left = [s for s in says if s not in seen]
            if rule and left:
                more.append({"id": f"t{len(more) + 1:03d}", "tier": rule[1], "why": rule[2], "say": left})
        right = [a for a in tr["answers"] if a["tier"] < 9]
        must(len(right) >= LEAST, where, len(right), "right answers")
        ways_in = sum(len(a["say"]) for a in right)
        for level, low in LEAST_AT.items():
            n = sum(a["tier"] == level for a in right)
            must(n >= low, where, n, "answers at level", level, "it must be at least", low)
            share = sum(len(a["say"]) for a in right if a["tier"] == level) / ways_in
            must(share <= MOST_AT.get(level, 1), where, f"{share:.1%} of the right answers at level", level, "it must be at most", MOST_AT.get(level, 1))
        out.append({"kind": "typed", "idea": tr["idea"], "title": tr["title"], "stage": i, "question": tr["question"], "hint": tr["hint"],
                    "link": link(tr["link"], idea, where), "answers": tr["answers"], "more": more,
                    **({"kinds": {"why": tr["kinds"], "fits": tr["fits"], "never": tr["never"]}} if tr["fits"] else {}), **({"lack": True} if tr.get("lack") else {}), **({"apart": apart} if apart else {}), **({"makes": makes(tr["makes"])} if "makes" in tr else {}), "real": {k: real[tr["idea"]][k] for k in ("text", "source")}})
    return {"turns": out}


def old_days() -> list[dict]:
    """The twenty days from before phase 45, numbered 101 to 120. Kept on file and played by nobody."""
    ideas, real, book = subject(), examples(), things()
    kept = [{"n": 100 + int(p.stem.removeprefix("day")), **read_day(p, ideas, real, book)} for p in sorted((HERE / "old").glob("day*.txt"), key=lambda p: int(p.stem[3:]))]
    if WRONG:
        sys.exit("\n".join(" ".join(map(str, w)) for w in WRONG))
    return kept


def makes(line: str) -> dict:
    """"makes: 50 | why | not these": any "bottle maker" or "making bottles" fits, except the ones named."""
    level, why, but = line.split(" | ")
    assert LEVELS[level] >= 2, (line, "a rule gives 50 at most")
    return {"id": "m001", "tier": LEVELS[level], "why": sentence(why, line), "say": ["making something"], "but": but.split()}


def main() -> None:
    ideas, real, book = subject(), examples(), things()
    days = [{"n": int(p.stem.removeprefix("day")), **read_day(p, ideas, real, book)} for p in sorted(HERE.glob("day*.txt"), key=lambda p: int(p.stem[3:]))]
    if "--notes" in sys.argv:
        print("\n".join(NOTES))
    if WRONG:
        sys.exit("\n".join(" ".join(map(str, w)) for w in WRONG))
    last: dict[str, int] = {}
    for d in days:
        for t in d["turns"]:
            assert d["n"] - last.get(t["idea"], -99) >= AGAIN, (d["n"], t["idea"], f"came up less than {AGAIN} days ago")
            last[t["idea"]] = d["n"]
    for key, x in real.items():
        ideas[key] |= {"example": x["text"], "source": x["source"], "checked": x["checked"]}
    # In how many questions each word turns up: a word that is everywhere says little about any one answer (services/skyline_near.py).
    # The questions kept on file are counted too: a hundred more say better which words are common.
    rare: Counter = Counter()
    counted = [*days, *old_days()]
    for d in counted:
        for t in d["turns"]:
            rare.update({w for a in t["answers"] for s in a["say"] for w in near_words(s)})
    OUT.write_text(json.dumps({"rare": dict(sorted(rare.items())), "rare_of": 5 * len(counted), "note": "Built by scripts/skyline_lessons_build.py from scripts/skyline_lessons/. DRAFT wording.", "ideas": ideas, "days": days},
                              ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(len(ideas), "ideas in", len({i["family"] for i in ideas.values()}), "families")
    for d in days:
        for t in d["turns"]:
            n = [sum(a["tier"] == k for a in t["answers"]) for k in (0, 1, 2, 3, 9)]
            print(d["n"], t["idea"].ljust(24), sum(n[:4]), "right, 100/85/50/25:", n[:4], "| mistakes", n[4], "| from the dictionary", len(t["more"]))


if __name__ == "__main__":
    main()
