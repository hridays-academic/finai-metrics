import { useId, useState } from "react";
import type { SkylineBest } from "../../lib/api";
import { TIER_NAMES } from "../../lib/skyline";

// Phase 30, the end panel's second tab: each question again, and every answer
// that would have counted, best first. It arrives with the finished day and
// never before. Tapping an answer shows its one-line reason.
const FIRST = 10;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function Row({ text, why, mine }: { text: string; why: string; mine: boolean }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <li className={`best-row ${mine ? "is-mine" : ""}`}>
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        <span>{cap(text)}</span>
        {mine && <span className="best-yours">Yours</span>}
        <svg className="best-more" viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
          <path d={open ? "M1 5h10v2H1z" : "M1 5h4V1h2v4h4v2H7v4H5V7H1z"} fill="currentColor" />
        </svg>
      </button>
      <p id={id} hidden={!open}>
        {why}
      </p>
    </li>
  );
}

function Question({ q, tier }: { q: SkylineBest; tier: number }) {
  const [all, setAll] = useState(false);
  const shown = all ? q.answers : q.answers.slice(0, FIRST);
  const groups: { tier: number; rows: { i: number; text: string; why: string }[] }[] = [];
  shown.forEach((a, i) => {
    if (groups[groups.length - 1]?.tier !== a.tier) groups.push({ tier: a.tier, rows: [] });
    groups[groups.length - 1].rows.push({ i, text: a.text, why: a.why });
  });
  const later = q.mine !== null && q.mine >= shown.length ? q.answers[q.mine] : null;
  return (
    <>
      <h3 className="best-question">{q.question}</h3>
      {q.idea && (
        <p className="best-idea">
          <b>{q.idea.name}.</b> {q.idea.meaning}
        </p>
      )}
      {groups.map((g) => (
        <section key={g.tier} className={`tier-${g.tier}`} aria-label={TIER_NAMES[g.tier]}>
          <h4 className="best-level">{TIER_NAMES[g.tier]}</h4>
          <ul>
            {g.rows.map((r) => (
              <Row key={r.i} text={r.text} why={r.why} mine={r.i === q.mine} />
            ))}
          </ul>
        </section>
      ))}
      {!all && q.answers.length > FIRST && (
        <button type="button" className="btn btn-secondary btn-compact glass-capsule best-all" onClick={() => setAll(true)}>
          Show more
        </button>
      )}
      {later && (
        <section className={`tier-${later.tier} best-later`} aria-label="Your answer">
          <h4 className="best-level">{TIER_NAMES[later.tier]}</h4>
          <ul>
            <Row text={later.text} why={later.why} mine />
          </ul>
        </section>
      )}
      {q.mine === null && tier === 4 && (
        <section className="tier-4 best-later" aria-label="Your answer">
          <h4 className="best-level">{TIER_NAMES[4]}</h4>
          <p className="best-none">You didn't answer this one in time.</p>
        </section>
      )}
      <section className="best-real">
        <h4>{q.idea ? "In real life" : "What actually happened"}</h4>
        <p>{q.real.text}</p>
        {q.real.source && (
          <a href={q.real.source} target="_blank" rel="noopener noreferrer">
            {new URL(q.real.source).hostname.replace(/^www\./, "")}
            <span className="visually-hidden"> (opens in a new tab)</span>
          </a>
        )}
      </section>
    </>
  );
}

export default function BestAnswers({ best, tiers, onTurn }: { best: SkylineBest[]; tiers: number[]; onTurn: () => void }) {
  const [at, setAt] = useState(0);
  const go = (i: number) => {
    setAt(i);
    onTurn();
  };
  return (
    <div className="best">
      <div className="best-pick" role="group" aria-label="Question">
        {best.map((q, i) => (
          <button key={q.t} type="button" className={`tier-${tiers[i]} ${i === at ? "is-on" : ""}`} aria-pressed={i === at} aria-label={`Question ${q.t}`} onClick={() => go(i)}>
            {q.t}
          </button>
        ))}
      </div>
      <Question key={at} q={best[at]} tier={tiers[at]} />
      {at < best.length - 1 && (
        <button type="button" className="btn btn-secondary btn-compact glass-capsule" onClick={() => go(at + 1)}>
          Next question
        </button>
      )}
    </div>
  );
}
