// Decor: seeded placement of clouds, boats, sparkles, and bird flocks (Req 16.8–16.13, 16.18,
// 16.20). The seeded RNG is the only source of randomness. Reads `T` at call time (Req 19.2).

import {
  BIRD_FLOCK_SIZE,
  BIRD_SPAWN_DIST_PX,
  BOAT_COUNT,
  BOAT_KINDS,
  CLOUD_BLOCK_PX,
  CLOUD_COUNT,
  CLOUD_WIDTH_PX,
  DECOR_SEED,
  SPARKLE_COUNT,
  T,
  TILE,
} from "./constants";
import { ellipses } from "./landing";
import { insideEllipse, shortestDelta, wrap } from "./math";
import { islands, WORLD, type Vec } from "./world";
import { BOAT_SAIL_COLORS } from "../theme";

export type Lane = { axis: "x" | "y"; at: number }; // 'x': horizontal line y = at; 'y': vertical line x = at
export type CloudBlock = { x: number; y: number; lower: boolean }; // grid cell; lower = shaded underside
export type Cloud = {
  x: number;
  y: number;
  cols: number;
  rows: number;
  blocks: CloudBlock[];
  drift: Vec;
};
export type Boat = { lane: Lane; start: number; speed: number; sail: number; kind: number };
export type Sparkle = { x: number; y: number; phase: number };
export type Flock = { delayS: number; size: number; pos: Vec; heading: number };
export type Decor = {
  clouds: Cloud[]; // CLOUD_PERIOD space; (x, y) is the center of a cols × rows grid of CLOUD_BLOCK_PX blocks
  boats: Boat[]; // signed speed along the lane; sail = BOAT_SAIL_COLORS index; kind < BOAT_KINDS
  sparkles: Sparkle[]; // phase in radians
  nextFlock: (cam: Vec) => Flock; // same RNG stream; heading in radians clockwise from north
};

// Rejection sampling gives up after this many candidates instead of looping forever.
const MAX_TRIES = 10_000;
const TAU = Math.PI * 2;
// Cloud shape: a row of ovals ("blobs") spaced evenly across the cloud. The middle blobs are
// bigger and sit higher, the end ones smaller and lower, which gives the cumulus dome.
// Fractions are of the grid's cols (x, radius) or rows (y).
const CLOUD_HEIGHT = 0.62; // grid height as a fraction of the width
const CLOUD_BLOBS = [3, 5] as const;
const CLOUD_BLOB_SPAN = [0.2, 0.8] as const; // first … last blob center across the width
const CLOUD_BLOB_Y = { ends: 0.62, rise: 0.12, jitter: 0.06 } as const; // middle blobs rise by `rise`
const CLOUD_BLOB_R = { ends: 0.12, grow: 0.1, jitter: 0.06 } as const; // middle blobs grow by `grow`
const CLOUD_BLOB_SQUASH = 1.15; // vertical squash: blobs are a little wider than tall
const CLOUD_BLOB_LOWER = 0.25; // a block more than this × radius below a blob center is shaded
const BIRD_HEADING_JITTER = 0.5; // radians either side of straight back across the camera

/** mulberry32: a tiny seeded PRNG in [0, 1) (the stdlib has no seeded RNG). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Cloud wrap period: the world scaled by CLOUD_PARALLAX (3360 × 2160 by default). */
export const cloudPeriod = (): { w: number; h: number } => ({
  w: WORLD.w * T.CLOUD_PARALLAX,
  h: WORLD.h * T.CLOUD_PARALLAX,
});

const inAnyApproach = (p: Vec): boolean =>
  islands.some((i) => insideEllipse(p, i, ...ellipses(i).approach));

/** Every TILE row and column that misses all Approach_Ellipses, derived from World_Data. */
export function freeLanes(): Lane[] {
  const lanes: Lane[] = [];
  for (const axis of ["x", "y"] as const) {
    const size = axis === "x" ? WORLD.h : WORLD.w;
    for (let at = 0; at < size; at += TILE) {
      const clear = islands.every((i) => {
        const [rx, ry] = ellipses(i).approach;
        return axis === "x"
          ? Math.abs(shortestDelta(at, i.y, WORLD.h)) > ry
          : Math.abs(shortestDelta(at, i.x, WORLD.w)) > rx;
      });
      if (clear) lanes.push({ axis, at });
    }
  }
  if (lanes.length === 0) {
    throw new Error("decor: no boat lane misses every Approach_Ellipse; move an island center");
  }
  return lanes;
}

