// Landing_Machine: approach/landing detection and the landing state machine (Req 7).
// Reads `T.*` at call time so tuning applies live (Req 19.2).

import { SIM_HZ, T } from "./constants";
import { insideEllipse, wrappedDistance } from "./math";
import { islandById, islands, landHalf, type Island, type Vec } from "./world";

export type Phase = "flying" | "approaching" | "landing" | "landed" | "takingOff";

export type Landing = {
  phase: Phase;
  island: string | null;
  ticks: number; // Sim_Steps in the current phase; ms = ticks · 1000 / SIM_HZ
  cooldown: string | null; // island left by takeoff; cleared once outside its Approach_Ellipse
};

export type LandingEvent =
  | { type: "tick"; pos: Vec; input: boolean } // input = Input_Vector is non-zero
  | { type: "takeoff" };

const STEP_MS = 1000 / SIM_HZ;

/** Approach_Ellipse and Landing_Ellipse radii. Reads `T` at call time so tuning applies live. */
export function ellipses(i: Island): {
  approach: [rx: number, ry: number];
  landing: [rx: number, ry: number];
} {
  const h = landHalf(i);
  return {
    approach: [h.x + T.APPROACH_MARGIN, h.y + T.APPROACH_MARGIN],
    landing: [h.x - T.LANDING_INSET, h.y - T.LANDING_INSET],
  };
}

const inApproach = (pos: Vec, i: Island): boolean => insideEllipse(pos, i, ...ellipses(i).approach);
const inLanding = (pos: Vec, i: Island): boolean => insideEllipse(pos, i, ...ellipses(i).landing);

const island = (id: string): Island => {
  const i = islandById(id);
  if (!i) throw new RangeError(`unknown island id "${id}"`);
  return i;
};

/** Initial or reset state: `flying`, or `landed` on `id` (D3). Not a transition. */
export function landedOn(id?: string): Landing {
  if (id === undefined) return { phase: "flying", island: null, ticks: 0, cooldown: null };
  return { phase: "landed", island: island(id).id, ticks: 0, cooldown: null };
}

/** One event. Only the six Req 7.1 transitions exist; anything else leaves the phase as is. */
export function stepLanding(s: Landing, e: LandingEvent): Landing {
  if (e.type === "takeoff") {
    return s.phase === "landed" ? { ...s, phase: "takingOff", ticks: 0 } : s;
  }

  const { pos, input } = e;
  const cooldown = s.cooldown !== null && !inApproach(pos, island(s.cooldown)) ? null : s.cooldown;
  const ticks = s.ticks + 1;
  const to = (phase: Phase, id: string | null): Landing => ({
    phase,
    island: id,
    ticks: 0,
    cooldown,
  });

  switch (s.phase) {
    case "flying": {
      const hit = islands.find((i) => i.id !== cooldown && inApproach(pos, i));
      return hit ? to("approaching", hit.id) : { ...s, ticks, cooldown };
    }
    case "approaching": {
      const i = island(s.island!);
      if (!inApproach(pos, i)) return to("flying", null);
      // Release to land: no speed check (D11).
      if (!input && inLanding(pos, i)) return to("landing", i.id);
      return { ...s, ticks, cooldown };
    }
    case "landing": // input is ignored here and in `landed` (D10, Req 7.15)
      return ticks >= Math.ceil(T.LANDING_MS / STEP_MS)
        ? to("landed", s.island)
        : { ...s, ticks, cooldown };
    case "landed":
      return { ...s, ticks, cooldown };
    case "takingOff":
      return ticks >= Math.ceil(T.TAKEOFF_MS / STEP_MS)
        ? { phase: "flying", island: null, ticks: 0, cooldown: s.island }
        : { ...s, ticks, cooldown };
  }
}

/** Island with the smallest `wrappedDistance` to `pos`; ties go to the first in World_Data. */
export function nearestIsland(pos: Vec): Island {
  let best: Island = islands[0];
  for (const i of islands) if (wrappedDistance(pos, i) < wrappedDistance(pos, best)) best = i;
  return best;
}
