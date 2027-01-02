// @vitest-environment jsdom
import { forwardRef, useImperativeHandle, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

const api = vi.hoisted(() => ({
  fetchSkylineToday: vi.fn(), fetchSkylineDay: vi.fn(), fetchSkylineTurn: vi.fn(),
  skylineReady: vi.fn(), skylineBegin: vi.fn(), skylineTry: vi.fn(),
}));
vi.mock("../../lib/api", async (real) => ({ ...(await real<object>()), ...api }));
vi.mock("../SiteFooter", () => ({ default: () => null }));
vi.mock("./Stage", () => ({
  default: forwardRef(function Stage({ children }: { children?: ReactNode }, ref) {
    useImperativeHandle(ref, () => ({ setLamp: () => {}, skip: () => {}, world: () => {}, retry: () => {}, result: () => Promise.resolve() }));
    return <div>{children}</div>;
  }),
}));
import SkylinePage from "./SkylinePage";
import { setNoClock } from "../../lib/skyline";
import { skyLoad } from "../../lib/skyLoad";

const store = new Map<string, string>();
vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) });

const pass = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
const shown = () => document.querySelector(".sky-ready-n")?.textContent ?? null;
const timer = () => Number(document.querySelector(".sky-timer-n")?.textContent);
const live = () => document.querySelector('p[aria-live="polite"]')?.textContent;
const open = async () => {
  render(<SkylinePage user={null} onOpenAuth={() => {}} />);
  await pass(50);
};
const play = async () => {
  await open();
  fireEvent.click(screen.getByRole("button", { name: "Play" }));
  await pass(50);
};
const reload = async () => {
  cleanup();
  await open();
};

