// Phase 30: where the sun and moon really are at each hour, and the light they
// give. They cross the sky in front of the building (which faces south), so
// shadows turn slowly all day and never jump.
import { Color, Vector3 } from "three";
import { skyAt } from "../../lib/skyClock";
import type { Daylight } from "../../lib/daylight";

const C = (h: number) => new Color(h);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const smooth = (a: number, b: number, t: number) => {
  const k = clamp01((t - a) / (b - a));
  return k * k * (3 - 2 * k);
};

export interface HourLight {
  daylight: Daylight;
  sun: Vector3;
  moon: Vector3;
  key: Vector3; // where the light comes from now
  colour: Color; // of the sun or moon, with its strength
  sky: number; // how strongly the sky lights things
  exposure: number;
  lamps: number; // 0 off, 1 fully lit
  bounce: Color;
  mist: number; // thin mist lying low, most in the morning
  beams: number; // beams of a low sun: only at dawn and dusk
  beamsLamp: number; // how clearly a lamp's light shows in the air
}

/** Rises on the right, stands high in the south, sets on the left. */
function path(t: number, high: number): Vector3 {
  const a = Math.PI * t;
  return new Vector3(Math.cos(a) * 0.95, Math.sin(a) * high, 0.42 + 0.3 * Math.sin(a)).normalize();
}

export function lightAt(hour: number): HourLight {
  const h = ((hour % 24) + 24) % 24;
  const { p, path: way } = skyAt(h);
  const sunT = (h - 5.9) / 13.2;
  const sun = path(sunT, 0.98);
  const moon = path(((h - 18.2 + 24) % 24) / 12.4, 0.8);
  const up = sun.y;
  const sunK = smooth(-0.02, 0.2, up);
  const low = 1 - smooth(0.02, 0.5, up);
  const moonK = smooth(0.0, 0.25, moon.y) * smooth(0.75, 1, p);
  const colour = sunK > 0 ? C(0xffe6bf).lerp(C(0xff9a52), low ** 1.5).multiplyScalar(3.7 * sunK * (1 - 0.3 * low)) : C(0xa9c4ff).multiplyScalar(1.05 * moonK);
  // A low sun shows in the air; at noon and in the dead of night it doesn't.
  const near = smooth(-0.01, 0.07, up) * (1 - smooth(0.2, 0.42, up));
  return {
    daylight: { p, target: p, path: way, moving: false },
    sun,
    moon,
    key: (sunK > 0 ? sun : moon).clone().setY(Math.max((sunK > 0 ? sun : moon).y, 0.07)).normalize(),
    colour,
    sky: 0.95 + 0.85 * p,
    exposure: 1 + 0.25 * smooth(0.3, 1, p),
    lamps: smooth(0.22, 0.6, p),
    bounce: colour.clone().multiply(C(0xc9b48c)).multiplyScalar(0.035 * clamp01(up * 2)),
    mist: 0.012 + 0.15 * smooth(4.6, 6.2, h) * (1 - smooth(7.4, 10, h)) + 0.05 * smooth(17.5, 19, h) * (1 - smooth(20, 22.5, h)),
    beams: 0.17 * near,
    beamsLamp: 1 - smooth(20, 23, h) + smooth(3.5, 5, h) * (1 - smooth(6, 7, h)),
  };
}
