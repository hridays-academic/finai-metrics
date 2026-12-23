// Phase 30: a few birds that keep the plane company on a short hop.
import { Group, type Object3D, type Quaternion, Vector3 } from "three";
import { piece } from "./kit";

const BIRDS = 5;

export class Birds {
  readonly root = new Group();
  private birds: { root: Object3D; wings: Object3D[]; k: number }[] = [];
  private v = new Vector3();
  constructor() {
    for (let i = 0; i < BIRDS; i++) {
      const body = piece((k) => {
        k.m.use({ c: 0xf6f3ea, r: 0.7 }).ball(0, 0, 0, 0.62, 0.22, 0.2, 14, 9).ball(0.58, 0.1, 0, 0.19, 0.17, 0.16, 12, 8);
        k.m.use({ c: 0xf0a030, r: 0.5 }).ball(0.8, 0.07, 0, 0.12, 0.05, 0.05, 8, 6);
        k.m.use({ c: 0x4a5568, r: 0.7 }).ball(-0.62, 0.03, 0, 0.3, 0.06, 0.13, 10, 6);
      });
      const wings = [-1, 1].map((q) => {
        const w = piece((k) => {
          k.m.use({ c: 0xf6f3ea, r: 0.7 }).ball(0.02, 0, q * 0.52, 0.26, 0.05, 0.5, 12, 7);
          k.m.use({ c: 0x4a5568, r: 0.7 }).ball(-0.1, 0, q * 1.12, 0.17, 0.035, 0.34, 10, 6);
        });
        w.position.set(0.05, 0.1, q * 0.08);
        body.add(w);
        return w;
      });
      this.root.add(body);
      this.birds.push({ root: body, wings, k: i });
    }
    this.root.visible = false;
  }

  /** Beside a flying plane; `near` is 0 far off and 1 when they have joined it. */
  tick(t: number, at: Vector3, turn: Quaternion, near: number) {
    this.root.visible = near > 0;
    for (const b of this.birds) {
      const k = b.k;
      const side = k % 2 ? 1 : -1;
      const row = Math.ceil((k + 1) / 2);
      const off = 1 - near;
      this.v.set(3.6 - row * 1.9 + Math.sin(t * 0.9 + k) * 0.5, 0.7 + Math.sin(t * 1.3 + k * 2) * 0.45 + off * off * 12, side * (4.6 + row * 1.5) + side * off * 20);
      b.root.position.copy(this.v.applyQuaternion(turn).add(at));
      b.root.quaternion.copy(turn);
      // A few beats, then a glide.
      const beat = (t * 0.5 + k * 0.23) % 1;
      const flap = beat < 0.7 ? Math.sin(t * 17 + k * 2) * 0.62 : 0.16;
      b.wings[0].rotation.x = -flap;
      b.wings[1].rotation.x = flap;
      b.root.position.y -= Math.sin(t * 17 + k * 2) * 0.05;
    }
  }
}
