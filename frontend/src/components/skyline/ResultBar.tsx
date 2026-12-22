import { useEffect, useRef } from "react";
import type { SkylineResult } from "../../lib/api";
import TierMark from "./TierMark";

// After each turn (phase 20's answer bar, Skyline's content): the tier with
// its icon and points, why, and what really happened with its source, beside
// your plan. The plan's score is Stackly's judgement; only the company's real
// move and results are facts, and the bar says so. DRAFT wording.
interface Props {
  result: SkylineResult;
  tierName: string;
  continueLabel: string;
  onContinue: () => void;
  busy?: boolean;
}

export default function ResultBar({ result: r, tierName, continueLabel, onContinue, busy = false }: Props) {
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    btn.current?.focus({ preventScroll: true });
  }, [r.t]);
  const move = r.kind === "move";
  return (
    <div className={`answer-bar sky-result glass-layer tier-${r.tier}`} role="region" aria-label="Your turn's result">
      <div className="answer-bar-head">
        <p className="answer-bar-title" aria-live="polite">
          <TierMark tier={r.tier} name={tierName} />
          <span className="visually-hidden">: {r.points} points.</span>
        </p>
        {move && r.rare && r.tier === 0 && <span className="sky-rare">Rare plan</span>}
      </div>
      {move && r.plan && (
        <p className="sky-result-line">
          <span className="sky-result-label">Your plan</span> {r.plan}
        </p>
      )}
      {!move && r.answer && (
        <p className="sky-result-line">
          <span className="sky-result-label">The answer</span> <span className="sky-figure">{r.answer}</span>
        </p>
      )}
      <p className="answer-bar-why">{r.why}</p>
      <div className="sky-real">
        <p className="sky-result-label">What really happened</p>
        <p className="sky-real-text">{r.real.text}</p>
        {move && r.versus === "matches" && <p className="sky-versus">Your plan matches what really happened.</p>}
        {move && r.versus === "level" && <p className="sky-versus">A different plan, which Stackly scores as well as the real one.</p>}
        {move && r.versus === "beats" && <p className="sky-versus">Stackly scores your plan above the real one.</p>}
      </div>
      <div className="answer-bar-foot">
        <span className="sky-foot-notes">
          <a className="ripple-source" href={r.real.source} target="_blank" rel="noopener noreferrer">
            Source<span className="visually-hidden"> (opens in a new tab)</span>
          </a>
          {move && <span className="sky-judgement">Plan scores are Stackly's judgement, not facts.</span>}
        </span>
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
              Saving your day...
            </>
          ) : (
            continueLabel
          )}
        </button>
      </div>
    </div>
  );
}
