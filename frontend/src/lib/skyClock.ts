// Phase 26 (section 1): the live sky. In Auto the sky follows this device's
// clock: day from 7 am to 6 pm, the sunset from 6 to 7 pm, night, and the
// sunrise from 6 to 7 am. The time is read here and never sent or stored.
// Preview test tools can set a pretend hour (kept in memory only).

export type SkyChoice = "auto" | "light" | "dark";

let override: number | null = null;
export const CLOCK_EVENT = "stackly:clock";

/** Hours since midnight on this device, as a fraction (14.5 is 2:30 pm). */
export function clockHour(now: Date = new Date()): number {
  if (override !== null) return override;
  return now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600;
}

/** Preview only: pretend it is this hour (null for the real clock). */
export function setClockOverride(hour: number | null) {
  override = hour === null ? null : ((hour % 24) + 24) % 24;
  if (typeof window !== "undefined") window.dispatchEvent(new Event(CLOCK_EVENT));
}

export function clockOverridden(): boolean {
  return override !== null;
}

const smooth = (t: number) => t * t * (3 - 2 * t);

/**
 * How dark the sky is at an hour (0 day, 1 night), and which way it is
 * going: "toDay" at sunrise, "toNight" at sunset and the rest of the time.
 */
export function skyAt(hour: number): { p: number; path: "toDay" | "toNight" } {
  const h = ((hour % 24) + 24) % 24;
  if (h >= 7 && h < 18) return { p: 0, path: "toNight" };
  if (h >= 18 && h < 19) return { p: smooth(h - 18), path: "toNight" };
  if (h >= 6 && h < 7) return { p: 1 - smooth(h - 6), path: "toDay" };
  return { p: 1, path: h < 12 ? "toDay" : "toNight" };
}

/** The panels' mode at an hour: dark from half past six in the evening to half past six in the morning. */
export function modeAt(hour: number): "light" | "dark" {
  return skyAt(hour).p >= 0.5 ? "dark" : "light";
}

/** True while a Skyline turn is running: the panels never switch then. */
export function turnLive(): boolean {
  return typeof document !== "undefined" && document.documentElement.getAttribute("data-turn") === "live";
}

export function setTurnLive(live: boolean) {
  if (typeof document === "undefined") return;
  if (live) document.documentElement.setAttribute("data-turn", "live");
  else document.documentElement.removeAttribute("data-turn");
  if (!live) window.dispatchEvent(new Event(CLOCK_EVENT));
}

/** "18:42" (24-hour, this device's time). */
export function clockText(hour: number = clockHour()): string {
  const h = Math.floor(hour);
  const m = Math.floor((hour - h) * 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}
