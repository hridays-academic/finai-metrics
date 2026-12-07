import { COPY_V2 } from "./features";

// Phase 17 (A68): the site's lines in two voices. v1 is the wording live
// today (approved). v2 is the rewrite against docs/claude/voice.md, DRAFT in
// the decisions note until Hriday approves it. COPY_V2 (lib/features.ts)
// picks one; nothing else on the site changes. Lines that are new in phase 17
// (no v1 existed) are DRAFT in both.
interface Line {
  v1: string;
  v2: string;
}

export const COPY = {
  // Practice
  practiceLine: {
    v1: "Forecast a past quarter. The results are already out, so you get your score straight away.",
    v2: "Real quarters that already reported. Forecast one, get scored on the spot.",
  },
  practiceEmptyTitle: {
    v1: "Practice quarters are on their way",
    v2: "Nothing to practise yet",
  },
  practiceEmptyLine: {
    v1: "Practice never uses a quarter whose result is shown elsewhere on Stackly. New quarters appear here once they are checked.",
    v2: "Practice only uses quarters you can't look up elsewhere on Stackly. New ones land here once they're checked.",
  },
} satisfies Record<string, Line>;

export type CopyKey = keyof typeof COPY;

export function copy(key: CopyKey, v2 = COPY_V2): string {
  return COPY[key][v2 ? "v2" : "v1"];
}
