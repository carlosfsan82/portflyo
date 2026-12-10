import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, test } from "vite-plus/test";
import { PALETTE } from "./theme";

const css = readFileSync(new URL("../app.css", import.meta.url), "utf8");
const uiDir = new URL("./ui/", import.meta.url);
const sources: [string, string][] = [
  ["src/app.css", css],
  ...readdirSync(uiDir)
    .filter((f) => f.endsWith(".svelte"))
    .map((f): [string, string] => [`src/lib/ui/${f}`, readFileSync(new URL(f, uiDir), "utf8")]),
];

const vars = (block: RegExp) => {
  const body = css.match(block)?.[1] ?? "";
  return Object.fromEntries(
    [...body.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]),
  );
};
const light = vars(/:root\s*\{([^}]*)\}/);
const darkMedia = vars(
  /@media \(prefers-color-scheme: dark\)\s*\{\s*:root:not\(\[data-theme="light"\]\)\s*\{([^}]*)\}/,
);
const darkAttr = vars(/:root\[data-theme="dark"\]\s*\{([^}]*)\}/);
const DARK = {
  "--card": "#2c3448",
  "--card-ink": "#eef4f3",
  "--card-muted": "#b3bdcc",
  "--chip": "#39425a",
  "--seg-off": "#46506a",
};

// WCAG 2 relative luminance and contrast ratio.
const lum = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [16, 8, 0].map((s) => {
    const v = ((n >> s) & 255) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: string, b: string) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

test("every app.css palette token equals its theme.ts number (Req 22.4)", () => {
  for (const [name, n] of Object.entries(PALETTE)) {
    expect(light[`--${name}`], `--${name}`).toBe(`#${n.toString(16).padStart(6, "0")}`);
  }
});

test("both dark blocks define every scheme token with its dark value (Req 22.3)", () => {
  expect(darkMedia).toEqual(DARK);
  expect(darkAttr).toEqual(DARK);
});

describe.each([
  ["light", light],
  ["dark", { ...light, ...darkMedia }],
])("%s scheme contrast (Req 12.16, 17.8)", (_, s) => {
  const AA = 4.5;
  test.each([
    ["--card-ink", "--card"],
    ["--card-muted", "--card"],
    ["--card-ink", "--chip"],
    ["--ink", "--grass"],
    ["--ink", "--sand"],
    ["--ink", "--foam"],
  ])("%s on %s ≥ 4.5:1", (fg, bg) => {
    expect(ratio(s[fg], s[bg])).toBeGreaterThanOrEqual(AA);
  });
  test("white on --ink ≥ 4.5:1", () => {
    expect(ratio("#ffffff", s["--ink"])).toBeGreaterThanOrEqual(AA);
  });
  test("--card is not pure black or white (Req 22.12)", () => {
    expect(["#000000", "#ffffff"]).not.toContain(s["--card"]);
  });
});

// Dark-scheme ring contrast is an accepted exception (Decision 17), so only light is asserted.
test("light focus ring --ink against --card ≥ 3:1 (Req 17.11)", () => {
  expect(light["--focus-ring-color"]).toBe("var(--ink)");
  expect(ratio(light["--ink"], light["--card"])).toBeGreaterThanOrEqual(3);
});

test.each(sources)(
  "%s: no black/white backgrounds, linear timing, or uppercase (Req 22.11–22.13)",
  (_, text) => {
    expect(text).not.toMatch(/background(-color)?\s*:\s*(#(0{3}|0{6}|f{3}|f{6})\b|black|white)/i);
    expect(text).not.toMatch(/\blinear\b(?!-gradient)/i);
    expect(text).not.toMatch(/uppercase/i);
  },
);
