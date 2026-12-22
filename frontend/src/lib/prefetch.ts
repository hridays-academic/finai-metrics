import { warmGet } from "./api";
import { getAuthToken } from "./auth";

// Phase 20: on hover, focus or touch-start of a link, fetch the page's code
// (the same modules App.tsx lazy-loads, so the chunk is shared) and warm its
// first GETs. Each page is pre-loaded at most once per 10 seconds.
const CODE: Record<string, () => Promise<unknown>> = {
  ripple: () => import("../components/ripple/RipplePage"),
  skyline: () => import("../components/skyline/SkylinePage"),
  practice: () => import("../components/practice/PracticePage"),
  shop: () => import("../components/shop/ShopPage"),
  me: () => import("../components/me/MePage"),
  boards: () => import("../components/me/BoardsPage"),
  search: () => import("../components/news/ResearchLanding"),
  learn: () => import("../components/guide/GuidePage"),
};
const DATA: Record<string, string[]> = {
  ripple: ["/ripple/today"],
  skyline: ["/skyline/today"],
  league: ["/league/events?scope=upcoming"],
  home: ["/league/events?scope=upcoming"],
  shop: ["/shop"],
};
const SIGNED_IN_DATA: Record<string, string[]> = {
  me: ["/me/points"],
  shop: ["/me/points"],
};

const last = new Map<string, number>();

export function prefetch(page: string): void {
  const now = Date.now();
  if (now - (last.get(page) ?? 0) < 10_000) return;
  last.set(page, now);
  CODE[page]?.().catch(() => last.delete(page));
  for (const path of DATA[page] ?? []) warmGet(path);
  if (getAuthToken()) for (const path of SIGNED_IN_DATA[page] ?? []) warmGet(path);
}

/** Props to spread on a link or button that leads to `page`. */
export function prefetchOn(page: string) {
  const go = () => prefetch(page);
  return { onPointerEnter: go, onFocus: go, onTouchStart: go };
}
