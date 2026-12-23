import { useEffect, useRef } from "react";

// The company card (phase 28). The cloth has dropped from the sign; this
// small card says who it was in the middle of the screen. After a few
// seconds, or on a tap or a key, the same panel slides to the side and grows
// into the score. Its two lines stay at the top there, so nobody has to rush.
// Every line here is DRAFT.

export const CARD_MS = 3000;

/** Moves on once: after a while, or at a tap or a key. */
export function useMoveOn(ms: number, onDone: () => void) {
  const ref = useRef<HTMLElement>(null);
  const go = useRef(onDone);
  go.current = onDone;

  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
    let done = false;
    const once = () => {
      if (done) return;
      done = true;
      go.current();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " " || e.key === "Escape") {
        e.preventDefault();
        once();
      }
    };
    const id = window.setTimeout(once, ms);
    document.addEventListener("click", once);
    document.addEventListener("keydown", key);
    return () => {
      window.clearTimeout(id);
      document.removeEventListener("click", once);
      document.removeEventListener("keydown", key);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return ref;
}

export default function CompanyCard({ name, lines, onDone }: { name: string; lines: string[]; onDone: () => void }) {
  const ref = useMoveOn(CARD_MS, onDone);
  return (
    <section ref={ref} tabIndex={-1} className="sky-card" aria-labelledby="sky-card-title">
      <h2 className="sky-card-title" id="sky-card-title">
        <span>Company:</span> <b>{name}</b>
      </h2>
      {lines.map((l) => (
        <p key={l}>{l}</p>
      ))}
    </section>
  );
}
