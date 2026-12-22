import { TIER_ICON, TIER_POINTS } from "../../lib/skyline";

// A tier's fixed pixel icon (drawn on an 8 x 8 grid, crisp edges). Names
// change daily, so the icon, the light colour and the points always show
// with the name.
const ICONS: Record<(typeof TIER_ICON)[number], string[]> = {
  star: ["...##...", "...##...", "########", ".######.", "..####..", ".##..##.", "##....##", "........"],
  sun: ["...##...", ".#.##.#.", "..####..", "########", "########", "..####..", ".#.##.#.", "...##..."],
  half: ["..####..", ".#..###.", "#...####", "#...####", "#...####", "#...####", ".#..###.", "..####.."],
  dot: ["........", "........", "..####..", ".######.", ".######.", "..####..", "........", "........"],
  shut: ["########", "#......#", "########", "#......#", "########", "#......#", "########", "........"],
};

export function TierIcon({ tier, size = 16 }: { tier: number; size?: number }) {
  const rows = ICONS[TIER_ICON[tier] ?? "shut"];
  return (
    <svg className={`tier-icon tier-${tier}`} width={size} height={size} viewBox="0 0 8 8" shapeRendering="crispEdges" aria-hidden="true">
      {rows.flatMap((row, y) => [...row].map((ch, x) => (ch === "#" ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="currentColor" /> : null)))}
    </svg>
  );
}

export default function TierMark({ tier, name, compact = false }: { tier: number; name: string; compact?: boolean }) {
  return (
    <span className={`tier-mark tier-${tier} ${compact ? "is-compact" : ""}`}>
      <TierIcon tier={tier} />
      <span className="tier-name">{name}</span>
      <span className="tier-points">{TIER_POINTS[tier]}</span>
    </span>
  );
}
