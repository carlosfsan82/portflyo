import { describe, expect, test } from "vite-plus/test";
import { GAUGE_SEGMENTS, MAX_STEPS_PER_FRAME, SIM_HZ, T } from "./constants";
import {
  bankFactor,
  landingFactor,
  loopSeconds,
  move,
  readouts,
  stepFlight,
  stepsDue,
  type Plane,
} from "./flight";
import { WORLD } from "./world";

const plane = (o: Partial<Plane> = {}): Plane => ({
  x: 100,
  y: 100,
  vx: 0,
  vy: 0,
  heading: 0,
  alt: 1,
  ...o,
});
const STEP_MS = 1000 / SIM_HZ;

describe("stepFlight", () => {
  test("one step from rest is accel then drag (Req 6.2)", () => {
    const p = plane();
    stepFlight(p, { x: 1, y: 0 }, false);
    // 900 · (1/60) = 15 px/s, then × exp(−2/60)
    expect(p.vx).toBeCloseTo(15 * Math.exp(-2 / 60), 10);
    expect(p.vy).toBe(0);

    const q = plane();
    stepFlight(q, { x: 0, y: -1 }, true);
    expect(q.vy).toBeCloseTo(-15 * Math.exp(-(2 + 1.5) / 60), 10);
  });

  test("clamp runs last, so speed ends exactly at CRUISE_SPEED", () => {
    const p = plane({ vx: 400 });
    stepFlight(p, { x: 1, y: 0 }, false);
    // (400 + 15) · exp(−2/60) ≈ 401 > 320, so the clamp sets it to 320.
    expect(p.vx).toBeCloseTo(T.CRUISE_SPEED, 10);
    expect(p.vy).toBe(0);
  });
});

describe("move", () => {
  test("wrapping at each edge keeps velocity (Req 5.1)", () => {
    const v = 120; // 2 px per step
    const cases: [Partial<Plane>, number, number][] = [
      [{ x: WORLD.w - 1, vx: v }, 1, 100], // right
      [{ x: 1, vx: -v }, WORLD.w - 1, 100], // left
      [{ y: WORLD.h - 1, vy: v }, 100, 1], // bottom
      [{ y: 1, vy: -v }, 100, WORLD.h - 1], // top
    ];
    for (const [start, x, y] of cases) {
      const p = plane(start);
      const { vx, vy } = p;
      move(p);
      expect(p.x).toBeCloseTo(x, 9);
      expect(p.y).toBeCloseTo(y, 9);
      expect(p.vx).toBe(vx);
      expect(p.vy).toBe(vy);
    }
  });
});

describe("stepsDue", () => {
  test("runs whole steps and carries the remainder", () => {
    expect(stepsDue(0, 10)).toEqual({ steps: 0, accMs: 10 });
    const r = stepsDue(10, 10);
    expect(r.steps).toBe(1);
    expect(r.accMs).toBeCloseTo(20 - STEP_MS, 9);
  });

  test("caps at MAX_STEPS_PER_FRAME and drops the extra time", () => {
    const r = stepsDue(0, 1000); // a hidden tab coming back
    expect(r.steps).toBe(MAX_STEPS_PER_FRAME);
    expect(r.accMs).toBeGreaterThanOrEqual(0);
    expect(r.accMs).toBeLessThan(STEP_MS);
  });
});

describe("bankFactor", () => {
  test("is exactly 1 when not turning and never below 1 − BANK_MAX (Req 6.5)", () => {
    expect(bankFactor(0)).toBe(1);
    expect(bankFactor(1000)).toBeCloseTo(1 - T.BANK_MAX, 10);
    expect(bankFactor(-1000)).toBeCloseTo(1 - T.BANK_MAX, 10);
  });
});

describe("landingFactor", () => {
  test("starts at full speed and ends at rest (Req 7.7)", () => {
    expect(landingFactor(0)).toBe(1);
    expect(landingFactor(1)).toBe(0);
  });
});

describe("loopSeconds", () => {
  test("the full loop is inside LOOP_TARGET_S (Req 6.9, Decision 6)", () => {
    const s = loopSeconds(["spawn", "projects", "github", "linkedin", "skills", "xp", "spawn"]);
    const [lo, hi] = T.LOOP_TARGET_S;
    expect(s).toBeGreaterThanOrEqual(lo);
    expect(s).toBeLessThanOrEqual(hi);
  });
});

describe("readouts", () => {
  test("segment counts at rest and at CRUISE_SPEED (Req 24.2, 24.3)", () => {
    const rest = readouts(plane({ alt: 0 }), "landed", 0);
    expect(rest).toEqual({ kt: 0, ft: 0, heading: 0, spdLit: 0, altLit: 0 });

    const fast = readouts(plane({ vx: T.CRUISE_SPEED, heading: Math.PI / 2 }), "flying", 0);
    expect(fast.spdLit).toBe(GAUGE_SEGMENTS);
    expect(fast.altLit).toBe(GAUGE_SEGMENTS);
    expect(fast.kt).toBe(Math.round(T.CRUISE_SPEED * T.KNOTS_PER_PX_S));
    expect(fast.heading).toBe(90);
  });

  test("altitude jitters only while flying (Req 24.3)", () => {
    const t = Math.PI / 2 / T.BOB_FREQ; // sin = 1
    const p = plane({ alt: 0.5 });
    expect(readouts(p, "flying", t).ft).toBe(Math.round(0.5 * T.FEET_PER_ALT + T.ALT_JITTER_FT));
    for (const phase of ["approaching", "landing", "landed", "takingOff"] as const) {
      expect(readouts(p, phase, t).ft).toBe(Math.round(0.5 * T.FEET_PER_ALT));
    }
  });
});
