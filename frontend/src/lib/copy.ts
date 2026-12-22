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
  // Home
  homeLede: {
    v1: "Forecast a real company's next results as a range. The closer and tighter your range, the more points.",
    v2: "Guess a real company's next results as a range. Tight and right scores most.",
  },
  practiceWaitLine: {
    v1: "Try a past quarter. You'll see your score straight away.",
    v2: "Past quarters, scored on the spot.",
  },
  // Phase 22 (DRAFT): no date is promised while SEASON_OPENS is unset.
  seasonOpens: {
    v1: "The next season is being prepared.",
    v2: "The next season is being prepared.",
  },
  seasonOpensOn: {
    v1: "The January season opens around {date}. Practise now.",
    v2: "The next season opens around {date}. Practise until then.",
  },
  // A practice round
  roundNote: {
    v1: "A past quarter. Everything here is as it was before the results came out. Practice scores don't count in the league.",
    v2: "A past quarter, shown as it was before results day. Practice scores stay out of the league.",
  },
  // Results
  resultsMeta: {
    v1: "{season} results. Your forecast was locked before they were announced ({time}).",
    v2: "{season} results. Your forecast locked before they came out ({time}).",
  },
  // Research
  learnBasicsIntro: {
    v1: "Short chapters from Zerodha Varsity, a free course, on the ideas behind the league's numbers.",
    v2: "Free Zerodha Varsity chapters on the ideas behind the league's numbers.",
  },
  // Leaderboards
  boardsLede: {
    v1: "Ranked by average score, never by how much you play. Handles only.",
    v2: "Ranked by average score, not by how much you play. Handles only.",
  },
  // Page not found
  notFoundLine: {
    v1: "There is no page at this address. It may have moved, or the link may be mistyped.",
    v2: "Nothing lives at this address. The link may be mistyped.",
  },
  // Footer and sign-in (new in phase 17: DRAFT in both)
  footerTagline: {
    v1: "Forecast real companies' results. Free, for students.",
    v2: "Forecast real companies' results. Free, for students.",
  },
  // Phase 25 (DRAFT): the footer when Skyline is the daily game, in plain speech.
  footerTaglineSkyline: {
    v1: "A daily game where you grow a real Indian company from a roadside stall.",
    v2: "A daily game where you grow a real Indian company from a roadside stall.",
  },
  authBrandLine: {
    v1: "Sign in to save your forecasts, practice scores and level.",
    v2: "Sign in to keep your forecasts, practice scores and level.",
  },
  // Privacy Policy, "Your progress" (v2 drops the hidden card games; DRAFT,
  // and a TERMS_VERSION bump when approved, as for any change to the policy).
  privacyProgress: {
    v1: "If you're signed in, we save your quick rounds, daily challenges, level and badges so you can see your progress. Leaderboards show your handle only, never your name or school, and you can hide yourself in Settings. Students waiting for parental consent are never on a leaderboard and nothing they play is saved.",
    v2: "If you're signed in, we save your forecasts, practice rounds, level and badges (and any quick rounds or daily challenges you played) so you can see your progress. Leaderboards show your handle only, never your name or school, and you can hide yourself in Settings. Students waiting for parental consent are never on a leaderboard and nothing they play is saved.",
  },
} satisfies Record<string, Line>;

export type CopyKey = keyof typeof COPY;

export function copy(key: CopyKey, v2 = COPY_V2): string {
  return COPY[key][v2 ? "v2" : "v1"];
}

// A line with {placeholders} filled in.
export function fill(key: CopyKey, values: Record<string, string>, v2 = COPY_V2): string {
  return copy(key, v2).replace(/\{(\w+)\}/g, (_, k: string) => values[k] ?? "");
}
