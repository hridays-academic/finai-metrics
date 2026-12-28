import { Component, createRef, type ReactNode } from "react";
import { prefersReducedMotion } from "../../hooks/useOnceVisible";

// One panel turns into the next (phase 41): it slides to its new place and
// stretches on the way, and the words fade across. The same move from Home to
// the first panel, and from there to the question, the result, the ideas and
// the score. `at` says which one it is now; when it changes, it moves.
export const MOVE_MS = 620;
export const MOVE_EASE = "cubic-bezier(0.3, 0.7, 0.2, 1)";

interface Was {
  box: DOMRect;
  words: HTMLElement;
}
const LOOKS = ["display", "font-family", "font-size", "font-weight", "font-style", "line-height", "letter-spacing", "color", "margin", "padding", "gap", "width", "height", "min-width", "min-height", "max-width", "text-align", "grid-template-columns", "align-items", "justify-content", "flex", "border-image", "background"];

/** The panel of the page being left (Home), for the first one of the next page. */
let left: (Was & { t: number }) | null = null;

function look(el: HTMLElement): Was {
  const words = document.createElement("div");
  words.className = "panel-was";
  words.setAttribute("aria-hidden", "true");
  words.inert = true;
  const box = el.getBoundingClientRect();
  // The copy stands where the words stood and looks as they looked, whatever page or step it is shown on.
  for (const c of el.children) {
    if (c.classList.contains("panel-was")) continue;
    const r = c.getBoundingClientRect();
    if (!r.height) continue;
    const copy = c.cloneNode(true) as HTMLElement;
    const [from, to] = [[c, ...c.querySelectorAll("*")], [copy, ...copy.querySelectorAll("*")]];
    from.forEach((o, i) => {
      const s = getComputedStyle(o);
      const t = (to[i] as HTMLElement).style;
      for (const k of LOOKS) t.setProperty(k, s.getPropertyValue(k));
    });
    copy.style.cssText += `;position:absolute;box-sizing:border-box;margin:0;left:${r.left - box.left}px;top:${r.top - box.top}px;width:${r.width}px;height:${r.height}px`;
    words.append(copy);
  }
  for (const n of words.querySelectorAll("[id], [name]")) {
    n.removeAttribute("id");
    n.removeAttribute("name");
  }
  return { box, words };
}

/** Called as a page is left: its panel becomes the next page's. */
export function leavePanel(el: HTMLElement | null) {
  if (el) left = { ...look(el), t: performance.now() };
}

function move(el: HTMLElement, { box, words }: Was, ms = MOVE_MS) {
  if (!el.animate || el.getClientRects().length === 0) return;
  if (prefersReducedMotion()) {
    el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200 });
    return;
  }
  for (const a of el.getAnimations()) if (a.id === "panel") a.cancel();
  const now = el.getBoundingClientRect();
  if (now.width < 1 || box.width < 1) return;
  // Where the old box would stand with this panel's own anchoring (at the side, or at a phone's foot).
  const css = el.style.cssText;
  el.style.width = `${box.width}px`;
  el.style.height = `${box.height}px`;
  el.style.maxWidth = el.style.maxHeight = "none";
  const start = el.getBoundingClientRect();
  el.style.cssText = css;
  const t: KeyframeAnimationOptions = { duration: ms, easing: MOVE_EASE, id: "panel" };
  el.animate(
    [
      { translate: `${box.left - start.left}px ${box.top - start.top}px`, width: `${box.width}px`, height: `${box.height}px`, maxWidth: "none", maxHeight: "none", overflow: "hidden" },
      { translate: "0 0", width: `${now.width}px`, height: `${now.height}px`, maxWidth: "none", maxHeight: "none", overflow: "hidden" },
    ],
    t
  );
  for (const c of el.children) c.animate([{ opacity: 0 }, { opacity: 0, offset: 0.25 }, { opacity: 1, offset: 0.8 }, { opacity: 1 }], { duration: ms, id: "panel" });
  el.append(words);
  const gone = () => words.remove();
  words.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms * 0.4, easing: "ease-out", fill: "forwards" }).finished.then(gone, gone);
}

export default class PanelMove extends Component<{ at: string; className?: string; children: ReactNode }> {
  private el = createRef<HTMLDivElement>();

  componentDidMount() {
    const from = left;
    left = null;
    if (from && this.el.current && performance.now() - from.t < 1500) move(this.el.current, from, 900);
  }
  getSnapshotBeforeUpdate(before: { at: string }): Was | null {
    return before.at !== this.props.at && this.el.current ? look(this.el.current) : null;
  }
  componentDidUpdate(_p: unknown, _s: unknown, was: Was | null) {
    if (was && this.el.current) move(this.el.current, was);
  }
  render() {
    return (
      <div ref={this.el} className={this.props.className}>
        {this.props.children}
      </div>
    );
  }
}
