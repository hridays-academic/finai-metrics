"""How well free marking does on answers judged by hand first (phase 42). Run from backend/:

    python scripts/skyline_measure.py fourth            # the score, and every answer it got wrong

A set is tests/skyline_lessons/judged/<name>.txt. Write it and its levels before marking; once seen, it only guards against getting worse."""
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent)]
import skyline_forms_check as check  # noqa: E402
import skyline_old  # noqa: E402


def main(name: str, quiet: bool = False) -> None:
    path = Path(name) if "/" in name else HERE.parent / "tests" / "skyline_lessons" / "judged" / f"{name}.txt"
    if not path.exists():  # a set from before phase 45, on the questions kept on file
        path = path.parent.parent / "old" / "judged" / path.name
    turns = skyline_old.turns() if "old" in path.parts else dict(check.turns())
    n = fit = same = right = near = 0
    slowest = 0.0
    for line in path.read_text(encoding="utf-8").splitlines():
        if not line.strip() or line.startswith("#"):
            continue
        at, *said = [x.strip() for x in line.split("|")]
        for x in said:
            level, text = x.split(" ", 1)
            t = time.perf_counter()
            got = check.mark(turns[at], text)
            slowest = max(slowest, time.perf_counter() - t)
            fits = isinstance(got, int) and got > 0
            good = fits == (level != "0") and got != "asks"
            n += 1
            fit += good
            if level != "0":
                right += 1
                same += got == int(level)
                near += good and abs({25: 1, 50: 2, 85: 3, 100: 4}.get(got, 9) - {25: 1, 50: 2, 85: 3, 100: 4}[int(level)]) <= 1
            if not quiet and (not good or (level != "0" and got != int(level))):
                print(at.ljust(5), level.rjust(3), str(got).rjust(8), text)
    print(f"{path.stem}: accepted or refused correctly {fit}/{n} ({fit / n:.0%}); same level {same}/{right} ({same / right:.0%}), within one level {near / right:.0%}; slowest {slowest * 1000:.0f} ms")


if __name__ == "__main__":
    main(sys.argv[1], "-q" in sys.argv)