export function placeDecor(seed: number = DECOR_SEED): Decor {
  const r = rng(seed);
  const between = ([a, b]: readonly [number, number]): number => a + r() * (b - a);
  const int = ([a, b]: readonly [number, number]): number => a + Math.floor(r() * (b - a + 1));
  const pick = <V>(list: readonly V[]): V => list[Math.floor(r() * list.length)];
  const outside = (candidate: () => Vec, what: string): Vec => {
    for (let n = 0; n < MAX_TRIES; n++) {
      const p = candidate();
      if (!inAnyApproach(p)) return p;
    }
    throw new Error(`decor: no ${what} position outside the Approach_Ellipses`);
  };

  // Clouds: a cols × rows grid of blocks; a block is filled if it falls inside any blob, and
  // shaded if it is in the lower part of a blob, so the grey underside follows the blob bottoms.
  const period = cloudPeriod();
  const wind = r() * TAU; // one shared wind direction keeps the sky calm
  const clouds: Cloud[] = Array.from({ length: CLOUD_COUNT }, () => {
    const width = between(CLOUD_WIDTH_PX);
    const cols = Math.ceil(width / CLOUD_BLOCK_PX);
    const rows = Math.ceil((width * CLOUD_HEIGHT) / CLOUD_BLOCK_PX);
    const n = int(CLOUD_BLOBS);
    const blobs = Array.from({ length: n }, (_, i) => {
      const u = i / (n - 1); // 0..1 across the cloud
      const mid = 1 - Math.abs(u - 0.5) * 2; // 1 in the middle, 0 at the ends
      return {
        x: (CLOUD_BLOB_SPAN[0] + (CLOUD_BLOB_SPAN[1] - CLOUD_BLOB_SPAN[0]) * u) * cols,
        y: rows * (CLOUD_BLOB_Y.ends - mid * CLOUD_BLOB_Y.rise + r() * CLOUD_BLOB_Y.jitter),
        r: cols * (CLOUD_BLOB_R.ends + mid * CLOUD_BLOB_R.grow + r() * CLOUD_BLOB_R.jitter),
      };
    });
    const blocks: CloudBlock[] = [];
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        let inside = false;
        let lower = false;
        for (const b of blobs) {
          const dx = x - b.x;
          const dy = (y - b.y) * CLOUD_BLOB_SQUASH;
          if (dx * dx + dy * dy < b.r * b.r) {
            inside = true;
            if (dy > b.r * CLOUD_BLOB_LOWER) lower = true;
          }
        }
        if (inside) blocks.push({ x, y, lower });
      }
    }
    const speed = between(T.CLOUD_DRIFT_PX_S);
    return {
      x: r() * period.w,
      y: r() * period.h,
      cols,
      rows,
      blocks,
      drift: { x: Math.sin(wind) * speed, y: -Math.cos(wind) * speed },
    };
  });

  // Boats: lanes already miss every Approach_Ellipse, so no candidate needs rejecting.
  const lanes = freeLanes();
  const boats: Boat[] = Array.from({ length: BOAT_COUNT }, () => {
    const lane = pick(lanes);
    return {
      lane,
      start: r() * (lane.axis === "x" ? WORLD.w : WORLD.h),
      speed: between(T.BOAT_SPEED_PX_S) * (r() < 0.5 ? -1 : 1),
      sail: Math.floor(r() * BOAT_SAIL_COLORS.length),
      kind: Math.floor(r() * BOAT_KINDS),
    };
  });

  const sparkles: Sparkle[] = Array.from({ length: SPARKLE_COUNT }, () => ({
    ...outside(() => ({ x: r() * WORLD.w, y: r() * WORLD.h }), "sparkle"),
    phase: r() * TAU,
  }));

  // Birds enter from a random direction at BIRD_SPAWN_DIST_PX and fly back across the camera.
  const nextFlock = (cam: Vec): Flock => {
    const delayS = between(T.BIRD_INTERVAL_S);
    const size = int(BIRD_FLOCK_SIZE);
    let from = 0;
    const pos = outside(() => {
      from = r() * TAU;
      return {
        x: wrap(cam.x + Math.sin(from) * BIRD_SPAWN_DIST_PX, WORLD.w),
        y: wrap(cam.y - Math.cos(from) * BIRD_SPAWN_DIST_PX, WORLD.h),
      };
    }, "bird spawn");
    const heading = wrap(
      from + Math.PI + between([-BIRD_HEADING_JITTER, BIRD_HEADING_JITTER]),
      TAU,
    );
    return { delayS, size, pos, heading };
  };

  return { clouds, boats, sparkles, nextFlock };
}
