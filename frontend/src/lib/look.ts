import { useSyncExternalStore } from "react";
import { setBallSkin, setSplashStyle } from "../components/ripple/pixels";
import { LOOK, LOOK_PREVIEW, type Look } from "./features";

// The look on screen (phase 22): black by default; a signed-in student who
// wears the shop's paper or arcade theme sees that instead. A preview
// address's ?look= wins over both. Kept in localStorage so the page paints
// in your theme before the account loads.
const KEY = "stackly-theme";
// "theme-pixel" keeps its id (it is stored on accounts) and now wears black.
const THEMES: Record<string, Look> = { "theme-pixel": "black", "theme-paper": "paper", "theme-arcade": "arcade" };
const listeners = new Set<() => void>();

function stored(): Look | null {
  try {
    return THEMES[localStorage.getItem(KEY) ?? ""] ?? null;
  } catch {
    return null;
  }
}

let current: Look = LOOK_PREVIEW ?? (LOOK === "black" ? stored() ?? LOOK : LOOK);

function paint() {
  const html = document.documentElement;
  if (current === "current") html.removeAttribute("data-look");
  else html.setAttribute("data-look", current);
}

export function initLook(): void {
  paint();
}

export function currentLook(): Look {
  return current;
}

// The theme you wear (a shop item id), or null when signed out.
export function wearTheme(item: string | null): void {
  try {
    if (item && item !== "theme-pixel") localStorage.setItem(KEY, item);
    else localStorage.removeItem(KEY);
  } catch {
    /* private mode: the theme applies for this page only */
  }
  if (LOOK_PREVIEW || LOOK !== "black") return;
  const next = (item && THEMES[item]) || "black";
  if (next === current) return;
  current = next;
  paint();
  listeners.forEach((f) => f());
}

export function useLook(): Look {
  return useSyncExternalStore(
    (f) => {
      listeners.add(f);
      return () => listeners.delete(f);
    },
    () => current,
    () => current
  );
}

// Everything you wear from the shop (phase 19): theme, ball, slab, splash.
const WORN_KEY = "stackly-worn";
export type Worn = { ball: string; slab: string; splash: string; theme: string };
const DEFAULT_WORN: Worn = { ball: "ball-gold", slab: "slab-plain", splash: "splash-classic", theme: "theme-pixel" };

function storedWorn(): Worn {
  try {
    return { ...DEFAULT_WORN, ...(JSON.parse(localStorage.getItem(WORN_KEY) ?? "{}") as Partial<Worn>) };
  } catch {
    return DEFAULT_WORN;
  }
}

let worn: Worn = storedWorn();
function applyWorn() {
  setBallSkin(worn.ball);
  setSplashStyle(worn.splash);
  document.documentElement.setAttribute("data-slab", worn.slab);
}
applyWorn();

// From the account (GET /api/shop's "equipped"), or null when signed out.
export function wearAll(equipped: Partial<Worn> | null): void {
  worn = { ...DEFAULT_WORN, ...(equipped ?? {}) };
  try {
    if (equipped) localStorage.setItem(WORN_KEY, JSON.stringify(worn));
    else localStorage.removeItem(WORN_KEY);
  } catch {
    /* private mode */
  }
  applyWorn();
  wearTheme(equipped ? worn.theme : null);
  listeners.forEach((f) => f());
}

export function currentWorn(): Worn {
  return worn;
}
