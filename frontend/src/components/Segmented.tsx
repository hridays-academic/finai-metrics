import { useLayoutEffect, useRef, type HTMLAttributes } from "react";

/** How many columns fit: all in one row, or an even split of them (4 becomes 2 by 2), or one under the other. Never a half-empty row. */
export function columnsFor(n: number, widest: number, room: number, line = 2): number {
  for (let c = n; c > 1; c--) if (n % c === 0 && c * widest + (c + 1) * line <= room) return c;
  return 1;
}

/**
 * The one switch the whole site uses (phase 43): every option has the same width, and the chosen one fills its share of
 * the frame edge to edge. Pass the buttons as children; `full` stretches it over the row. The look is `.segmented` in step.css.
 */
export default function Segmented({ full = false, className = "", children, ...rest }: HTMLAttributes<HTMLDivElement> & { full?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    const around = el?.parentElement;
    if (!el || !around) return;
    const lay = () => {
      const buttons = [...el.children] as HTMLElement[];
      // The room there is, even where the row only becomes as wide as what is in it.
      el.style.width = "4000px";
      const room = el.offsetWidth;
      el.style.width = "";
      if (!room || !buttons.length) return;
      // Each option's own width, whatever the columns are now.
      el.style.gridTemplateColumns = "max-content";
      el.style.justifyItems = "start";
      const widest = Math.max(...buttons.map((b) => b.offsetWidth)) + 1; // (not as drawn: a sheet that is opening is drawn smaller)
      el.style.justifyItems = "";
      const c = columnsFor(buttons.length, widest, room);
      el.style.gridTemplateColumns = full || widest > room ? `repeat(${c}, minmax(0, 1fr))` : `repeat(${c}, ${widest}px)`;
    };
    lay();
    const sized = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(lay);
    sized?.observe(around);
    void document.fonts?.ready.then(lay);
    return () => sized?.disconnect();
  }, [full, (Array.isArray(children) ? children : [children]).length]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div {...rest} ref={ref} className={`segmented ${full ? "segmented-full" : ""} ${className}`.trim()}>
      {children}
    </div>
  );
}
