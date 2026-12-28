"""Same meaning, same score: every listed answer, said as an action, as a person and as a short phrase, one or many (after
phase 38). No database. When this fails, `python scripts/skyline_forms_check.py` prints every form that differs."""
import json
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
import skyline_forms_check as check  # noqa: E402
from app.services import skyline_lessons as lessons, skyline_meaning as sm  # noqa: E402

TURNS = dict(check.turns())


@pytest.mark.parametrize("q", TURNS)
def test_every_form_of_an_answer_scores_the_same(q):
    bad = [f"{say} ({score}) but {form} ({got})" for say, score, forms in check.every(TURNS[q]) for form, got in forms if got != score]
    assert not bad, bad[:20]


@pytest.mark.parametrize("text", [
    "testing the cake", "cake tester", "test the cake", "cake testers", "a cake tester", "testing cakes", "cake testing",
    "the person who tests the cake", "someone to test the cake", "tester of the cake", "cake taster", "taste the cake",
    "tasting the cake", "try the cake", "trying the cake", "sample the cake", "Cake Tester"])
def test_the_cake_tester_is_airborne(text):
    m, by_id = lessons.read(TURNS["5.3"], text)
    assert m.status == "accepted" and check.SCORE[by_id[m.answer]["tier"]] == 50
    assert m.said == text  # just as it was typed


@pytest.mark.parametrize("text", ["baking the cake", "bake the cake", "cake baker", "cake"])
def test_baking_it_is_not_testing_it(text):
    assert check.mark(TURNS["5.3"], text) == 25


def test_one_word_never_decides_it():
    """What is done to the cake is not known, so the game asks; it never scores "cake"."""
    assert check.mark(TURNS["5.3"], "cake juggler") in ("asks", 0)


@pytest.mark.parametrize("q, a, b", [("8.2", "pizza cutter", "cutting pizza"), ("5.5", "tissue paper", "paper tissue"), ("5.1", "trainer", "trainers")])
def test_answers_that_differ_stay_apart(q, a, b):
    assert check.mark(TURNS[q], a) != check.mark(TURNS[q], b)


def test_no_meaning_has_two_scores_on_file():
    raw = json.loads(lessons.DATA.read_text(encoding="utf-8"))
    for d in raw["days"]:
        for tr in d["turns"]:
            held = {}
            for a in tr["answers"]:
                for s in a["say"]:
                    if s not in tr.get("apart", ()) and sm.meaning(s):
                        assert held.setdefault(sm.meaning(s), a["tier"]) == a["tier"], (d["n"], tr["question"], s)
