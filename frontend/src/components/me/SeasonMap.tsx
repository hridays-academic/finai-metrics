import { useEffect, useState } from "react";
import { fetchSeasonMap, type SeasonMap as SeasonMapData } from "../../lib/api";
import { formatDay } from "../../lib/leagueFormat";
import { prefersReducedMotion } from "../../hooks/useOnceVisible";

// Phase 16 (decided by Hriday, 5 Dec; vault: Areas/Engagement plan, item 4).
// One map per term, 60 steps, a landmark for each results day. The ball
// (gold: yours) only moves forward; days off never move it back; at step 60
// the map is complete. The ball hops only when you come back after earning
// steps (an answer to an action); at rest the map is still. Wording approved 6 Dec.

const SEEN_KEY = "stackly_map_seen";

export interface MapPoint {
  x: number;
  y: number;
}

// A winding path: `cols` steps per row, each row the other way round.
export function mapPoints(total: number, cols: number, dx: number, dy: number, pad: number): MapPoint[] {
  const pts: MapPoint[] = [{ x: pad, y: pad }]; // step 0, the start
  for (let i = 1; i <= total; i++) {
    const row = Math.floor((i - 1) / cols);
    const along = (i - 1) % cols;
    const col = row % 2 === 0 ? along + 1 : cols - along;
    pts.push({ x: pad + col * dx, y: pad + row * dy });
  }
  return pts;
}

function pathFor(pts: MapPoint[]): string {
  return pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x},${p.y}`).join("");
}

function term(m: SeasonMapData): string {
  const from = new Date(`${m.term_start}T00:00:00`);
  return from.getMonth() === 9 ? "Oct to Mar" : "Apr to Sep";
}

function readSeen(): number | null {
  try {
    const v = localStorage.getItem(SEEN_KEY);
    return v === null ? null : Number(v);
  } catch {
    return null;
  }
}

function writeSeen(steps: number): void {
  try {
    localStorage.setItem(SEEN_KEY, String(steps));
  } catch {
    // storage blocked: the ball simply starts where it is
  }
}

function MapSvg({ m, cols, at, className }: { m: SeasonMapData; cols: number; at: number; className: string }) {
  const dx = 40;
  const dy = 56;
  const pad = 22;
  const rows = Math.ceil(m.total / cols);
  const pts = mapPoints(m.total, cols, dx, dy, pad);
  const w = pad * 2 + cols * dx;
  const h = pad * 2 + (rows - 1) * dy + 18; // room for the "60" under the last step
  const ball = pts[Math.max(0, Math.min(m.total, at))];
  const landmarkSteps = new Set(m.landmarks.map((l) => l.step));
  return (
    <svg className={`season-map-svg ${className}`} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <path className="season-map-path" d={pathFor(pts)} />
      <path className="season-map-walked" d={pathFor(pts.slice(0, m.steps + 1))} />
      {pts.slice(1).map((p, i) => {
        const step = i + 1;
        if (landmarkSteps.has(step)) {
          return <rect key={step} className="season-map-landmark" x={p.x - 6} y={p.y - 6} width={12} height={12} rx={2} transform={`rotate(45 ${p.x} ${p.y})`} />;
        }
        return <circle key={step} className={`season-map-dot ${step <= m.steps ? "is-walked" : ""}`} cx={p.x} cy={p.y} r={step === m.total ? 6 : 3.5} />;
      })}
      <text className="season-map-end" x={pts[m.total].x} y={pts[m.total].y + 24} textAnchor="middle">
        {m.total}
      </text>
      <g className="season-map-ball" style={{ transform: `translate(${ball.x}px, ${ball.y}px)` }}>
        <circle className="season-map-ball-shadow" cx={1.5} cy={3} r={11} />
        <circle className="season-map-ball-body" r={11} />
        <circle className="season-map-ball-glint" cx={-3.5} cy={-4} r={3.5} />
      </g>
    </svg>
  );
}

export function SeasonMapView({ m, hopFrom = null }: { m: SeasonMapData; hopFrom?: number | null }) {
  // The ball starts where you last saw it and hops forward once.
  const [at, setAt] = useState(hopFrom !== null && hopFrom < m.steps ? hopFrom : m.steps);
  useEffect(() => {
    if (at === m.steps) return;
    const t = window.setTimeout(() => setAt(m.steps), 300);
    return () => window.clearTimeout(t);
  }, [at, m.steps]);
  const landmarks = [...m.landmarks].sort((a, b) => a.results_date.localeCompare(b.results_date));
  return (
    <div className={`season-map ${m.sample ? "is-sample" : ""}`}>
      <p className="season-map-kicker">Season map · {term(m)}</p>
      <div className="season-map-frame" role="img" aria-label={`${m.steps} of ${m.total} steps.`}>
        <MapSvg m={m} cols={20} at={at} className="is-wide" />
        <MapSvg m={m} cols={10} at={at} className="is-narrow" />
      </div>
      <p className="season-map-count">
        <strong>
          {m.steps} of {m.total}.
        </strong>{" "}
        {m.steps >= m.total ? "The map is complete for this term." : "Days off never move you back."}
      </p>
      {m.sample && <p className="section-text">This is a sample. Your own map starts once your progress can be saved.</p>}
      {landmarks.length > 0 && (
        <ul className="season-map-landmarks" aria-label="Results days this term">
          {landmarks.map((l) => (
            <li key={`${l.company}-${l.results_date}`}>
              <span className="season-map-diamond" aria-hidden="true" />
              {l.company} · {formatDay(l.results_date, false)}
            </li>
          ))}
        </ul>
      )}
      <p className="season-map-rule">
        A card inside your range with 50 or more points moves you one step, up to 5 a day. A live league number inside
        your range moves you three.
      </p>
    </div>
  );
}

export default function SeasonMap({ userId }: { userId: number }) {
  const [m, setM] = useState<SeasonMapData | null>(null);
  const [hopFrom, setHopFrom] = useState<number | null>(null);
  useEffect(() => {
    let cancelled = false;
    fetchSeasonMap()
      .then((data) => {
        if (cancelled) return;
        const seen = readSeen();
        setHopFrom(seen !== null && seen < data.steps && !prefersReducedMotion() ? seen : null);
        if (!data.sample) writeSeen(data.steps);
        setM(data);
      })
      .catch(() => !cancelled && setM(null));
    return () => {
      cancelled = true;
    };
  }, [userId]);
  if (!m) return null;
  return (
    <section className="glass panel me-map" aria-labelledby="me-map-title">
      <h2 className="section-title visually-hidden" id="me-map-title">
        Season map
      </h2>
      <SeasonMapView m={m} hopFrom={hopFrom} />
    </section>
  );
}
