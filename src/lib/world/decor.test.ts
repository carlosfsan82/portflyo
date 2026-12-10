import { expect, test } from "vite-plus/test";
import { BOAT_COUNT, CLOUD_COUNT, DECOR_SEED, SPARKLE_COUNT, TILE } from "./constants";
import { freeLanes, placeDecor, type Decor, type Flock, type Lane } from "./decor";
import { ellipses } from "./landing";
import { insideEllipse } from "./math";
import { WORLD, islands, type Vec } from "./world";

const inAnyApproach = (p: Vec): boolean =>
  islands.some((i) => insideEllipse(p, i, ...ellipses(i).approach));
const lanePoint = (lane: Lane, s: number): Vec =>
  lane.axis === "x" ? { x: s, y: lane.at } : { x: lane.at, y: s };
/** One point every TILE along the full loop of the lane. */
const lanePoints = (lane: Lane): Vec[] =>
  Array.from({ length: Math.ceil((lane.axis === "x" ? WORLD.w : WORLD.h) / TILE) }, (_, n) =>
    lanePoint(lane, n * TILE),
  );
const flocks = (d: Decor): Flock[] =>
  [
    { x: 0, y: 0 },
    { x: 1400, y: 900 },
    { x: 2790, y: 1790 },
  ].map(d.nextFlock);

test("the same DECOR_SEED gives identical placements (Req 20.8)", () => {
  const a = placeDecor(DECOR_SEED);
  const b = placeDecor(DECOR_SEED);
  expect(a.clouds).toEqual(b.clouds);
  expect(a.boats).toEqual(b.boats);
  expect(a.sparkles).toEqual(b.sparkles);
  expect(flocks(a)).toEqual(flocks(b));
});

test("counts equal CLOUD_COUNT, BOAT_COUNT and SPARKLE_COUNT (Req 20.8)", () => {
  const d = placeDecor();
  expect(d.clouds).toHaveLength(CLOUD_COUNT);
  expect(d.boats).toHaveLength(BOAT_COUNT);
  expect(d.sparkles).toHaveLength(SPARKLE_COUNT);
});

test("no boat, sparkle or lane point is inside an Approach_Ellipse (Req 20.8)", () => {
  const d = placeDecor();
  for (const lane of freeLanes()) {
    for (const p of lanePoints(lane)) expect(inAnyApproach(p), JSON.stringify(p)).toBe(false);
  }
  for (const boat of d.boats) {
    expect(inAnyApproach(lanePoint(boat.lane, boat.start)), JSON.stringify(boat)).toBe(false);
    for (const p of lanePoints(boat.lane)) expect(inAnyApproach(p)).toBe(false);
  }
  for (const s of d.sparkles) expect(inAnyApproach(s), JSON.stringify(s)).toBe(false);
});
