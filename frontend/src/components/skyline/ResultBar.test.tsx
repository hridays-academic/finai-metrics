// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SkylineResult } from "../../lib/api";
import ResultBar from "./ResultBar";

const r = { t: 1, kind: "typed", tier: 3, points: 25, why: "People wear lighter things when it's hot.", idea: { id: "x", name: "seasonal demand", meaning: "m", family: "f" }, link: null, real: { text: "True.", source: null, also: [] } } as unknown as SkylineResult;

afterEach(cleanup);

describe("Too low? (phase 41)", () => {
  it("sends once, says so, and hands the keyboard to Next", async () => {
    const low = vi.fn().mockResolvedValue(undefined);
    render(<ResultBar result={r} answer="sandals" continueLabel="Next" onContinue={() => {}} onLow={low} />);
    fireEvent.click(screen.getByRole("button", { name: "Too low?" }));
    expect(await screen.findByText(/Today's score stays the same/)).toBeTruthy();
    expect(low).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("button", { name: "Too low?" })).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Next" }));
  });
  it("isn't there when there is nothing to ask about", () => {
    render(<ResultBar result={r} answer="sandals" continueLabel="Next" onContinue={() => {}} />);
    expect(screen.queryByRole("button", { name: "Too low?" })).toBeNull();
  });
});

describe("The idea (pilot check, 30 Dec)", () => {
  const linked = { ...r, link: "Shops sell more of this in summer. That's *seasonal demand*.", idea: { ...r.idea, name: "Seasonal demand", meaning: "People want more of something at certain times of the year." } } as SkylineResult;
  it("speaks about the player's answer when there is one", () => {
    render(<ResultBar result={linked} answer="sandals" continueLabel="Next" onContinue={() => {}} />);
    expect(screen.getByText(/more of this in summer/)).toBeTruthy();
  });
  it("gives the idea's own meaning when time ran out, as there is no answer for \"this\" to be", () => {
    render(<ResultBar result={linked} answer={null} continueLabel="Next" onContinue={() => {}} />);
    expect(screen.queryByText(/more of this in summer/)).toBeNull();
    expect(screen.getByText(/People want more of something/)).toBeTruthy();
  });
});
