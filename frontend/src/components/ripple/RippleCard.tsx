import { prefetchOn } from "../../lib/prefetch";
import { useEffect, useState } from "react";
import { fetchRippleToday } from "../../lib/api";
import RippleCanvas from "./RippleCanvas";

// Home's top slot (phase 17's RIPPLE_ENABLED slot, filled in phase 18):
// today's Ripple as a pixel-art card. Phase 19 (games first): `hero` makes
// it Home's hero, with the page's one h1 and the big Play button. DRAFT.
export default function RippleCard({ hero = false }: { hero?: boolean }) {
  const [n, setN] = useState<number | null | undefined>(undefined);
  const [number, setNumber] = useState<number | null>(null);
  const [previewN, setPreviewN] = useState<number | null>(null);
  const [past, setPast] = useState(0);
  useEffect(() => {
    fetchRippleToday()
      .then((r) => {
        setN(r.n);
        setNumber(r.number ?? null);
        setPreviewN(r.preview_n ?? null);
        setPast(r.archive?.length ?? 0);
      })
      .catch(() => setN(null));
  }, []);
  return (
    <section className={`ripple-card-home ${hero ? "is-hero" : ""}`} aria-labelledby="ripple-card-title">
      <div className="ripple-card-art" aria-hidden="true">
        <RippleCanvas event={null} lit={[]} cue={{ kind: "still", id: 1 }} label="" />
      </div>
      <div className="ripple-card-text">
        <p className="ripple-card-kicker pixel-display">Today</p>
        {hero ? (
          <h1 className="ripple-card-title pixel-display" id="ripple-card-title">
            {number ? `Ripple #${number}` : "Ripple"}
          </h1>
        ) : (
          <h2 className="ripple-card-title pixel-display" id="ripple-card-title">
            {number ? `Ripple #${number}` : "Ripple"}
          </h2>
        )}
        {hero ? (
          <p className="hero-lede">One real event sent ripples around the world. Find it from five clues, then forecast three things it changed.</p>
        ) : (
          <p className="section-text">One real event, five clues, three forecasts. About three minutes.</p>
        )}
        {n === null && previewN ? (
          // Preview databases only: try a day before it's approved.
          <a className="btn btn-primary btn-arrow" href={`#/ripple?day=${previewN}`}>
            Play a preview
            <span className="btn-arrow-icon" aria-hidden="true" />
          </a>
        ) : n === null ? (
          <>
            <p className="section-text">There's no Ripple today yet. New Ripple at midnight, India time.</p>
            {past > 0 && (
              <a className="btn btn-secondary" href="#/ripple" {...prefetchOn("ripple")}>
                Play a past day
              </a>
            )}
          </>
        ) : (
          <a className={`btn btn-primary btn-arrow ${hero ? "btn-play" : ""}`} href="#/ripple" {...prefetchOn("ripple")}>
            Play
            <span className="btn-arrow-icon" aria-hidden="true" />
          </a>
        )}
        {hero && n !== null && <p className="ripple-card-time">About three minutes</p>}
      </div>
    </section>
  );
}
