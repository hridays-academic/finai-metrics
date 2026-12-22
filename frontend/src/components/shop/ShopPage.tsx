import { useEffect, useRef, useState } from "react";
import { ApiError, fetchShop, shopBuy, shopEquip, type ShopItem, type ShopSlot, type ShopState } from "../../lib/api";
import { wearAll } from "../../lib/look";
import { n } from "../../lib/scoring";
import { SOUND } from "../../lib/chip";
import type { UserPublic } from "../../lib/types";
import ErrorState from "../ErrorState";
import SiteFooter from "../SiteFooter";
import { SkeletonTiles } from "../Skeleton";
import { BALL, type BallSkin, drawSprite, PALETTE, splash, type SplashStyle } from "../ripple/pixels";

// #/shop (phase 19, Part D). Cosmetics only, at fixed prices: no random
// items, no money, and nothing here unlocks forecasting. Signed-out and
// consent-pending students can look but not buy. Every line is DRAFT.

const SLOT_TITLE: Record<ShopSlot, string> = { ball: "Balls", slab: "Slabs", theme: "Themes", splash: "Ripple splashes" };
const SLOT_LINE: Record<ShopSlot, string> = {
  ball: "Your ball everywhere: in Ripple, on the slab and on Home.",
  slab: "The slab you drag your range on.",
  theme: "The whole site in another look.",
  splash: "What the map does when you find the event.",
};
const CANT_BUY: Record<string, string> = {
  signed_out: "Sign in to earn points and buy from the shop.",
  consent_pending: "You can buy once a parent or guardian agrees.",
  profile_required: "Choose a handle and your age group to buy from the shop.",
  terms_required: "Agree to the Terms to buy from the shop.",
};

export default function ShopPage({ user, onOpenAuth }: { user: UserPublic | null; onOpenAuth: () => void }) {
  const [shop, setShop] = useState<ShopState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const load = () =>
    fetchShop()
      .then(setShop)
      .catch((e) => setError(e instanceof ApiError ? e.message : "We couldn't load the shop."));
  useEffect(() => {
    load();
  }, [user?.id]);

  async function act(item: ShopItem, f: (id: string) => Promise<ShopState>, done: string) {
    setBusy(item.id);
    setNote(null);
    try {
      const next = await f(item.id);
      setShop(next);
      if (user) wearAll(next.equipped);
      SOUND.hit();
      setNote(done);
    } catch (e) {
      setNote(e instanceof ApiError ? e.message : "That didn't work. Try again.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="page shop-page">
      <header className="page-hero shop-head">
        <h1 className="page-title pixel-display">Shop</h1>
        <p className="hero-lede">Spend the points you earn on balls, slabs, themes and splashes. Fixed prices, no surprises, and points can't be bought.</p>
        {shop?.balance !== null && shop?.balance !== undefined && (
          <p className="shop-balance">
            <span className="pixel-display">{n(shop.balance)}</span> points
          </p>
        )}
        {shop && !shop.can_buy && shop.not_saved_reason && (
          <p className="section-text" role="note">
            {CANT_BUY[shop.not_saved_reason] ?? ""}{" "}
            {shop.not_saved_reason === "signed_out" && (
              <button type="button" className="link-button" onClick={onOpenAuth}>
                Sign in
              </button>
            )}
          </p>
        )}
        <p className="visually-hidden" aria-live="polite">
          {note ?? ""}
        </p>
        {note && <p className="section-text shop-note">{note}</p>}
      </header>
      {error && <ErrorState message={error} onRetry={load} />}
      {!shop && !error && <SkeletonTiles label="Loading the shop" />}
      {shop &&
        (["ball", "slab", "theme", "splash"] as ShopSlot[]).map((slot) => (
          <section key={slot} className="section" aria-labelledby={`shop-${slot}`}>
            <h2 className="section-title" id={`shop-${slot}`}>
              {SLOT_TITLE[slot]}
            </h2>
            <p className="section-text">{SLOT_LINE[slot]}</p>
            <ul className="shop-grid">
              {shop.items
                .filter((i) => i.slot === slot)
                .map((i) => {
                  const short = shop.balance !== null && !i.owned && shop.balance < i.price;
                  return (
                    <li key={i.id} className={`shop-item ${i.equipped ? "is-equipped" : ""}`}>
                      <ItemArt item={i} />
                      <span className="shop-item-name">{i.name}</span>
                      <span className="shop-item-price pixel-display">{i.price ? `${n(i.price)} points` : "Free"}</span>
                      {i.equipped ? (
                        <span className="shop-item-state">Wearing</span>
                      ) : i.owned ? (
                        <button type="button" className="btn btn-secondary btn-compact" disabled={!shop.can_buy || busy !== null} onClick={() => act(i, shopEquip, `Now wearing: ${i.name}.`)}>
                          Wear
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-primary btn-compact"
                          disabled={!shop.can_buy || short || busy !== null}
                          onClick={() => act(i, shopBuy, `Bought: ${i.name}. Tap Wear to use it.`)}
                        >
                          Buy
                        </button>
                      )}
                      {short && shop.can_buy && <span className="shop-item-short">{`${n(i.price - (shop.balance ?? 0))} more points`}</span>}
                    </li>
                  );
                })}
            </ul>
          </section>
        ))}
      <SiteFooter />
    </div>
  );
}

const SLAB_COLOURS: Record<string, [string, string]> = {
  "slab-plain": [PALETTE.landEdge, PALETTE.land],
  "slab-wood": ["#b5835a", "#7a5230"],
  "slab-neon": ["#7fe0cf", "#2a1a4a"],
};
const THEME_COLOURS: Record<string, string[]> = {
  "theme-pixel": [PALETTE.ink, PALETTE.sea2, PALETTE.gold],
  "theme-paper": ["#f4efe3", "#1c1a17", "#8a5a00"],
  "theme-arcade": ["#ffd23f", "#ff5e5b", "#3d5afe"],
};

// A small pixel picture of each item, drawn in code (decorative).
function ItemArt({ item }: { item: ShopItem }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const g = ref.current?.getContext("2d");
    if (!g) return;
    g.clearRect(0, 0, 32, 24);
    if (item.slot === "ball") drawSprite(g, BALL.idle, 16, 18, undefined, item.id as BallSkin);
    if (item.slot === "slab") {
      const [edge, fill] = SLAB_COLOURS[item.id] ?? SLAB_COLOURS["slab-plain"];
      g.fillStyle = PALETTE.ink;
      g.fillRect(2, 13, 28, 7);
      g.fillStyle = fill;
      g.fillRect(3, 14, 26, 5);
      g.fillStyle = edge;
      g.fillRect(3, 14, 26, 1);
      g.fillStyle = PALETTE.gold;
      g.fillRect(11, 14, 10, 4);
    }
    if (item.slot === "theme") {
      (THEME_COLOURS[item.id] ?? []).forEach((c, k) => {
        g.fillStyle = PALETTE.ink;
        g.fillRect(3 + k * 9, 5, 9, 14);
        g.fillStyle = c;
        g.fillRect(4 + k * 9, 6, 7, 12);
      });
    }
    if (item.slot === "splash") {
      g.fillStyle = PALETTE.sea1;
      g.fillRect(0, 0, 32, 24);
      for (let step = 0; step < 4; step += 2) splash(g, 16, 13, step, true, item.id as SplashStyle);
      drawSprite(g, BALL.squash, 16, 15);
    }
  }, [item.id, item.slot]);
  return <canvas ref={ref} className="shop-art" width={32} height={24} aria-hidden="true" />;
}
