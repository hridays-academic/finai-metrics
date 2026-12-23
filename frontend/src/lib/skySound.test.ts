import { describe, expect, it } from "vitest";
import { SOUND_SETS } from "./skySound";

const SHORT = ["tap", "send", "no", "0", "25", "50", "85", "100", "brick1", "brick2", "brick3", "land1", "land2", "land3", "coin", "engine"];

const files = Object.keys(import.meta.glob("../../public/sounds/*/*")).map((f) => f.split("/sounds/")[1]).sort();

describe("Skyline's sounds", () => {
  it("every set is complete, and nothing else is shipped", () => {
    const want = SOUND_SETS.flatMap(({ id }) => [...SHORT.map((n) => `${id}/${n}.wav`), `${id}/wind.mp3`, `${id}/prop.mp3`]);
    expect(files).toEqual(want.sort());
  });
});
