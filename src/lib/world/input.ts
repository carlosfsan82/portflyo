// Input normalization: held keys and offsets to an Input_Vector of length ≤ 1 (Req 8).

import type { Vec } from "./world";

// Keys are `KeyboardEvent.code` values: physical positions, so WASD sits under the
// left hand on any layout (AZERTY included). Game.svelte fills the set with `e.code`.
const DIRS: Readonly<Record<string, Vec>> = {
  KeyW: { x: 0, y: -1 },
  ArrowUp: { x: 0, y: -1 },
  KeyA: { x: -1, y: 0 },
  ArrowLeft: { x: -1, y: 0 },
  KeyS: { x: 0, y: 1 },
  ArrowDown: { x: 0, y: 1 },
  KeyD: { x: 1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
};

/** Sum of held directions, normalized to length 1; zero when nothing or only opposites are held. */
export function keysToVector(keys: ReadonlySet<string>): Vec {
  let x = 0;
  let y = 0;
  for (const k of keys) {
    const d = DIRS[k];
    if (d) {
      x += d.x;
      y += d.y;
    }
  }
  // Integer components mean any non-zero sum has length ≥ 1, so clamping to 1 normalizes.
  return clampLength({ x, y }, 1);
}

/** Knob offset to an Input_Vector: zero inside the dead zone, else the offset clamped to `radius` ÷ `radius`. */
export function joystickToVector(dx: number, dy: number, radius: number, deadZone: number): Vec {
  if (Math.hypot(dx, dy) < deadZone * radius) return { x: 0, y: 0 };
  const v = clampLength({ x: dx, y: dy }, radius);
  return { x: v.x / radius, y: v.y / radius };
}

/** `v` scaled down to length `max` when longer, otherwise a copy of `v`. */
export function clampLength(v: Vec, max: number): Vec {
  const len = Math.hypot(v.x, v.y);
  if (len <= max) return { x: v.x, y: v.y };
  const s = max / len;
  return { x: v.x * s, y: v.y * s };
}

/**
 * Key_Takeoff heading (D21, Req 8.18–8.20): null on a repeat or a non-Movement_Key; else the
 * heading (radians clockwise from north) of the held keys, which already include `code`, or of
 * `code` alone when opposite keys cancel.
 */
export function takeoffHeading(
  keys: ReadonlySet<string>,
  code: string,
  repeat: boolean,
): number | null {
  const own = DIRS[code];
  if (repeat || !own) return null;
  const v = keysToVector(keys);
  const d = v.x === 0 && v.y === 0 ? own : v;
  return Math.atan2(d.x, -d.y);
}
