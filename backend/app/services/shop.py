"""
The shop (phase 19, Part D; vault: Daily Stack and points plan, section 3).

Cosmetics only, at fixed prices: ball skins, slab skins, the paper and arcade
looks as whole-site themes, and Ripple splash styles. No random items, no
money (points can never be bought), and nothing here unlocks forecasting.
Names and prices are DRAFT.

A purchase is a negative row in points_ledger (source 'shop', ref = the item),
so buying twice can never charge twice. The balance check and the purchase
run under a lock on the student's row. Signed-out and consent-pending students
can look but not buy (progress.not_saved_reason).
"""
from typing import Literal, Optional

import psycopg
from pydantic import BaseModel

from app.services import audit, progress
from app.services.league_service import LeagueError

Slot = Literal["ball", "slab", "theme", "splash"]


class Item(BaseModel):
    id: str
    slot: Slot
    name: str
    price: int  # 0 = the default, always yours


ITEMS: tuple[Item, ...] = (
    Item(id="ball-gold", slot="ball", name="Gold ball", price=0),
    Item(id="ball-marble", slot="ball", name="Marble ball", price=300),
    Item(id="ball-cricket", slot="ball", name="Cricket ball", price=600),
    Item(id="ball-chrome", slot="ball", name="Chrome ball", price=900),
    Item(id="ball-planet", slot="ball", name="Planet ball", price=1500),
    Item(id="slab-plain", slot="slab", name="Plain slab", price=0),
    Item(id="slab-wood", slot="slab", name="Wood slab", price=400),
    Item(id="slab-neon", slot="slab", name="Neon slab", price=800),
    Item(id="theme-pixel", slot="theme", name="Black theme", price=0),
    Item(id="theme-paper", slot="theme", name="Paper theme", price=2000),
    Item(id="theme-arcade", slot="theme", name="Arcade theme", price=2500),
    Item(id="splash-classic", slot="splash", name="Classic splash", price=0),
    Item(id="splash-stars", slot="splash", name="Star splash", price=500),
    Item(id="splash-rings", slot="splash", name="Gold rings splash", price=700),
)
BY_ID = {i.id: i for i in ITEMS}
DEFAULTS = {i.slot: i.id for i in ITEMS if i.price == 0}


class ItemOut(Item):
    owned: bool
    equipped: bool


class ShopOut(BaseModel):
    items: list[ItemOut]
    balance: Optional[int] = None  # signed in only
    can_buy: bool
    not_saved_reason: Optional[str] = None  # why you can't buy, when you can't
    equipped: dict[str, str]


def _item(item_id: str) -> Item:
    item = BY_ID.get(item_id)
    if item is None:
        raise LeagueError(404, "no_such_item", "There is no such item in the shop.")
    return item


def owned(conn: psycopg.Connection, user_id: int) -> set[str]:
    rows = conn.execute("SELECT ref FROM points_ledger WHERE user_id = %s AND source = 'shop'", (user_id,)).fetchall()
    return {r["ref"] for r in rows} | set(DEFAULTS.values())


def equipped(conn: psycopg.Connection, user: Optional[dict]) -> dict[str, str]:
    out = dict(DEFAULTS)
    if user:
        for r in conn.execute("SELECT slot, item FROM user_cosmetics WHERE user_id = %s", (user["id"],)).fetchall():
            out[r["slot"]] = r["item"]
    return out


def state(conn: psycopg.Connection, user: Optional[dict]) -> ShopOut:
    reason = progress.not_saved_reason(user)
    mine = owned(conn, user["id"]) if user else set(DEFAULTS.values())
    worn = equipped(conn, user)
    return ShopOut(
        items=[ItemOut(**i.model_dump(), owned=i.id in mine, equipped=worn[i.slot] == i.id) for i in ITEMS],
        balance=balance(conn, user["id"]) if user else None,
        can_buy=reason is None,
        not_saved_reason=reason,
        equipped=worn,
    )


def balance(conn: psycopg.Connection, user_id: int) -> int:
    return conn.execute("SELECT coalesce(sum(points), 0) AS p FROM points_ledger WHERE user_id = %s",
                        (user_id,)).fetchone()["p"]


def buy(conn: psycopg.Connection, user: Optional[dict], item_id: str) -> ShopOut:
    item = _item(item_id)
    reason = progress.not_saved_reason(user)
    if reason is not None:
        raise LeagueError(403, reason, "Sign in, with a parent or guardian's agreement if you're under 18, to buy from the shop.")
    # One purchase at a time per student, so two taps can't both pass the balance check.
    conn.execute("SELECT id FROM users WHERE id = %s FOR UPDATE", (user["id"],))
    if item.id in owned(conn, user["id"]):
        return state(conn, user)  # already yours: buying again changes nothing
    if balance(conn, user["id"]) < item.price:
        raise LeagueError(422, "not_enough_points", "You don't have enough points for that yet.")
    conn.execute("""INSERT INTO points_ledger (user_id, source, ref, points) VALUES (%s, 'shop', %s, %s)
                    ON CONFLICT (user_id, source, ref) DO NOTHING""", (user["id"], item.id, -item.price))
    audit.write(conn, user["id"], "create", "shop_purchase", item.id, {"price": item.price})
    return state(conn, user)


def equip(conn: psycopg.Connection, user: Optional[dict], item_id: str) -> ShopOut:
    item = _item(item_id)
    if user is None or progress.not_saved_reason(user) is not None:
        raise LeagueError(403, progress.not_saved_reason(user) or "signed_out", "Sign in to use what you've bought.")
    if item.id not in owned(conn, user["id"]):
        raise LeagueError(422, "not_owned", "Buy this first.")
    conn.execute("""INSERT INTO user_cosmetics (user_id, slot, item) VALUES (%s, %s, %s)
                    ON CONFLICT (user_id, slot) DO UPDATE SET item = EXCLUDED.item, updated_at = now()""",
                 (user["id"], item.slot, item.id))
    return state(conn, user)
