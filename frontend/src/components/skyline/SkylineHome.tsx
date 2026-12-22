import { useEffect, useState } from "react";
import { fetchSkylineDay, fetchSkylineStreet, fetchSkylineToday, type SkylineDay, type SkylineHouse } from "../../lib/api";
import { playedHere, stillUrl } from "../../lib/skyline";
import { useNight } from "../../lib/daylight";
import { formatDay } from "../../lib/leagueFormat";

// Home's opening (phase 25, DRAFT wording): the world itself is the hero
// (the stills behind the page, components/garden), with the name, one short
// line and Play on a sign board. No Three.js on Home: first paint never waits.
export default function SkylineHome() {
  const [day, setDay] = useState<SkylineDay | null>(null);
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
  const played = !!day && (!!day.played || playedHere().includes(day.n));
  return (
    <section className="sky-home is-world" aria-labelledby="sky-home-title">
      <div className="sky-home-copy g-panel">
        <h1 className="sky-home-title" id="sky-home-title">
          <span className="sky-sign-only">Grow a company from one stall</span>
          <span className="sky-cream-only pixel-display">Skyline{day?.number ? ` #${day.number}` : ""}</span>
        </h1>
        <p className="sky-home-lede sky-cream-only">Grow a real company from a roadside stall. There's a new one every day.</p>
        <a className="btn btn-primary btn-play" href="#/skyline" data-main-action>
          {played ? "See your day" : "Play"}
        </a>
      </div>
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
          return (
            <li key={h.n} className="sky-street-house">
              <img src={stillUrl(h.trade, 5, grand, night)} alt={`${h.company}, ${grand ? "a grand" : "a plain"} building`} width={148} height={148} loading="lazy" />
              <p>{h.company}</p>
              <p className="tier-points">{h.total}</p>
              <p className="sky-when">{formatDay(h.date, false)}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