beforeEach(() => {
  vi.useFakeTimers({ now: 1_800_000_000_000 });
  sessionStorage.clear();
  store.clear();
  setNoClock(false);
  window.location.hash = "#/skyline?day=1";
  api.fetchSkylineToday.mockResolvedValue({ n: 1, preview_n: null });
  api.fetchSkylineDay.mockResolvedValue({ n: 1, number: 1, kinds: ["typed"], format: "ideas", turns: 5, trade: null, scene: "", start_year: 2020, played: null, place: null });
  api.fetchSkylineTurn.mockImplementation((_n: number, t: number) => Promise.resolve({ t, kind: "typed", year: 2020, title: "Turn", question: `Name thing ${t}.` }));
  api.skylineReady.mockImplementation((_n: number, t: number, clocked: boolean) => Promise.resolve({ t, clock: clocked ? "c1" : null, game: "c1", seconds: 30 }));
  api.skylineBegin.mockResolvedValue(undefined);
  api.skylineTry.mockResolvedValue({ status: "unknown", corrected: null, choices: [], result: null });
  skyLoad.done();
  skyLoad.open();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe("Ready's five seconds (2 Jan 2027)", () => {
  it("counts down, then opens the box, with the server's clock set to the same moment", async () => {
    await play();
    expect(shown()).toBe("5");
    expect(screen.getByRole("button", { name: "Ready" })).toBeTruthy(); // the number isn't part of its name
    const [n, t, clocked, wait] = api.skylineReady.mock.calls[0];
    expect([n, t, clocked]).toEqual([1, 1, true]);
    expect(wait).toBeCloseTo(5, 1);
    await pass(2000);
    expect(shown()).toBe("3");
    await pass(3000);
    expect(shown()).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("textbox"));
    expect(timer()).toBe(30);
    expect(api.skylineReady).toHaveBeenCalledTimes(1);
    expect(api.skylineBegin).not.toHaveBeenCalled();
  });

  it("starts at once when Ready is tapped, here and on the server", async () => {
    await play();
    await pass(1000);
    fireEvent.click(screen.getByRole("button", { name: "Ready" }));
    expect(document.activeElement).toBe(screen.getByRole("textbox")); // in the same tap, so a phone opens its keyboard
    await pass(0);
    expect(api.skylineBegin).toHaveBeenCalledWith(1, 1, "c1");
    expect(timer()).toBe(30);
    await pass(10000);
    expect(timer()).toBe(20);
  });

  it("opens the box on time on a slow line, and the answer waits for the clock's number", async () => {
    let come = (_: unknown) => {};
    api.skylineReady.mockReturnValue(new Promise((ok) => (come = ok)));
    await play();
    await pass(5000);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "ice" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await pass(4000);
    expect(api.skylineTry).not.toHaveBeenCalled();
    come({ t: 1, clock: "late", game: "late", seconds: 30 });
    await pass(200);
    expect(api.skylineTry).toHaveBeenCalledWith(1, 1, { text: "ice", clock: "late", game: "late" });
    expect(timer()).toBe(30); // the wait wasn't the player's
  });

  it("asks again if the first request was lost", async () => {
    api.skylineReady.mockRejectedValueOnce(new Error("offline"));
    await play();
    await pass(5000);
    expect(api.skylineReady).toHaveBeenCalledTimes(2);
    expect(screen.getByRole("textbox")).toBeTruthy();
  });

  it("never starts while the place is being built or the tab is hidden", async () => {
    await play();
    cleanup();
    sessionStorage.clear();
    api.skylineReady.mockClear();
    const hidden = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    await play();
    await pass(9000);
    expect(shown()).toBe("5");
    expect(api.skylineReady).not.toHaveBeenCalled();
    hidden.mockRestore();
    const scene = document.body.appendChild(document.createElement("div"));
    scene.className = "sky-load";
    await pass(9000);
    expect(shown()).toBe("5");
    scene.remove();
    await pass(1100);
    expect(shown()).toBe("4");
  });

  it("goes on in another tab and through a reload, and gives no new five seconds", async () => {
    await play();
    await pass(1000);
    const hidden = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    await pass(1000);
    expect(shown()).toBe("3");
    hidden.mockRestore();
    skyLoad.again(); // the town is built again after a reload: the running question stays in sight
    await reload();
    expect(Number(shown())).toBeLessThanOrEqual(3);
    expect(document.querySelector(".sky-game")?.classList.contains("is-coming")).toBe(false);
    cleanup();
    await pass(10000);
    await open();
    expect(shown()).toBeNull();
    expect(timer()).toBeLessThanOrEqual(23); // the 30 seconds began by themselves while it was closed
    expect(timer()).toBeGreaterThanOrEqual(21);
  });

  it("has no countdown without the clock, and nothing starts by itself", async () => {
    setNoClock(true);
    await play();
    expect(shown()).toBeNull();
    await pass(60000);
    expect(api.skylineReady).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Ready" }));
    await pass(50);
    expect(api.skylineReady).toHaveBeenCalledWith(1, 1, false);
    expect(document.querySelector(".sky-timer")).toBeNull();
    expect(screen.getByRole("textbox")).toBeTruthy();
  });

  it("stops if the clock is turned off while it counts", async () => {
    await play();
    await pass(2000);
    act(() => setNoClock(true));
    await pass(20000);
    expect(shown()).toBeNull();
    expect(screen.getByRole("button", { name: "Ready" })).toBeTruthy();
  });

  it("tells a screen reader once, not every number", async () => {
    await play();
    expect(live()).toBe("Starts in 5 seconds");
    await pass(3000);
    expect(live()).toBe("Starts in 5 seconds");
    expect(document.querySelector(".sky-ready-count")?.getAttribute("aria-hidden")).toBe("true");
  });

  it("comes again on the next question", async () => {
    await play();
    await pass(5000);
    api.skylineTry.mockResolvedValue({ status: "scored", corrected: null, choices: [], result: { t: 1, kind: "typed", tier: 3, points: 25, level_move: 1, why: "", plan: "ice", rare: null, answer: null, real: { plan: null, text: "", source: "" } } });
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "ice" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await pass(200);
    fireEvent.click(screen.getByRole("button", { name: /Next/ }));
    await pass(100);
    expect(screen.getByText("Name thing 2.")).toBeTruthy();
    expect(shown()).toBe("5");
    await pass(5000);
    expect(api.skylineReady.mock.calls.filter((c) => c[1] === 2)).toHaveLength(1);
    expect(timer()).toBe(30);
  });
});
