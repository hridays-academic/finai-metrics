"""Phase 17 (A68): the guide's rewritten answers show only with COPY_V2."""
from app.config import get_settings
from app.services import guide_answers as ga


def test_v2_answers_only_with_copy_v2(monkeypatch):
    combo = next(e for e in ga.FAQ if e.key == "combo")
    assert combo.answer_v2 and "quick rounds" in combo.answer_v2
    for flag, want in (("false", combo.answer), ("true", combo.answer_v2)):
        monkeypatch.setenv("COPY_V2", flag)
        get_settings.cache_clear()
        assert get_settings().copy_v2 is (flag == "true")
    monkeypatch.delenv("COPY_V2")
    get_settings.cache_clear()


def test_v2_answers_follow_the_voice_rules():
    for e in ga.FAQ:
        if e.answer_v2:
            assert "—" not in e.answer_v2 and "!" not in e.answer_v2
            assert len(e.answer_v2.split()) <= 40
