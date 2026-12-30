"""The twenty days from before phase 45. Nobody plays them, but thousands of their answers were judged by hand, so they still
guard the marking. Only tests and measuring scripts load them: here they are days 101 to 120, never in the game's own file."""
import sys
from functools import lru_cache
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path[:0] = [p for p in (str(HERE), str(HERE.parent)) if p not in sys.path]
import skyline_lessons_build as build  # noqa: E402
from app.services import skyline_lessons as lessons  # noqa: E402

TESTS = HERE.parent / "tests" / "skyline_lessons" / "old"


@lru_cache(maxsize=1)
def turns() -> dict[str, dict]:
    """The old questions by their old numbers ("7.3"), ready to be marked."""
    out = {}
    for d in build.old_days():
        for i, tr in enumerate(d["turns"]):
            tr["day"] = d["n"]
        lessons.days_by_n()[d["n"]] = d
        out |= {f"{d['n'] - 100}.{i}": tr for i, tr in enumerate(d["turns"], 1)}
    return out
