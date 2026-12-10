import { describe, expect, test } from "vite-plus/test";
import { insideEllipse, shortestDelta, wrap, wrappedDistance } from "./math";
import { WORLD } from "./world";

const { w: W, h: H } = WORLD;

describe("wrap", () => {
  test("folds values near both seams into [0, size)", () => {
    expect(wrap(0, W)).toBe(0);
    expect(wrap(W, W)).toBe(0);
    expect(wrap(W - 1, W)).toBe(W - 1);
    expect(wrap(-1, W)).toBe(W - 1);
    expect(wrap(W + 1, W)).toBe(1);
    expect(wrap(-1, H)).toBe(H - 1);
    expect(wrap(H + 0.5, H)).toBe(0.5);
  });

  test("a tiny negative gives +0, never -0 or size", () => {
    const r = wrap(-1e-20, W);
    expect(Object.is(r, 0)).toBe(true);
    expect(r).toBeLessThan(W);
  });
});

describe("shortestDelta", () => {
  test("crosses the seam on both axes", () => {
    expect(shortestDelta(W - 1, 1, W)).toBe(2);
    expect(shortestDelta(1, W - 1, W)).toBe(-2);
    expect(shortestDelta(0.5, H - 0.5, H)).toBe(-1);
    expect(shortestDelta(H - 0.5, 0.5, H)).toBe(1);
  });

  test("an exact half-size tie gives +size/2 in both directions", () => {
    expect(shortestDelta(0, W / 2, W)).toBe(W / 2);
    expect(shortestDelta(W / 2, 0, W)).toBe(W / 2);
    expect(shortestDelta(0, H / 2, H)).toBe(H / 2);
  });
});

describe("wrappedDistance", () => {
  test("all 4 corners are √2 apart diagonally across both seams", () => {
    const corners = [
      { x: 0, y: 0 },
      { x: W - 1, y: 0 },
      { x: 0, y: H - 1 },
      { x: W - 1, y: H - 1 },
    ];
    expect(wrappedDistance(corners[0], corners[3])).toBeCloseTo(Math.SQRT2, 6);
    expect(wrappedDistance(corners[1], corners[2])).toBeCloseTo(Math.SQRT2, 6);
    expect(wrappedDistance(corners[0], corners[1])).toBe(1);
    expect(wrappedDistance(corners[0], corners[2])).toBe(1);
  });

  test("is 0 for the same point and for a point one world away", () => {
    expect(wrappedDistance({ x: 5, y: 7 }, { x: 5, y: 7 })).toBe(0);
    expect(wrappedDistance({ x: 5, y: 7 }, { x: 5 + W, y: 7 - H })).toBe(0);
  });
});

describe("insideEllipse", () => {
  const c = { x: 1000, y: 800 };
  const rx = 100;
  const ry = 50;

  test("center and edge are inside; just past each extreme is outside", () => {
    expect(insideEllipse(c, c, rx, ry)).toBe(true);
    expect(insideEllipse({ x: c.x + rx, y: c.y }, c, rx, ry)).toBe(true);
    expect(insideEllipse({ x: c.x + rx + 0.01, y: c.y }, c, rx, ry)).toBe(false);
    expect(insideEllipse({ x: c.x - rx - 0.01, y: c.y }, c, rx, ry)).toBe(false);
    expect(insideEllipse({ x: c.x, y: c.y + ry + 0.01 }, c, rx, ry)).toBe(false);
    expect(insideEllipse({ x: c.x, y: c.y - ry - 0.01 }, c, rx, ry)).toBe(false);
  });

  test("counts a point across the seam for an ellipse near the corner", () => {
    const corner = { x: W - 20, y: H - 10 };
    expect(insideEllipse({ x: 30, y: 15 }, corner, rx, ry)).toBe(true);
    expect(insideEllipse({ x: 90, y: 0 }, corner, rx, ry)).toBe(false);
  });
});

describe("bad input throws RangeError", () => {
  const bad = [NaN, Infinity, -Infinity];
  const sizes = [...bad, 0, -1];
  const p = { x: 1, y: 1 };

  test("wrap", () => {
    for (const v of bad) expect(() => wrap(v, W)).toThrow(RangeError);
    for (const s of sizes) expect(() => wrap(1, s)).toThrow(RangeError);
  });

  test("shortestDelta", () => {
    for (const v of bad) {
      expect(() => shortestDelta(v, 1, W)).toThrow(RangeError);
      expect(() => shortestDelta(1, v, W)).toThrow(RangeError);
    }
    for (const s of sizes) expect(() => shortestDelta(1, 2, s)).toThrow(RangeError);
  });

  test("wrappedDistance", () => {
    for (const v of bad) {
      expect(() => wrappedDistance({ x: v, y: 1 }, p)).toThrow(RangeError);
      expect(() => wrappedDistance(p, { x: 1, y: v })).toThrow(RangeError);
    }
  });

  test("insideEllipse", () => {
    for (const v of bad) {
      expect(() => insideEllipse({ x: v, y: 1 }, p, 10, 10)).toThrow(RangeError);
      expect(() => insideEllipse(p, { x: 1, y: v }, 10, 10)).toThrow(RangeError);
    }
    for (const r of sizes) {
      expect(() => insideEllipse(p, p, r, 10)).toThrow(RangeError);
      expect(() => insideEllipse(p, p, 10, r)).toThrow(RangeError);
    }
  });
});
