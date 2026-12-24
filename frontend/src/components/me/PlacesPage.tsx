import { useEffect, useState } from "react";
import { fetchMyPlaces, type SkylinePlace } from "../../lib/api";
import type { UserPublic } from "../../lib/types";
import { useNight } from "../../lib/daylight";
import { ON_PREVIEW_HOST } from "../../lib/features";
import { placeTitle } from "../../lib/skyline";
import { worldStill } from "../skyline/WorldBack";

// Places (phase 36, DRAFT wording): a picture of every place you've played a
// Skyline day in. It only grows. No prizes, no total to reach, and a day you
// miss takes nothing away. Read from your finished days: nothing new is kept.
export default function PlacesPage({ user, onOpenAuth }: { user: UserPublic | null; onOpenAuth: () => void }) {
  const [places, setPlaces] = useState<SkylinePlace[] | null>(null);
  const [sample, setSample] = useState(false);
  const [failed, setFailed] = useState(false);
  const night = useNight();
  useEffect(() => {
    if (!user) return;
    let gone = false;
    void (async () => {
      let list = await fetchMyPlaces();
      // A preview saves no days, so it shows what the page would look like.
      const show = !list.length && ON_PREVIEW_HOST;
      if (show) list = await fetchMyPlaces(true);
      if (gone) return;
      setPlaces(list);
      setSample(show);
    })().catch(() => !gone && setFailed(true));
    return () => {
      gone = true;
    };
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="page places-page">
      <h1 className="section-title">Places</h1>
      <p className="section-text">{sample ? "Preview: this shows every place made so far. Nothing is saved." : "Every place you've played a day of Skyline in."}</p>
      {!user && (
        <button type="button" className="btn btn-primary" onClick={onOpenAuth}>
          Sign in to see yours
        </button>
      )}
      {failed && <p className="section-text">Your places didn't load. Try again in a moment.</p>}
      {user && places?.length === 0 && (
        <p className="section-text">
          None yet. <a href="#/skyline">Play today's Skyline</a>
        </p>
      )}
      <ul className="places-grid" aria-busy={!!user && !places && !failed}>
        {(places ?? []).map((p) => (
          <li key={p.id}>
            <img src={worldStill(8, night, false, "factory", true, p.id)} alt="" loading="lazy" width={640} height={400} />
            <b>{placeTitle(p.name)}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}
