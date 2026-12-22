import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { CLOCK_EVENT, clockHour, modeAt, turnLive } from "../lib/skyClock";

// One choice, saved per browser: Light or Dark, set as `data-mode` on <html>
// (theme.css). Phase 22 (Part C): dark is the default until a visitor picks
// Light, or "Match my device" (saved as "device", then it follows the device).
// Phase 26 (section 1): "auto" is the new default: the sky follows this
// device's clock and the panels switch once, half way through the sunrise or
// the sunset, never during a Skyline turn. A saved Light or Dark carries on
// as Day or Night.
export type ThemeMode = "dark" | "light";
export type ThemeChoice = ThemeMode | "device" | "auto";

// Charts use this only as a useEffect dependency, to know when to re-read
// CSS variables for their lightweight-charts canvas.
export type Theme = ThemeMode;

const MODE_KEY = "stackly-mode"; // was "finai-metrics-mode"; public/theme-init.js moves it
// Left over from earlier designs; deleted so nobody keeps a theme that no
// longer exists (Aurora/Graphite palettes, 2026-11-15; the old single key).
const OLD_KEYS = ["finai-metrics-palette", "finai-metrics-theme", "finai-metrics-mode"];

function readStored(): ThemeChoice | null {
  try {
    const v = localStorage.getItem(MODE_KEY);
    return v === "light" || v === "dark" || v === "device" || v === "auto" ? v : null;
  } catch {
    return null;
  }
}

function deviceQuery(): MediaQueryList | null {
  try {
    return window.matchMedia("(prefers-color-scheme: dark)");
  } catch {
    return null;
  }
}

function deviceMode(): ThemeMode {
  return deviceQuery()?.matches ? "dark" : "light";
}

export function useTheme(): {
  mode: ThemeMode;
  theme: Theme;
  setMode: (m: ThemeMode) => void;
  choice: ThemeChoice;
  setChoice: (c: ThemeChoice) => void;
} {
  const [chosen, setChosen] = useState<ThemeChoice | null>(readStored);
  const [device, setDevice] = useState<ThemeMode>(deviceMode);
  const [clock, setClock] = useState<ThemeMode>(() => modeAt(clockHour()));
  const choiceNow: ThemeChoice = chosen ?? "auto";
  const mode: ThemeMode = choiceNow === "device" ? device : choiceNow === "auto" ? clock : choiceNow;

  // The clock's mode, checked every 20 seconds and held while a turn runs.
  useEffect(() => {
    const check = () => {
      setChosen(readStored());
      if (!turnLive()) setClock(modeAt(clockHour()));
    };
    const timer = window.setInterval(check, 20000);
    window.addEventListener(CLOCK_EVENT, check);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener(CLOCK_EVENT, check);
    };
  }, []);

  useEffect(() => {
    try {
      for (const k of OLD_KEYS) localStorage.removeItem(k);
    } catch {
      // storage unavailable: nothing to clean up
    }
    document.documentElement.removeAttribute("data-palette");
    const q = deviceQuery();
    if (!q) return;
    const onChange = () => setDevice(q.matches ? "dark" : "light");
    q.addEventListener("change", onChange);
    return () => q.removeEventListener("change", onChange);
  }, []);

  // useLayoutEffect, not useEffect: the chart components read CSS variables
  // via getComputedStyle in their own effects. A child's effect fires before
  // its parent's, so with a plain useEffect here the charts would read the
  // previous colours (a real, reported bug). All layout effects run before
  // any plain effect, which fixes the ordering.
  useLayoutEffect(() => {
    document.documentElement.setAttribute("data-mode", mode);
    document.documentElement.setAttribute("data-sky", choiceNow === "auto" ? "auto" : "fixed");
  }, [mode, choiceNow]);

  const setMode = useCallback((m: ThemeMode) => {
    setChosen(m);
    try {
      localStorage.setItem(MODE_KEY, m);
    } catch {
      // storage unavailable: the choice still applies for this visit
    }
  }, []);

  // K5: "Match my device" is saved too; so is Auto (phase 26).
  const choice: ThemeChoice = choiceNow;
  const setChoice = useCallback(
    (c: ThemeChoice) => {
      if (c === "light" || c === "dark") return setMode(c);
      if (c === "auto") setClock(modeAt(clockHour()));
      setChosen(c);
      try {
        localStorage.setItem(MODE_KEY, c);
      } catch {
        // storage unavailable: the choice still applies for this visit
      }
    },
    [setMode]
  );

  return { mode, theme: mode, setMode, choice, setChoice };
}
