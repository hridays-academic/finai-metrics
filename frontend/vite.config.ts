import { readFileSync } from "node:fs";
import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

// Proxies /api/* to the FastAPI backend during development so the frontend
// never needs to know the backend's host/port (and never touches API keys).
// The end-to-end test (backend/tests/test_e2e_core_loop.py) serves the built
// site with `vite preview`, proxied to its own backend port.
const api = { "/api": { target: process.env.E2E_API ?? "http://localhost:8000", changeOrigin: true } };

// `vite preview` answers with the live site's own headers (vercel.json), so
// anything its security rules would block is blocked here first.
const live = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8")) as { headers?: { source: string; headers: { key: string; value: string }[] }[] };
const headers = Object.fromEntries((live.headers ?? []).flatMap((h) => h.headers).filter((h) => /content-security-policy|permissions-policy/i.test(h.key)).map((h) => [h.key, h.value]));

// Phase 19 (games first, DRAFT wording): with Ripple on, the page title and
// the share previews (WhatsApp, Instagram, search results) pitch the game.
// Done at build time because link previews never run the page's script.
const GAME_TITLE = "Stackly Ripple: find the event, forecast what it did next";
const GAME_DESCRIPTION =
  "A free daily puzzle. One real event sent ripples around the world: find it from five clues, then forecast three of its effects. About three minutes.";
const GAME_SHORT = "One real event, five clues, three forecasts. A free daily puzzle, about three minutes.";

// Phase 27 (Hriday's words): Skyline is the front page, so it is what a shared link says.
const SKY_TITLE = "Skyline: build an enterprise";
const SKY_LINE = "Build an enterprise. The better your choices, the bigger your skyline. Five quick questions on business and economics, every day.";

function gamesFirstMeta(on: boolean, skyline: boolean): Plugin {
  const t = skyline ? SKY_TITLE : GAME_TITLE;
  const short = skyline ? "Skyline" : "Stackly Ripple";
  const d = skyline ? SKY_LINE : GAME_DESCRIPTION;
  const ds = skyline ? SKY_LINE : GAME_SHORT;
  return {
    name: "stackly-games-first-meta",
    transformIndexHtml(html) {
      if (!on && !skyline) return html;
      return html
        .replace(/<title>[^<]*<\/title>/, `<title>${t}</title>`)
        .replace(/(<meta name="description" content=")[^"]*/, `$1${d}`)
        .replace(/(<meta property="og:title" content=")[^"]*/, `$1${short}`)
        .replace(/(<meta name="twitter:title" content=")[^"]*/, `$1${short}`)
        .replace(/(<meta property="og:description" content=")[^"]*/, `$1${ds}`)
        .replace(/(<meta name="twitter:description" content=")[^"]*/, `$1${ds}`);
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  const ripple = (process.env.VITE_RIPPLE_ENABLED ?? env.VITE_RIPPLE_ENABLED) === "true";
  const skyline = (process.env.VITE_SKYLINE_ENABLED ?? env.VITE_SKYLINE_ENABLED) === "true";
  return {
    plugins: [react(), gamesFirstMeta(ripple, skyline)],
    server: { port: 5173, proxy: api },
    preview: { proxy: api, headers },
  };
});
