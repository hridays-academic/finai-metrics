// B5/U3 (master plan): each page's browser title, "<page> · Stackly"
// (wording approved 2026-11-24, decisions 2.12). Company and results pages set
// their own once the company's name has loaded.
import type { Route } from "./router";

import { DAILY_GAME, RIPPLE_ENABLED, SKYLINE_ENABLED } from "./features";
import { HOME_TITLE as SKYLINE_HOME_TITLE } from "./skyline";

export const LEAGUE_HOME_TITLE = "Stackly: forecast Indian companies' results";
// Phase 19 (games first): with Ripple on, Home pitches the game. DRAFT.
// Phase 22 (DRAFT): Skyline replaces Ripple.
export const HOME_TITLE = SKYLINE_ENABLED
  ? SKYLINE_HOME_TITLE
  : RIPPLE_ENABLED
    ? "Stackly Ripple: find the event, forecast what it did next"
    : LEAGUE_HOME_TITLE;

export function setPageTitle(page: string | null): void {
  // A69 (7 Dec audit): Home's title says what the site is. DRAFT wording.
  document.title = page ? `${page} · Stackly` : HOME_TITLE;
}

export function titleForRoute(route: Route): string | null | undefined {
  if (route === null) return null;
  switch (route.name) {
    case "league":
      return DAILY_GAME ? "Forecast league (beta)" : null;
    case "shop":
      return "Shop";
    case "practice":
      return route.code ? "Practice round" : "Practice";
    case "learn":
      return "How to play";
    case "research":
      return "Research";
    case "play":
      return "Quick round";
    case "ripple":
      return "Ripple";
    case "sounds":
      return "Sounds";
    case "days":
      return "Every day";
    case "places":
      return "Places";
    case "studio":
      return "Studio";
    case "daily":
      return "Daily challenge";
    case "me":
      return "Me";
    case "boards":
      return "Leaderboards";
    case "schools":
      return "For schools";
    case "classes":
      return "Classes";
    case "live":
      return "Class round";
    case "consent":
    case "consentform":
      return "Parent approval";
    case "notfound":
      return "Page not found";
    case "privacy":
      return "Privacy Policy";
    case "terms":
      return "Terms of Use";
    case "admin":
      return "Admin";
    case "workspace":
      return "Research workspace";
    default:
      return undefined; // event, results: the page sets it with the company's name; skyline: with the day
  }
}
