// Phase 20, Part C: one toast at a time, for things that matter (saved,
// bought, applied, copied, joined, signed in, and anything that failed).
// Ordinary taps get a press state only (Apple HIG, Feedback: "reserve this
// type of confirmation for activities that are sufficiently important").
import { SOUND } from "./chip";
import { getVibration } from "./prefs";

export type ToastKind = "success" | "error" | "info";
export interface Toast {
  id: number;
  kind: ToastKind;
  title: string;
  detail?: string;
  action?: { label: string; run: () => void };
}

let current: Toast | null = null;
let seq = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((f) => f());

export function subscribeToast(f: () => void): () => void {
  listeners.add(f);
  return () => listeners.delete(f);
}
export const currentToast = (): Toast | null => current;

function show(kind: ToastKind, title: string, detail?: string, action?: Toast["action"]): void {
  current = { id: ++seq, kind, title, detail, action };
  // More than one channel: the sound and vibration settings add to the text.
  if (kind === "success") SOUND.hit();
  if (kind === "error") SOUND.sink();
  try {
    if (getVibration() && "vibrate" in navigator) navigator.vibrate(kind === "error" ? [30, 40, 30] : 12);
  } catch {
    /* no vibration here */
  }
  emit();
}

export function dismissToast(id?: number): void {
  if (!current || (id !== undefined && current.id !== id)) return;
  current = null;
  emit();
}

export const toast = {
  success: (title: string, detail?: string) => show("success", title, detail),
  info: (title: string, detail?: string) => show("info", title, detail),
  // Failures say what happened, what to do, and offer Retry when it helps.
  error: (title: string, detail?: string, retry?: () => void) => show("error", title, detail, retry ? { label: "Retry", run: retry } : undefined),
};

// How long a toast stays: about 2.5 s; errors longer, and longer still
// with a Retry to reach.
export function toastDuration(t: Toast): number {
  if (t.kind !== "error") return 2500;
  return t.action ? 9000 : 6000;
}
