// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CompanyCard, { CARD_MS } from "./CompanyCard";

describe("The company card (phase 28)", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });
  const show = () => {
    const onDone = vi.fn();
    render(<CompanyCard name="Tata Motors" lines={["One line.", "Another line."]} onDone={onDone} />);
    return onDone;
  };

  it("names the company with its two lines, and moves on by itself, once", () => {
    const onDone = show();
    expect(screen.getByRole("heading").textContent).toBe("Company: Tata Motors");
    expect(screen.getByText("Another line.")).toBeTruthy();
    act(() => void vi.advanceTimersByTime(CARD_MS - 10));
    expect(onDone).not.toHaveBeenCalled();
    act(() => void vi.advanceTimersByTime(20));
    fireEvent.click(document.body);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it("moves on at a tap or a key", () => {
    const tap = show();
    fireEvent.click(document.body);
    expect(tap).toHaveBeenCalledTimes(1);
    cleanup();
    const key = show();
    fireEvent.keyDown(document.body, { key: "a" });
    expect(key).not.toHaveBeenCalled();
    fireEvent.keyDown(document.body, { key: "Enter" });
    expect(key).toHaveBeenCalledTimes(1);
  });
});
