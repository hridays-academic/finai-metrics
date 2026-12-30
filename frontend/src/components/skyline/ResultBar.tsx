import { asWritten } from "../../lib/properNames";
import { useEffect, useRef, useState } from "react";
import type { SkylineResult } from "../../lib/api";
import TierMark from "./TierMark";

// After each turn (phase 20's answer bar, Skyline's content): the tier with
// its icon and points, one plain sentence on why, and then, as a story of its
// own, what actually happened. The two are never compared: an answer is judged
// on its merits. The score is our judgement; only what the company did is
// fact, and the bar says so. DRAFT wording.
// Phase 33: a day of ideas gives the idea behind the question (its name in
// bold and one plain sentence), then one true example from real life.
interface Props {
  result: SkylineResult;
  /** What the player typed, first on the card (phase 36). */
  answer?: string | null;
  continueLabel: string;
  onContinue: () => void;
  /** Sends the answer to be looked at again (phase 41). Not given when there is nothing to ask about. */
  onLow?: () => Promise<void>;
  busy?: boolean;
  /** How far the next building is, when this answer left yours as it was (phase 43). */
  steps?: string | null;
}

/** One line from the question to its idea (phase 38): the idea's name, between stars, in bold. */
function Link({ text }: { text: string }) {
  return <>{text.split("*").map((part, i) => (i % 2 ? <b key={i}>{part}</b> : part))}</>;
}

export default function ResultBar({ result: r, answer, continueLabel, onContinue, onLow, busy = false, steps }: Props) {
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    btn.current?.focus({ preventScroll: true });
  }, [r.t]);
  const [more, setMore] = useState(false);
  const [low, setLow] = useState<"" | "sent" | "failed">("");
  const move = r.kind === "move";
  const typed = r.kind === "typed";
  return (
    <div className={`answer-bar sky-result glass-layer tier-${r.tier}`} role="region" aria-label="Your turn's result">
      {typed && answer && (
        <p className="sky-yours">
          <span className="visually-hidden">Your answer: </span>
          {asWritten(answer)}
        </p>
      )}
      <div className="answer-bar-head">
        <p className="answer-bar-title" aria-live="polite">
          <TierMark tier={r.tier} />
          <span className="visually-hidden">: {r.points} points.</span>
        </p>
        {move && r.rare && r.tier === 0 && <span className="sky-rare">Rare plan</span>}
        {typed && r.rare && <span className="sky-rare">Rare</span>}
      </div>
      {move && r.plan && (
        <p className="sky-result-line">
          <span className="sky-result-label">Your plan</span> {r.plan}
        </p>
      )}
      {!move && !typed && r.answer && (
        <p className="sky-result-line">
          <span className="sky-result-label">The answer</span> <span className="sky-figure">{r.answer}</span>
        </p>
      )}
      <p className="answer-bar-why">{r.why}</p>
      {/* (The line is about "this", the player's answer. With no answer in time, the idea's own meaning is given instead.) */}
      {r.idea && (
        <div className="sky-real sky-idea">
          <p className="sky-result-label">The idea</p>
          <p className="sky-idea-text">{r.link && !(typed && !answer) ? <Link text={r.link} /> : <><b>{r.idea.name}.</b> {r.idea.meaning}</>}</p>
        </div>
      )}
      <div className="sky-real">
        <p className="sky-result-label">{r.idea ? "In real life" : "What actually happened"}</p>
        <p className="sky-real-text">{r.real.text}</p>
      </div>
      {typed && more && (
        <div className="sky-details" id="sky-details">
          <p>{r.idea ? (r.counted ? "The level comes from how many players gave this answer." : "The level is our estimate of how unusual your answer is.") : "Scores are our judgement. Sources come at the end."}</p>
          {[r.real.source, ...(r.real.also ?? [])].filter((u): u is string => !!u).map((u, i) => (
            <a key={u} className="ripple-source" href={u} target="_blank" rel="noopener noreferrer">
              Source {i + 1}
              <span className="visually-hidden"> (opens in a new tab)</span>
            </a>
          ))}
        </div>
      )}
      {steps && <p className="sky-steps">{steps}</p>}
      <p className="sky-low" role="status">
        {low === "sent" ? "Sent. We will look at this score again. Today's score stays the same." : low === "failed" ? "That didn't send. Try again." : ""}
      </p>
      <div className="answer-bar-foot">
        {typed && (
          <button type="button" className="sky-more" aria-expanded={more} aria-controls="sky-details" onClick={() => setMore(!more)}>
            {more ? "Less" : "Details"}
          </button>
        )}
        {typed && onLow && low !== "sent" && (
          <button type="button" className="sky-more" onClick={() => void onLow().then(() => (setLow("sent"), btn.current?.focus({ preventScroll: true })), () => setLow("failed"))}>
            Too low?
          </button>
        )}
        {!typed && <span className="sky-foot-notes">
          {r.real.source ? (
            <a className="ripple-source" href={r.real.source} target="_blank" rel="noopener noreferrer">
              Source<span className="visually-hidden"> (opens in a new tab)</span>
            </a>
          ) : (
            <span className="sky-judgement">Sources come at the end, with the name.</span>
          )}
          {(r.real.also ?? []).map((u, i) => (
            <a key={u} className="ripple-source" href={u} target="_blank" rel="noopener noreferrer">
              Source {i + 2}<span className="visually-hidden"> (opens in a new tab)</span>
            </a>
          ))}
          {move && <span className="sky-judgement">Plan scores are Stackly's judgement, not facts.</span>}
        </span>}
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
