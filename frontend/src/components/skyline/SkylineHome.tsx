import { useEffect, useRef, useState } from "react";
import { fetchSkylineDay, fetchSkylineStreet, fetchSkylineToday, type SkylineDay, type SkylineHouse } from "../../lib/api";
import { IDEAS_LINE, LEVEL_MAX, playedHere, SKYLINE_LINE, stillUrl } from "../../lib/skyline";
import WorldBack from "./WorldBack";
import type { WorldState } from "./Stage";
import { useNight } from "../../lib/daylight";
import { formatDay } from "../../lib/leagueFormat";

// Home's opening (phase 27; the words are Hriday's): the 3D world with a
// finished skyline at this time of day, the name, one line and Play. A
// picture shows at once and the live world fades in over it.
const FINISHED: WorldState = { level: LEVEL_MAX, features: [1, 0, 1, 1, 2], tiers: [] };

export default function SkylineHome() {
  const [day, setDay] = useState<SkylineDay | null>(null);
  const hero = useRef<HTMLElement>(null);
  const [away, setAway] = useState(false);
  useEffect(() => {
    let cancelled = false;
    fetchSkylineToday()
      .then((t) => {
        const n = t.n ?? t.preview_n;
        return n === null || n === undefined ? null : fetchSkylineDay(n);
      })
      .then((d) => !cancelled && setDay(d))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);
  // Scrolled past: the world behind the page rests.
  useEffect(() => {
    const el = hero.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setAway(!e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const played = !!day && (!!day.played || playedHere().includes(day.n));
  return (
    <section className="sky-home is-world" aria-labelledby="sky-home-title" ref={hero}>
      <div className="sky-home-copy g-panel">
        <h1 className="sky-home-title" id="sky-home-title">
          Skyline
        </h1>
        <p className="sky-home-lede">{SKYLINE_LINE}</p>
        <p className="sky-home-small">{IDEAS_LINE}</p>
        <a className="btn btn-primary btn-play" href="#/skyline" data-main-action>
          {played ? "See your day" : "Play"}
        </a>
      </div>
      <WorldBack state={FINISHED} named quiet asleep={away} frame={homeFrame} />
    </section>
  );
}

/** Beside the words on a wide screen, above them on a phone. */
function homeFrame(): DOMRect {
  const w = window.innerWidth;
  const h = window.innerHeight;
  return w >= 1024 ? new DOMRect(w * 0.36, h * 0.1, w * 0.62, h * 0.84) : new DOMRect(0, h * 0.09, w, h * 0.46);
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
