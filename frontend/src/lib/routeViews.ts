import type { Route } from "./router";

// Which top-level page a route shows. One rule, so a route never draws two
// pages (A6, 7 Dec audit: #/daily drew the Practice page under the round).
type View = string;

export function showsPractice(route: Route, view: View): boolean {
  return route?.name === "practice" || (route === null && view === "practice");
}

export function showsResearch(route: Route, view: View): boolean {
  return route?.name === "research" || (route === null && view === "search");
}

export function showsHome(route: Route, view: View): boolean {
  return route?.name === "league" || (view === "home" && route === null);
}

// How many of the top-level pages a route draws (always at most one).
export function pagesDrawn(route: Route, view: View): number {
  const own = route !== null && route.name !== "league" && route.name !== "practice" && route.name !== "research" ? 1 : 0;
  return own + [showsHome, showsPractice, showsResearch].filter((f) => f(route, view)).length;
}
