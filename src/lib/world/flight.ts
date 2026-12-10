// Flight_Model: fixed-step physics, easing, the step accumulator, and loop time (Req 6).
// Reads `T.*` at call time so the Tuning_Panel applies on the next step (Req 19.2).

import { GAUGE_SEGMENTS, MAX_STEPS_PER_FRAME, SIM_HZ, T } from "./constants";
import type { Phase } from "./landing";
import { shortestDelta, wrap, wrappedDistance } from "./math";
import { SPAWN, WORLD, islandById, type Vec } from "./world";

/** The loop-owned plane. Position in world px, velocity in px/s, heading in radians clockwise from north. */
export type Plane = { x: number; y: number; vx: number; vy: number; heading: number; alt: number };

const DT = 1 / SIM_HZ;
const STEP_MS = 1000 / SIM_HZ;

/** One Sim_Step of velocity, in the Req 6.2 order: accel, drag, clamp. `input` length is ≤ 1. */
export function stepFlight(p: Plane, input: Vec, approach: boolean): void {
  p.vx += input.x * T.ACCEL * DT;
  p.vy += input.y * T.ACCEL * DT;
  const drag = Math.exp(-(T.DRAG + (approach ? T.APPROACH_DRAG : 0)) * DT);
  p.vx *= drag;
  p.vy *= drag;
  const speed = Math.hypot(p.vx, p.vy);
  if (speed > T.CRUISE_SPEED) {
    const k = T.CRUISE_SPEED / speed;
    p.vx *= k;
    p.vy *= k;
  }
}

/** Integrate one Sim_Step and wrap the position onto the torus; velocity is unchanged (Req 5.1). */
export function move(p: Plane): void {
  p.x = wrap(p.x + p.vx * DT, WORLD.w);
  p.y = wrap(p.y + p.vy * DT, WORLD.h);
}

/** Close the fraction `min(1, dt · rate)` of the gap to `target` (D4). */
export function ease(cur: number, target: number, rate: number, dt: number): number {
  return cur + (target - cur) * Math.min(1, dt * rate);
}

/** `ease` on an angle, the short way round. The result is not wrapped. */
export function turnToward(heading: number, target: number, rate: number, dt: number): number {
  return ease(heading, heading + shortestDelta(heading, target, 2 * Math.PI), rate, dt);
}

/** Horizontal scale across the wings for a turn rate in rad/s; exactly 1 when not turning (Req 6.5). */
export function bankFactor(turnRate: number): number {
  return 1 - Math.min(T.BANK_MAX, Math.abs(turnRate) * T.BANK_FACTOR);
}

/** Speed multiplier through `landing`: `(1 − p)²` for progress `p` ∈ [0, 1] (Req 7.7). */
export function landingFactor(p: number): number {
  return Math.max(0, 1 - p) ** 2;
}

/** Sim_Steps to run this frame, capped at MAX_STEPS_PER_FRAME; time beyond the cap is dropped. */
export function stepsDue(accMs: number, frameMs: number): { steps: number; accMs: number } {
  const total = accMs + frameMs;
  const n = Math.floor(total / STEP_MS);
  return { steps: Math.min(n, MAX_STEPS_PER_FRAME), accMs: total - n * STEP_MS };
}

const point = (id: string): Vec => {
  if (id === "spawn") return SPAWN;
  const island = islandById(id);
  if (!island) throw new RangeError(`unknown island id "${id}"`);
  return island;
};

/** Seconds to fly the path through `ids` ("spawn" or island ids) at CRUISE_SPEED (Req 6.9). */
export function loopSeconds(ids: readonly string[]): number {
  let length = 0;
  for (let i = 1; i < ids.length; i++) length += wrappedDistance(point(ids[i - 1]), point(ids[i]));
  return length / T.CRUISE_SPEED;
}

/** HUD instrument values, all integers (D17). `heading` is whole degrees in [0, 360). */
export type Inst = { kt: number; ft: number; heading: number; spdLit: number; altLit: number };

/** Gauge and compass readouts for the plane at loop time `t` seconds (Req 24.2, 24.3, 24.7). */
export function readouts(p: Plane, phase: Phase, t: number): Inst {
  const speed = Math.hypot(p.vx, p.vy);
  const jitter = phase === "flying" ? T.ALT_JITTER_FT * Math.sin(t * T.BOB_FREQ) : 0;
  return {
    kt: Math.round(speed * T.KNOTS_PER_PX_S),
    ft: Math.max(0, Math.round(p.alt * T.FEET_PER_ALT + jitter)),
    heading: wrap(Math.round((p.heading * 180) / Math.PI), 360),
    spdLit: Math.round((speed / T.CRUISE_SPEED) * GAUGE_SEGMENTS),
    altLit: Math.round(p.alt * GAUGE_SEGMENTS),
  };
}
