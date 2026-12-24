// Phase 36: a place is what the game's scenery is made of on a given day. It
// says what the ground is, how the town is laid out (its own version of
// plan.ts's Plan), what stands far off, how the sky and the light look, and
// which of its own models it brings (public/models/places/<id>*.glb, made by
// models/<id>.py). Your plot, the nine buildings, the coins, the plane and the
// camera are the same everywhere. The green village is the world as it was.
import type { BufferGeometry } from "three";
import type { Kit } from "../kit";
import type { Lay } from "../ground";
import type { Plan, TownPlan, TownSize } from "../plan";

export type RGB = [number, number, number];
export interface Place {
  id: string;
  /** Its own models, in three sizes, fetched instead of the village's buildings: "/models/places/harbour". */
  base: string;
  ground?: Partial<Lay>;
  plan: typeof Plan;
  /** Its water: the bed, the sheet of water and how high it lies. */
  water?: (p: TownPlan, o: TownSize) => { banks: BufferGeometry; water: BufferGeometry; level: number };
  /** The water's own colour and how far its waves tilt it; or it is frozen. */
  wet?: { body: RGB; calm: number; ice?: boolean };
  /** Open sea to the horizon: it mirrors the sky. */
  open?: boolean;
  /** Land that rises: hills, dunes, slopes. */
  land?: (p: TownPlan, o: TownSize) => BufferGeometry | null;
  /** Far off: built once. */
  far: (k: Kit) => void;
  /** The sky's three colours (overhead, middle, horizon) by day, and at sunset and sunrise where they differ. */
  sky?: { day?: number[]; dusk?: number[]; dawn?: number[]; night?: number[]; clouds?: number; /** The light the ground throws up. */ ground?: number; /** How much nearer (above 1) or further the haze begins. */ haze?: number; };
  /** What lies on whatever faces up (snow), and what gathers at the foot of walls (sand). */
  top?: { colour: number; much: number };
  foot?: { colour: number; much: number; high: number };
  /** What falls or drifts through the air. */
  air?: { kind: "snow" | "dust" | "petal"; many: number; colour: number };
  /** Which of its own models move by themselves (plan.ts, Mover). */
  movers?: string[];
  /** Who walks about: three of its own (<base>-folk*.glb, models/place_folk.py) and those of the town's who fit in. */
  folk?: { own: string[]; town: string[] };
  /** What the Earth looks like where you live, from the top of a 100. */
  globe?: { land: number; sea?: boolean };
}

const ALL: Record<string, () => Promise<{ place: Place }>> = {
  harbour: () => import("./harbour"),
  snow: () => import("./snow"),
  desert: () => import("./desert"),
  bazaar: () => import("./bazaar"),
};
/** Every place with scenery of its own. */
export const PLACES = Object.keys(ALL);
/** A place by its name; none is the green village, and so is one that can't be fetched. */
export async function loadPlace(id?: string): Promise<Place | null> {
  const get = id ? ALL[id] : undefined;
  return get ? get().then((m) => m.place, () => null) : null;
}
