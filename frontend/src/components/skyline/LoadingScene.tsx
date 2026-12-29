import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { prefersReducedMotion } from "../../hooks/useOnceVisible";
import { BUSINESS_FACTS } from "../../lib/businessFacts";
import { useNight } from "../../lib/daylight";
import { skyLoad } from "../../lib/skyLoad";
import { tabBuilding, tabOwn } from "../../lib/tabIcon";
import type { Look, Site } from "./site/site";
import type { Answer, Say } from "./site/worker";

// What you see while the 3D world comes (phase 43): a toy building site with
// builders, a crane, a cat and a plane, and under it which place is being
// built, how far it has come and a business fact. The site has light 3D code
// of its own (site/), drawn in a worker, so it is there at once and never
// stands still while the page is busy. Every line is DRAFT.

const BRICKS = 20;

/** Where the site stands: above the words, in the middle. */
function measure(night: boolean, still: boolean): Look {
  const [W, H] = [window.innerWidth, window.innerHeight];
  const bar = document.querySelector(".app-header")?.getBoundingClientRect().bottom ?? 64;
  const foot = Math.min(236, H * 0.31); // the words
  const w = Math.min(W - 24, 900);
  const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(3.4e6 / (W * H)));
  return { W, H, rect: [(W - w) / 2, bar + 10, w, Math.max(120, H - bar - foot - 14)], dpr, night, still };
}

/** Starts the site on this canvas, in a worker if the browser can. */
function build(canvas: HTMLCanvasElement, look: Look, k: number, hear: (a: Answer) => void) {
  let worker: Worker | null = null;
  let site: Site | null = null;
  let raf = 0;
  let off = false;
  if (typeof Worker === "function" && "transferControlToOffscreen" in canvas) {
    worker = new Worker(new URL("./site/worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (e: MessageEvent<Answer>) => hear(e.data);
    worker.onerror = () => hear("failed");
    const own = canvas.transferControlToOffscreen();
    worker.postMessage({ is: "begin", canvas: own, look, k } satisfies Say, [own]);
  } else {
    void import("./site/site")
      .then(({ Site: Made }) => {
        if (off) return;
        site = new Made(canvas, look);
        site.come(at.k, at.done);
        site.onOpen = () => hear("open");
        site.onGone = () => hear("gone");
        let last = 0;
        const draw = () => {
          const t = performance.now();
          site!.frame(last ? Math.min(0.05, (t - last) / 1000) : 0);
          if (!last) hear("drawn");
          last = t;
          if (!look.still && !off) raf = requestAnimationFrame(draw);
        };
        draw();
      })
      .catch(() => hear("failed"));
  }
  const at = { k, done: false };
  return {
    look(l: Look) {
      worker?.postMessage({ is: "look", look: l } satisfies Say);
      site?.size(l);
      if (l.still) site?.frame(0);
    },
    come(now: number, done: boolean) {
      Object.assign(at, { k: now, done });
      worker?.postMessage({ is: "come", k: now, done } satisfies Say);
      site?.come(now, done);
    },
    stop() {
      off = true;
      cancelAnimationFrame(raf);
      worker?.terminate();
      site?.dispose();
    },
  };
}

export default function LoadingScene() {
  const { k, done, show, place, open } = useSyncExternalStore(skyLoad.subscribe, skyLoad.get, skyLoad.get);
  const [gone, setGone] = useState(done);
  const [drawn, setDrawn] = useState(false);
  const night = useNight();
  const still = prefersReducedMotion();
  const host = useRef<HTMLDivElement>(null);
  const site = useRef<ReturnType<typeof build> | null>(null);
  const began = useRef(0);

  // A new world: the site begins again.
  useEffect(() => {
    if (!done) setGone(false);
  }, [done]);

  useEffect(() => {
    if (gone || !host.current) return;
    began.current = performance.now();
    setDrawn(false);
    let last = measure(night, still);
    // (A canvas can be given to a worker once, so each site has its own.)
    const canvas = document.createElement("canvas");
    host.current.replaceChildren(canvas);
    const s = build(canvas, last, skyLoad.get().k, (a) => {
      if (a === "drawn") setDrawn(true);
      else if (a === "open") skyLoad.open();
      else if (a === "gone") setGone(true);
      else site.current = null; // (no 3D here: the words and the bar are enough)
    });
    site.current = s;
    const now = skyLoad.get();
    if (now.done) s.come(1, true);
    const on = () => {
      const l = measure(document.documentElement.dataset.mode === "dark", still);
      if (JSON.stringify(l) !== JSON.stringify(last)) s.look((last = l));
    };
    window.addEventListener("resize", on);
    return () => {
      window.removeEventListener("resize", on);
      site.current = null;
      s.stop();
    };
  }, [gone]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => site.current?.look(measure(night, still)), [night, still]);

  // The last floor, a cheer, and it opens. A world that was here at once, or that didn't come, has no show: it fades.
  const quick = done && (!show || still || !drawn || performance.now() - began.current < 900);
  useEffect(() => {
    if (!done) return site.current?.come(k, false);
    if (!quick) site.current?.come(1, true);
    else skyLoad.open();
    const id = window.setTimeout(() => {
      skyLoad.open();
      setGone(true);
    }, quick ? 450 : 4500); // (and if the show never ends, the world is there all the same)
    return () => window.clearTimeout(id);
  }, [k, done]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => tabBuilding(done ? 5 : Math.min(4, Math.floor(k * 5))), [k, done]);
  useEffect(() => tabOwn, []);

  if (gone) return null;
  const share = Math.round(k * 100);
  return (
    <div className={`sky-load ${night ? "is-night" : ""} ${still ? "is-still" : ""} ${drawn ? "is-drawn" : ""} ${open ? "is-open" : ""} ${quick ? "" : "is-show"}`}>
      <Sky />
      <div ref={host} className="sky-load-site" aria-hidden="true" />
      <div className="sky-load-words">
        <p className="sky-load-what" role="status">
          Building today's place{place ? <span>: {place}</span> : null}
        </p>
        <div className="sky-load-far">
          <div className="sky-load-bar" role="progressbar" aria-label="Building today's place" aria-valuemin={0} aria-valuemax={100} aria-valuenow={share}>
            {Array.from({ length: BRICKS }, (_, i) => (
              <i key={i} className={k * BRICKS >= i + 0.5 ? "is-in" : ""} />
            ))}
          </div>
          <b aria-hidden="true">{share}%</b>
        </div>
        <Facts stay={done} />
      </div>
    </div>
  );
}

const STARS = [[6, 9], [17, 24], [29, 7], [41, 17], [58, 6], [66, 27], [77, 13], [88, 30], [94, 8], [12, 40], [82, 45]];
function Sky() {
  return (
    <div className="sky-load-sky" aria-hidden="true">
      {STARS.map(([x, y]) => (
        <i key={`${x}${y}`} style={{ left: `${x}%`, top: `${y}%` } as CSSProperties} />
      ))}
      <b />
    </div>
  );
}

function Facts({ stay }: { stay: boolean }) {
  const [i, setI] = useState(() => Math.floor(Math.random() * BUSINESS_FACTS.length));
  useEffect(() => {
    if (stay) return;
    const id = window.setInterval(() => setI((x) => (x + 7) % BUSINESS_FACTS.length), 5500);
    return () => window.clearInterval(id);
  }, [stay]);
  return (
    <p className="sky-load-fact" key={i}>
      <b>Did you know?</b> {BUSINESS_FACTS[i]}
    </p>
  );
}
