// Phase 27: everything around your building. The ground, paths, trees and
// hills for now; Part B fills it with streets.
import { Group, Vector3 } from "three";
import { Kit, S, type Tap } from "./kit";
import { farLand } from "./sky";
import { bush, tree, type TreeKind, type Walker } from "./props";

export interface TownTree {
  x: number;
  z: number;
  s: number;
}

export class Town {
  readonly root = new Group();
  taps: Tap[] = [];
  trees: TownTree[] = [];
  lamps: Vector3[] = [];
  walkers: Walker[] = [];

  /** Lay everything out around a building's footprint. Always the same for the same building. */
  static build(type: number, foot: [number, number, number, number], door: Vector3): Town {
    const t = new Town();
    const k = new Kit(500 + type);
    k.m.use(S.grass).ground(-900, -900, 900, 500, 0);
    farLand(k);
    const [x0, z0, x1, z1] = foot;
    k.m.use(S.gravel).ground(door.x - 1.5, door.z, door.x + 1.5, z1 + 60, 0.03);
    const kinds: TreeKind[] = ["round", "birch", "pine", "blossom", "tall"];
    const put = (x: number, z: number, s: number) => {
      if (x > x0 - 9 && x < x1 + 9 && z > z0 - 5) return;
      tree(k, x, z, s, kinds[t.trees.length % 5], z < z0 - 30);
      t.trees.push({ x, z, s });
    };
    const w = x1 - x0;
    for (let i = 0; i < 26; i++) put((i % 2 ? 1 : -1) * (w * 0.5 + 6 + k.rnd() * 60), z0 - 6 - k.rnd() * 70, 0.9 + k.rnd() * 0.7);
    for (let i = 0; i < 12; i++) bush(k, (i % 2 ? 1 : -1) * (w * 0.5 + 9 + k.rnd() * 14), z0 + k.rnd() * 14, 1);
    t.root.add(k.finish({ town: true }).group);
    return t;
  }
  /** The left side makes way for the street at the end. */
  side(_on: boolean) {}
  tick(_t: number) {}
}
