import { useState } from "react";
import { diveDepth, diveLine, DIVE_MAX, shareParts } from "../../lib/dailyGame";

// Phase 16: the daily challenge's dive picture and spoiler-free share text.
// One still picture with an end (no motion, nothing to chase tomorrow).
// Wording approved 6 Dec (decisions note).

const MARKS = [0, 250, 500, 750, 1000];

export function DivePicture({ score }: { score: number }) {
  const depth = diveDepth(score);
  return (
    <figure className="dive" aria-label={diveLine(score)}>
      <div className="dive-shaft" aria-hidden="true">
        <span className="dive-water" style={{ height: `${depth * 100}%` }} />
        {MARKS.map((m) => (
          <span key={m} className="dive-mark" style={{ top: `${(m / DIVE_MAX) * 100}%` }}>
            <span className="dive-mark-label">{m.toLocaleString("en-IN")}</span>
          </span>
        ))}
        <span className="dive-ball" style={{ top: `${depth * 100}%` }} />
        <span className="dive-floor" />
      </div>
      <figcaption className="dive-caption">{diveLine(score)}</figcaption>
    </figure>
  );
}

export function ShareText({ day, hits }: { day: string; hits: boolean[] }) {
  const parts = shareParts(day, hits);
  const text = parts.join("  ");
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }
  return (
    <div className="share-text">
      <p className="share-text-line">
        {parts.map((part, i) => (
          <span key={i} className="share-text-part">
            {part}
          </span>
        ))}
      </p>
      <button type="button" className="btn btn-secondary btn-compact" onClick={copy}>
        {copied ? "Copied" : "Copy for sharing"}
      </button>
    </div>
  );
}
