// Sheet_Residency: which Island_Sheets to load and evict (Req 26.7, 26.8, 26.11; design D13).

import { MAX_RESIDENT_SHEETS, SHEET_LOAD_RANGE } from "./constants";
import { shortestDelta, wrappedDistance } from "./math";
import { WORLD, type Island, type Vec } from "./world";

/** A sheet that is loaded or loading, with the last `now` its island was in range. */
export type Resident = { id: string; lastIn: number };

/** `view` is the viewport size in world px (the caller converts from CSS px). */
export function residency(
  cam: Vec,
  view: { w: number; h: number },
  islands: readonly Island[],
  resident: readonly Resident[],
  now: number,
): { load: string[]; evict: string[]; resident: Resident[] } {
  const rx = SHEET_LOAD_RANGE * view.w;
  const ry = SHEET_LOAD_RANGE * view.h;
  // The nearest copy is enough: any other copy is at least as far on each axis.
  const inRange = new Set(
    islands
      .filter(
        (i) =>
          Math.abs(shortestDelta(cam.x, i.x, WORLD.w)) <= rx + i.w / 2 &&
          Math.abs(shortestDelta(cam.y, i.y, WORLD.h)) <= ry + i.h / 2,
      )
      .map((i) => i.id),
  );

  const next = resident.map((r) => ({ id: r.id, lastIn: inRange.has(r.id) ? now : r.lastIn }));
  const want = islands
    .filter((i) => inRange.has(i.id) && !next.some((r) => r.id === i.id))
    .sort((a, b) => wrappedDistance(cam, a) - wrappedDistance(cam, b));

  const load: string[] = [];
  const evict: string[] = [];
  for (const w of want) {
    // Evict before loading so loaded + loading never exceeds the cap.
    const out = next.filter((r) => !inRange.has(r.id)).sort((a, b) => a.lastIn - b.lastIn);
    const drop = Math.max(0, next.length + 1 - MAX_RESIDENT_SHEETS);
    if (out.length < drop) break; // every resident that could make room is in range
    for (const r of out.slice(0, drop)) {
      next.splice(next.indexOf(r), 1);
      evict.push(r.id);
    }
    load.push(w.id);
    next.push({ id: w.id, lastIn: now });
  }
  return { load, evict, resident: next };
}
