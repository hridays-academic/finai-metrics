// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import LiquidCursor from "./LiquidCursor";

function media({ fine, reduced }: { fine: boolean; reduced: boolean }) {
  window.matchMedia = vi.fn((q: string) => ({ matches: q.includes("reduce") ? reduced : fine })) as unknown as typeof window.matchMedia;
}
function move(target: Element, pointerType = "mouse") {
  const e = new Event("pointermove", { bubbles: true });
  Object.assign(e, { pointerType, clientX: 100, clientY: 120 });
  target.dispatchEvent(e);
}
afterEach(() => {
  cleanup();
  document.documentElement.removeAttribute("data-motion");
});

describe("liquid cursor (phase 13)", () => {
  it("shows in its zone with a mouse, never over controls", () => {
    media({ fine: true, reduced: false });
    const { container } = render(
      <div className="zone">
        <LiquidCursor zone=".zone" />
        <p>text</p>
        <button type="button">A button</button>
        <div className="g2-rail-wrap"><span>slider</span></div>
      </div>
    );
    const blob = document.querySelector(".liquid-cursor")!;
    expect(blob.getAttribute("aria-hidden")).toBe("true");
    move(container.querySelector("p")!);
    expect(blob.classList.contains("is-on")).toBe(true);
    move(container.querySelector("button")!);
    expect(blob.classList.contains("is-on")).toBe(false);
    move(container.querySelector(".g2-rail-wrap span")!);
    expect(blob.classList.contains("is-on")).toBe(false);
    move(document.body);
    expect(blob.classList.contains("is-on")).toBe(false);
  });

  it("is off on touch screens and under reduced motion", () => {
    media({ fine: false, reduced: false });
    render(<LiquidCursor zone="body" />);
    expect(document.querySelector(".liquid-cursor")).toBeNull();
    cleanup();
    media({ fine: true, reduced: true });
    render(<LiquidCursor zone="body" />);
    expect(document.querySelector(".liquid-cursor")).toBeNull();
    cleanup();
    media({ fine: true, reduced: false });
    render(<div className="z"><LiquidCursor zone=".z" /><p>x</p></div>);
    const blob = document.querySelector(".liquid-cursor")!;
    move(document.querySelector(".z p")!, "touch");
    expect(blob.classList.contains("is-on")).toBe(false);
    // Settings > Motion: Reduced turns it off at once.
    move(document.querySelector(".z p")!);
    expect(blob.classList.contains("is-on")).toBe(true);
    document.documentElement.setAttribute("data-motion", "reduced");
    move(document.querySelector(".z p")!);
    expect(blob.classList.contains("is-on")).toBe(false);
  });
});
