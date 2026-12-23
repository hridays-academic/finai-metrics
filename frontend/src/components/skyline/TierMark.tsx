import { TIER_ICON, TIER_POINTS } from "../../lib/skyline";

// A tier's fixed icon. Names change with the company, so the icon, its
// colour and the points always show with the name.
const ICONS: Record<(typeof TIER_ICON)[number], React.ReactElement> = {
  star: <path d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.4L12 17.4l-5.8 3 1.1-6.4L2.6 9.4l6.5-.9z" />,
  sun: (
    <>
      <circle cx="12" cy="12" r="5" />
      <path d="M12 1.8v3M12 19.2v3M1.8 12h3M19.2 12h3M4.8 4.8l2.1 2.1M17.1 17.1l2.1 2.1M4.8 19.2l2.1-2.1M17.1 6.9l2.1-2.1" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </>
  ),
  half: (
    <>
      <circle cx="12" cy="12" r="8.6" fill="none" stroke="currentColor" strokeWidth="2.4" />
      <path d="M12 3.4a8.6 8.6 0 0 1 0 17.2z" />
    </>
  ),
  dot: <circle cx="12" cy="12" r="5" />,
  shut: <path d="M5 12h14" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />,
};

export function TierIcon({ tier, size = 18 }: { tier: number; size?: number }) {
  return (
    <svg className={`tier-icon tier-${tier}`} width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      {ICONS[TIER_ICON[tier] ?? "shut"]}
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
