import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

// 6 Dec (Hriday): the liquid cursor is gone for good. The system cursor shows
// everywhere: no element that follows the pointer, no hidden cursor, no image
// cursor. Standard CSS cursors (pointer, crosshair, text, ...) are fine.

const SRC = __dirname;

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return /\.(tsx?|css)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

const RULES: [string, RegExp][] = [
  ["a custom cursor element or class", /[\w-]*(liquid|custom|fake|follow|blob|trail|magnetic)[-_ ]?cursor/i],
  ["a cursor component", /\b\w*Cursor\s*(\(|=|\bfrom\b)|<\w*Cursor\b/],
  ["a hidden system cursor", /cursor\s*:\s*none/i],
  ["an image cursor", /cursor\s*:\s*url\(/i],
];

describe("no custom cursor (6 Dec)", () => {
  it("no source file draws, hides or replaces the system cursor", () => {
    const found: string[] = [];
    for (const path of files(SRC)) {
      const text = readFileSync(path, "utf8");
      for (const [what, re] of RULES) if (re.test(text)) found.push(`${relative(SRC, path)}: ${what}`);
    }
    expect(found).toEqual([]);
  });

  it("no file is named after a cursor", () => {
    expect(files(SRC).filter((p) => /cursor/i.test(relative(SRC, p)))).toEqual([]);
  });
});
