// Phase 19: a first-time visitor goes straight to today's Ripple, which then
// shows two one-line hints once. Kept for this tab only; nothing is sent.
const KEY = "stackly-first-ripple";

export function markFirstRipple(): void {
  try {
    sessionStorage.setItem(KEY, "1");
  } catch {
    /* storage blocked: no hints, the game still works */
  }
}

export function takeFirstRipple(): boolean {
  try {
    const on = sessionStorage.getItem(KEY) === "1";
    sessionStorage.removeItem(KEY);
    return on;
  } catch {
    return false;
  }
}
