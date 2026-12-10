import { describe, expect, test } from "vite-plus/test";
import { MAX_RESIDENT_SHEETS, SHEET_LOAD_RANGE } from "./constants";
import { wrap } from "./math";
import { residency, type Resident } from "./residency";
import { SPAWN, WORLD, islandById, islands, type Island, type Vec } from "./world";

// Expected sets below are worked out by hand for these values and the islands in world.ts.
test("hand-computed cases assume the shipped constants", () => {
  expect(SHEET_LOAD_RANGE).toBe(1);
  expect(MAX_RESIDENT_SHEETS).toBe(2);
});

const island = (id: string): Island => islandById(id)!;
const DOT = { w: 1, h: 1 }; // load rectangle of half-extent 1 world px
const ALL = { w: WORLD.w, h: WORLD.h }; // every island is in range
const run = (cam: Vec, view = DOT, resident: readonly Resident[] = [], now = 0) =>
  residency(cam, view, islands, resident, now);

describe("in range", () => {
  test("only the island under the camera loads", () => {
    expect(run(island("xp"))).toEqual({
      load: ["xp"],
      evict: [],
      resident: [{ id: "xp", lastIn: 0 }],
    });
  });

  test("the sprite box edge counts as meeting the load rectangle", () => {
    const xp = island("xp");
    const edge = xp.x + xp.w / 2 + SHEET_LOAD_RANGE * DOT.w;
    expect(run({ x: edge, y: xp.y }).load).toEqual(["xp"]);
    expect(run({ x: edge + 1, y: xp.y }).load).toEqual([]);
  });

  test("open water loads nothing", () => {
    // Between Experience (y ≤ 888) and GitHub (y ≥ 1112).
    expect(run({ x: 2300, y: 1000 })).toEqual({ load: [], evict: [], resident: [] });
  });

  test("two islands in range load nearest first", () => {
    // Half-extent 200: Experience is 350 px away vertically, GitHub 450 px; others are out.
    expect(run({ x: 2300, y: 950 }, { w: 200, h: 200 }).load).toEqual(["xp", "github"]);
  });
});

describe("cap", () => {
  test("with every island in range, only the nearest MAX_RESIDENT_SHEETS load", () => {
    // From SPAWN: Skills 800 px, Experience ≈854 px, Projects ≈894 px, ...
    const r = run(SPAWN, ALL);
    expect(r.load).toEqual(["skills", "xp"]);
    expect(r.resident).toHaveLength(MAX_RESIDENT_SHEETS);
  });

  test("in-range residents are never evicted to make room", () => {
    const full = [
      { id: "xp", lastIn: 0 },
      { id: "github", lastIn: 0 },
    ];
    expect(run(SPAWN, ALL, full, 7)).toEqual({
      load: [],
      evict: [],
      resident: [
        { id: "xp", lastIn: 7 },
        { id: "github", lastIn: 7 },
      ],
    });
  });

  test("a sweep across the world never exceeds the cap", () => {
    let resident: Resident[] = [];
    for (let step = 0; step < 400; step++) {
      const cam = { x: wrap(step * 37, WORLD.w), y: wrap(step * 23, WORLD.h) };
      const r = residency(cam, { w: 400, h: 300 }, islands, resident, step);
      expect(r.resident.length).toBeLessThanOrEqual(MAX_RESIDENT_SHEETS);
      expect(new Set(r.resident.map((x) => x.id)).size).toBe(r.resident.length);
      resident = r.resident;
    }
  });
});

describe("eviction", () => {
  test("refreshes lastIn only for in-range residents", () => {
    const r = run(
      island("xp"),
      DOT,
      [
        { id: "xp", lastIn: 1 },
        { id: "github", lastIn: 2 },
      ],
      10,
    );
    expect(r.resident).toEqual([
      { id: "xp", lastIn: 10 },
      { id: "github", lastIn: 2 },
    ]);
    expect(r.load).toEqual([]);
    expect(r.evict).toEqual([]);
  });

  test("evicts the least recently in-range sheet first", () => {
    const r = run(
      island("projects"),
      DOT,
      [
        { id: "xp", lastIn: 5 },
        { id: "github", lastIn: 3 },
      ],
      9,
    );
    expect(r.evict).toEqual(["github"]);
    expect(r.load).toEqual(["projects"]);
    expect(r.resident).toEqual([
      { id: "xp", lastIn: 5 },
      { id: "projects", lastIn: 9 },
    ]);
  });
});

describe("seams", () => {
  test("a camera past the seam matches its wrapped equivalent", () => {
    // Skills spans y 1500–1900, so it reaches across the bottom seam to y 100.
    const top = run({ x: 1400, y: 50 });
    expect(top.load).toEqual(["skills"]);
    expect(run({ x: 1400, y: 50 + WORLD.h })).toEqual(top);
    expect(run({ x: 1400 - WORLD.w, y: 50 - WORLD.h })).toEqual(top);
  });

  test("whole-world offsets of the camera give the same result", () => {
    // Loads Experience into the free slot, then evicts LinkedIn to load GitHub.
    const resident = [{ id: "linkedin", lastIn: 1 }];
    const cam = { x: 2300, y: 950 };
    const base = run(cam, { w: 200, h: 200 }, resident, 4);
    expect(base.evict).toEqual(["linkedin"]);
    const offsets = [
      [1, 0],
      [0, -1],
      [-2, 3],
    ] as const;
    for (const [kx, ky] of offsets) {
      const moved = { x: cam.x + kx * WORLD.w, y: cam.y + ky * WORLD.h };
      expect(run(moved, { w: 200, h: 200 }, resident, 4)).toEqual(base);
    }
  });
});
