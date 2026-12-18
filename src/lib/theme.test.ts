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
// `fallback`: the first :root block, light values only. `scheme`: its light-dark() overrides.
const fallback = vars(/:root\s*\{([^}]*)\}/);
const scheme = vars(/@supports[^{]*\{\s*:root\s*\{([^}]*)\}/);
const root = { ...fallback, ...scheme };
// Resolve `light-dark(a, b)` tokens to one side; plain tokens are the same in both schemes.
const pick = (side: 1 | 2) =>
  Object.fromEntries(
    Object.entries(root).map(([k, v]) => [k, v.match(/^light-dark\((.+),\s*(.+)\)$/)?.[side] ?? v]),
  );
const light = pick(1);
const dark = pick(2);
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

test("every scheme token has its dark value, and data-theme forces the scheme (Req 22.3)", () => {
  for (const [k, v] of Object.entries(DARK)) expect(dark[k], k).toBe(v);
  expect(css).toMatch(/:root\s*\{[^}]*color-scheme:\s*light dark;/);
  expect(css).toMatch(/:root\[data-theme="light"\]\s*\{\s*color-scheme:\s*light;\s*\}/);
  expect(css).toMatch(/:root\[data-theme="dark"\]\s*\{\s*color-scheme:\s*dark;\s*\}/);
});

describe.each([
  ["light", light],
  ["dark", dark],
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

test("browsers without light-dark() get exactly the light values (fallback block)", () => {
  for (const [k, v] of Object.entries(scheme)) expect(fallback[k], k).toBe(light[k]);
  expect(Object.keys(scheme).length).toBeGreaterThan(0);
});

// `--name` → its color in that scheme.
const color = (s: Record<string, string>, token: string) =>
  s[s[token].match(/^var\((--[\w-]+)\)$/)?.[1] ?? token];

test("focus ring ≥ 3:1 on every surface it sits on (Req 17.11)", () => {
  expect(light["--focus-ring-color"]).toBe("var(--ink)");
  expect(dark["--focus-ring-color"]).toBe("var(--foam)");
  expect(ratio(color(light, "--focus-ring-color"), light["--card"])).toBeGreaterThanOrEqual(3);
  expect(ratio(color(dark, "--focus-ring-color"), dark["--card"])).toBeGreaterThanOrEqual(3);
  // The panel header sets --ink on --grass; the Minimap sets --foam on --deep water.
  expect(ratio(light["--ink"], light["--grass"])).toBeGreaterThanOrEqual(3);
  expect(ratio(light["--foam"], light["--deep"])).toBeGreaterThanOrEqual(3);
});

test.each(sources)(
  "%s: no black/white backgrounds, linear timing, or uppercase (Req 22.11–22.13)",
  (_, text) => {
    expect(text).not.toMatch(/background(-color)?\s*:\s*(#(0{3}|0{6}|f{3}|f{6})\b|black|white)/i);
    expect(text).not.toMatch(/\blinear\b(?!-gradient)/i);
    expect(text).not.toMatch(/uppercase/i);
  },
);
