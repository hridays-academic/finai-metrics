import { useEffect } from "react";
import { prefersReducedMotion } from "../hooks/useOnceVisible";

// Phase 13: a soft liquid blob that trails a mouse pointer with a slight lag
// and stretches along its path when it moves fast. Only inside `zone` (the
// guide, Home's hero), only on a device with a mouse, never over the slider,
// buttons, links or inputs, and the normal cursor always shows on top of it.
// Off on touch screens and under reduced motion (the device's setting or
// Settings > Motion: Reduced). Its loop stops as soon as it catches up, so an
// idle mouse means no movement and no work. Decorative: aria-hidden, no
// pointer events.

const AVOID =
  "button, a, input, select, textarea, label, summary, [role='slider'], [role='button'], [role='tab'], [contenteditable='true'], .g2-rail-wrap, .hero-object, .range-slab";
const STIFFNESS = 260;
const DAMPING = 2 * Math.sqrt(STIFFNESS) * 0.82; // a touch under critical: liquid, never a snap

export default function LiquidCursor({ zone }: { zone: string }) {
  useEffect(() => {
    let fine = false;
    try {
      fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    } catch {
      fine = false;
    }
    if (!fine || prefersReducedMotion()) return;
    const blob = document.createElement("div");
    blob.className = "liquid-cursor";
    blob.setAttribute("aria-hidden", "true");
    document.body.appendChild(blob);
    let tx = 0, ty = 0, x = 0, y = 0, vx = 0, vy = 0;
    let frame = 0;
    let last = 0;
    let shown = false;

    const show = (on: boolean) => {
      if (on === shown) return;
      shown = on;
      blob.classList.toggle("is-on", on);
    };
    const loop = (now: number) => {
      frame = 0;
      const dt = Math.min(last ? (now - last) / 1000 : 1 / 60, 1 / 30);
      last = now;
      vx += (STIFFNESS * (tx - x) - DAMPING * vx) * dt;
      vy += (STIFFNESS * (ty - y) - DAMPING * vy) * dt;
      x += vx * dt;
      y += vy * dt;
      const speed = Math.hypot(vx, vy);
      const stretch = Math.min(0.45, speed / 2600);
      const angle = Math.atan2(vy, vx);
      blob.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${angle.toFixed(3)}rad) scale(${(1 + stretch).toFixed(3)}, ${(1 - stretch * 0.55).toFixed(3)})`;
      if (Math.abs(tx - x) > 0.2 || Math.abs(ty - y) > 0.2 || speed > 2) frame = requestAnimationFrame(loop);
      else last = 0; // caught up: stop until the mouse moves again
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return show(false);
      const target = e.target instanceof Element ? e.target : null;
      const on = !!target?.closest(zone) && !target.closest(AVOID) && !prefersReducedMotion();
      if (on && !shown) {
        x = e.clientX;
        y = e.clientY;
        vx = vy = 0;
      }
      tx = e.clientX;
      ty = e.clientY;
      show(on);
      if (!frame) frame = requestAnimationFrame(loop);
    };
    const onLeave = () => show(false);
    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    // Settings > Motion: Reduced while it's showing: hide at once.
    const watch = new MutationObserver(() => prefersReducedMotion() && show(false));
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ["data-motion"] });
    return () => {
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      watch.disconnect();
      if (frame) cancelAnimationFrame(frame);
      blob.remove();
    };
  }, [zone]);
  return null;
}
