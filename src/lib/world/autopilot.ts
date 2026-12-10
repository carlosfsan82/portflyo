// Autopilot: steers toward a target island the short way round the torus (Req 11.8–11.12).

import { ellipses } from "./landing";
import { insideEllipse, shortestDelta } from "./math";
import { WORLD, type Island, type Vec } from "./world";

const ZERO: Vec = { x: 0, y: 0 };

/** Unit vector toward the island center along `shortestDelta`; zero inside its Landing_Ellipse (D11). */
export function steer(pos: Vec, target: Island): Vec {
  if (insideEllipse(pos, target, ...ellipses(target).landing)) return { ...ZERO };
  const dx = shortestDelta(pos.x, target.x, WORLD.w);
  const dy = shortestDelta(pos.y, target.y, WORLD.h);
  const len = Math.hypot(dx, dy); // > 0: the center is always inside the Landing_Ellipse
  return { x: dx / len, y: dy / len };
}

/**
 * Input_Vector for this Sim_Step and the target that remains engaged.
 * Non-zero manual input cancels the autopilot (Req 11.10). Arrival, meaning a zero
 * steer inside the Landing_Ellipse, hands the release-to-land rule a zero input and
 * disengages (Req 11.8).
 */
export function resolveInput(
  manual: Vec,
  target: Island | null,
  pos: Vec,
): { input: Vec; target: Island | null } {
  if (manual.x !== 0 || manual.y !== 0 || target === null) return { input: manual, target: null };
  const input = steer(pos, target);
  return { input, target: input.x === 0 && input.y === 0 ? null : target };
}
