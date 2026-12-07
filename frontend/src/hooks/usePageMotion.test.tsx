// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { motionStyle, moving, progressAt, usePageMotion } from "./usePageMotion";

afterEach(() => {
  cleanup();
  document.documentElement.removeAttribute("data-motion");
  vi.unstubAllGlobals();
});

function stubMedia(reduced: boolean) {
  vi.stubGlobal("matchMedia", (q: string) => ({
    matches: q.includes("reduce") ? reduced : false,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

function Shell() {
  usePageMotion();
  return null;
}

function page() {
  document.body.innerHTML = `
    <div class="app-shell-content"><main class="app-main">
      <section class="glass panel" id="p"><div class="glass panel" id="inner"></div></section>
      <ul><li data-scrub="tile" data-i="1" id="t"></li></ul>
    </main></div>`;
}

describe("the scroll motion (restored 7 Dec, as on 24 Nov)", () => {
  it("keeps the 24 Nov curves: a tile below the screen is lowered, tipped, small and clear; arrived, it is plain", () => {
    const [far, farOpacity, farArrived] = motionStyle("tile", 0, 0, false);
    expect(far).toBe("perspective(1400px) translate3d(0, 120.0px, 0) rotateX(24.00deg) scale(0.8600)");
    expect(farOpacity).toBe(0);
    expect(farArrived).toBe(false);
    expect(motionStyle("tile", 0, 1, false)[2]).toBe(true);
    // The right column comes a beat later, except on phones.
    expect(motionStyle("tile", 1, 0.3, false)[1]).toBeLessThan(motionStyle("tile", 0, 0.3, false)[1]);
    expect(motionStyle("tile", 1, 0.5, false)[0]).not.toBe(motionStyle("tile", 0, 0.5, false)[0]);
    expect(motionStyle("tile", 1, 0.5, true)).toEqual(motionStyle("tile", 0, 0.5, true));
    expect(motionStyle("panel", 0, 0, false)[0]).toBe("translate3d(0, 90.0px, 0) scale(0.9400)");
    expect(motionStyle("row", 0, 0, false)[0]).toBe("translate3d(0, 56.0px, 0) scale(0.9600)");
    expect(motionStyle("title", 0, 0, false)[0]).toBe("translate3d(0, 40.0px, 0)");
  });

  it("finishes anything the page bottom stops short (M1: a tile left tipped)", () => {
    // The page can only bring this tile 60% of the way in: at the end it arrives.
    expect(progressAt(0.6, 0.6)).toBe(1);
    expect(progressAt(0.3, 0.6)).toBe(0.5);
    // Room to arrive: unchanged.
    expect(progressAt(0.3, 2)).toBe(0.3);
  });

  it("moves top-level panels and marked elements, never a panel inside a panel", () => {
    page();
    const ids = moving(document.querySelector<HTMLElement>(".app-main")!).map((el) => el.id);
    expect(ids.sort()).toEqual(["p", "t"]);
  });

  it("is off under reduced motion and Settings' Motion: Reduced, and follows a change", async () => {
    page();
    stubMedia(true);
    const first = render(<Shell />);
    expect(document.querySelector(".app-main")!.classList.contains("motion-on")).toBe(false);
    first.unmount();

    stubMedia(false);
    document.documentElement.setAttribute("data-motion", "reduced");
    render(<Shell />);
    const main = document.querySelector(".app-main")!;
    expect(main.classList.contains("motion-on")).toBe(false);
    document.documentElement.removeAttribute("data-motion");
    await Promise.resolve();
    expect(main.classList.contains("motion-on")).toBe(true);
    document.documentElement.setAttribute("data-motion", "reduced");
    await Promise.resolve();
    expect(main.classList.contains("motion-on")).toBe(false);
    expect((document.getElementById("t") as HTMLElement).style.transform).toBe("");
  });
});
