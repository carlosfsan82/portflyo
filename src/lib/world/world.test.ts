import { readFileSync } from "node:fs";
import { PNG } from "pngjs";
import { describe, expect, test } from "vite-plus/test";
import { OCEAN_DEEP } from "../theme";
import { ISLAND_FRAMES, MAX_TEXTURE_PX, SHOAL_RING_PX, T } from "./constants";
import { ellipses } from "./landing";
import { insideEllipse, shortestDelta } from "./math";
import { islandById, islands, landHalf, SPAWN, WORLD, type Island, type Vec } from "./world";

const readPng = (path: string) => PNG.sync.read(readFileSync(path));

const inApproach = (p: Vec, i: Island) => insideEllipse(p, i, ...ellipses(i).approach);
// ponytail: 360 boundary samples can miss a sub-pixel tangent touch; exact ellipse
// intersection is the upgrade if islands ever sit that close.
const overlaps = (a: Island, b: Island) => {
  if (inApproach(a, b) || inApproach(b, a)) return true;
  const [rx, ry] = ellipses(a).approach;
  for (let k = 0; k < 360; k++) {
    const t = (k * Math.PI) / 180;
    if (inApproach({ x: a.x + rx * Math.cos(t), y: a.y + ry * Math.sin(t) }, b)) return true;
  }
  return false;
};

describe("islands", () => {
  test("ids are unique", () => {
    const ids = islands.map((i) => i.id);
    const dupes = ids.filter((id, k) => ids.indexOf(id) !== k);
    expect(dupes, `duplicate ids: ${dupes.join(", ")}`).toEqual([]);
  });

  test.each(islands)("$id is valid", (i: (typeof islands)[number]) => {
    expect(i.name.trim(), `${i.id}: empty name`).not.toBe("");
    expect("route" in i !== "link" in i, `${i.id}: needs exactly one of route/link`).toBe(true);
    expect(i.x >= 0 && i.x < WORLD.w, `${i.id}: x outside WORLD`).toBe(true);
    expect(i.y >= 0 && i.y < WORLD.h, `${i.id}: y outside WORLD`).toBe(true);
    expect(Number.isInteger(i.w) && i.w > 0, `${i.id}: w not a positive integer`).toBe(true);
    expect(Number.isInteger(i.h) && i.h > 0, `${i.id}: h not a positive integer`).toBe(true);
    expect(i.w - 2 * SHOAL_RING_PX > 0, `${i.id}: land width not positive`).toBe(true);
    expect(i.h - 2 * SHOAL_RING_PX > 0, `${i.id}: land height not positive`).toBe(true);
  });

  test("no two Approach_Ellipses overlap (wrapped)", () => {
    const hits: string[] = [];
    islands.forEach((a, k) =>
      islands.slice(k + 1).forEach((b) => overlaps(a, b) && hits.push(`${a.id} × ${b.id}`)),
    );
    expect(hits, `overlapping approach ellipses: ${hits.join(", ")}`).toEqual([]);
  });

  test.each(islands)("$id ellipse radii follow Land_Half_Size", (i: Island) => {
    const h = landHalf(i);
    expect(ellipses(i), i.id).toEqual({
      approach: [h.x + T.APPROACH_MARGIN, h.y + T.APPROACH_MARGIN],
      landing: [h.x - T.LANDING_INSET, h.y - T.LANDING_INSET],
    });
  });

  test("SPAWN is outside every Approach_Ellipse", () => {
    const hits = islands.filter((i) => inApproach(SPAWN, i)).map((i) => i.id);
    expect(hits, `SPAWN inside approach ellipse of: ${hits.join(", ")}`).toEqual([]);
  });

  test("placement around SPAWN (Req 1.10)", () => {
    const [p, xp, sk, gh, li] = ["projects", "xp", "skills", "github", "linkedin"].map((id) =>
      islandById(id)!,
    );
    expect(p.x < SPAWN.x && p.y < SPAWN.y, "projects: not north-west of SPAWN").toBe(true);
    expect(xp.x > SPAWN.x && xp.y < SPAWN.y, "xp: not north-east of SPAWN").toBe(true);
    expect(li.x < SPAWN.x && li.y > SPAWN.y, "linkedin: not south-west of SPAWN").toBe(true);
    expect(gh.x > SPAWN.x && gh.y > SPAWN.y, "github: not south-east of SPAWN").toBe(true);
    expect(sk.x > li.x && sk.x < gh.x, "skills: x not between linkedin and github").toBe(true);
    expect(sk.y > li.y && sk.y > gh.y, "skills: not south of linkedin and github").toBe(true);
    expect(shortestDelta(SPAWN.x, p.x, WORLD.w), "projects: Δx from SPAWN").toBeLessThan(0);
    expect(shortestDelta(SPAWN.y, p.y, WORLD.h), "projects: Δy from SPAWN").toBeLessThan(0);
    expect(shortestDelta(SPAWN.y, sk.y, WORLD.h), "skills: Δy from SPAWN").toBeGreaterThan(0);
  });
});

