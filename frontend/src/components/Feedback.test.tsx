// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ActionButton from "./ActionButton";
import Toaster from "./Toaster";
import { dismissToast, toast, toastDuration } from "../lib/toast";

afterEach(() => {
  act(() => dismissToast());
  cleanup();
});

describe("ActionButton", () => {
  it("shows it is busy at once, blocks a second tap, then ticks", async () => {
    let finish: (v?: unknown) => void = () => {};
    const onAction = vi.fn(() => new Promise((r) => (finish = r)));
    render(
      <ActionButton busyLabel="Locking in..." doneLabel="Saved" onAction={onAction}>
        Lock in
      </ActionButton>,
    );
    const b = screen.getByRole("button");
    fireEvent.click(b);
    expect(b.textContent).toBe("Locking in...");
    expect(b.getAttribute("aria-busy")).toBe("true");
    fireEvent.click(b);
    expect(onAction).toHaveBeenCalledTimes(1);
    await act(async () => finish());
    expect(b.textContent).toBe("Saved");
  });

  it("shows no tick when the action fails", async () => {
    render(
      <ActionButton busyLabel="Buying..." doneLabel="Bought" onAction={() => Promise.reject(new Error("x"))}>
        Buy
      </ActionButton>,
    );
    await act(async () => fireEvent.click(screen.getByRole("button")));
    expect(screen.getByRole("button").textContent).toBe("Buy");
  });
});

describe("Toaster", () => {
  it("shows one toast at a time, read out politely", () => {
    render(<Toaster />);
    act(() => toast.success("Forecast saved"));
    act(() => toast.success("Copied"));
    expect(screen.queryByText("Forecast saved")).toBeNull();
    expect(screen.getAllByText("Copied").length).toBeGreaterThan(0);
    expect(document.querySelector('[role="status"]')?.textContent).toContain("Copied");
  });

  it("gives a failure a Retry button that runs the action again", () => {
    const retry = vi.fn();
    render(<Toaster />);
    act(() => toast.error("Your forecast wasn't saved", "Your ranges are still here.", retry));
    expect(document.querySelector('[role="alert"]')?.textContent).toContain("wasn't saved");
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it("keeps errors up longer than successes", () => {
    const ok = { id: 1, kind: "success" as const, title: "a" };
    const bad = { id: 2, kind: "error" as const, title: "b" };
    expect(toastDuration(bad)).toBeGreaterThan(toastDuration(ok));
  });
});
