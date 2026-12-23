import { useEffect, useRef, useState } from "react";
import type { BlockSide } from "../world/block";
import type { Eye, NewSide, OldSide } from "../world/studio";

// #/studio, previews only (phase 30): the new models in their new light, next
// to phase 28's, to turn round and zoom right in on. Not part of the site;
// every line here is DRAFT.

type Kit = typeof import("../world/studio") & typeof import("../world/block");
type Look = "both" | "new" | "old";

const DEG = Math.PI / 180;

function query(k: string): string | null {
  return new URLSearchParams(window.location.hash.split("?")[1] ?? "").get(k);
}

export default function StudioPage() {
  const host = useRef<HTMLDivElement>(null);
  const newC = useRef<HTMLCanvasElement>(null);
  const oldC = useRef<HTMLCanvasElement>(null);
  const [kit, setKit] = useState<Kit | null>(null);
  const block = query("block") !== null;
  const [view, setView] = useState(query("view") ?? (block ? "town" : "store"));
  const [hour, setHour] = useState(Number(query("hour") ?? 11));
  const [look, setLook] = useState<Look>((query("look") as Look | null) ?? (block ? "new" : "both"));
  const [play, setPlay] = useState(query("still") === null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);
  const tags = useRef<(HTMLSpanElement | null)[]>([]);
  const eye = useRef<(Eye & { near: number; far: number }) | null>(null);
  const go = useRef<Eye | null>(null);
  const live = useRef({ hour, look, play, view });
  live.current = { hour, look, play, view };

  useEffect(() => {
    let off = false;
    void Promise.all([import("../world/studio"), import("../world/block")]).then(([a, b]) => !off && setKit({ ...a, ...b })).catch(() => setError(true));
    return () => {
      off = true;
    };
  }, []);

  useEffect(() => {
    if (!kit || !host.current || !newC.current || !oldC.current) return;
    const el = host.current;
    // (?off=normal,rough leaves those techniques out, for before and after pictures.)
    for (const k of (query("off") ?? "").split(",")) if (k in kit.TECH) kit.TECH[k as keyof typeof kit.TECH] = false;
    const a: NewSide | BlockSide = block ? new kit.BlockSide(newC.current) : new kit.NewSide(newC.current);
    const views = block ? kit.BLOCK_VIEWS : kit.VIEWS;
    let b: OldSide | null = null;
    const v = views.find((x) => x.id === live.current.view) ?? views[block ? 0 : 1];
    const n = (k: string, d: number) => (query(k) === null ? d : Number(query(k)));
    eye.current = { at: a.camera.position.clone().fromArray([n("x", v.at[0]), n("y", v.at[1]), n("z", v.at[2])]), az: n("az", v.az) * DEG, el: n("el", v.el) * DEG, dist: n("dist", v.dist), near: v.near, far: block ? 900 : 90 };
    let raf = 0;
    let last = 0;
    let before = 0;
    let shown = { hour: NaN, look: "" as string, w: 0, h: 0, fine: 1 };
    // Anything moving is drawn as finely as this computer keeps up with; standing still, always at full sharpness.
    let fine = 1;
    let gaps: number[] = [];
    let calm = 0;
    let clock = 0;
    let followed = { view: live.current.view, x: 0 };
    let dirty = 3;
    const kick = () => (dirty = 3);
    el.addEventListener("studio", kick);
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      const s = live.current;
      const box = el.getBoundingClientRect();
      if (box.width < 10) return;
      const tall = box.height > box.width * 1.1;
      const both = s.look === "both";
      if (s.look !== "new") b ??= new kit.OldSide(oldC.current!);
      const gap = now - before;
      before = now;
      const busy = s.play || dirty > 0 || !!go.current;
      calm = busy ? 0 : calm + 1;
      if (busy && gap < 200) gaps.push(gap);
      if (gaps.length >= 40) {
        gaps.sort((p, q) => p - q);
        if (gaps[26] > 20 && fine > 0.6) fine -= 0.2;
        gaps = [];
      }
      const want = calm > 12 ? 1 : calm ? shown.fine : fine;
      if (want !== shown.fine) dirty = Math.max(dirty, 1);
      if (shown.w !== box.width || shown.h !== box.height || shown.look !== s.look || want !== shown.fine) {
        const w = both && !tall ? box.width / 2 : box.width;
        const h = both && tall ? box.height / 2 : box.height;
        if (s.look !== "old") a.size(w, h, false, want);
        if (s.look !== "new") b!.size(w, h, true, want);
        shown = { ...shown, w: box.width, h: box.height, look: s.look, hour: NaN, fine: want };
      }
      if (shown.hour !== s.hour) {
        shown.hour = s.hour;
        dirty = 3;
      }
      const e = eye.current!;
      if (go.current) {
        const g = go.current;
        const k = 1 - Math.exp(-dt * 5);
        e.at.lerp(g.at, k);
        e.az += (g.az - e.az) * k;
        e.el += (g.el - e.el) * k;
        e.dist += (g.dist - e.dist) * k;
        dirty = 2;
        if (e.at.distanceTo(g.at) < 0.005 && Math.abs(e.dist - g.dist) < 0.005) go.current = null;
      }
      if (s.play) {
        clock += dt;
        dirty = Math.max(dirty, 1);
      }
      if (dirty <= 0) return;
      dirty--;
      const h = kit.lightAt(s.hour);
      // The camera goes along with whatever it was asked to look at.
      a.tick(clock, s.play ? dt : 0);
      const along = s.view === "car" ? (a instanceof kit.NewSide && a.car ? a.car.root.position.x - 2 : 0) : s.view === "people" ? a.walked : 0;
      if (s.view !== followed.view) {
        if (go.current) go.current.at.x += along;
        followed = { view: s.view, x: along };
      }
      e.at.x += along - followed.x;
      if (go.current) go.current.at.x += along - followed.x;
      followed.x = along;
      // Fine shadows where the camera looks, once it looks well away from the store.
      a.focus = Math.abs(e.at.x - 4) > 20 ? e.at.x - 4 : along;
      if (s.look !== "old") {
        a.hour(h);
        a.look(e);
        a.draw();
        a.names().forEach((n, i) => {
          const t = tags.current[i];
          if (!t) return;
          t.style.display = s.view === "people" && n.on ? "" : "none";
          t.style.transform = `translate(-50%, -100%) translate(${n.x * a.w}px, ${n.y * a.h}px)`;
        });
      }
      if (s.look !== "new") {
        b!.hour(h);
        if (a instanceof kit.NewSide) b!.match(a);
        b!.tick(clock);
        b!.look(e);
        b!.draw();
      }
    };
    raf = requestAnimationFrame(frame);
    a.ready
      .then(() => {
        dirty = 6;
        setReady(true);
        (window as unknown as { studioReady: boolean }).studioReady = true;
      })
      .catch(() => setError(true));
    (window as unknown as { studio: unknown }).studio = { a, eye, live, kick };
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("studio", kick);
      a.dispose();
      b?.dispose();
    };
  }, [kit, block]);

  // Turn with one finger or the mouse, zoom with two or the wheel.
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const on = new Map<number, { x: number; y: number }>();
    const kick = () => el.dispatchEvent(new Event("studio"));
    const zoom = (k: number) => {
      const e = eye.current;
      if (!e) return;
      go.current = null;
      e.dist = Math.min(e.far, Math.max(e.near, e.dist * k));
      kick();
    };
    const down = (e: PointerEvent) => {
      if (!(e.target instanceof HTMLCanvasElement)) return;
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      on.set(e.pointerId, { x: e.clientX, y: e.clientY });
      go.current = null;
    };
    const move = (e: PointerEvent) => {
      const p = on.get(e.pointerId);
      const y = eye.current;
      if (!p || !y) return;
      const dx = e.clientX - p.x;
      const dy = e.clientY - p.y;
      if (on.size === 1) {
        if (e.shiftKey || e.buttons === 2) {
          const k = (y.dist / el.clientHeight) * 1.1;
          y.at.x -= Math.cos(y.az) * dx * k;
          y.at.z += Math.sin(y.az) * dx * k;
          y.at.y = Math.max(0, y.at.y + dy * k);
        } else {
          y.az -= dx * 0.006;
          y.el = Math.min(1.45, Math.max(-0.25, y.el + dy * 0.005));
        }
      } else {
        const gap = () => {
          const [q, r] = [...on.values()];
          return Math.hypot(q.x - r.x, q.y - r.y);
        };
        const was = gap();
        on.set(e.pointerId, { x: e.clientX, y: e.clientY });
        zoom(was / Math.max(gap(), 1));
        return;
      }
      on.set(e.pointerId, { x: e.clientX, y: e.clientY });
      kick();
    };
    const up = (e: PointerEvent) => on.delete(e.pointerId);
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      zoom(Math.exp(e.deltaY * (e.ctrlKey ? 0.01 : 0.0016)));
    };
    const menu = (e: Event) => e.preventDefault();
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("wheel", wheel, { passive: false });
    el.addEventListener("contextmenu", menu);
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("wheel", wheel);
      el.removeEventListener("contextmenu", menu);
    };
  }, [kit]);

  const see = (id: string) => {
    const v = (block ? kit?.BLOCK_VIEWS : kit?.VIEWS)?.find((x) => x.id === id);
    const e = eye.current;
    if (!v || !e) return;
    setView(id);
    e.near = v.near;
    // The short way round.
    const az = v.az * DEG + Math.round((e.az - v.az * DEG) / (Math.PI * 2)) * Math.PI * 2;
    go.current = { at: e.at.clone().fromArray(v.at), az, el: v.el * DEG, dist: v.dist };
  };
  const clock = `${String(Math.floor(hour)).padStart(2, "0")}:${String(Math.round((hour % 1) * 60) % 60).padStart(2, "0")}`;
  const btn = (on: boolean) => `btn btn-compact ${on ? "btn-primary" : "btn-secondary"}`;

  return (
    <div className="studio">
      <div className={`studio-stage is-${look}`} ref={host}>
        <div className="studio-half is-old" hidden={look === "new"}>
          <canvas ref={oldC} aria-label="Phase 28's models" />
          <span className="studio-tag">Phase 28</span>
          {view === "plane" && <span className="studio-none">There was no plane in phase 28.</span>}
        </div>
        <div className="studio-half is-new" hidden={look === "old"}>
          <canvas ref={newC} aria-label="The new models" />
          <span className="studio-tag">New</span>
          {["Phase 28", "Turned down", "New"].map((n, i) => (
            <span key={n} className="studio-name" style={{ display: "none" }} ref={(e) => void (tags.current[i] = e)}>
              {n}
            </span>
          ))}
        </div>
        {!ready && !error && <p className="studio-wait">Loading the models</p>}
        {error && <p className="studio-wait">The models didn't load. Refresh the page to try again.</p>}
      </div>
      <div className="studio-bar">
        <div className="studio-row" role="group" aria-label="What to look at">
          {((block ? kit?.BLOCK_VIEWS : kit?.VIEWS) ?? []).map((v) => (
            <button key={v.id} type="button" className={btn(view === v.id)} aria-pressed={view === v.id} onClick={() => see(v.id)}>
              {v.name}
            </button>
          ))}
        </div>
        <div className="studio-row">
          <button type="button" className={btn(hour === 11)} onClick={() => setHour(11)}>
            Day
          </button>
          <button type="button" className={btn(hour === 18.45)} onClick={() => setHour(18.45)}>
            Sunset
          </button>
          <button type="button" className={btn(hour === 22)} onClick={() => setHour(22)}>
            Night
          </button>
          <label className="studio-hour">
            <span>Time {clock}</span>
            <input type="range" min={0} max={23.98} step={0.02} value={hour} onChange={(e) => setHour(Number(e.target.value))} />
          </label>
          <button type="button" className={btn(play)} aria-pressed={play} onClick={() => setPlay(!play)}>
            {play ? "Moving" : "Still"}
          </button>
          {!block && (["both", "new", "old"] as const).map((l) => (
            <button key={l} type="button" className={btn(look === l)} aria-pressed={look === l} onClick={() => setLook(l)}>
              {l === "both" ? "Side by side" : l === "new" ? "New only" : "Phase 28 only"}
            </button>
          ))}
        </div>
        <p className="studio-help">Drag to turn. Scroll or pinch to zoom. Hold Shift and drag to move sideways.</p>
      </div>
    </div>
  );
}
