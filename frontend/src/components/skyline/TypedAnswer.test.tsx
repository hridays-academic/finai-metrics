// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

afterEach(cleanup);
import TypedAnswer from "./TypedAnswer";
import ResultBar from "./ResultBar";
import type { SkylineResult, SkylineTry } from "../../lib/api";

const unknown: SkylineTry = { status: "unknown", corrected: null, choices: [], result: null };
const unsure: SkylineTry = { status: "unsure", corrected: null, choices: [{ id: "aaaa1111", text: "market" }, { id: "bbbb2222", text: "village" }], result: null };

describe("Typed answers (phase 25)", () => {
  it("is one focused box with Send, a clock, and no suggestions while typing", () => {
    render(<TypedAnswer question="Name a place" left={30} seconds={30} onTry={vi.fn()} onPick={vi.fn()} />);
    const box = screen.getByRole("textbox", { name: "Name a place" });
    expect(document.activeElement).toBe(box);
    expect(box.getAttribute("autocomplete")).toBe("off");
    expect(box.getAttribute("list")).toBeNull();
    expect(document.querySelector("datalist")).toBeNull();
    expect(screen.getByRole("timer").textContent).toBe("30");
    expect((screen.getByRole("button", { name: "Send" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("a miss costs nothing: a note, the text kept and selected for another try", async () => {
    const onTry = vi.fn().mockResolvedValue(unknown);
    render(<TypedAnswer question="Q" left={20} seconds={30} onTry={onTry} onPick={vi.fn()} />);
    const box = screen.getByRole("textbox") as HTMLInputElement;
    fireEvent.change(box, { target: { value: "the moon" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Send" }));
    });
    expect(onTry).toHaveBeenCalledWith("the moon");
    expect(screen.getByText("We don't know that one yet. Try another?")).toBeTruthy();
    expect(box.value).toBe("the moon");
  });

  it("two close matches ask Did you mean, and a choice is sent by its id", async () => {
    const onPick = vi.fn().mockResolvedValue(null);
    render(<TypedAnswer question="Q" left={null} seconds={30} onTry={vi.fn().mockResolvedValue(unsure)} onPick={onPick} />);
    expect(screen.queryByRole("timer")).toBeNull(); // playing without the clock
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "markets in villages" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Send" }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "village" }));
    });
    expect(onPick).toHaveBeenCalledWith("bbbb2222", "markets in villages");
  });

  it("the clock turns amber at 10 and red at 5", () => {
    const { rerender } = render(<TypedAnswer question="Q" left={10} seconds={30} onTry={vi.fn()} onPick={vi.fn()} />);
    expect(screen.getByRole("timer").className).toContain("is-warn");
    rerender(<TypedAnswer question="Q" left={5} seconds={30} onTry={vi.fn()} onPick={vi.fn()} />);
    expect(screen.getByRole("timer").className).toContain("is-low");
  });

  it("the result shows your answer, Rare for the best tier, and every source", () => {
    const r: SkylineResult = {
      t: 1, kind: "typed", tier: 0, points: 100, why: "They wash clothes all day.", plan: "dhobi", rare: true, answer: null,
      real: { plan: null, text: "He cycled door to door.", source: "https://example.org/a", also: ["https://example.org/b"] },
    };
    render(<ResultBar result={r} answer="dhobi" continueLabel="Grow the business" onContinue={vi.fn()} />);
    // Phase 36: what you typed comes first; the small print is behind Details.
    expect(document.querySelector(".sky-result")?.firstElementChild?.textContent).toBe("Your answer: Dhobi");
    expect(screen.queryAllByRole("link")).toHaveLength(0);
    fireEvent.click(screen.getByRole("button", { name: "Details" }));
    expect(screen.getByText("Rare")).toBeTruthy();
    expect(screen.getByText("What actually happened")).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/really happened|scored as well|We score/); // never compared
    expect(screen.getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual(["https://example.org/a", "https://example.org/b"]);
  });

  it("one line leads from the question to its idea, with the idea in bold (phase 38)", () => {
    const r: SkylineResult = {
      t: 1, kind: "typed", tier: 1, points: 85, why: "A LaFerrari is a car.", plan: "Ferrari LaFerrari", rare: false, answer: null,
      idea: { id: "normal", family: "Demand", name: "Normal goods", meaning: "Things people buy more of.", example: null, source: null },
      link: "Things like that are *normal goods*.", real: { plan: null, text: "Real.", source: "" },
    };
    render(<ResultBar result={r} answer="Ferrari LaFerrari" continueLabel="Next" onContinue={vi.fn()} />);
    expect(document.querySelector(".sky-yours")?.textContent).toBe("Your answer: Ferrari LaFerrari");
    expect(document.querySelector(".sky-idea-text")?.innerHTML).toBe("Things like that are <b>normal goods</b>.");
    fireEvent.click(screen.getByRole("button", { name: "Details" }));
    expect(screen.getByText("The level is our estimate of how unusual your answer is.")).toBeTruthy();
  });
});
