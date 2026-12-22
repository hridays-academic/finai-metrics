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

// Phase 17 (7 Dec). Two looks and two voices to compare before Hriday picks.
// Build-time defaults come from VITE_SITE_TEXTURE ("calm" unless "full") and
// VITE_COPY_V2 ("true" turns the rewrites on). A preview build also takes
// ?texture=full|calm and ?copy=v1|v2 in the address, kept for the tab; the
// production addresses ignore them.
const PRODUCTION_HOSTS = ["stackslymetrics.com", "www.stackslymetrics.com", "finai-metrics.vercel.app", "stackly-metrics.vercel.app"];

function override(key: string, allowed: string[]): string | null {
  try {
    if (PRODUCTION_HOSTS.includes(window.location.hostname)) return null;
    const fromUrl = new URLSearchParams(window.location.search).get(key);
    if (fromUrl && allowed.includes(fromUrl)) {
      sessionStorage.setItem(`stackly-preview-${key}`, fromUrl);
      return fromUrl;
    }
    const kept = sessionStorage.getItem(`stackly-preview-${key}`);
    return kept && allowed.includes(kept) ? kept : null;
  } catch {
    return null;
  }
}

export type SiteTexture = "calm" | "full";
export const SITE_TEXTURE: SiteTexture =
  (override("texture", ["calm", "full"]) as SiteTexture | null) ??
  (import.meta.env.VITE_SITE_TEXTURE === "full" ? "full" : "calm");

export const COPY_V2: boolean =
  (override("copy", ["v1", "v2"]) ?? (import.meta.env.VITE_COPY_V2 === "true" ? "v2" : "v1")) === "v2";

// Phase 17 (A23): Home keeps a slot at the top for the new daily game
// (phase 18, Ripple). Off unless VITE_RIPPLE_ENABLED=true.
export const RIPPLE_ENABLED = import.meta.env.VITE_RIPPLE_ENABLED === "true";

// Phase 22: Skyline, the daily business game, replaces Ripple (Ripple's code
// and 21 days stay, switched off). Off unless VITE_SKYLINE_ENABLED=true; the
// backend's SKYLINE_ENABLED must match. Skyline wins if both are on.
export const SKYLINE_ENABLED = import.meta.env.VITE_SKYLINE_ENABLED === "true";
// What phase 19 built around Ripple (games-first Home, the shop, points, the
// Forecast league tab) runs for whichever daily game is on.
export const DAILY_GAME = RIPPLE_ENABLED || SKYLINE_ENABLED;
export const DAILY_GAME_PATH = SKYLINE_ENABLED ? "#/skyline" : "#/ripple";

// Previews only (never on the production addresses): Skyline's "Test tools"
// button, and only when the server says the database is a preview one.
export const ON_PREVIEW_HOST = (() => {
  try {
    return !PRODUCTION_HOSTS.includes(window.location.hostname);
  } catch {
    return false;
  }
})();

// Phase 18 (Part 2) built three whole-site directions; phase 19 made pixel
// the look everywhere; phase 22 (Part C) replaced it with black: #000, two
// near-black surfaces, white hairlines, gold the only accent. Paper and arcade are themes in the
// shop (lib/look.ts applies the one you wear). VITE_LOOK=current at build
// time brings back the phase 17 look; a preview address still takes
// ?look=pixel|paper|arcade|current (kept for the tab; production ignores it).
export type Look = "current" | "black" | "pixel" | "paper" | "arcade";
const LOOKS: Look[] = ["black", "pixel", "paper", "arcade", "current"];
export const LOOK_PREVIEW: Look | null = override("look", LOOKS) as Look | null;
export const LOOK: Look =
  LOOK_PREVIEW ?? (LOOKS.includes(import.meta.env.VITE_LOOK as Look) ? (import.meta.env.VITE_LOOK as Look) : "black");
