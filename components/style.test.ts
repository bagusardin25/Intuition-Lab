import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync("app/globals.css", "utf8");

function token(name: string): string {
  const hex = css.match(new RegExp(`--color-${name}: (#[0-9a-f]{6});`))?.[1];
  if (!hex) throw new Error(`no --color-${name} in globals.css`);
  return hex;
}

/** Contrast ratio as defined by WCAG 2. */
function contrast(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r, g, bl] = [1, 3, 5]
      .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [lo, hi] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (hi + 0.05) / (lo + 0.05);
}

/** Every text colour, on each background it is used on. */
const TEXT_ON: Record<string, string[]> = {
  paper: ["ink", "ink-2", "ink-3", "you-text"],
  surface: ["ink", "ink-2", "ink-3", "you-text"],
  "surface-2": ["ink", "ink-2", "ink-3", "you-text", "ok"],
  "you-wash": ["ink", "ink-2", "ink-3", "you-text"],
  you: ["ink"],
  ink: ["paper", "flash"],
  err: ["paper"],
  stage: ["flash", "stage-text", "you", "force"],
};

describe("colours", () => {
  const pairs = Object.entries(TEXT_ON).flatMap(([background, texts]) => texts.map((text) => [text, background]));
  it.each(pairs)("%s on %s is at least 4.5:1", (text, background) => {
    expect(contrast(token(text), token(background))).toBeGreaterThanOrEqual(4.5);
  });
});

describe("shapes", () => {
  const lines = ["app", "components"].flatMap((dir) =>
    readdirSync(dir, { recursive: true, encoding: "utf8" })
      .filter((file) => /\.(tsx|css)$/.test(file) && !file.includes(".test."))
      .flatMap((file) => readFileSync(`${dir}/${file}`, "utf8").split("\n").map((line, i) => ({ at: `${dir}/${file}:${i + 1}`, line }))),
  );
  const where = (bad: (line: string) => boolean) => lines.filter((l) => bad(l.line)).map((l) => l.at);

  it("takes every corner radius from a token", () => {
    expect(where((l) => /rounded(-\w+)?-\[\d/.test(l))).toEqual([]);
  });

  it("writes headings in sentence case", () => {
    expect(where((l) => l.includes("font-display") && l.includes("uppercase"))).toEqual([]);
  });
});
