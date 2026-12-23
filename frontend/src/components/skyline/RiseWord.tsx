import type { CSSProperties } from "react";
import { FLIGHT, getSeat } from "../../lib/rise";
import { TIER_NAMES } from "../../lib/skyline";

// Phase 30: the score's name, in its colour, over the flight. It is text on
// the page, not drawn in the world, and the engine says when it starts
// (`now`), so it keeps time with the plane. A 100 fills with gold, from the
// bottom to the top. Reduced motion: no flight, just the name in its colour.
export default function RiseWord({ tier, still, now }: { tier: number; still: boolean; now: boolean }) {
  const t = FLIGHT[tier] ?? FLIGHT[4];
  if (tier < 4 && !now && !still) return null;
  const word = tier === 0 ? "SKYLINE" : TIER_NAMES[tier];
  const style = { "--from": `${tier < 4 ? 0 : t.word}s`, "--fill": `${t.fill}s`, "--stay": `${t.stay}s`, "--n": word.length } as CSSProperties;
  return (
    <p className={`sky-rise tier-${tier} ${still ? "is-still" : ""} ${getSeat() === "inside" ? "is-inside" : ""}`} style={style} aria-hidden="true">
      <span className="sky-rise-word" data-word={word}>
        {word}
      </span>
    </p>
  );
}
