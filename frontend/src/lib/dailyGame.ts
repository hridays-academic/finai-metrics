// Phase 16 (Krillion-style pieces from "Engagement plan (for approval)"):
// the rare-catch line, the dive depth for the daily score and spoiler-free
// share text. Every sentence here was approved 6 Dec (decisions note).

export const DIVE_MAX = 1000;

// "Your range was narrower than 70% of today's ranges that caught it."
// The server sends a percentage only with 5+ players, never a count.
export function rareCatchLine(pct: number, daily: boolean): string {
  return daily
    ? `Your range was narrower than ${pct}% of today's ranges that caught it.`
    : `Your range was narrower than ${pct}% of the ranges that caught it.`;
}

// The league's version, on a scored result.
export function rareCatchLeague(pct: number): string {
  return `Your range was narrower than ${pct}% of the ranges that caught it.`;
}

// How far down the shaft the ball got: 0 at the top, 1 at 1,000 points.
// A fixed shaft with an end: nothing to chase tomorrow.
export function diveDepth(score: number): number {
  if (!Number.isFinite(score) || score <= 0) return 0;
  return Math.min(score, DIVE_MAX) / DIVE_MAX;
}

export function diveLine(score: number): string {
  const shown = Math.round(Math.min(Math.max(score, 0), DIVE_MAX));
  return `You reached ${shown.toLocaleString("en-IN")} of ${DIVE_MAX.toLocaleString("en-IN")}.`;
}

// "Stackly daily 5 Dec  ■■□■■■■□■■  8 of 10": no names, numbers, handle,
// school or link with an id, so it spoils nothing and tracks nothing.
// The three phrases of the share line; each one is kept whole on screen.
export function shareParts(day: string, hits: boolean[]): [string, string, string] {
  const d = new Date(`${day}T00:00:00`);
  const label = Number.isNaN(d.getTime())
    ? day
    : `${d.getDate()} ${d.toLocaleDateString("en-GB", { month: "short" })}`;
  const squares = hits.map((h) => (h ? "■" : "□")).join("");
  return [`Stackly daily ${label}`, squares, `${hits.filter(Boolean).length} of ${hits.length}`];
}

export function shareText(day: string, hits: boolean[]): string {
  return shareParts(day, hits).join("  ");
}
