"""Every "did you know" line on Skyline's lists has a page behind it (phase 45). Run from backend/:

    .venv/bin/python scripts/skyline_facts.py                      # checks every line: is what it says still on its page?
    .venv/bin/python scripts/skyline_facts.py "Vending machine" "holy water"   # reads: the sentences of a page with these words

A row at 100 or 85 ends with "| Page title ~ words ; words": an English Wikipedia page, or a full https address, and words that must be on
it. Pages are kept in a folder outside the project, so a second run asks the internet nothing.
"""
import hashlib
import html
import re
import sys
import tempfile
import time
import unicodedata
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import quote

import requests

HERE = Path(__file__).resolve().parent / "skyline_lessons"
KEPT = Path(tempfile.gettempdir()) / "skyline_pages"


def address(page: str) -> str:
    return page if page.startswith("https://") else "https://en.wikipedia.org/wiki/" + quote(page.replace(" ", "_"), safe="/_(),'%:")


def plain(s: str) -> str:
    """The words of a page: no markup, no footnote numbers, one kind of space, dash and quote."""
    s = s[s.find("mw-parser-output") - 12:] if "mw-parser-output" in s else s
    s = re.sub(r"(?is)<(script|style|noscript).*?</\1>", " ", s)
    s = html.unescape(re.sub(r"<[^>]+>", "", re.sub(r"(?i)</(p|div|li|td|th|h\d|tr)>|<br[^>]*>", "\n", s)))
    s = unicodedata.normalize("NFKC", re.sub(r"\[\s*\w{1,3}\s*\]", "", s))
    return re.sub(r"[ \t]+", " ", s.replace("’", "'").replace("–", "-").replace("—", "-"))


def read(page: str) -> str:
    KEPT.mkdir(exist_ok=True)
    kept = KEPT / hashlib.sha1(address(page).encode()).hexdigest()
    if not kept.exists():
        r = requests.get(address(page), headers={"User-Agent": "Mozilla/5.0 (fact check, one page at a time)"}, timeout=25)
        time.sleep(0.3)
        if r.status_code != 200:
            return ""
        kept.write_text(plain(r.text), encoding="utf-8")
    return kept.read_text(encoding="utf-8")


def found(page: str, words: str) -> bool:
    text = read(page).lower()
    return bool(text) and re.search(words.lower(), text) is not None


def rows():
    for path in sorted(HERE.glob("day*.txt"), key=lambda p: int(p.stem[3:])):
        for no, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
            cells = line.split(" | ")
            if cells[0] in ("100", "85") and len(cells) == 4:
                yield f"{path.name}:{no}", cells[2], cells[3]


def main() -> None:
    if len(sys.argv) > 2:
        text = read(sys.argv[1])
        print(len(text), "letters on", address(sys.argv[1]))
        for words in sys.argv[2:]:
            for m in list(re.finditer(words, text, re.I))[:4]:
                print(" *", words, "->", " ".join(text[max(0, m.start() - 170): m.end() + 200].split()))
        return
    bad = n = 0
    with ThreadPoolExecutor(6) as pool:  # (reads what isn't kept yet)
        list(pool.map(read, {told.partition(" ~ ")[0] for _, _, told in rows()}))
    for at, said, told in rows():
        page, _, words = told.partition(" ~ ")
        for w in words.split(" ; "):
            n += 1
            if not found(page, w):
                bad += 1
                print(at, said[:40], "| NOT ON THE PAGE:", page, "~", w)
    print(n, "facts looked for,", bad, "not found")
    sys.exit(bool(bad))


if __name__ == "__main__":
    main()
