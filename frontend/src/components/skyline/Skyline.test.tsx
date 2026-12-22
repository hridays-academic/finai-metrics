// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { bonusAt, MAX_DAY, shareText, suggestions } from "../../lib/skyline";
import ResultBar from "./ResultBar";
import type { SkylineResult } from "../../lib/api";

describe("Skyline helpers (phase 22)", () => {
  it("names earlier for more: 100, 80, 60, 40, 20", () => {
    expect([1, 2, 3, 4, 5].map(bonusAt)).toEqual([100, 80, 60, 40, 20]);
    expect(MAX_DAY).toBe(600);
  });

  it("shares squares and a total, no names", () => {
    const text = shareText(3, [0, 1, 2, 3, 4], 260, true);
    expect(text).toContain("Stackly Skyline #3");
    expect(text).toContain("🟨🟧🟦🟪⬛");
    expect(text).toContain("260 / 600 · named it");
  });

  it("suggests names that start with the typing first", () => {
    const list = suggestions("ni");
    expect(list.length).toBeGreaterThan(0);
    expect(list[0].toLowerCase().startsWith("ni")).toBe(true);
    expect(suggestions("")).toEqual([]);
  });
});

const result: SkylineResult = {
  t: 1, kind: "move", tier: 0, points: 100, why: "It reaches the most homes.", plan: "Sell a much cheaper powder, door to door.",
  rare: true, versus: "matches", answer: null, real: { plan: "w1+h2", text: "He cycled door to door.", source: "https://example.com/a" },
};

describe("Skyline's answer bar", () => {
  it("shows the tier with its points, the plan, what really happened and the judgement note", () => {
    const go = vi.fn();
    render(<ResultBar result={result} tierName="Spotless" continueLabel="Grow the business" onContinue={go} />);
    expect(screen.getByText("Spotless")).toBeTruthy();
    expect(screen.getByText("Rare plan")).toBeTruthy();
    expect(screen.getByText("He cycled door to door.")).toBeTruthy();
    expect(screen.getByText("Your plan matches what really happened.")).toBeTruthy();
    expect(screen.getByText("Plan scores are Stackly's judgement, not facts.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Grow the business" }));
    expect(go).toHaveBeenCalled();
  });
});
