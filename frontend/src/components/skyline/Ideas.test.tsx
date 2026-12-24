// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SkylineIdea, SkylineResult } from "../../lib/api";
import { IDEAS_LINE, shareText } from "../../lib/skyline";
import BestAnswers from "./BestAnswers";
import IdeasCard, { IdeasList } from "./IdeasCard";
import ResultBar from "./ResultBar";
import { againLine } from "./TypedAnswer";

const mine = vi.hoisted(() => vi.fn());
vi.mock("../../lib/api", async (real) => ({ ...(await real<object>()), fetchMyIdeas: mine }));

const fixed: SkylineIdea = { id: "fixed-costs", family: "Costs and profit", name: "Fixed costs", meaning: "Costs that stay the same however much you sell.", example: "Netflix pays for its shows up front.", source: "https://example.com/n" };
const imports: SkylineIdea = { ...fixed, id: "imports", family: "Trade", name: "Imports", meaning: "Goods bought from another country." };
const result: SkylineResult = {
  t: 1, kind: "typed", tier: 1, points: 85, why: "It costs the same on a quiet day.", plan: "security guard", rare: false, answer: null, idea: fixed,
  real: { plan: null, text: "Netflix pays for its shows up front.", source: "https://example.com/n" },
};
afterEach(cleanup);

describe("A day of ideas (phase 33)", () => {
  it("shows the level, why it fits, the idea by name and one example with its source", () => {
    render(<ResultBar result={result} continueLabel="Next" onContinue={() => {}} />);
    expect(screen.getByText("Fixed costs.").tagName).toBe("B");
    expect(screen.getByText("The idea").parentElement!.textContent).toBe("The ideaFixed costs. Costs that stay the same however much you sell.");
    expect(screen.getByText("In real life").parentElement!.textContent).toContain("up front");
    expect(screen.queryByText("What actually happened")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Details" }));
    expect(screen.getByRole("link").getAttribute("href")).toBe("https://example.com/n");
    expect(document.body.textContent).not.toMatch(/%|Sources come at the end/);
  });

  it("says why a common mistake doesn't fit, at no cost, and leaves company days as they were", () => {
    expect(againLine({ status: "real", why: "You only buy it when you bake." }, true)).toBe("You only buy it when you bake. Try another.");
    expect(againLine({ status: "real" }, true)).toBe("That doesn't fit this one. Try another.");
    expect(againLine({ status: "real" })).toBe("That's real, but it doesn't answer this one. Try another.");
  });

  it("ends with the day's ideas and their meanings, and waits for Continue", () => {
    vi.useFakeTimers();
    const done = vi.fn();
    render(<IdeasCard ideas={[fixed, imports]} onDone={done} />);
    expect(screen.getByRole("heading").textContent).toBe("Today's five ideas");
    expect(screen.getAllByRole("listitem").map((l) => l.textContent)).toEqual([
      "Fixed costs. Costs that stay the same however much you sell.",
      "Imports. Goods bought from another country.",
    ]);
    act(() => void vi.advanceTimersByTime(600_000)); // no timer
    fireEvent.click(document.body); // and a tap anywhere else does nothing
    fireEvent.keyDown(document.body, { key: "Enter" });
    expect(done).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(done).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it("explains each idea in the score panel's list", () => {
    render(<IdeasList ideas={[fixed, imports]} />);
    expect(screen.getAllByRole("listitem")[1].textContent).toBe("Imports. Goods bought from another country.");
  });

  it("puts the idea at the top of its best answers", () => {
    render(<BestAnswers best={[{ t: 1, title: "", question: "Name a cost.", answers: [{ text: "rent", tier: 3, why: "Same every month." }], mine: 0, idea: fixed, real: result.real }]} tiers={[3]} onTurn={() => {}} />);
    expect(screen.getByText("Name a cost.").nextElementSibling!.textContent).toBe("Fixed costs. Costs that stay the same however much you sell.");
    expect(screen.getByText("In real life")).toBeTruthy();
  });

  it("says what the game is in shared text, on days of ideas only", () => {
    expect(shareText(4, [0], 100, true)).toContain(IDEAS_LINE);
    expect(shareText(4, [0], 100)).not.toContain(IDEAS_LINE);
  });

  it("lists your ideas by family, with no count and no target", async () => {
    const { default: YourIdeas } = await import("../me/YourIdeas");
    mine.mockResolvedValue([fixed, imports]);
    render(<YourIdeas />);
    const box = await waitFor(() => screen.getByRole("region", { name: "Your ideas" }));
    expect(within(box).getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(["Costs and profit", "Trade"]);
    expect(within(box).getByText("Fixed costs")).toBeTruthy();
    expect(box.textContent).not.toMatch(/\d/);
    cleanup();
    mine.mockResolvedValue([]);
    const { container } = render(<YourIdeas />);
    await act(async () => {});
    expect(container.textContent).toBe("");
  });
});
