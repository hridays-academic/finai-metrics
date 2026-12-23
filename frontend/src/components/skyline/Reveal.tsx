import { useEffect, useMemo, useRef, useState } from "react";
import { prefersReducedMotion } from "../../hooks/useOnceVisible";
import { SKY_SOUND } from "../../lib/skySound";

// The company reveal (phase 27 add-on). A glass panel asks "Who was it?" over
// one softly shining space for each letter, and nothing happens until the
// player taps. Then the letters come out one at a time, slowly and then
// faster, about three seconds in all however long the name is; the last one
// waits a beat. A second tap shows the whole name. The letters are not in the
// page before the tap. Every line here is DRAFT.

const LETTER = /[\p{L}\p{N}]/u;
const FIRST = 420;
const LAST = 2750;
const BEAT = 520; // the pause before the last letter

/** When each letter lands, in ms after the tap. */
export function letterTimes(n: number): number[] {
  if (n <= 1) return n ? [LAST] : [];
  const end = LAST - BEAT;
  return Array.from({ length: n }, (_, i) => (i === n - 1 ? LAST : n === 2 ? FIRST : FIRST + (end - FIRST) * Math.pow(i / (n - 2), 0.62)));
}

/** "A name of 5 letters", or "of 7 and 5 letters" for two words. */
export function lettersText(name: string): string {
  const counts = name.split(/\s+/).map((w) => [...w].filter((c) => LETTER.test(c)).length).filter(Boolean);
  const list = counts.length > 1 ? `${counts.slice(0, -1).join(", ")} and ${counts[counts.length - 1]}` : `${counts[0] ?? 0}`;
  return `A name of ${list} ${counts.length === 1 && counts[0] === 1 ? "letter" : "letters"}.`;
}

interface Props {
  name: string;
  /** The tap: the camera starts to lean in. */
  onStart: () => void;
  /** A second tap: catch up with the letters. */
  onSkip: () => void;
  /** The last letter has landed. */
  onDone: () => void;
}

export default function Reveal({ name, onStart, onSkip, onDone }: Props) {
  const words = useMemo(() => {
    let i = 0;
    return name.split(/\s+/).map((w) => [...w].map((c) => ({ c, i: LETTER.test(c) ? i++ : -1 })));
  }, [name]);
  const total = useMemo(() => words.flat().filter((l) => l.i >= 0).length, [words]);
  const [shown, setShown] = useState(0);
  const [going, setGoing] = useState(false);
  const timers = useRef<number[]>([]);
  const done = useRef(false);
  const button = useRef<HTMLButtonElement>(null);
  const reduced = prefersReducedMotion();

  useEffect(() => {
    button.current?.focus({ preventScroll: true });
    return () => timers.current.forEach((id) => window.clearTimeout(id));
  }, []);

  function finish() {
    if (done.current) return;
    done.current = true;
    timers.current.forEach((id) => window.clearTimeout(id));
    setShown(total);
    onDone();
  }

  function tap() {
    if (going) {
      if (!done.current) {
        onSkip();
        finish();
      }
      return;
    }
    setGoing(true);
    onStart();
    if (reduced) {
      SKY_SOUND.letter(total - 1, total);
      finish();
      return;
    }
    letterTimes(total).forEach((ms, i) => {
      timers.current.push(
        window.setTimeout(() => {
          SKY_SOUND.letter(i, total);
          if (i === total - 1) finish();
          else setShown(i + 1);
        }, ms)
      );
    });
  }

  const longest = Math.max(...words.map((w) => w.length));
  return (
    <section
      className={`sky-who ${going ? "is-going" : ""} ${shown >= total ? "is-all" : ""}`}
      aria-labelledby="sky-who-title"
      onClick={going ? tap : undefined}
      style={{ "--longest": longest, "--count": total } as React.CSSProperties}
    >
      <h2 className="sky-who-title" id="sky-who-title">
        Who was it?
      </h2>
      <p className="visually-hidden">{lettersText(name)}</p>
      <div className={`sky-letters ${longest > 9 || total > 14 ? "is-long" : ""}`} aria-hidden="true">
        {words.map((w, k) => (
          <span className="sky-word" key={k}>
            {w.map((l, j) => (
              <span key={j} className={l.i < 0 ? "sky-mark" : `sky-letter ${going && l.i < shown ? "is-in" : ""}`} style={{ "--i": Math.max(0, l.i) } as React.CSSProperties}>
                {l.i < 0 ? l.c : going && l.i < shown ? <b>{l.c}</b> : null}
              </span>
            ))}
          </span>
        ))}
      </div>
      <button
        ref={button}
        type="button"
        className="btn btn-primary sky-who-button"
        onClick={(e) => {
          e.stopPropagation();
          tap();
        }}
        data-main-action
      >
        {going ? "Show it all" : "Reveal the company"}
      </button>
    </section>
  );
}
