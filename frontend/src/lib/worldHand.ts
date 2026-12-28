import type { WorldEngine } from "../components/world/engine";

// Pressing Play on Home is one movement (phase 41): the 3D world Home was
// showing is handed to the game instead of being thrown away and made again,
// so there is no cut. It waits here, still on the page, for a few seconds at
// most.
interface Held {
  key: string;
  engine: WorldEngine;
  back: HTMLElement;
  timer: number;
}
let held: Held | null = null;

export const worldKey = (place: string | undefined, trade: string, named: boolean) => `${place ?? ""}|${trade}|${named}`;

function drop() {
  if (!held) return;
  window.clearTimeout(held.timer);
  held.engine.dispose();
  held.back.remove();
  held = null;
}

export const worldHand = {
  /** Home leaves: its canvas stays where it is, in a layer of its own. */
  give(key: string, engine: WorldEngine, host: HTMLElement) {
    drop();
    const back = document.createElement("div");
    back.className = "world-back is-3d is-held";
    back.setAttribute("aria-hidden", "true");
    const inner = document.createElement("div");
    inner.className = "world-host";
    inner.append(...host.childNodes);
    back.append(inner);
    document.querySelector(".app-shell")?.append(back);
    held = { key, engine, back, timer: window.setTimeout(drop, 12000) };
  },
  /** The game takes it, if it is the world it needs. */
  take(key: string, host: HTMLElement): WorldEngine | null {
    if (!held) return null;
    if (held.key !== key) {
      drop();
      return null;
    }
    const { engine, back, timer } = held;
    window.clearTimeout(timer);
    held = null;
    host.append(...back.firstElementChild!.childNodes);
    back.remove();
    return engine;
  },
  waiting: () => held !== null,
};
