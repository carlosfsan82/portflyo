// Sky_Model: time-of-day keyframes, `skyAt`, the greeting, the time label, and hour helpers
// (Req 9.1, 23). SKY_* lighting constants live here, not in constants.ts (design).

import { wrap } from "./math";

export type RGB = [number, number, number]; // 0–255 per channel
export type Sky = { multiply: RGB; warm: number; vignette: number };
export type SkyKeyframe = Sky & { hour: number };

/** Hours where the greeting changes: morning, afternoon, evening (Req 23.11). */
export const GREETING_HOURS = [5, 12, 18] as const;
/** Hours where the time label name changes: Sunrise, Daytime, Golden hour, Dusk, Night (Req 23.12). */
export const TIME_LABEL_HOURS = [5, 7.5, 16, 19.5, 21] as const;
export const HOUR_MAX = 24;

// Lighting (Req 23.3–23.8). Fractions are of the viewport, as noted.
export const SKY_UPDATE_S = 1;
export const SKY_WARM_RGB: Readonly<RGB> = [255, 170, 90];
export const SKY_WARM_ALPHA_SCALE = 0.35;
export const SKY_SUN_RGB: Readonly<RGB> = [255, 140, 40];
export const SKY_SUN_ALPHA_SCALE = 2.2;
export const SKY_SUN_CENTER = { x: 0.85, y: -0.1 } as const; // of viewport width, height; east
export const SKY_SUN_SWITCH_HOUR = 12; // the sun side flips here, where `warm` is 0 (Req 23.5)
export const SKY_SUN_RADIUS = 1.1; // × larger viewport side
export const SKY_VIGNETTE_RGB: Readonly<RGB> = [20, 16, 50];
export const SKY_VIGNETTE_INNER = 0.3; // × smaller viewport side, transparent inside
export const SKY_VIGNETTE_OUTER = 0.75; // × larger viewport side, full `vignette` alpha

const k = (hour: number, multiply: RGB, warm: number, vignette: number): SkyKeyframe => ({
  hour,
  multiply,
  warm,
  vignette,
});

/** Sorted by hour, from 0 to HOUR_MAX; the last equals the first (Req 23.1). */
export const SKY_KEYFRAMES: readonly Readonly<SkyKeyframe>[] = [
  k(0, [118, 132, 204], 0, 0.42),
  k(4.5, [126, 136, 206], 0, 0.38),
  k(6, [255, 226, 226], 0.16, 0.06),
  k(7.5, [255, 244, 236], 0.08, 0),
  k(9, [255, 255, 255], 0, 0),
  k(15.5, [255, 255, 255], 0, 0),
  k(17, [255, 232, 222], 0.12, 0.06),
  k(18.3, [238, 196, 206], 0.22, 0.14),
  k(19.5, [214, 170, 206], 0.16, 0.24),
  k(20.5, [150, 148, 210], 0.06, 0.34),
  k(24, [118, 132, 204], 0, 0.42),
];

// `f === 0` returns `a` exactly, so keyframe hours give the keyframe's own values.
const lerp = (a: number, b: number, f: number): number => a + (b - a) * f;

/** The sky at `hour` (finite), wrapped into [0, HOUR_MAX), linear between keyframes (Req 23.2). */
export function skyAt(hour: number): Sky {
  const h = wrap(hour, HOUR_MAX);
  let i = 0;
  while (SKY_KEYFRAMES[i + 1].hour <= h) i++; // h < HOUR_MAX = last hour, so i + 1 stays in range
  const a = SKY_KEYFRAMES[i];
  const b = SKY_KEYFRAMES[i + 1];
  const f = (h - a.hour) / (b.hour - a.hour);
  return {
    multiply: [
      lerp(a.multiply[0], b.multiply[0], f),
      lerp(a.multiply[1], b.multiply[1], f),
      lerp(a.multiply[2], b.multiply[2], f),
    ],
    warm: lerp(a.warm, b.warm, f),
    vignette: lerp(a.vignette, b.vignette, f),
  };
}

/** 1 (east, right) below SKY_SUN_SWITCH_HOUR, else −1 (west), for `hour` wrapped into [0, HOUR_MAX) (Req 23.13). */
export function sunSide(hour: number): 1 | -1 {
  return wrap(hour, HOUR_MAX) < SKY_SUN_SWITCH_HOUR ? 1 : -1;
}

export function greetingAt(hour: number): string {
  const [morning, afternoon, evening] = GREETING_HOURS;
  if (hour < morning) return "Up late?";
  if (hour < afternoon) return "Good morning!";
  if (hour < evening) return "Good afternoon!";
  return "Good evening!";
}

/** "{name} · {h}:{mm} {am|pm}" for `hour` (finite), wrapped into [0, HOUR_MAX) (Req 23.12). */
export function timeLabel(hour: number): string {
  const h = wrap(hour, HOUR_MAX);
  const [sunrise, daytime, golden, dusk, night] = TIME_LABEL_HOURS;
  const name =
    h < sunrise || h >= night
      ? "Night"
      : h < daytime
        ? "Sunrise"
        : h < golden
          ? "Daytime"
          : h < dusk
            ? "Golden hour"
            : "Dusk";
  const minutes = Math.floor(h * 60);
  const h24 = Math.floor(minutes / 60);
  const mm = String(minutes % 60).padStart(2, "0");
  return `${name} · ${h24 % 12 || 12}:${mm} ${h24 < 12 ? "am" : "pm"}`;
}

/** The visitor's local time in fractional hours, in [0, HOUR_MAX). */
export function localHour(d: Date): number {
  return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
}

/** `?hour=<finite number in [0, HOUR_MAX)>`, else null (Req 23.10). */
export function parseHourParam(search: string): number | null {
  const v = new URLSearchParams(search).get("hour");
  if (v === null || v.trim() === "") return null; // Number("") is 0
  const h = Number(v);
  return Number.isFinite(h) && h >= 0 && h < HOUR_MAX ? h : null;
}
