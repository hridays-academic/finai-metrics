import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { prefersReducedMotion } from "../../hooks/useOnceVisible";

// Phase 25, Part E: the running total, always on screen during play. A
// result's points pop out of the building, break into small gold studs that
// curve up into the total, and the total rolls up digit by digit with a small
// bump as each lands. More points, more studs. A tap skips it; reduced
// motion shows the new total at once. Nothing random decides anything: the
// curve of each stud is fixed by its number.
export interface PointsHandle {
  fly: (from: { x: number; y: number } | null, points: number) => Promise<void>;
  skip: () => void;
}

const Points = forwardRef<PointsHandle, { total: number }>(function Points({ total }, ref) {
  const [shown, setShown] = useState(total);
  const [bump, setBump] = useState(0);
  const el = useRef<HTMLSpanElement>(null);
  const flying = useRef<{ stop: () => void } | null>(null);

  useEffect(() => {
    if (!flying.current) setShown(total);
  }, [total]);

  useImperativeHandle(ref, () => ({
    fly(from, points) {
      const target = shown + points;
      const box = el.current?.getBoundingClientRect();
      if (!points || !from || !box || prefersReducedMotion()) {
        setShown(target);
        return Promise.resolve();
      }
      const count = Math.max(2, Math.round(points / 10));
      const per = points / count;
      const to = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
      const layer = document.createElement("div");
      layer.className = "sky-fly";
      document.body.appendChild(layer);
      // The number pops out of the building first.
      const pop = document.createElement("span");
      pop.className = "sky-fly-pop";
      pop.textContent = `+${points}`;
      pop.style.left = `${from.x}px`;
      pop.style.top = `${from.y}px`;
      layer.appendChild(pop);
      let landed = 0;
      let stopped = false;
      const anims: Animation[] = [];
      return new Promise<void>((resolve) => {
        const finish = () => {
          if (stopped) return;
          stopped = true;
          anims.forEach((a) => a.cancel());
          layer.remove();
          flying.current = null;
          setShown(target);
          resolve();
        };
        flying.current = { stop: finish };
        for (let i = 0; i < count; i++) {
          const s = document.createElement("i");
          s.className = "sky-fly-stud";
          layer.appendChild(s);
          const side = ((i * 37) % 11) / 11 - 0.5;
          const mid = { x: (from.x + to.x) / 2 + side * 160, y: Math.min(from.y, to.y) - 60 - ((i * 13) % 7) * 10 };
          const a = s.animate(
            [
              { transform: `translate(${from.x}px, ${from.y}px) scale(0.6)`, opacity: 0 },
              { transform: `translate(${from.x + side * 40}px, ${from.y - 24}px) scale(1)`, opacity: 1, offset: 0.15 },
              { transform: `translate(${mid.x}px, ${mid.y}px) scale(1)`, opacity: 1, offset: 0.55 },
              { transform: `translate(${to.x}px, ${to.y}px) scale(0.7)`, opacity: 1 },
            ],
            { duration: 760, delay: 260 + i * 55, easing: "cubic-bezier(.4,0,.6,1)", fill: "both" }
          );
          anims.push(a);
          a.onfinish = () => {
            s.remove();
            landed++;
            setShown((v) => Math.min(target, Math.round(v + per)));
            setBump((b) => b + 1);
            if (landed === count) window.setTimeout(finish, 120);
          };
        }
      });
    },
    skip() {
      flying.current?.stop();
    },
  }));

  return (
    <span className="sky-points" ref={el} aria-label={`${total} points`}>
      <span className="sky-points-n" key={bump} aria-hidden="true">
        {String(shown)
          .split("")
          .map((d, i) => (
            <span className="sky-digit" key={`${i}-${d}`}>
              {d}
            </span>
          ))}
      </span>
      <span className="sky-points-label" aria-hidden="true">
        pts
      </span>
    </span>
  );
});

export default Points;
