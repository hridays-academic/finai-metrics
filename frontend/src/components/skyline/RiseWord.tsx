import type { CSSProperties } from "react";
import { RISE } from "../../lib/rise";

// Phase 28: the result's name, over the scene while the camera rises. It is
// text on the page, not drawn in the world, and its times are the camera's
// (lib/rise.ts). Only a 100 fills with yellow, from the bottom to the top.
// Reduced motion: no camera, just the word and its colour.
export default function RiseWord({ tier, name, still, quiet }: { tier: number; name: string; still: boolean; quiet: boolean }) {
  const t = RISE[tier] ?? RISE[4];
  // A 100's word waits for the camera to say it is above the clouds.
  if (tier === 0 && !quiet && !still) return null;
  const word = tier === 0 ? "SKYLINE" : tier >= 4 ? "Nothing." : name;
  const from = tier === 0 ? 0 : tier >= 4 ? 0.35 : t.up * 0.45;
  const until = tier === 0 ? t.fill + t.hold : tier >= 4 ? t.still : t.up + t.hold + t.down * 0.72;
  const style = { "--from": `${from}s`, "--fill": `${t.fill}s`, "--stay": `${until - from}s`, "--n": word.length } as CSSProperties;
  return (
    <p className={`sky-rise tier-${tier} ${still ? "is-still" : ""}`} style={style} aria-hidden="true">
      <span className="sky-rise-word" data-word={word}>
        {word}
      </span>
    </p>
  );
}
