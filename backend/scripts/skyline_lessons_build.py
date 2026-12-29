"""Builds backend/data/skyline_lessons.json (phase 33; DRAFT wording). Run from backend/: python scripts/skyline_lessons_build.py

A day of ideas is one text file, scripts/skyline_lessons/day<n>.txt: five everyday questions, each about one idea on the
subject map (subject.txt), with true examples in examples.txt. things.txt is the shared dictionary of everyday things
with facts; a question's "facts:" lines say what each fact means for it. The recipe: docs/claude/skyline-day-recipe.md.
"""
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent / "skyline_lessons"
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from app.services.skyline_meaning import meaning  # noqa: E402

OUT = Path(__file__).resolve().parent.parent / "data" / "skyline_lessons.json"
LEVELS = {"100": 0, "85": 1, "50": 2, "25": 3, "no": 9}
LEAST = 60  # right answers for each question
MOST = {0: (2, 5), 1: (6, 10), 2: (15, 60)}  # phase 35, and phase 38: more 50s, because a specific answer now earns more than its category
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
    must((s[0].isupper() or s.startswith("3M")) and s[-1] in ".?)" and len(s.split()) <= most and not BANNED.search(s), at, "not a short, plain sentence", s)
    return s


def subject() -> dict:
    out, family = {}, None
    for at, line in lines(HERE / "subject.txt"):
        if line.startswith("["):
            family = line[1:-1]
            continue
        key, name, meaning, taught = line.split(" | ")
        assert family and key not in out and set(taught.split()) <= SYLLABUSES, at
        out[key] = {"id": key, "family": family, "name": name, "meaning": sentence(meaning, at, 22), "taught": taught.split()}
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
    """One line from the simple question to its idea, with the idea's name between stars."""
    named = re.findall(r"\*([^*]+)\*", line)
    assert len(named) == 1 and named[0].rstrip("s") in idea["name"].lower(), (at, "the link names its idea once, between stars")
    for part in re.split(r"(?<=[.?]) ", line.replace("*", "")):
        sentence(part, at)
    return line


def things() -> list[tuple[list[str], set[str]]]:
    return [(ways(line.split(" | ")[0]), set(line.split(" | ")[1].split())) for _, line in lines(HERE / "things.txt")]


def read_day(path: Path, ideas: dict, real: dict, book) -> dict:
    turns, part, known = [], None, kinds()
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
            level, why, cells = line.split(" | ")
            sentence(why, at)
            for cell in cells.split(" ; "):
                tr["answers"].append({"id": f"a{len(tr['answers']) + 1:03d}", "tier": LEVELS[level], "why": why, "say": ways(cell)})
        else:
            key, _, value = line.partition(": ")
            assert key in ("question", "hint", "lack", "makes", "link", "kinds", "apart") and value and not BANNED.search(value), at
            tr[key] = value
    assert len(turns) == 5, path.name
    assert len({ideas[t["idea"]]["family"] for t in turns}) == 5, (path.name, "five different families")
    out = []
    for i, tr in enumerate(turns):
        where = f"{path.name} [{i + 1}]"
        idea = ideas[tr["idea"]]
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
        for level, (low, high) in MOST.items():
            n = sum(a["tier"] == level for a in right)
            must(low <= n <= high, where, n, "answers at level", level, "it must be", low, "to", high)
        out.append({"kind": "typed", "idea": tr["idea"], "title": tr["title"], "stage": i, "question": tr["question"], "hint": tr["hint"],
                    "link": link(tr["link"], idea, where), "answers": tr["answers"], "more": more,
                    **({"kinds": {"why": tr["kinds"], "fits": tr["fits"], "never": tr["never"]}} if tr["fits"] else {}), **({"lack": True} if tr.get("lack") else {}), **({"apart": apart} if apart else {}), **({"makes": makes(tr["makes"])} if "makes" in tr else {}), "real": {k: real[tr["idea"]][k] for k in ("text", "source")}})
    return {"turns": out}


def makes(line: str) -> dict:
    """"makes: 50 | why | not these": any "bottle maker" or "making bottles" fits, except the ones named."""
    level, why, but = line.split(" | ")
    assert LEVELS[level] >= 2, (line, "a rule gives 50 at most")
    return {"id": "m001", "tier": LEVELS[level], "why": sentence(why, line), "say": ["making something"], "but": but.split()}


def main() -> None:
    ideas, real, book = subject(), examples(), things()
    days = [{"n": int(p.stem.removeprefix("day")), **read_day(p, ideas, real, book)} for p in sorted(HERE.glob("day*.txt"), key=lambda p: int(p.stem[3:]))]
    if WRONG:
        sys.exit("\n".join(" ".join(map(str, w)) for w in WRONG))
    last: dict[str, int] = {}
    for d in days:
        for t in d["turns"]:
            assert d["n"] - last.get(t["idea"], -99) > 30, (d["n"], t["idea"], "came up less than 30 days ago")
            last[t["idea"]] = d["n"]
    for key, x in real.items():
        ideas[key] |= {"example": x["text"], "source": x["source"], "checked": x["checked"]}
    OUT.write_text(json.dumps({"note": "Built by scripts/skyline_lessons_build.py from scripts/skyline_lessons/. DRAFT wording.", "ideas": ideas, "days": days},
                              ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(len(ideas), "ideas in", len({i["family"] for i in ideas.values()}), "families")
    for d in days:
        for t in d["turns"]:
            n = [sum(a["tier"] == k for a in t["answers"]) for k in (0, 1, 2, 3, 9)]
            print(d["n"], t["idea"].ljust(24), sum(n[:4]), "right, 100/85/50/25:", n[:4], "| mistakes", n[4], "| from the dictionary", len(t["more"]))


if __name__ == "__main__":
    main()
