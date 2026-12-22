"""The shop (phase 19). See services/shop.py. Cosmetics only; no money."""
from typing import Optional

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from app.routes.deps import optional_user
from app.services import shop
from app.services.db import get_conn

router = APIRouter()


class ItemIn(BaseModel):
    item: str = Field(max_length=40)


@router.get("/api/shop", response_model=shop.ShopOut)
def get_shop(user: Optional[dict] = Depends(optional_user)) -> shop.ShopOut:
    with get_conn() as conn:
        return shop.state(conn, user)


@router.post("/api/shop/buy", response_model=shop.ShopOut)
def buy(body: ItemIn, user: Optional[dict] = Depends(optional_user)) -> shop.ShopOut:
    with get_conn() as conn:
        return shop.buy(conn, user, body.item)


@router.put("/api/shop/equip", response_model=shop.ShopOut)
def equip(body: ItemIn, user: Optional[dict] = Depends(optional_user)) -> shop.ShopOut:
    with get_conn() as conn:
        return shop.equip(conn, user, body.item)
