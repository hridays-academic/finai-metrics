// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const ITEMS = [
  { id: "ball-gold", slot: "ball", name: "Gold", price: 0, owned: true, equipped: true },
  { id: "ball-marble", slot: "ball", name: "Marble", price: 300, owned: false, equipped: false },
  { id: "ball-planet", slot: "ball", name: "Planet", price: 1500, owned: false, equipped: false },
];
const state = (over: object = {}) => ({ items: ITEMS, balance: 400, can_buy: true, not_saved_reason: null, equipped: { ball: "ball-gold" }, ...over });

vi.mock("../../lib/api", () => ({
  ApiError: class extends Error {},
  fetchShop: vi.fn(),
  shopBuy: vi.fn(),
  shopEquip: vi.fn(),
}));
vi.mock("../SiteFooter", () => ({ default: () => null }));
vi.mock("../../lib/chip", () => ({ SOUND: { hit: () => {} } }));
vi.mock("../ripple/pixels", () => ({ BALL: { idle: [], squash: [] }, drawSprite: () => {}, splash: () => {}, PALETTE: {}, setBallSkin: () => {}, setSplashStyle: () => {} }));

import * as api from "../../lib/api";
import ShopPage from "./ShopPage";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("Shop (phase 19)", () => {
  it("buys what you can afford and greys out what you can't", async () => {
    vi.mocked(api.fetchShop).mockResolvedValue(state() as never);
    vi.mocked(api.shopBuy).mockResolvedValue(state({ balance: 100 }) as never);
    render(<ShopPage user={{ id: 1 } as never} onOpenAuth={() => {}} />);
    expect(await screen.findByText("Marble")).toBeTruthy();
    const buys = screen.getAllByRole("button", { name: "Buy" }) as HTMLButtonElement[];
    expect(buys[0].disabled).toBe(false);
    expect(buys[1].disabled).toBe(true);
    expect(screen.getByText("1100 more points")).toBeTruthy();
    fireEvent.click(buys[0]);
    await screen.findByText("Bought: Marble. Tap Wear to use it.", { selector: "p.shop-note" });
    expect(api.shopBuy).toHaveBeenCalledWith("ball-marble");
  });

  it("signed out: look, don't buy", async () => {
    vi.mocked(api.fetchShop).mockResolvedValue(state({ balance: null, can_buy: false, not_saved_reason: "signed_out" }) as never);
    render(<ShopPage user={null} onOpenAuth={() => {}} />);
    expect(await screen.findByText("Sign in to earn points and buy from the shop.")).toBeTruthy();
    for (const b of screen.getAllByRole("button", { name: "Buy" })) expect((b as HTMLButtonElement).disabled).toBe(true);
  });
});
