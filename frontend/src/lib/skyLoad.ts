// How far the 3D world has really come (phase 41). The loading scene's building
// is as tall as this says: every part tells it what has arrived, and it never
// goes back down.
export type Part = "code" | "day" | "models" | "programs" | "pictures";
const SHARE: Record<Part, number> = { code: 0.1, day: 0.06, models: 0.44, programs: 0.26, pictures: 0.14 };

export interface Load {
  /** 0 to 1. */
  k: number;
  /** The world (or its picture) is here, behind the loading scene. */
  done: boolean;
  /** A real world came, so the loading scene may end with its little show. */
  show: boolean;
  /** The loading scene has begun to open: the page's own things may come. */
  open: boolean;
  /** Today's place, as it reads after "Building today's place: ". */
  place: string | null;
}

const parts: Record<Part, number> = { code: 0, day: 0, models: 0, programs: 0, pictures: 0 };
const asked: Partial<Record<Part, [came: number, of: number]>> = {};
const listeners = new Set<() => void>();
let state: Load = { k: 0, done: false, show: false, open: false, place: null };

function set(next: Load) {
  if ((Object.keys(next) as (keyof Load)[]).every((k) => next[k] === state[k])) return;
  state = next;
  for (const l of listeners) l();
}

export const skyLoad = {
  get: () => state,
  subscribe(l: () => void) {
    listeners.add(l);
    return () => void listeners.delete(l);
  },
  /** A part has come this far (0 to 1). */
  say(part: Part, k: number) {
    parts[part] = Math.max(parts[part], Math.min(1, k));
    const sum = (Object.keys(SHARE) as Part[]).reduce((a, p) => a + SHARE[p] * parts[p], 0);
    set({ ...state, k: Math.max(state.k, sum) });
  },
  /** One of several things a part waits for. */
  wait<T>(part: Part, p: Promise<T>): Promise<T> {
    const of = (asked[part] ??= [0, 0]);
    of[1]++;
    const came = () => {
      of[0]++;
      skyLoad.say(part, of[0] / of[1]);
    };
    p.then(came, came);
    return p;
  },
  done(show = false) {
    set({ ...state, k: 1, done: true, show });
  },
  open() {
    if (state.done) set({ ...state, open: true });
  },
  where(place: string | null) {
    set({ ...state, place });
  },
  /** Another world is on its way: from the shed again. */
  again() {
    for (const p of Object.keys(parts) as Part[]) {
      parts[p] = 0;
      delete asked[p];
    }
    set({ ...state, k: 0, done: false, show: false, open: false });
  },
};
