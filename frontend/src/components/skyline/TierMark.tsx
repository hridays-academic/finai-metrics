import { TIER_NAMES, TIER_POINTS } from "../../lib/skyline";

// A tier's fixed mark: four steps of a small skyline, filled as far as the
// answer climbed, in its colour, always with its name and points.
const HEIGHTS = [6, 11, 16, 21];

export function TierIcon({ tier, size = 20 }: { tier: number; size?: number }) {
  return (
    <svg className={`tier-icon tier-${tier}`} width={size} height={size} viewBox="0 0 24 24" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true">
      {HEIGHTS.map((h, i) => (
        <rect key={h} x={1 + i * 6} y={23 - h} width="5" height={h} opacity={i < 4 - tier ? 1 : 0.26} />
      ))}
    </svg>
  );
}

export default function TierMark({ tier, compact = false }: { tier: number; compact?: boolean }) {
  return (
    <span className={`tier-mark tier-${tier} ${compact ? "is-compact" : ""}`}>
      <TierIcon tier={tier} />
      <span className="tier-name">{TIER_NAMES[tier]}</span>
      <span className="tier-points">{TIER_POINTS[tier]}</span>
    </span>
  );
}
