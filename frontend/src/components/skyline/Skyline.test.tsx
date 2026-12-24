// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MAX_DAY, clockLeft, shareText } from "../../lib/skyline";
import ResultBar from "./ResultBar";
import type { SkylineResult } from "../../lib/api";

describe("Skyline helpers (phase 22)", () => {
  it("scores five turns out of 500, with no naming bonus (phase 26)", () => {
    expect(MAX_DAY).toBe(500);
  });

  it("never reads the clock once an answer is scored or while it is being checked (phase 32)", () => {
    expect(clockLeft(null, false, 5000)).toBeNull();
    expect(clockLeft(1000, true, 5000)).toBeNull();
    expect(clockLeft(9000, false, 5000)).toBe(4000);
    expect(clockLeft(5000, false, 5000)).toBe(0);
  });

  it("shares squares and a total, no names", () => {
    const text = shareText(3, [0, 1, 2, 3, 4], 260);
    expect(text).toContain("Stackly Skyline #3");
    expect(text).toContain("🟨🟪🟦🟧⬛");
    expect(text).toContain("260 / 500");
    expect(text).not.toContain("named");
  });
});

const result: SkylineResult = {
  t: 1, kind: "move", tier: 0, points: 100, why: "It reaches the most homes.", plan: "Sell a much cheaper powder, door to door.",
  rare: true, answer: null, real: { plan: "w1+h2", text: "He cycled door to door.", source: "https://example.com/a" },
};

describe("Skyline's answer bar", () => {
  it("shows the tier with its points, the plan, what really happened and the judgement note", () => {
    const go = vi.fn();
    render(<ResultBar result={result} continueLabel="Grow the business" onContinue={go} />);
    expect(screen.getByText("Skyline")).toBeTruthy();
    expect(screen.getByText("Rare plan")).toBeTruthy();
    expect(screen.getByText("He cycled door to door.")).toBeTruthy();
    expect(screen.getByText("What actually happened")).toBeTruthy();
    expect(screen.getByText("Plan scores are Stackly's judgement, not facts.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Grow the business" }));
    expect(go).toHaveBeenCalled();
  });
});

describe("Pieces on a phone (phase 23)", () => {
  it("shows the Whats first, then the Hows, with one tap back", async () => {
    const { default: Pieces } = await import("./Pieces");
    const { useState } = await import("react");
    window.matchMedia = ((q: string) => ({ matches: q.includes("max-width: 760px"), addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
    const what = [{ id: "a1b2c3d4", text: "A much cheaper powder" }, { id: "e5f6a7b8", text: "Free samples" }];
    const how = [{ id: "c9d0e1f2", text: "door to door" }];
    function Host() {
      const [pick, setPick] = useState<{ what: string | null; how: string | null }>({ what: null, how: null });
      return <Pieces what={what} how={how} pick={pick} onPick={setPick} disabled={false} />;
    }
    render(<Host />);
    expect(screen.queryByRole("button", { name: "door to door" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "A much cheaper powder" }));
    expect(screen.getByRole("button", { name: "door to door" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Free samples" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Back to the Whats" }));
    expect(screen.getByRole("button", { name: "Free samples" })).toBeTruthy();
  });
});

describe("Skyline's building level (phase 26)", () => {
  it("gives the right level and building for all 3,125 sets of five answers", async () => {
    const { levelsFor, buildingFor, BUILDING_LOW } = await import("../../lib/skyline");
    let n = 0;
    for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) for (let c = 0; c < 5; c++) for (let d = 0; d < 5; d++) for (let e = 0; e < 5; e++) {
      const tiers = [a, b, c, d, e];
      const lv = levelsFor(tiers);
      const sum = tiers.reduce((x, t) => x + [5, 3, 2, 1, 0][t], 0);
      expect(lv[4]).toBe(Math.min(25, sum));
      expect(lv.every((v, i) => v >= 0 && v <= 25 && (i === 0 || v >= lv[i - 1]))).toBe(true);
      const kind = buildingFor(lv[4]);
      expect(lv[4]).toBeGreaterThanOrEqual(BUILDING_LOW[kind]);
      if (kind < 8) expect(lv[4]).toBeLessThan(BUILDING_LOW[kind + 1]);
      n++;
    }
    expect(n).toBe(3125);
  });
});
