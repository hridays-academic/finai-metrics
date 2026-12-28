import { useEffect, useRef, useState } from "react";
import { fetchSkylineStreet, type SkylineDay, type SkylineHouse } from "../../lib/api";
import { HOME_LINE, HOME_TITLE, runKey, stillUrl } from "../../lib/skyline";
import WorldBack from "./WorldBack";
import type { WorldState } from "./Stage";
import { leavePanel } from "./PanelMove";
import { useNight } from "../../lib/daylight";
import { loadToday } from "../../lib/skyToday";
import { formatDay } from "../../lib/leagueFormat";

// Home's opening (phase 41): one tiny world, a block of land floating in a
// clear sky with only the shed, a tree and the plane on it, in today's place.
// Never a later building: what it can grow into is for the game to show.
// Play is one movement: the panel slides across while the block grows into
// the whole town (engine.enter, PanelMove, lib/worldHand). Every line is DRAFT.
const SHED: WorldState = { level: 0, features: [null, null, null, null, null], tiers: [] };

/** A day already begun in this tab opens where it was left, not at the shed. */
function begun(n: number) {
  try {
    return sessionStorage.getItem(runKey(n)) !== null;
  } catch {
    return false;
  }
}

export default function SkylineHome({ userId = null }: { userId?: number | null }) {
  const [day, setDay] = useState<SkylineDay | null>(null);
  const [asked, setAsked] = useState(false);
  const hero = useRef<HTMLElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [away, setAway] = useState(false);
  useEffect(() => {
    let cancelled = false;
    void import("../world/engine").then(() => import("./SkylinePage")).catch(() => {}); // (the 3D code comes while we ask which place it is, then the game's)
    loadToday(userId)
      .then(({ day: d }) => !cancelled && setDay(d))
      .catch(() => {})
      .finally(() => !cancelled && setAsked(true));
    return () => {
      cancelled = true;
    };
  }, [userId]);
  // Scrolled past: the world behind the page rests.
  useEffect(() => {
    const el = hero.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setAway(!e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const played = !!day?.played; // (signed out, no day is kept to look at)
  /** Where the block floats: beside the words on a wide screen, above them on a phone. */
  const frame = () => {
    const [w, h] = [window.innerWidth, window.innerHeight];
    const bar = document.querySelector(".app-header")?.getBoundingClientRect().bottom ?? 64;
    if (w >= 1024) return new DOMRect(w * 0.38, bar, w * 0.6, h - bar - 8);
    const [box, card] = [hero.current?.getBoundingClientRect(), panel.current?.getBoundingClientRect()];
    return new DOMRect(0, bar, w, box && card ? Math.max(120, card.top - box.top - 4) : h * 0.5);
  };
  return (
    <section className="sky-home is-world" aria-labelledby="sky-home-title" ref={hero}>
      <div className="sky-home-copy g-panel" ref={panel}>
        <h1 className="sky-home-title" id="sky-home-title">
          {HOME_TITLE}
        </h1>
        <p className="sky-home-lede">{HOME_LINE}</p>
        <a
          className="btn btn-primary btn-play"
          href="#/skyline"
          data-main-action
          onClick={(e) => !(e.metaKey || e.ctrlKey || e.shiftKey || e.button) && leavePanel(panel.current)}
        >
          {played ? "See your day" : "Play"}
        </a>
      </div>
      {asked && <WorldBack state={SHED} named tiny place={day?.place?.id} asleep={away} frame={frame} hand={!!day && !day.played && !begun(day.n)} />}
    </section>
  );
}

// Your street (Home and Me): every building you've finished, side by side.
// Nothing fades or decays.
export function SkylineStreet({ title, onLoaded }: { title: string; onLoaded?: () => void }) {
  const [houses, setHouses] = useState<SkylineHouse[] | null>(null);
  useEffect(() => {
    fetchSkylineStreet()
      .then(setHouses)
      .catch(() => setHouses([]))
      .finally(() => onLoaded?.());
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const night = useNight();
  if (!houses || houses.length === 0) return null;
  return (
    <section className="section sky-street-section" aria-labelledby="sky-street-title">
      <div className="section-head">
        <h2 className="section-title" id="sky-street-title">
          {title}
        </h2>
      </div>
      <ul className="sky-street">
        {houses.map((h) => {
          const grand = (h.tiers[4] ?? 4) <= 1;
          const name = h.company || h.building || "Your building"; // a day of ideas has no company
          return (
            <li key={h.n} className="sky-street-house">
              <img src={stillUrl(h.trade, 5, grand, night)} alt={`${name}, ${grand ? "a grand" : "a plain"} building`} width={148} height={148} loading="lazy" />
              <p>{name}</p>
              <p className="tier-points">{h.total}</p>
              <p className="sky-when">{formatDay(h.date, false)}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
