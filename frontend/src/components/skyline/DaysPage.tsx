import { useEffect, useState } from "react";
import { fetchSkylinePreviewPlaces, type SkylinePlace } from "../../lib/api";
import { forgetRun, placeTitle } from "../../lib/skyline";
import { DayList, PlacePicker } from "./TestTools";

// #/days, previews only (phase 35): a link to every day, so a test never
// starts with a hunt for the right address. Opening one starts it afresh, in
// its own place or in the one picked here (phase 36).
export default function DaysPage() {
  const [at, setAt] = useState<string | null>(null);
  return (
    <div className="page sky-days">
      <Places />
      <h1 className="section-title">Every day</h1>
      <p className="section-text">Preview only. Pick a day to play it from the start. Nothing is saved.</p>
      <PlacePicker at={at} onPlace={setAt} />
      <DayList at={at} onDay={(n) => openFresh(n, at)} />
    </div>
  );
}

/** Every place at a glance (phase 43): tap one to open it, or its full city. */
function Places() {
  const [places, setPlaces] = useState<SkylinePlace[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let gone = false;
    fetchSkylinePreviewPlaces().then((p) => !gone && setPlaces(p)).catch(() => !gone && setFailed(true));
    return () => {
      gone = true;
    };
  }, []);
  const to = (id: string, city = "") => `#/skyline?day=1&place=${id}${city}`;
  return (
    <>
      <h2 className="section-title">Places</h2>
      {failed && <p className="section-text">The places didn't load. Reload the page to try again.</p>}
      <ul className="sky-places" aria-busy={!places && !failed}>
        {(places ?? []).map((p) => (
          <li key={p.id}>
            <a href={to(p.id)} onClick={() => forgetRun(1)}>
              <img src={`/skyline/world/${p.id === "village" ? "own" : p.id}-b0-day-wide.webp`} alt="" width={300} height={188} loading="lazy" decoding="async" />
              <b>{placeTitle(p.name)}</b>
            </a>
            <a className="chip" href={to(p.id, "&city=1")} onClick={() => forgetRun(1)} aria-label={`Full city: ${placeTitle(p.name)}`}>
              Full city
            </a>
          </li>
        ))}
      </ul>
    </>
  );
}

function openFresh(n: number, at: string | null): void {
  forgetRun(n);
  window.location.hash = `#/skyline?day=${n}${at ? `&place=${at}` : ""}`;
}
