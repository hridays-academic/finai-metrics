// Phase 31: one hour's light, given to everything at once: the sun or moon,
// the sky, the haze, the mist, the lamps. The studio and the game share it.
import { Color, type Vector3 } from "three";
import { clockHour, skyAt } from "../../lib/skyClock";
import type { Daylight } from "../../lib/daylight";
import type { HourLight } from "./hours";
import { LUX } from "./lux";
import { LIGHT } from "./materials";
import type { Post } from "./post";
import { REAL } from "./real";
import type { Sky } from "./sky";

const WHITE = new Color(1, 1, 1);

/** Where haze starts and where it is thickest: far off, so that even the last houses keep their edges. */
export const HAZE = [300, 1350];
/** After the sky's own colours are set (sky.set). `reach`: where haze starts and where it ends. */
export function wearHour(h: HourLight, sky: Sky, post: Post | null, reach: [number, number] = [HAZE[0], HAZE[1]]) {
  const night = h.daylight.p;
  sky.key.color.copy(h.colour);
  sky.key.intensity = Math.PI;
  LIGHT.uExp.value = h.exposure;
  LUX.uSunCol.value.copy(h.colour);
  LUX.uSkyK.value = h.sky;
  REAL.uLampOn.value = h.lamps;
  REAL.uHaze.value.copy(LIGHT.uHor.value).lerp(LIGHT.uMid.value, 0.12 + 0.4 * (1 - night)).multiplyScalar(1 - 0.12 * (1 - night));
  LUX.uHazeSun.value.copy(REAL.uHaze.value).lerp(h.colour, 0.22);
  // (Phase 46: far things are a little cooler and lighter, never pale: their edges stay clear against the sky.)
  LUX.uHazeAt.value.set(reach[0], reach[1], 0.46 - 0.04 * night, h.mist);
  LUX.uRim.value.copy(LIGHT.uMid.value).lerp(WHITE, 0.25).multiplyScalar(0.42 - 0.2 * night);
  REAL.uShadeTint.value.setRGB(1.14, 1.0, 0.86).lerp(WHITE, night);
  REAL.uBounce.value.copy(h.bounce);
  post?.beam.copy(h.colour).multiplyScalar(h.beams);
}

export const sameWay = (a: Vector3, b: Vector3) => a.distanceToSquared(b) < 1e-8;

const DAY = 10.6;
/** The hour whose sky is this dark, in the evening or the morning. */
function hourOf(p: number, evening: boolean): number {
  let [a, b] = evening ? [15, 21.5] : [4, 9.5];
  for (let i = 0; i < 24; i++) {
    const m = (a + b) / 2;
    if (skyAt(m).p < p === evening) a = m;
    else b = m;
  }
  return (a + b) / 2;
}
const smooth = (t: number) => {
  const k = Math.min(1, Math.max(0, t));
  return k * k * (3 - 2 * k);
};

/**
 * What time it is in the world. In Auto it is the time on the wall; when the
 * page is switched between day and night the hours run by, one way.
 */
export function worldHour(d: Daylight): number {
  const auto = document.documentElement.getAttribute("data-sky") === "auto";
  if (auto && !d.moving) return clockHour();
  const NIGHT = 22;
  if (d.path === "toNight") {
    const h = hourOf(Math.min(0.999, Math.max(0.001, d.p)), true);
    return d.p < 0.12 ? DAY + (h - DAY) * smooth(d.p / 0.12) : d.p > 0.9 ? h + (NIGHT - h) * smooth((d.p - 0.9) / 0.1) : h;
  }
  const h = hourOf(Math.min(0.999, Math.max(0.001, d.p)), false) + 24;
  return (d.p > 0.9 ? h + (NIGHT - h) * smooth((d.p - 0.9) / 0.1) : d.p < 0.12 ? h + (DAY + 24 - h) * smooth(1 - d.p / 0.12) : h) % 24;
}
