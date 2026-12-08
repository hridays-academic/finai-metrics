"""7 Dec audit: A3 (attack headlines blocked, labour strikes kept) and A4
(theme lines match the story's direction and subject)."""
import pytest

from app import news_config as nc


@pytest.mark.parametrize("title", [
    "Houthis strike Saudi skyscraper, Red Sea power plant",
    "Missile strike hits port as oil prices climb",
    "Drone attack on refinery lifts crude oil prices",
    "Rebels strike convoy carrying steel",
    "Hezbollah fires rockets as Brent crude jumps",
])
def test_attack_headlines_are_blocked(title):
    assert nc.violent(title)
    assert nc.classify(title, company=False) is None


@pytest.mark.parametrize("title", [
    "Truckers' strike hits cement dispatches in the south",
    "Bank unions call nationwide strike over wages; RBI policy next week",
    "Maruti workers end strike at Manesar plant",
    "Tata Motors strikes deal with steel supplier as prices ease",
    "Transporters go on strike over diesel price, freight rates rise",
])
def test_labour_strikes_and_deals_are_kept(title):
    assert not nc.violent(title)


@pytest.mark.parametrize("title, expected", [
    # The rupee lines are about a weaker rupee.
    ("Rupee falls 20 paise to record low against US dollar", "rupee"),
    ("Rupee slips 30 paise as importers buy dollars", "rupee"),
    ("Rupee rises 14 paise to 92.89 against U.S. dollar in early trade", None),
    ("Rupee gains on softer dollar, stocks shrug off AI jitters", None),
    ("Rupee poised for further support on US payrolls drop", None),
    # "Dollar" alone is not the rupee's story.
    ("Gold falls as firm dollar shifts focus to Fed meeting", None),
    # The rates lines are about the RBI: never a Fed story.
    ("Fed preview: Powell expected to hold interest rates", None),
    ("US inflation cools, raising hopes of a Fed cut", None),
    ("RBI's rate hike cycle far from over? Economists now see repo rate rising to 6.5%", "rates"),
    ("India's inflation eases to 4.1% in November", "rates"),
    # Visas are not tariffs.
    ("US may take longer to process H-1B, green card applications", None),
    ("US raises tariffs on Indian steel", "tariffs"),
])
def test_theme_lines_match_direction_and_subject(title, expected):
    assert nc.classify(title, company=False) == expected


def test_near_duplicates_dropped_and_three_a_theme_a_day():
    """A17 (7 Dec audit)."""
    from datetime import datetime, timezone

    from app.services import news

    assert news.near_duplicate("Rupee rises 14 paise to 92.89 against U.S. dollar in early trade",
                               "Rupee rises 14 paise to 92.89 against US dollar in early trade")
    assert not news.near_duplicate("Rupee falls to record low", "RBI holds repo rate at 5.5%")
    t = datetime(2026, 12, 7, 6, 0, tzinfo=timezone.utc)
    rows = [{"title": f"Rupee story number {i} about {w}", "theme": "rupee", "published_at": t}
            for i, w in enumerate(["exports", "imports", "oil", "gold", "dollars"])]
    rows.insert(1, {"title": "Rupee story number 0 about exports", "theme": "rupee", "published_at": t})
    rows.append({"title": "RBI holds repo rate", "theme": "rates", "published_at": t})
    kept = news._thin(rows)
    assert [r["theme"] for r in kept].count("rupee") == 3
    assert sum(r["title"] == "Rupee story number 0 about exports" for r in kept) == 1
    assert kept[-1]["theme"] == "rates"
