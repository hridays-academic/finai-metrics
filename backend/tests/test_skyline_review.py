"""The after-launch list of answers to judge (phase 42): most common first, never a player, and judged rows go back in the lists."""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
import skyline_review as review  # noqa: E402

FOUND = {
    "unknown": [{"n": 1, "t": 1, "question": "First?", "typed": "Cooling Vest", "times": 2}, {"n": 2, "t": 3, "question": "Second?", "typed": "nap pods", "times": 12}],
    "too_low": [{"n": 1, "t": 1, "question": "First?", "typed": "ice blankets", "times": 5, "points": 25}], "looked_up": []}


def test_the_sheet_has_the_most_common_first_and_no_player():
    out = review.sheet(FOUND)
    assert out.index("nap pods") < out.index("ice blankets") < out.index("cooling vest")
    assert "a player asked for more than 25" in out and "user" not in out


def test_only_judged_rows_are_added(tmp_path, monkeypatch):
    (tmp_path / "day1.txt").write_text("[1]\n# why\n25 | Hot days. | hats\n\n[2]\n50 | Rent. | rent\n", encoding="utf-8")
    monkeypatch.setattr(review, "WIDE", tmp_path)
    sheet = review.sheet(FOUND | {"unknown": FOUND["unknown"][:1]}).replace("? | Why. | cooling vest", "50 | It keeps you cool at work. | cooling vest")
    (tmp_path / "judge.txt").write_text(sheet, encoding="utf-8")
    review.add(tmp_path / "judge.txt")
    s = (tmp_path / "day1.txt").read_text(encoding="utf-8")
    assert s.index("hats") < s.index("50 | It keeps you cool at work. | cooling vest") < s.index("[2]") and "ice blankets" not in s


def test_it_never_reads_the_live_database(monkeypatch):
    monkeypatch.setenv("LEAGUE_TEST_DATABASE_URL", "postgresql://x@db.example.com/live")
    try:
        review.read(None)
    except SystemExit as e:
        assert "never reads the live one" in str(e)
    else:
        raise AssertionError("it read a database that isn't local")
    json.dumps(FOUND)
