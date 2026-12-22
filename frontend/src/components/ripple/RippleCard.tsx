import { useEffect, useState } from "react";
import { fetchRippleToday } from "../../lib/api";
import RippleCanvas from "./RippleCanvas";

// Home's top slot (phase 17's RIPPLE_ENABLED slot, filled in phase 18):
// today's Ripple as a pixel-art card. Shown only while RIPPLE_ENABLED is on.
export default function RippleCard() {
  const [n, setN] = useState<number | null | undefined>(undefined);
  const [number, setNumber] = useState<number | null>(null);
  const [previewN, setPreviewN] = useState<number | null>(null);
  useEffect(() => {
    fetchRippleToday()
      .then((r) => {
        setN(r.n);
        setNumber(r.number ?? null);
        setPreviewN(r.preview_n ?? null);
      })
      .catch(() => setN(null));
  }, []);
  return (
    <section className="ripple-card-home" aria-labelledby="ripple-card-title">
      <div className="ripple-card-art" aria-hidden="true">
        <RippleCanvas event={null} lit={[]} cue={{ kind: "still", id: 1 }} label="" />
      </div>
      <div className="ripple-card-text">
        <p className="ripple-card-kicker pixel-display">Today</p>
        <h2 className="ripple-card-title pixel-display" id="ripple-card-title">
          {number ? `Ripple #${number}` : "Ripple"}
        </h2>
        <p className="section-text">One real event, five clues, three forecasts. About three minutes.</p>
        {n === null && previewN ? (
          // Preview databases only: try a day before it's approved.
          <a className="btn btn-primary btn-arrow" href={`#/ripple?day=${previewN}`}>
            Play a preview
            <span className="btn-arrow-icon" aria-hidden="true" />
          </a>
        ) : n === null ? (
          <p className="section-text">There's no Ripple today yet. New Ripple at midnight, India time.</p>
        ) : (
          <a className="btn btn-primary btn-arrow" href="#/ripple">
            Play
            <span className="btn-arrow-icon" aria-hidden="true" />
          </a>
        )}
      </div>
    </section>
  );
}
