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
import type { Plot } from "../tiny";
import type { Wet } from "../water";

/** The colours of what stands on the horizon. */
export interface Crags {
  /** Rock in shade and rock in the light. */
  rock: [number, number];
  /** What lies on it where it isn't too steep, and what that is in patches. */
  cover: [number, number];
  /** How much steeper it lies than snow does. */
  holds?: number;
  snow?: boolean;
  /** Green below, snow from about this height on. */
  line?: number;
  /** How plainly the beds of rock differ, 0 to 1. */
  beds?: number;
  /** The trees: pointed or round, and their colour. */
  trees?: { round?: boolean; colours: number[] };
}

export interface Place {
  id: string;
  /** Its own models, in three sizes, fetched instead of the village's buildings: "/models/places/harbour". */
  base: string;
  ground?: Partial<Lay>;
  plan: typeof Plan;
  /** Its water: the bed, the sheet of water and how high it lies. */
  water?: (p: TownPlan, o: TownSize) => { banks: BufferGeometry; water: BufferGeometry; level: number; /** Open sea beyond the first depth (z), sheltered this side of the second. */ shelter?: [number, number] };
  /** What its water is like (water.ts): the same water everywhere, with this place's settings. */
  wet?: Wet;
  /** What stands in the water (it laps against them), and what floats on it: how long and wide at the water, and how fast (0 to 1). */
  stands?: string[];
  floats?: Record<string, [number, number, number]>;
  /** Where its own things carry a lamp the water should mirror at night, and how large it looks: x, y, z, size. */
  lights?: Record<string, [number, number, number, number]>;
  /** Which of its own things light the ground and the walls round them at night. */
  glows?: string[];
  /** Where its own things smoke or steam: chimneys, pans. x, y, z, how large. */
  smoke?: Record<string, [number, number, number, number][]>;
  /** Land that rises: hills, dunes, slopes. */
  land?: (p: TownPlan, o: TownSize) => BufferGeometry | null | Generator<void, BufferGeometry>;
  /** What stands on its horizon (<base>-far*.glb and .json: models/peaks.py, range.ts), and its colours. */
  range?: Crags;
  /** The same colours for rock of its own (ground tone with SOFT.alp), where nothing stands on the horizon. */
  rock?: Crags;
  /** Far off: built once. */
  far: (k: Kit) => void;
  /** Its land holds something as tall as a house, from this height on (a dome over the town): when the town grows, that comes down and goes up again instead of being cut open. */
  tall?: number;
  /** It hangs in the air: nothing is under its ground. */
  hangs?: boolean;
  /** How much of the haze it gets, 0 to 1: it then keeps some of its own colour, in bluer air. Nothing said: all of it. */
  farHaze?: number;
  /** The sky's three colours (overhead, middle, horizon) by day, and at sunset and sunrise where they differ. */
  sky?: { day?: number[]; dusk?: number[]; dawn?: number[]; night?: number[]; clouds?: number; /** Clouds this much higher (0 to 0.5), where something tall stands on the horizon. */ lift?: number; /** Clouds this many times further off and larger: behind whatever stands on the horizon. */ past?: number; /** The light the ground throws up. */ ground?: number; /** No air: stars by day as well, and the Earth where the moon would be. */ airless?: boolean; /** Under the sea: no moon or stars, light in shafts. */ under?: boolean; /** In a cave: glow-worms for stars at any hour, no moon, light through a hole far up. */ cave?: boolean; /** Northern lights at night. */ aurora?: boolean; /** How much nearer (above 1) or further the haze begins. */ haze?: number; /** Sky below as well as above: you look down into the blue. */ below?: boolean; };
  /** What lies on whatever faces up (snow), and what gathers at the foot of walls (sand). */
  top?: { colour: number; much: number };
  /** Old walls: what shows where the plaster has gone (as light, 0 to 1), and how much of it stays (0.6 a good deal gone, 0.75 hardly any). */
  walls?: { under: [number, number, number]; keep: number };
  foot?: { colour: number; much: number; high: number };
  /** What falls or drifts through the air. */
  air?: { kind: "snow" | "dust" | "petal"; many: number; colour: number };
  /** Water that falls off its edges (falls.ts). */
  falls?: (p: TownPlan, o: TownSize) => BufferGeometry;
  /** Which of its own models move by themselves (plan.ts, Mover). */
  movers?: string[];
  /** Which of its own things stir in the wind: cloth, palms. */
  stirs?: string[];
  /** Who walks about: three of its own (<base>-folk*.glb, models/place_folk.py) and those of the town's who fit in. */
  folk?: { own: string[]; town: string[] };
  /** Its little block of land on Home (tiny.ts). */
  plot?: Plot;
  /** What the Earth looks like where you live, from the top of a 100 (bare: it is the Moon you look down on). */
  globe?: { land: number; sea?: boolean; bare?: boolean };
}

const ALL: Record<string, () => Promise<{ place: Place }>> = {
  harbour: () => import("./harbour"),
  snow: () => import("./snow"),
  desert: () => import("./desert"),
  moon: () => import("./moon"),
  blossom: () => import("./blossom"),
  canals: () => import("./canals"),
  canyon: () => import("./canyon"),
  skies: () => import("./skies"),
  jungle: () => import("./jungle"),
  rice: () => import("./rice"),
  cliffs: () => import("./cliffs"),
  savannah: () => import("./savannah"),
  autumn: () => import("./autumn"),
  backwaters: () => import("./backwaters"),
};
/** Every place with scenery of its own. */
export const PLACES = Object.keys(ALL);
/** A place by its name; none is the green village, and so is one that can't be fetched. */
export async function loadPlace(id?: string): Promise<Place | null> {
  const get = id ? ALL[id] : undefined;
  return get ? get().then((m) => m.place, () => null) : null;
}
