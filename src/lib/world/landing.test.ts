import { describe, expect, test } from "vite-plus/test";
import { SIM_HZ, T } from "./constants";
import {
  ellipses,
  landedOn,
  nearestIsland,
  stepLanding,
  type Landing,
  type LandingEvent,
  type Phase,
} from "./landing";
import { insideEllipse, shortestDelta, wrap, wrappedDistance } from "./math";
import { SPAWN, WORLD, islands, type Island, type Vec } from "./world";

const STEP_MS = 1000 / SIM_HZ;
const LANDING_TICKS = Math.ceil(T.LANDING_MS / STEP_MS);
const TAKEOFF_TICKS = Math.ceil(T.TAKEOFF_MS / STEP_MS);

// Positions come from World_Data and `ellipses`, so the tests follow tuning changes.
const at = (c: Vec, dx: number, dy = 0): Vec => ({
  x: wrap(c.x + dx, WORLD.w),
  y: wrap(c.y + dy, WORLD.h),
});
const center = (i: Island): Vec => ({ x: i.x, y: i.y });
/** Inside the Approach_Ellipse, outside the Landing_Ellipse. */
const ring = (i: Island): Vec => {
  const { approach, landing } = ellipses(i);
  return at(i, (approach[0] + landing[0]) / 2);
};
/** Just outside the Approach_Ellipse. */
const outside = (i: Island): Vec => at(i, ellipses(i).approach[0] + 1);
const inAnyApproach = (p: Vec): boolean =>
  islands.some((i) => insideEllipse(p, i, ...ellipses(i).approach));

const tick = (pos: Vec, input = false): LandingEvent => ({ type: "tick", pos, input });
const TAKEOFF: LandingEvent = { type: "takeoff" };
const times = (n: number, e: LandingEvent): LandingEvent[] => Array.from({ length: n }, () => e);
const run = (s: Landing, events: LandingEvent[]): Landing =>
  events.reduce((acc, e) => stepLanding(acc, e), s);
const state = (phase: Phase, island: string | null, ticks = 0): Landing => ({
  phase,
  island,
  ticks,
  cooldown: null,
});

const PHASES: Phase[] = ["flying", "approaching", "landing", "landed", "takingOff"];
const POSITIONS: Vec[] = [SPAWN, ...islands.flatMap((i) => [center(i), ring(i), outside(i)])];
const TICKS: LandingEvent[] = POSITIONS.flatMap((p) => [tick(p, false), tick(p, true)]);

test("test positions sit where these tests assume", () => {
  expect(inAnyApproach(SPAWN)).toBe(false);
  for (const i of islands) {
    const { approach, landing } = ellipses(i);
    expect(insideEllipse(ring(i), i, ...approach), i.id).toBe(true);
    expect(insideEllipse(ring(i), i, ...landing), i.id).toBe(false);
    expect(inAnyApproach(outside(i)), i.id).toBe(false);
  }
});

describe("landedOn", () => {
  test("starts in flying, or landed on a known island (Req 7.1)", () => {
    expect(landedOn()).toEqual({ phase: "flying", island: null, ticks: 0, cooldown: null });
    expect(landedOn("projects")).toEqual({
      phase: "landed",
      island: "projects",
      ticks: 0,
      cooldown: null,
    });
    expect(() => landedOn("atlantis")).toThrow(/atlantis/);
  });
});

describe("allowed transitions (Req 7.1)", () => {
  test("flying → approaching on entering an Approach_Ellipse, with or without input", () => {
    for (const i of islands) {
      for (const input of [false, true]) {
        const s = stepLanding(landedOn(), tick(ring(i), input));
        expect(s.phase).toBe("approaching");
        expect(s.island).toBe(i.id);
      }
    }
  });

  test("flying → approaching, not landing, even at the island center with zero input", () => {
    for (const i of islands) {
      expect(stepLanding(landedOn(), tick(center(i))).phase).toBe("approaching");
    }
  });

  test("approaching → flying on leaving the Approach_Ellipse", () => {
    for (const i of islands) {
      const s = stepLanding(state("approaching", i.id), tick(outside(i), true));
      expect(s).toEqual(landedOn());
    }
  });

  test("approaching → landing inside the Landing_Ellipse with zero input", () => {
    for (const i of islands) {
      const s = stepLanding(state("approaching", i.id), tick(center(i)));
      expect(s.phase).toBe("landing");
      expect(s.island).toBe(i.id);
    }
  });

  test("landing → landed after LANDING_MS of ticks, wherever the plane is", () => {
    const s = run(state("landing", "projects"), times(LANDING_TICKS - 1, tick(SPAWN, true)));
    expect(s.phase).toBe("landing");
    expect(stepLanding(s, tick(SPAWN, true))).toEqual(state("landed", "projects"));
  });

  test("landed → takingOff on takeoff", () => {
    expect(stepLanding(landedOn("skills"), TAKEOFF)).toEqual(state("takingOff", "skills"));
  });

  test("takingOff → flying after TAKEOFF_MS of ticks, setting the cooldown", () => {
    const s = run(state("takingOff", "skills"), times(TAKEOFF_TICKS - 1, tick(SPAWN)));
    expect(s.phase).toBe("takingOff");
    expect(stepLanding(s, tick(SPAWN))).toEqual({
      phase: "flying",
      island: null,
      ticks: 0,
      cooldown: "skills",
    });
  });
});

