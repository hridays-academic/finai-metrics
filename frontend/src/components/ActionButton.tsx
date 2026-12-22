import { useEffect, useRef, useState, type ButtonHTMLAttributes, type MouseEvent, type ReactNode } from "react";

// Phase 20, Part B: a button whose result needs the server. On tap it
// answers at once: it keeps its width, shows a small spinner and a changed
// label ("Locking in..."), and can't be pressed twice. When the server
// confirms it shows a tick and `doneLabel` for about a second. It never
// says "Saved" before the server does (nothing that counts is optimistic).
// `onAction` returns false when nothing was done (no tick); errors are the
// caller's to show (a toast with Retry).
interface Props extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onClick" | "children"> {
  onAction: () => Promise<unknown> | unknown;
  busyLabel: string;
  doneLabel?: string;
  children: ReactNode;
}

export default function ActionButton({ onAction, busyLabel, doneLabel, children, className = "btn btn-primary", disabled, style, ...rest }: Props) {
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [width, setWidth] = useState<number | null>(null);
  const ref = useRef<HTMLButtonElement>(null);
  const alive = useRef(true);
  useEffect(() => () => void (alive.current = false), []);

  async function click(e: MouseEvent<HTMLButtonElement>) {
    e.preventDefault();
    if (busy || disabled) return;
    setWidth(ref.current?.offsetWidth ?? null);
    setBusy(true);
    let ok = false;
    try {
      ok = (await onAction()) !== false;
    } catch {
      ok = false;
    }
    if (!alive.current) return;
    setBusy(false);
    if (ok && doneLabel) {
      setDone(true);
      window.setTimeout(() => {
        if (!alive.current) return;
        setDone(false);
        setWidth(null);
      }, 1000);
    } else {
      setWidth(null);
    }
  }

  return (
    <button
      {...rest}
      ref={ref}
      type="button"
      className={`${className} ${done ? "is-done" : ""}`}
      style={{ ...style, ...(width ? { minWidth: width } : {}) }}
      disabled={disabled}
      aria-busy={busy || undefined}
      aria-disabled={busy || undefined}
      onClick={click}
    >
      {busy ? (
        <>
          <span className="btn-spinner" aria-hidden="true" />
          {busyLabel}
        </>
      ) : done ? (
        <>
          <span className="btn-tick" aria-hidden="true" />
          {doneLabel}
        </>
      ) : (
        children
      )}
    </button>
  );
}
