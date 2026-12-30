import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type PointerEvent } from "react";
import { currentToast, dismissToast, subscribeToast, toastDuration, type Toast } from "../lib/toast";

// Phase 20, Part C: the one toast, on glass. It springs in from the top on
// desktop and above the tab bar on phones, stays about 2.5 s (errors
// longer), pauses while hovered or focused, and goes with a tap or a swipe.
// The live region is always mounted so screen readers hear every toast.
// It never covers a main button: on phones it moves to the top if one sits
// where it would be.
export default function Toaster() {
  const t = useSyncExternalStore(subscribeToast, currentToast, currentToast);
  const [shown, setShown] = useState<Toast | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [top, setTop] = useState(false);
  const paused = useRef(false);
  const region = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const [offset, setOffset] = useState(0);

  useEffect(() => {
    if (t) {
      setShown(t);
      setLeaving(false);
      setOffset(0);
    } else if (shown) {
      setLeaving(true);
      const id = window.setTimeout(() => {
        setShown(null);
        setLeaving(false);
      }, 180);
      return () => window.clearTimeout(id);
    }
  }, [t]); // eslint-disable-line react-hooks/exhaustive-deps

  // On a phone, stay clear of any main (gold) button in view.
  useLayoutEffect(() => {
    if (!shown || !window.matchMedia?.("(max-width: 640px)").matches) return setTop(false);
    const tabbar = document.querySelector(".primary-nav")?.getBoundingClientRect().top ?? window.innerHeight;
    const zoneTop = tabbar - 12 - 84;
    const clash = [...document.querySelectorAll<HTMLElement>(".btn-primary, [data-main-action]")].some((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.bottom > zoneTop && r.top < tabbar;
    });
    // (While a Skyline question is open its card and the keyboard have the bottom of a phone.)
    setTop(clash || document.documentElement.dataset.turn === "live");
  }, [shown]);

  // Auto-dismiss, paused while hovered or focused.
  useEffect(() => {
    if (!shown || leaving) return;
    let left = toastDuration(shown);
    let last = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      if (!paused.current) left -= now - last;
      last = now;
      if (left <= 0) dismissToast(shown.id);
    }, 100);
    return () => window.clearInterval(id);
  }, [shown, leaving]);

  function down(e: PointerEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement).closest("button")) return;
    drag.current = { x: e.clientX, y: e.clientY };
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    if (!drag.current) return;
    setOffset(e.clientX - drag.current.x);
  }
  function up(e: PointerEvent<HTMLDivElement>) {
    if (!drag.current) return;
    const dx = e.clientX - drag.current.x;
    const dy = e.clientY - drag.current.y;
    drag.current = null;
    setOffset(0);
    // A swipe either way, or a plain tap, dismisses.
    if (Math.abs(dx) > 50 || Math.abs(dy) > 30 || (Math.abs(dx) < 6 && Math.abs(dy) < 6)) dismissToast(shown?.id);
  }

  const isError = shown?.kind === "error";
  return (
    <div className={`toast-region ${top ? "is-top" : ""}`} ref={region}>
      <div role="status" aria-live="polite" className="visually-hidden">
        {shown && !isError ? `${shown.title}${shown.detail ? `. ${shown.detail}` : ""}` : ""}
      </div>
      <div role="alert" aria-live="assertive" className="visually-hidden">
        {shown && isError ? `${shown.title}${shown.detail ? `. ${shown.detail}` : ""}` : ""}
      </div>
      {shown && (
        <div
          key={shown.id}
          className={`toast glass-layer is-${shown.kind} ${leaving ? "is-leaving" : ""}`}
          style={offset ? { transform: `translateX(${offset}px)`, opacity: Math.max(0.3, 1 - Math.abs(offset) / 200) } : undefined}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={() => {
            drag.current = null;
            setOffset(0);
          }}
          onMouseEnter={() => (paused.current = true)}
          onMouseLeave={() => (paused.current = false)}
          onFocus={() => (paused.current = true)}
          onBlur={() => (paused.current = false)}
        >
          <span className="toast-icon" aria-hidden="true">{shown.kind === "success" ? "✓" : shown.kind === "error" ? "!" : "i"}</span>
          <span className="toast-text">
            <strong>{shown.title}</strong>
            {shown.detail && <span>{shown.detail}</span>}
          </span>
          {shown.action && (
            <button
              type="button"
              className="toast-action"
              tabIndex={0}
              onClick={() => {
                const run = shown.action!.run;
                dismissToast(shown.id);
                run();
              }}
            >
              {shown.action.label}
            </button>
          )}
          <button type="button" className="toast-close" aria-label="Dismiss" onClick={() => dismissToast(shown.id)}>
            ×
          </button>
        </div>
      )}
    </div>
  );
}
