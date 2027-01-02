import type { CSSProperties } from "react";
import { READY } from "../../lib/skyline";

// The five seconds on the Ready button (Hriday, 2 Jan 2027): the same square as the 30-second clock, in black on the yellow.
// Screen readers get one line from the page instead of every number.
export default function ReadyCount({ left }: { left: number }) {
  return (
    <span className="sky-ready-count" aria-hidden="true" style={{ "--t": left / READY } as CSSProperties}>
      <span className="sky-ready-n">{left}</span>
    </span>
  );
}

/** Can the question be read now? Not behind the loading scene, a moving panel, a sheet or another tab. */
export function questionInSight(): boolean {
  if (document.visibilityState !== "visible" || document.querySelector(".sky-load")) return false;
  const question = document.querySelector<HTMLElement>(".sky-turn .sky-question");
  const panel = question?.closest<HTMLElement>(".sky-panel");
  if (!question || !panel) return false;
  if (panel.getAnimations?.().some((a) => a.id === "panel" && a.playState === "running")) return false;
  if (typeof document.elementFromPoint !== "function") return true; // (no layout to ask, as in the tests)
  const r = question.getBoundingClientRect();
  const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return !!top && panel.contains(top);
}
