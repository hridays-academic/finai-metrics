// Feature flags. The Return Calculator and Market Simulator are hidden while
// the app focuses on the Results League (2026-10); their code stays in place.
// Paper Trading joined them (2026-11) because it shows ~15-minute-delayed
// prices; bringing it back also needs ENABLE_PAPER_TRADING=true on the
// backend. Set VITE_SHOW_EXTRA_TOOLS=true at build time to bring them back.
export const SHOW_EXTRA_TOOLS = import.meta.env.VITE_SHOW_EXTRA_TOOLS === "true";

// The card games (quick rounds at #/play and the daily challenge at #/daily)
// are hidden since 7 Dec (Hriday: guessing a number with no details to go on
// teaches nothing). Off: the menu is Home, Practice, Research, Leaderboards;
// Home opens with the hero, then the live league and Practice; #/play and
// #/daily go to Home; the season map, the card-only leaderboards and the
// game buttons are hidden. The code, tests and saved data stay. Set
// VITE_GAMES_ENABLED=true at build time to bring them back.
export const GAMES_ENABLED = import.meta.env.VITE_GAMES_ENABLED === "true";
