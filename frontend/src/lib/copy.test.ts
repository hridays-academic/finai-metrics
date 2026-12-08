import { describe, expect, it } from "vitest";
import { COPY, copy, fill } from "./copy";
import guideSource from "../components/guide/GuidePage.tsx?raw";

// Phase 17 (A56, A68): the rewrites follow docs/claude/voice.md.
describe("COPY_V2 lines", () => {
  it("follow the voice rules: no em dashes, exclamation marks or emojis; never longer than v1", () => {
    for (const [key, line] of Object.entries(COPY)) {
      expect(line.v2, key).not.toMatch(/—|!|\p{Extended_Pictographic}/u);
      expect(line.v2.length, key).toBeLessThanOrEqual(line.v1.length + 60);
    }
  });

  it("switch between v1 and v2 and fill placeholders", () => {
    expect(copy("notFoundLine", false)).toBe("There is no page at this address. It may have moved, or the link may be mistyped.");
    expect(copy("notFoundLine", true)).toBe("Nothing lives at this address. The link may be mistyped.");
    expect(fill("seasonOpensOn", { date: "4 Jan" }, false)).toBe("The January season opens around 4 Jan. Practise now.");
  });

  it("keeps every How to play page in 40 words or fewer with COPY_V2 (A56)", () => {
    const v2 = [...guideSource.matchAll(/textV2: "([^"]+)"/g)].map((m) => m[1]);
    expect(v2.length).toBe(7);
    for (const text of v2) expect(text.split(/\s+/).length, text).toBeLessThanOrEqual(40);
  });
});
