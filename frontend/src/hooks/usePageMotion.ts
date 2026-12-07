import { useEffect } from "react";
import { prefersReducedMotion } from "./useOnceVisible";

// The scroll motion on every ordinary page (2026-11-16, redesign v3; removed
// 25 Nov in phase 2 for S10/M1/M2; restored 7 Dec at Hriday's request, with
// the same curves). Tied to the scroll position both ways: every top-level
// glass panel rises and settles as it comes up the screen; tiles tip up out
// of a slight 3D lean (the right column a beat after the left); titles and
// rows rise; Home's band grows and its steps rise at different speeds.
//
// What moves: every `.glass.panel` in the main column that isn't inside
// another glass surface, plus anything marked data-scrub="tile|panel|title|
// step|band|row" (data-i: its order). The shown scroll position eases towards
// the real one (SMOOTH_MS) so wheel steps glide. Once an element has fully
// arrived its transform is cleared, so settled content is plain (sharp text,
// no stray layers). Elements in hidden views are skipped.
//
// Changes from 24 Nov, none of them visible in the motion itself:
// - Positions come from offsetTop (which ignores transforms, so the motion
//   never feeds back into its own input) and are measured only when the
//   page changes (resize, new content, a view shown or hidden), never per
//   frame, so a frame is writes only (60 fps at 390 px with the CPU slowed 4x).
// - Anything the page bottom stops short of its full arrival finishes as the
//   page reaches its end (M1: a tile on the last row was left tipped).
// - A jump (a new page, a restored place, the End key, a scrollbar drag) is
//   shown at once rather than eased across.
// - Off under reduced motion, the device's or Settings' "Motion: Reduced",
//   and it follows either changing while the page is open.

const SMOOTH_MS = 160;
// A scroll this many screens or more in one frame is a jump, not a glide.
const JUMP_SCREENS = 1.5;

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const easeOut = (t: number) => 1 - (1 - t) ** 3;

function layoutTop(el: HTMLElement): number {
  let top = 0;
  let node: HTMLElement | null = el;
  while (node) {
    top += node.offsetTop;
    node = node.offsetParent as HTMLElement | null;
  }
  return top;
}

// How far into the screen an element has come (0 = just below the bottom,
// 1 = `span` of the screen height above it), by kind.
const SPAN: Record<string, number> = { tile: 0.55, panel: 0.45, title: 0.3, step: 0.5, band: 0.75, row: 0.4 };

// [transform, opacity, arrived]
export function motionStyle(kind: string, i: number, t: number, phone: boolean): [string, number, boolean] {
  switch (kind) {
    case "tile": {
      const col = phone ? 0 : i % 2;
      const e = easeOut(clamp(t * 1.15 - col * 0.15));
      return [
        `perspective(1400px) translate3d(0, ${((1 - e) * 120).toFixed(1)}px, 0) rotateX(${((1 - e) * 24).toFixed(2)}deg) scale(${(0.86 + 0.14 * e).toFixed(4)})`,
        clamp(e * 1.5),
        e >= 0.999,
      ];
    }
    case "title": {
      const e = easeOut(clamp(t));
      return [`translate3d(0, ${((1 - e) * 40).toFixed(1)}px, 0)`, clamp(e * 1.3), e >= 0.999];
    }
    case "step": {
      const e = easeOut(clamp(t * 1.2 - i * 0.12));
      return [`translate3d(0, ${((1 - e) * (70 + i * 40)).toFixed(1)}px, 0)`, clamp(e * 1.4), e >= 0.999];
    }
    case "row": {
      // Rows and small cards inside a panel; side-by-side ones cascade.
      const e = easeOut(clamp(t * 1.15 - (phone ? 0 : (i % 3) * 0.12)));
      return [`translate3d(0, ${((1 - e) * 56).toFixed(1)}px, 0) scale(${(0.96 + 0.04 * e).toFixed(4)})`, clamp(e * 1.4), e >= 0.999];
    }
    case "band": {
      const e = easeOut(clamp(t));
      return [`scale(${(0.86 + 0.14 * e).toFixed(4)}, ${(0.92 + 0.08 * e).toFixed(4)})`, 1, e >= 0.999];
    }
    default: {
      // panel
      const e = easeOut(clamp(t * 1.1 - i * 0.08));
      return [`translate3d(0, ${((1 - e) * 90).toFixed(1)}px, 0) scale(${(0.94 + 0.06 * e).toFixed(4)})`, clamp(e * 1.4), e >= 0.999];
    }
  }
}

// The scroll progress an element is drawn at. `t` is how far in it is now;
// `tEnd` is how far in it would be with the page scrolled to its end. When
// the end stops it short of 1, its progress is stretched so it arrives there.
export function progressAt(t: number, tEnd: number): number {
  return tEnd > 0 && tEnd < 1 ? t / tEnd : t;
}

