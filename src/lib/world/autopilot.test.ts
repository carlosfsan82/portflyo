import { describe, expect, test } from "vite-plus/test";
import { resolveInput, steer } from "./autopilot";
import { ellipses } from "./landing";
import { insideEllipse, wrap, wrappedDistance } from "./math";
import { WORLD, islands, type Island, type Vec } from "./world";

const ZERO: Vec = { x: 0, y: 0 };
const [a, b] = islands;
const at = (c: Vec, dx: number, dy = 0): Vec => ({
  x: wrap(c.x + dx, WORLD.w),
  y: wrap(c.y + dy, WORLD.h),
});
/** A World_Data island moved to `c`, so its ellipses keep the real sizes. */
const moved = (c: Vec): Island => ({ ...a, x: c.x, y: c.y });

/**
 * Flies straight along `steer` for `wrappedDistance` and returns how far from the island
 * center that ends. Going the long way round a seam misses by hundreds of units.
 */
function miss(pos: Vec, target: Island): number {
  const d = steer(pos, target);
  expect(Math.hypot(d.x, d.y)).toBeCloseTo(1, 9);
  const dist = wrappedDistance(pos, target);
  return wrappedDistance(at(pos, d.x * dist, d.y * dist), target);
}

describe("steer takes the short way across seams (Req 11.12, 20.7)", () => {
  const [rx, ry] = ellipses(a).landing;
  // Island near the low edge, plane across the seam just outside the Landing_Ellipse.
  const island = moved({ x: 40, y: 30 });
  const cases: [string, Vec][] = [
    ["x seam", at(island, -(rx + 200))],
    ["y seam", at(island, 0, -(ry + 200))],
    ["both seams", at(island, -(rx + 200), -(ry + 200))],
  ];

  for (const [name, pos] of cases) {
    test(name, () => {
      // Raw subtraction would point the other way on each seam axis.
      if (pos.x !== island.x) expect(pos.x).toBeGreaterThan(WORLD.w / 2);
      if (pos.y !== island.y) expect(pos.y).toBeGreaterThan(WORLD.h / 2);
      expect(insideEllipse(pos, island, rx, ry)).toBe(false);
      expect(miss(pos, island)).toBeLessThan(0.001);
    });
  }

  test("every plane position on a grid, with the island at each world corner", () => {
    const corners: Vec[] = [
      { x: 0, y: 0 },
      { x: WORLD.w - 1, y: 0 },
      { x: 0, y: WORLD.h - 1 },
      { x: WORLD.w - 1, y: WORLD.h - 1 },
    ];
    for (const c of corners) {
      const target = moved(c);
      for (let x = 0; x < WORLD.w; x += 100) {
        for (let y = 0; y < WORLD.h; y += 100) {
          const pos = { x, y };
          if (insideEllipse(pos, target, rx, ry)) continue;
          expect(miss(pos, target), `${x},${y} → ${c.x},${c.y}`).toBeLessThan(0.001);
        }
      }
    }
  });
});

test("steer is zero inside the Landing_Ellipse (Req 11.8)", () => {
  for (const i of islands) {
    const [rx, ry] = ellipses(i).landing;
    for (const p of [i, at(i, rx - 1), at(i, 0, ry - 1), at(i, 1 - rx), at(i, 0, 1 - ry)]) {
      expect(steer(p, i), i.id).toEqual(ZERO);
    }
    expect(steer(at(i, rx + 1), i), i.id).not.toEqual(ZERO);
  }
});

describe("resolveInput", () => {
  const far = at(a, ellipses(a).landing[0] + 200);

  test("zero manual input keeps the target and uses the steer (Req 11.9)", () => {
    expect(resolveInput(ZERO, a, far)).toEqual({ input: steer(far, a), target: a });
  });

  test("retargeting replaces the target (Req 11.11)", () => {
    const r = resolveInput(ZERO, b, far);
    expect(r.target).toBe(b);
    expect(r.input).toEqual(steer(far, b));
    expect(r.input).not.toEqual(steer(far, a));
  });

  test("non-zero manual input cancels and becomes the input (Req 11.10)", () => {
    const manuals: Vec[] = [
      { x: 1, y: 0 },
      { x: 0, y: -1 },
      { x: 0.3, y: 0.4 },
    ];
    for (const manual of manuals) {
      expect(resolveInput(manual, a, far)).toEqual({ input: manual, target: null });
    }
  });

  test("no target passes manual input through", () => {
    expect(resolveInput(ZERO, null, far)).toEqual({ input: ZERO, target: null });
  });

  test("arrival gives zero input and disengages (Req 11.8)", () => {
    expect(resolveInput(ZERO, a, a)).toEqual({ input: ZERO, target: null });
  });
});
