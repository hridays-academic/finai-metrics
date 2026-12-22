import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

// Proxies /api/* to the FastAPI backend during development so the frontend
// never needs to know the backend's host/port (and never touches API keys).
// The end-to-end test (backend/tests/test_e2e_core_loop.py) serves the built
// site with `vite preview`, proxied to its own backend port.
const api = { "/api": { target: process.env.E2E_API ?? "http://localhost:8000", changeOrigin: true } };

// Phase 19 (games first, DRAFT wording): with Ripple on, the page title and
// the share previews (WhatsApp, Instagram, search results) pitch the game.
// Done at build time because link previews never run the page's script.
const GAME_TITLE = "Stackly Ripple: find the event, forecast what it did next";
const GAME_DESCRIPTION =
  "A free daily puzzle. One real event sent ripples around the world: find it from five clues, then forecast three of its effects. About three minutes.";
const GAME_SHORT = "One real event, five clues, three forecasts. A free daily puzzle, about three minutes.";

function gamesFirstMeta(on: boolean): Plugin {
  return {
    name: "stackly-games-first-meta",
    transformIndexHtml(html) {
      if (!on) return html;
      return html
        .replace(/<title>[^<]*<\/title>/, `<title>${GAME_TITLE}</title>`)
        .replace(/(<meta name="description" content=")[^"]*/, `$1${GAME_DESCRIPTION}`)
        .replace(/(<meta property="og:title" content=")[^"]*/, "$1Stackly Ripple")
        .replace(/(<meta name="twitter:title" content=")[^"]*/, "$1Stackly Ripple")
        .replace(/(<meta property="og:description" content=")[^"]*/, `$1${GAME_SHORT}`)
        .replace(/(<meta name="twitter:description" content=")[^"]*/, `$1${GAME_SHORT}`);
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  const ripple = (process.env.VITE_RIPPLE_ENABLED ?? env.VITE_RIPPLE_ENABLED) === "true";
  return {
    plugins: [react(), gamesFirstMeta(ripple)],
    server: { port: 5173, proxy: api },
    preview: { proxy: api },
  };
});
