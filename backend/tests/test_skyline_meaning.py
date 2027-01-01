"""Same meaning, same score: every listed answer, said as an action, as a person and as a short phrase, one or many (after
phase 38). No database. When this fails, `python scripts/skyline_forms_check.py` prints every form that differs."""
import json
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
import skyline_forms_check as check  # noqa: E402
import skyline_old  # noqa: E402
from app.services import skyline_lessons as lessons, skyline_meaning as sm  # noqa: E402

NEW = dict(check.turns())
TURNS = skyline_old.turns()  # the questions from before phase 45: their judged answers still guard the marking


def _forms_agree(tr):
    bad = [f"{say} ({score}) but {form} ({got})" for say, score, forms in check.every(tr) for form, got in forms if got != score]
    assert not bad, bad[:20]


@pytest.mark.parametrize("q", NEW)
def test_every_form_of_an_answer_scores_the_same(q):
    _forms_agree(NEW[q])


# (Several tests and not one, so that scripts/test_parts.sh can run them side by side.)
@pytest.mark.parametrize("q", [q for q in TURNS if int(q.split(".")[0]) <= 5])
def test_every_form_of_an_old_answer_scores_the_same_first_five(q):
    _forms_agree(TURNS[q])


@pytest.mark.parametrize("q", [q for q in TURNS if 5 < int(q.split(".")[0]) <= 10])
def test_every_form_of_an_old_answer_scores_the_same_next_five(q):
    _forms_agree(TURNS[q])


@pytest.mark.parametrize("q", [q for q in TURNS if int(q.split(".")[0]) > 10])
def test_every_form_of_an_old_answer_scores_the_same_last_ten(q):
    _forms_agree(TURNS[q])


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


# A word that narrows an answer is never thrown away (phase 41).
@pytest.mark.parametrize("q, general, narrower", [
    ("1.4", "benefits", "poverty benefits"), ("1.4", "schools", "village schools"), ("1.4", "hospitals", "cancer hospitals"),
    ("1.4", "roads", "mountain roads"), ("1.4", "pensions", "disability pensions"), ("1.4", "hospital", "rural hospitals"),
    ("5.3", "cake", "wedding cake"), ("5.3", "banner", "birthday banner"), ("1.4", "school", "electric school bus")])
def test_a_narrower_answer_scores_higher(q, general, narrower):
    """Straight away, or after "Did you mean": at least one level above the general answer."""
    tr = TURNS[q]
    m, by_id = lessons.read(tr, narrower)
    found = by_id[m.answer] if m.status == "accepted" else lessons.lifted(tr, by_id[m.choices[0]], narrower)
    assert check.SCORE[found["tier"]] > check.mark(tr, general)


@pytest.mark.parametrize("general, same", [("roads", "big roads"), ("roads", "red roads"), ("benefits", "the benefits"), ("schools", "government schools")])
def test_a_word_that_says_nothing_new_adds_nothing(general, same):
    assert check.mark(TURNS["1.4"], same) == check.mark(TURNS["1.4"], general)


@pytest.mark.parametrize("q, text", [("7.5", "traffic jams"), ("7.1", "football boots"), ("2.1", "car tyres"), ("1.4", "banana roads")])
def test_an_added_word_never_lets_a_wrong_answer_straight_in(q, text):
    m, _ = lessons.read(TURNS[q], text)
    assert m.status != "accepted"


def test_answers_judged_by_hand():
    """Phase 41: 500 answers with the verdict and level written down before any marking (0: doesn't fit). On its first, unseen run the second
    set had 82% accepted or refused correctly and 57% on the same level, and the third (100) had 87% and 59%; missed ones were then added to the lists, so this only guards against
    getting worse. Phase 42's three (200 each, scored once unseen) had 73% and 41%, 90% and 72%, and 96% and 80%. Days 11 to 20's (200) had 90% and 74%.
    Phase 45's new questions, days 1 to 5 (100): 90% and 67% unseen; days 11 to 15 (100): 90% and 75%.
    To measure free marking again, write a new set: scripts/skyline_measure.py."""
    from pathlib import Path
    here = Path(__file__).parent / "skyline_lessons"
    for name, floor in (("first", 188), ("second", 178), ("third", 97), ("fourth", 170), ("fifth", 180), ("sixth", 188), ("seventh", 188), ("ninth", 92), ("tenth", 97), ("eleventh", 95)):
        turns = NEW if (here / "judged" / f"{name}.txt").exists() else TURNS
        right = let_in = 0
        for line in (here / ("" if turns is NEW else "old") / "judged" / f"{name}.txt").read_text(encoding="utf-8").splitlines():
            if line.startswith("#") or not line.strip():
                continue
            at, *said = [x.strip() for x in line.split("|")]
            for x in said:
                level, text = x.split(" ", 1)
                got = check.mark(turns[at], text)
                fits = isinstance(got, int) and got > 0
                right += fits == (level != "0") and got != "asks"
                let_in += fits and level == "0"
        assert right >= floor and let_in <= 4, (name, right, let_in)


def test_the_reason_belongs_to_the_level():
    """An answer on no list is told why it earned what it earned: never a 100's reason with a 25, nor "nearly everybody would say it" with a 50."""
    for q, text in (("20.4", "whether the bell works"), ("19.1", "odd socks")):
        m, by = lessons.read(TURNS[q], text)
        a = by[m.answer]
        assert a["why"] in {x["why"] for x in TURNS[q]["answers"] if x["tier"] == a["tier"]}, (q, text, a)