export function moving(root: HTMLElement): HTMLElement[] {
  const marked = Array.from(root.querySelectorAll<HTMLElement>("[data-scrub]"));
  const panels = Array.from(root.querySelectorAll<HTMLElement>(".glass.panel")).filter(
    (el) => !el.parentElement?.closest(".glass, [data-scrub]") && !el.hasAttribute("data-scrub")
  );
  return [...marked, ...panels];
}

interface Item {
  el: HTMLElement;
  kind: string;
  i: number;
  top: number; // layout top within the scroll box's content
  drawn: string; // the last transform written ("" = arrived and cleared)
}

export function usePageMotion(): void {
  useEffect(() => {
    const root = document.querySelector<HTMLElement>(".app-main");
    const box = document.querySelector<HTMLElement>(".app-shell-content");
    if (!root || !box) return;
    let reduceQuery: MediaQueryList | null = null;
    let phoneQuery: MediaQueryList | null = null;
    try {
      reduceQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
      phoneQuery = window.matchMedia("(max-width: 640px)");
    } catch {
      return;
    }

    let on = false;
    let items: Item[] = [];
    let stale = true;
    let vh = 0;
    let maxScroll = 0;
    let shown = box.scrollTop;
    let frame = 0;
    let last = 0;

    const clear = (list: Item[]) =>
      list.forEach((it) => {
        it.el.style.transform = "";
        it.el.style.opacity = "";
      });

    const measure = () => {
      stale = false;
      const kept = new Map(items.map((it) => [it.el, it]));
      const els = moving(root).filter((el) => el.offsetParent !== null);
      const boxTop = layoutTop(box);
      vh = box.clientHeight;
      maxScroll = Math.max(0, box.scrollHeight - vh);
      const next = els.map((el) => {
        const old = kept.get(el);
        kept.delete(el);
        return {
          el,
          kind: el.dataset.scrub ?? "panel",
          i: Number(el.dataset.i ?? 0),
          top: layoutTop(el) - boxTop,
          drawn: old?.drawn ?? "",
        };
      });
      // Gone from the page or hidden: leave nothing behind on them.
      clear([...kept.values()]);
      items = next;
    };

    const draw = () => {
      if (stale) measure();
      const phone = phoneQuery?.matches ?? false;
      for (const it of items) {
        const span = vh * (SPAN[it.kind] ?? 0.5);
        const t = (vh - (it.top - shown)) / span;
        const tEnd = (vh - (it.top - maxScroll)) / span;
        const [transform, opacity, arrived] = motionStyle(it.kind, it.i, progressAt(t, tEnd), phone);
        const next = arrived ? "" : transform;
        if (next === it.drawn) continue;
        it.drawn = next;
        it.el.style.transform = next;
        it.el.style.opacity = arrived || opacity >= 1 ? "" : opacity.toFixed(3);
      }
    };

    const tick = (now: number) => {
      frame = 0;
      const target = box.scrollTop;
      const dt = last ? Math.min(64, now - last) : 16;
      last = now;
      if (Math.abs(target - shown) > vh * JUMP_SCREENS) shown = target;
      shown += (target - shown) * (1 - Math.exp(-dt / SMOOTH_MS));
      if (Math.abs(target - shown) < 0.5) shown = target;
      draw();
      if (shown !== target) frame = requestAnimationFrame(tick);
      else last = 0;
    };
    const kick = () => {
      if (on && !frame) frame = requestAnimationFrame(tick);
    };
    const restale = () => {
      stale = true;
      kick();
    };
    const jump = () => {
      shown = box.scrollTop;
      restale();
    };

    // New content (a page opened, panels loaded), views shown or hidden, and
    // anything that changes the page's height (images, an opened section).
    const changed = new MutationObserver(restale);
    const resized = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(restale);

    const start = () => {
      if (on) return;
      on = true;
      root.classList.add("motion-on");
      shown = box.scrollTop;
      stale = true;
      draw();
      box.addEventListener("scroll", kick, { passive: true });
      window.addEventListener("resize", restale);
      window.addEventListener("hashchange", jump);
      changed.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "open", "hidden"] });
      resized?.observe(root);
      resized?.observe(box);
    };
    const stop = () => {
      if (!on) return;
      on = false;
      box.removeEventListener("scroll", kick);
      window.removeEventListener("resize", restale);
      window.removeEventListener("hashchange", jump);
      changed.disconnect();
      resized?.disconnect();
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      last = 0;
      root.classList.remove("motion-on");
      clear(items);
      items = [];
    };
    const follow = () => (prefersReducedMotion() ? stop() : start());

    follow();
    // Settings' "Motion: Reduced" is an attribute on <html> (lib/prefs.ts).
    const setting = new MutationObserver(follow);
    setting.observe(document.documentElement, { attributes: true, attributeFilter: ["data-motion"] });
    reduceQuery.addEventListener?.("change", follow);

    return () => {
      setting.disconnect();
      reduceQuery?.removeEventListener?.("change", follow);
      stop();
    };
  }, []);
}
