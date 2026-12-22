// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const DAY = {
  n: 3, date: "2026-12-12", approved: true, preview: false, event_where: "818", event_lat: 30, event_lon: 32.6,
  clues: [
    { country: "752", country_name: "Sweden", text: "A furniture company says some of its containers are held up at sea.", source: "https://example.com/1" },
    { country: null, country_name: null, text: "More than 300 ships wait in a queue.", source: "https://example.com/2" },
    { country: "710", country_name: "South Africa", text: "Some ships turn round the Cape.", source: "https://example.com/3" },
    { country: null, country_name: null, text: "About 12% of world trade.", source: "https://example.com/4" },
    { country: "818", country_name: "Egypt", text: "Tugs and diggers work for days.", source: "https://example.com/5" },
  ],
  cards: ["A strike", "A typhoon", "A shortage", "A drought", "A stuck ship", "A new tax"],
  forward: [
    { kind: "map", question: "Where was it heading?", unit: null, min: null, max: null },
    { kind: "updown", question: "More or less?", unit: null, min: null, max: null },
    { kind: "range", question: "By how much?", unit: "%", min: -30, max: 40 },
  ],
  played: null,
};

vi.mock("../../lib/api", () => ({
  ApiError: class extends Error {},
  fetchRippleToday: vi.fn(() => Promise.resolve({ n: 3 })),
  fetchRippleDay: vi.fn(() => Promise.resolve(DAY)),
  rippleGuess: vi.fn((_n: number, card: number) =>
    Promise.resolve(card === 4 ? { right: true, event: "The Ever Given", reveal: "It blocked the canal.", event_source: "https://example.com/e" } : { right: false, event: null, reveal: null, event_source: null })
  ),
  fetchRippleStats: vi.fn(() => Promise.resolve(null)),
  rippleForward: vi.fn(),
  rippleFinish: vi.fn(),
  countEvent: vi.fn(),
}));
vi.mock("../SiteFooter", () => ({ default: () => null }));

import RipplePage from "./RipplePage";

afterEach(cleanup);

describe("Ripple, the detective half (phase 18)", () => {
  it("shows one clue, six fixed cards, crosses out a wrong card, adds a clue, then finds the event", async () => {
    render(<RipplePage user={null} onOpenAuth={() => {}} />);
    expect(await screen.findByText("A furniture company says some of its containers are held up at sea.")).toBeTruthy();
    expect(screen.getAllByRole("button").filter((b) => b.className.includes("ripple-card"))).toHaveLength(6);
    expect(screen.getByText("Worth 200 points now.")).toBeTruthy();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "A strike" })));
    expect(screen.getByRole("button", { name: "A strike: not it" }).hasAttribute("disabled")).toBe(true);
    expect(screen.getByText("Worth 150 points now.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Next clue" }));
    expect(screen.getByText("More than 300 ships wait in a queue.")).toBeTruthy();
    expect(screen.getByText("Worth 100 points now.")).toBeTruthy();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "A stuck ship" })));
    expect(screen.getByText("The Ever Given")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Forecast what happened next" })).toBeTruthy();
    expect(screen.queryByText(/[!—]/)).toBeNull();
  });
});