test("every other state pair is rejected and keeps its island (Req 7.1, 7.16)", () => {
  const timerTicks = [0, LANDING_TICKS - 1, TAKEOFF_TICKS - 1];
  const states = PHASES.flatMap((phase) =>
    islands.flatMap((i) =>
      timerTicks.map((t) => state(phase, phase === "flying" ? null : i.id, t)),
    ),
  );
  const seen = new Set<string>();
  for (const s of states) {
    for (const e of [TAKEOFF, ...TICKS]) {
      const n = stepLanding(s, e);
      if (n.phase === s.phase) expect(n.island).toBe(s.island);
      else seen.add(`${s.phase} → ${n.phase}`);
    }
  }
  expect([...seen].sort()).toEqual(
    [
      "flying → approaching",
      "approaching → landing",
      "landing → landed",
      "landed → takingOff",
      "takingOff → flying",
      "approaching → flying",
    ].sort(),
  );
});

test("no tick changes landing before its timer, or landed (Req 7.15, 20.5)", () => {
  for (const i of islands) {
    for (const e of TICKS) {
      for (let t = 0; t < LANDING_TICKS - 1; t++) {
        expect(stepLanding(state("landing", i.id, t), e)).toMatchObject({
          phase: "landing",
          island: i.id,
        });
      }
      for (const t of [0, LANDING_TICKS, 10_000]) {
        expect(stepLanding(state("landed", i.id, t), e)).toMatchObject({
          phase: "landed",
          island: i.id,
        });
      }
    }
  }
});

test("takeoff only acts in landed (Req 7.12)", () => {
  for (const phase of PHASES) {
    const s = state(phase, phase === "flying" ? null : "xp");
    const n = stepLanding(s, TAKEOFF);
    expect(n.phase).toBe(phase === "landed" ? "takingOff" : phase);
    if (phase !== "landed") expect(n).toEqual(s);
  }
});

describe("release to land (Req 7.6, 20.12)", () => {
  test("lands only inside the Landing_Ellipse with zero input", () => {
    for (const i of islands) {
      const [rx, ry] = ellipses(i).landing;
      const approaching = state("approaching", i.id);
      for (const p of [at(i, rx - 1), at(i, 0, ry - 1), at(i, 1 - rx), at(i, 0, 1 - ry)]) {
        expect(stepLanding(approaching, tick(p)).phase, i.id).toBe("landing");
      }
      expect(stepLanding(approaching, tick(ring(i))).phase, i.id).toBe("approaching");
    }
  });

  test("non-zero input inside the Landing_Ellipse keeps approaching at any speed", () => {
    // Speed is not an input to the machine (D11), so input alone decides; no timer forces a landing.
    for (const i of islands) {
      const s = run(state("approaching", i.id), times(600, tick(center(i), true)));
      expect(s.phase).toBe("approaching");
      expect(s.island).toBe(i.id);
    }
  });
});

describe("cooldown after takeoff (Req 7.2, 20.12)", () => {
  test("the same island cannot re-enter approaching until the plane leaves its Approach_Ellipse", () => {
    for (const i of islands) {
      let s = run(landedOn(i.id), [TAKEOFF, ...times(TAKEOFF_TICKS, tick(center(i)))]);
      expect(s).toMatchObject({ phase: "flying", cooldown: i.id });

      s = run(s, [tick(center(i)), tick(ring(i)), tick(center(i), true)]);
      expect(s).toMatchObject({ phase: "flying", cooldown: i.id });

      s = stepLanding(s, tick(outside(i)));
      expect(s).toMatchObject({ phase: "flying", cooldown: null });

      s = stepLanding(s, tick(ring(i)));
      expect(s).toMatchObject({ phase: "approaching", island: i.id });
    }
  });
});

describe("nearestIsland (Req 11.4)", () => {
  test("each island center is nearest to itself", () => {
    for (const i of islands) expect(nearestIsland(center(i)).id).toBe(i.id);
  });

  test("a distance tie goes to the island listed first", () => {
    const [a, b] = islands;
    const mid = at(a, shortestDelta(a.x, b.x, WORLD.w) / 2, shortestDelta(a.y, b.y, WORLD.h) / 2);
    const d = wrappedDistance(mid, a);
    expect(wrappedDistance(mid, b)).toBe(d);
    for (const i of islands) expect(wrappedDistance(mid, i)).toBeGreaterThanOrEqual(d);
    expect(nearestIsland(mid).id).toBe(a.id);
  });
});
