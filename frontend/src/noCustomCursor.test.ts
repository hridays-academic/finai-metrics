import { describe, expect, it } from "vitest";

// 6 Dec (Hriday): the liquid cursor is gone for good. The system cursor shows
// everywhere: no element that follows the pointer, no hidden cursor, no image
// cursor. Standard CSS cursors (pointer, crosshair, text, ...) are fine.

const SOURCES = import.meta.glob(["./**/*.{ts,tsx,css}", "!./**/*.test.{ts,tsx}"], {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

const RULES: [string, RegExp][] = [
  ["a custom cursor element or class", /[\w-]*(liquid|custom|fake|follow|blob|trail|magnetic)[-_ ]?cursor/i],
  ["a cursor component", /\b\w*Cursor\s*(\(|=|\bfrom\b)|<\w*Cursor\b/],
  ["a hidden system cursor", /cursor\s*:\s*none/i],
  ["an image cursor", /cursor\s*:\s*url\(/i],
];

describe("no custom cursor (6 Dec)", () => {
  it("reads the whole source tree", () => {
    expect(Object.keys(SOURCES).length).toBeGreaterThan(100);
    expect(Object.keys(SOURCES)).toContain("./styles/app.css");
  });

  it("no source file draws, hides or replaces the system cursor", () => {
    const found: string[] = [];
    for (const [path, text] of Object.entries(SOURCES)) {
      for (const [what, re] of RULES) if (re.test(text)) found.push(`${path}: ${what}`);
    }
    expect(found).toEqual([]);
  });

  it("no file is named after a cursor", () => {
    expect(Object.keys(SOURCES).filter((p) => /cursor/i.test(p))).toEqual([]);
  });
});
