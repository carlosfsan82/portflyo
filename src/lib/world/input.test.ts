import { describe, expect, test } from "vite-plus/test";
import { clampLength, joystickToVector, keysToVector, takeoffHeading } from "./input";

const vec = (...keys: string[]) => keysToVector(new Set(keys));
// `code` is the newly pressed key; like Game.svelte, it is already in the held set.
const lift = (code: string, held: string[] = [], repeat = false) =>
  takeoffHeading(new Set([...held, code]), code, repeat);

describe("keysToVector", () => {
  test("maps WASD and arrows to screen directions", () => {
    expect(vec("KeyW")).toEqual({ x: 0, y: -1 });
    expect(vec("ArrowUp")).toEqual({ x: 0, y: -1 });
    expect(vec("KeyA")).toEqual({ x: -1, y: 0 });
    expect(vec("ArrowLeft")).toEqual({ x: -1, y: 0 });
    expect(vec("KeyS")).toEqual({ x: 0, y: 1 });
    expect(vec("ArrowDown")).toEqual({ x: 0, y: 1 });
    expect(vec("KeyD")).toEqual({ x: 1, y: 0 });
    expect(vec("ArrowRight")).toEqual({ x: 1, y: 0 });
  });

  test("a diagonal (two keys) has length 1 ± 0.001", () => {
    for (const keys of [
      ["KeyW", "KeyD"],
      ["ArrowDown", "ArrowLeft"],
      ["KeyW", "ArrowLeft"],
    ]) {
      const v = vec(...keys);
      expect(Math.abs(Math.hypot(v.x, v.y) - 1)).toBeLessThanOrEqual(0.001);
      expect(Math.abs(Math.abs(v.x) - Math.SQRT1_2)).toBeLessThan(1e-6);
    }
  });

  test("W+S gives 0 on y; all opposites cancel to zero", () => {
    expect(vec("KeyW", "KeyS").y).toBe(0);
    expect(vec("KeyW", "KeyS", "KeyD")).toEqual({ x: 1, y: 0 });
    expect(vec("KeyW", "KeyA", "KeyS", "KeyD")).toEqual({ x: 0, y: 0 });
  });

  test("the same direction twice (W + ArrowUp) stays length 1", () => {
    expect(vec("KeyW", "ArrowUp")).toEqual({ x: 0, y: -1 });
  });

  test("unrelated keys are ignored", () => {
    expect(vec()).toEqual({ x: 0, y: 0 });
    expect(vec("Space", "KeyQ", "w", "Enter")).toEqual({ x: 0, y: 0 });
    expect(vec("KeyD", "ShiftLeft")).toEqual({ x: 1, y: 0 });
  });
});

describe("clampLength", () => {
  test("leaves shorter vectors unchanged and scales longer ones to max", () => {
    expect(clampLength({ x: 3, y: 4 }, 10)).toEqual({ x: 3, y: 4 });
    const v = clampLength({ x: 30, y: 40 }, 10);
    expect(v.x).toBeCloseTo(6, 10);
    expect(v.y).toBeCloseTo(8, 10);
    expect(clampLength({ x: 0, y: 0 }, 1)).toEqual({ x: 0, y: 0 });
  });
});

describe("joystickToVector", () => {
  // radius 56 and dead zone 0.1 give the 5.6 px dead zone of Req 8.11.
  test("an offset inside the dead zone gives a zero vector", () => {
    expect(joystickToVector(0, 0, 56, 0.1)).toEqual({ x: 0, y: 0 });
    expect(joystickToVector(3, -4, 56, 0.1)).toEqual({ x: 0, y: 0 });
  });

  test("an offset inside the radius is divided by the radius", () => {
    expect(joystickToVector(28, 0, 56, 0.1)).toEqual({ x: 0.5, y: 0 });
  });

  test("an offset beyond the radius is clamped to length 1", () => {
    const v = joystickToVector(300, -400, 56, 0.1);
    expect(Math.hypot(v.x, v.y)).toBeCloseTo(1, 10);
    expect(v.x).toBeCloseTo(0.6, 10);
    expect(v.y).toBeCloseTo(-0.8, 10);
  });
});

describe("takeoffHeading", () => {
  test("a repeat keydown makes no Key_Takeoff", () => {
    expect(lift("KeyD", [], true)).toBeNull();
  });

  test("a key that is not a Movement_Key makes no Key_Takeoff", () => {
    expect(lift("KeyQ")).toBeNull();
    expect(lift("Space", ["KeyW"])).toBeNull();
  });

  test("KeyD alone heads east", () => {
    expect(lift("KeyD")).toBeCloseTo(Math.PI / 2, 10);
  });

  test("W held plus D heads north-east", () => {
    expect(lift("KeyD", ["KeyW"])).toBeCloseTo(Math.PI / 4, 10);
  });

  test("W held then S pressed cancels, so S's own direction wins", () => {
    expect(lift("KeyS", ["KeyW"])).toBeCloseTo(Math.PI, 10);
  });

  test("arrow keys match WASD", () => {
    expect(lift("ArrowRight")).toBe(lift("KeyD"));
    expect(lift("ArrowUp")).toBe(lift("KeyW"));
  });
});
