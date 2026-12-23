// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Reveal, { letterTimes, lettersText } from "./Reveal";

const motion = (reduced: boolean) =>
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: reduced && q.includes("reduced-motion"), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));

describe("The company reveal", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    motion(false);
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  const show = (name: string) => {
    const on = { onStart: vi.fn(), onSkip: vi.fn(), onDone: vi.fn() };
    const { container } = render(<Reveal name={name} {...on} />);
    return { ...on, container, letters: () => [...container.querySelectorAll(".sky-letter b")].map((x) => x.textContent).join("") };
  };

  it("takes about three seconds however long the name is, slow and then faster, with a beat before the last letter", () => {
    for (const n of [2, 5, 9, 24]) {
      const at = letterTimes(n);
      expect(at).toHaveLength(n);
      expect(at[n - 1]).toBe(2750);
      const gaps = at.slice(1).map((t, i) => t - at[i]);
      expect(gaps[gaps.length - 1]).toBeGreaterThanOrEqual(520);
      if (n > 4) expect(gaps[0]).toBeGreaterThan(gaps[gaps.length - 2]);
    }
  });

  it("shows only blank spaces until the tap, one for each letter, and waits for as long as it takes", () => {
    const r = show("Tata Motors");
    expect(screen.getByText("Who was it?")).toBeTruthy();
    expect(r.container.querySelectorAll(".sky-word")).toHaveLength(2);
    expect(r.container.querySelectorAll(".sky-letter")).toHaveLength(10);
    act(() => void vi.advanceTimersByTime(60000));
    expect(r.letters()).toBe("");
    expect(r.container.innerHTML).not.toMatch(/Tata|Motors/);
    expect(r.onStart).not.toHaveBeenCalled();
    expect(lettersText("Tata Motors")).toBe("A name of 4 and 6 letters.");
  });

  it("brings the letters out one at a time, then hands over once", () => {
    const r = show("Nirma");
    fireEvent.click(screen.getByRole("button", { name: "Reveal the company" }));
    expect(r.onStart).toHaveBeenCalledOnce();
    act(() => void vi.advanceTimersByTime(500));
    expect(r.letters()).toBe("N");
    act(() => void vi.advanceTimersByTime(1900));
    expect(r.letters()).toBe("Nirm");
    expect(r.onDone).not.toHaveBeenCalled();
    act(() => void vi.advanceTimersByTime(700));
    expect(r.letters()).toBe("Nirma");
    expect(r.onDone).toHaveBeenCalledOnce();
  });

  it("shows the whole name on a second tap", () => {
    const r = show("Nirma");
    fireEvent.click(screen.getByRole("button"));
    act(() => void vi.advanceTimersByTime(600));
    fireEvent.click(screen.getByRole("button"));
    expect(r.letters()).toBe("Nirma");
    expect(r.onSkip).toHaveBeenCalledOnce();
    act(() => void vi.advanceTimersByTime(5000));
    expect(r.onDone).toHaveBeenCalledOnce();
  });

  it("is only a short fade under reduced motion", () => {
    motion(true);
    const r = show("Nirma");
    fireEvent.click(screen.getByRole("button"));
    expect(r.letters()).toBe("Nirma");
    expect(r.onDone).toHaveBeenCalledOnce();
  });
});
