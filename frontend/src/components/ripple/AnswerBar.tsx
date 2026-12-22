import { useEffect, useRef } from "react";

// Phase 20 (Duolingo's pattern, our own look; docs/claude/patterns.md): after
// an answer, a glass bar slides up from the bottom with right or wrong, why,
// and one Continue button. It never times out and never covers the map.
// Focus moves to Continue so keyboard players carry on with Enter. DRAFT.
interface Props {
  kind: "right" | "near" | "wrong";
  title: string;
  /** A line under the title in body type (the event's name). */
  lead?: string;
  points: number;
  why: string;
  source?: string;
  continueLabel: string;
  onContinue: () => void;
  busy?: boolean;
  busyLabel?: string;
}

export default function AnswerBar({ kind, title, lead, points, why, source, continueLabel, onContinue, busy = false, busyLabel }: Props) {
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    btn.current?.focus({ preventScroll: true });
  }, [title, why]);
  return (
    <div className={`answer-bar glass-layer is-${kind}`} role="region" aria-label="Your answer">
      <div className="answer-bar-head">
        {/* Shape and text as well as colour: a tick, a tilde or a cross. */}
        <span className="answer-bar-mark" aria-hidden="true">
          {kind === "right" ? "✓" : kind === "near" ? "~" : "×"}
        </span>
        <p className="answer-bar-title" aria-live="polite">
          {title}
        </p>
        <span className="answer-bar-points">+{points}</span>
      </div>
      {lead && <p className="answer-bar-lead">{lead}</p>}
      <p className="answer-bar-why">{why}</p>
      <div className="answer-bar-foot">
        {source ? (
          <a className="ripple-source" href={source} target="_blank" rel="noopener noreferrer">
            Source<span className="visually-hidden"> (opens in a new tab)</span>
          </a>
        ) : (
          <span />
        )}
        <button
          ref={btn}
          type="button"
          className="btn btn-primary answer-bar-continue"
          aria-busy={busy || undefined}
          aria-disabled={busy || undefined}
          onClick={() => !busy && onContinue()}
          data-main-action
        >
          {busy ? (
            <>
              <span className="btn-spinner" aria-hidden="true" />
              {busyLabel ?? "Saving..."}
            </>
          ) : (
            continueLabel
          )}
        </button>
      </div>
    </div>
  );
}
