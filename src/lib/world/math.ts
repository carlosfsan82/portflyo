// Wrap_Math: torus helpers for every world distance and direction (Req 3).

import { WORLD, type Vec } from "./world";

const positive = (n: number, name: string): void => {
  if (!(Number.isFinite(n) && n > 0)) {
    throw new RangeError(`${name} must be finite and > 0, got ${n}`);
  }
};

/** `v` folded into [0, size); values already in range come back unchanged. */
export function wrap(v: number, size: number): number {
  positive(size, "size");
  if (!Number.isFinite(v)) throw new RangeError(`value must be finite, got ${v}`);
  const r = v % size; // fmod is exact
  // Only a negative remainder needs `+ size`, which can round up to `size`, hence the second `%`.
  // `+ 0` turns -0 into +0.
  return r < 0 ? (r + size) % size : r + 0;
}

/** Signed offset in (−size/2, size/2] from `from` to `to`; a half-size tie gives +size/2. */
export function shortestDelta(from: number, to: number, size: number): number {
  // A non-finite `from` or `to` makes `to - from` non-finite, so wrap throws for it.
  const d = wrap(to - from, size);
  return d > size / 2 ? d - size : d;
}

export function wrappedDistance(a: Vec, b: Vec): number {
  return Math.hypot(shortestDelta(a.x, b.x, WORLD.w), shortestDelta(a.y, b.y, WORLD.h));
}

/** True when `p` is inside or on the ellipse around `c`, measured across seams. */
export function insideEllipse(p: Vec, c: Vec, rx: number, ry: number): boolean {
  positive(rx, "rx");
  positive(ry, "ry");
  const dx = shortestDelta(c.x, p.x, WORLD.w) / rx;
  const dy = shortestDelta(c.y, p.y, WORLD.h) / ry;
  return dx * dx + dy * dy <= 1;
}