test("plane.png is 32×32", () => {
  const p = readPng("static/plane.png");
  expect([p.width, p.height]).toEqual([32, 32]);
});

// ---------- island assets (Req 2.1, 2.9, 26.2–26.4) ----------
const REQ_2_1: Record<string, number[]> = {
  projects: [1120, 400],
  skills: [928, 400],
  xp: [576, 576],
  github: [576, 576],
  linkedin: [576, 576],
};

// Outer 1 px border of the w × h box at (x0, y0): pixels that are neither --deep at alpha 255 nor alpha 0.
const badBorder = (p: PNG, x0 = 0, y0 = 0, w = p.width, h = p.height) => {
  const bad: string[] = [];
  const check = (x: number, y: number) => {
    const o = ((y0 + y) * p.width + x0 + x) * 4;
    const [r, g, b, a] = p.data.subarray(o, o + 4);
    if (a !== 0 && (a !== 255 || (r << 16) + (g << 8) + b !== OCEAN_DEEP)) bad.push(`(${x},${y})`);
  };
  for (let x = 0; x < w; x++) {
    check(x, 0);
    check(x, h - 1);
  }
  for (let y = 1; y < h - 1; y++) {
    check(0, y);
    check(w - 1, y);
  }
  return bad;
};

// Req 26.3: columns × rows = ISLAND_FRAMES, both sides ≤ MAX_TEXTURE_PX, smallest longer side.
const grid = (w: number, h: number) =>
  Array.from({ length: ISLAND_FRAMES }, (_, k) => [k + 1, ISLAND_FRAMES / (k + 1)])
    .filter(([c, r]) => Number.isInteger(r) && c * w <= MAX_TEXTURE_PX && r * h <= MAX_TEXTURE_PX)
    .sort((a, b) => Math.max(a[0] * w, a[1] * h) - Math.max(b[0] * w, b[1] * h))[0];

test("Req 26.3 grids", () => {
  expect([grid(576, 576), grid(1120, 400), grid(928, 400)]).toEqual([
    [4, 4],
    [2, 8],
    [2, 8],
  ]);
});

describe("island assets", () => {
  test.each(islands)("$id frame0.png", (i: Island) => {
    const p = readPng(`static/islands/${i.id}/frame0.png`);
    expect([p.width, p.height], `${i.id}: frame0.png size ≠ w × h`).toEqual([i.w, i.h]);
    expect([i.w, i.h], `${i.id}: size ≠ Req 2.1`).toEqual(REQ_2_1[i.id]);
    expect(badBorder(p).slice(0, 5), `${i.id}: frame0.png border`).toEqual([]);
  });

  test.each(islands)("$id sheet", (i: Island) => {
    const dir = `static/islands/${i.id}`;
    const json = JSON.parse(readFileSync(`${dir}/sheet.json`, "utf8"));
    const sheet = readPng(`${dir}/${json.meta.image}`);
    const [cols, rows] = grid(i.w, i.h);
    const size = { w: cols * i.w, h: rows * i.h };
    expect(Math.max(size.w, size.h) <= MAX_TEXTURE_PX, `${i.id}: sheet side > MAX_TEXTURE_PX`).toBe(
      true,
    );
    expect({ w: sheet.width, h: sheet.height }, `${i.id}: sheet.png size`).toEqual(size);
    expect(json.meta.size, `${i.id}: meta.size`).toEqual(size);
    expect(Object.keys(json.frames).length, `${i.id}: frame count`).toBe(ISLAND_FRAMES);
    // Play order is row-major through the grid.
    const frames = json.animations.loop.map((n: string) => json.frames[n].frame);
    const expected = Array.from({ length: ISLAND_FRAMES }, (_, k) => ({
      x: (k % cols) * i.w,
      y: Math.floor(k / cols) * i.h,
      w: i.w,
      h: i.h,
    }));
    expect(frames, `${i.id}: frames not in the Req 26.3 grid, row-major`).toEqual(expected);
    const bad = expected.flatMap((f, k) =>
      badBorder(sheet, f.x, f.y, f.w, f.h).map((p) => `f${k} ${p}`),
    );
    expect(bad.slice(0, 5), `${i.id}: sheet frame border`).toEqual([]);
    const f0 = readPng(`${dir}/frame0.png`).data;
    const crop = Buffer.concat(
      Array.from({ length: i.h }, (_, y) =>
        sheet.data.subarray(y * sheet.width * 4, (y * sheet.width + i.w) * 4),
      ),
    );
    expect(crop.equals(f0), `${i.id}: sheet frame 0 ≠ frame0.png (RGBA)`).toBe(true);
  });
});
