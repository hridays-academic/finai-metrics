import { useEffect, useState } from "react";
import { prefersReducedMotion } from "../../hooks/useOnceVisible";
import { SOUND } from "../../lib/chip";
import type { MetricResult } from "../../lib/types";
import PixelBall from "../ripple/PixelBall";
import { n } from "../../lib/scoring";

// Phase 19: "results night", the first time you open a scored company. The
// numbers come in one at a time and the ball drops onto your range (in gold:
// yours), then your score counts up. It plays once per company and a tap
// skips it; later visits, and reduced motion, show the last frame. DRAFT.
const SEEN = "stackly-results-night";
const STEP_MS = 1100;

function seenBefore(eventId: number): boolean {
  try {
    return (JSON.parse(localStorage.getItem(SEEN) ?? "[]") as number[]).includes(eventId);
  } catch {
    return true;
  }
}
function markSeen(eventId: number) {
  try {
    const list = JSON.parse(localStorage.getItem(SEEN) ?? "[]") as number[];
    localStorage.setItem(SEEN, JSON.stringify([...list.filter((x) => x !== eventId), eventId].slice(-60)));
  } catch {
    /* storage blocked: it plays again next time, nothing else changes */
  }
}

export default function ResultsNight({ eventId, metrics, score }: { eventId: number; metrics: MetricResult[]; score: number }) {
  const [still] = useState(() => prefersReducedMotion() || seenBefore(eventId));
  const [shown, setShown] = useState(still ? metrics.length : 0);
  const [count, setCount] = useState(still ? score : 0);
  const done = shown >= metrics.length;

  useEffect(() => {
    if (!still) markSeen(eventId);
  }, [eventId, still]);

  useEffect(() => {
    if (done) return;
    const t = window.setTimeout(() => {
      setShown((s) => s + 1);
      if (metrics[shown]?.hit) SOUND.hit();
      else SOUND.tick();
    }, shown === 0 ? 400 : STEP_MS);
    return () => window.clearTimeout(t);
  }, [shown, done, metrics]);

  // The total counts up once, after the last number.
  useEffect(() => {
    if (!done || count >= score) return;
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 900);
      setCount(Math.round(score * (1 - (1 - t) ** 3)));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [done]); // eslint-disable-line react-hooks/exhaustive-deps

  function skip() {
    setShown(metrics.length);
    setCount(score);
  }

  return (
    <section className="section results-night" aria-labelledby="results-night-title" onClick={done ? undefined : skip}>
      <div className="section-head">
        <h2 className="section-title pixel-display" id="results-night-title">
          Results night
        </h2>
        {!done && (
          <button type="button" className="btn btn-tertiary btn-compact" onClick={skip}>
            Skip
          </button>
        )}
      </div>
      <ol className="night-list">
        {metrics.map((m, i) => (
          <NightRow key={m.metric_key} m={m} on={i < shown} animate={!still} />
        ))}
      </ol>
      <p className="night-total" aria-live="polite">
        <span className="night-total-label">Your score</span>
        <span className="pixel-display night-total-value">{done ? n(count) : "?"}</span>
      </p>
    </section>
  );
}

function NightRow({ m, on, animate }: { m: MetricResult; on: boolean; animate: boolean }) {
  const values = [m.low, m.high, m.actual];
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const pad = Math.max((hi - lo) * 0.15, 1);
  const pos = (v: number) => ((v - (lo - pad)) / (hi - lo + 2 * pad)) * 100;
  return (
    <li className={`night-row ${on ? "is-on" : ""} ${m.hit ? "is-hit" : "is-miss"}`}>
      <span className="night-label">{m.label}</span>
      <span className="night-track" aria-hidden="true">
        <span className="night-range" style={{ left: `${pos(m.low)}%`, width: `${Math.max(pos(m.high) - pos(m.low), 1)}%` }} />
        {on && (
          <span className={`night-ball ${animate ? "is-dropping" : ""}`} style={{ left: `${pos(m.actual)}%` }}>
            <PixelBall />
          </span>
        )}
      </span>
      <span className="night-value pixel-display">
        {on ? (
          <>
            {n(m.actual)}
            {m.unit} <span className="night-verdict">{m.hit ? "Inside" : "Outside"}</span>
          </>
        ) : (
          "..."
        )}
      </span>
    </li>
  );
}
