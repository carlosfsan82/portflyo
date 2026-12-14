// The Pixi scene: app, fixed-step frame loop, camera, ocean, and plane (design "Frame loop").
// This module is the lazy chunk; Game.svelte imports it inside onMount.

import "pixi.js/advanced-blend-modes"; // registers `soft-light` for the warm wash (D7)
import {
  Application,
  Assets,
  Container,
  Filter,
  Graphics,
  Sprite,
  Texture,
  TilingSprite,
  UPDATE_PRIORITY,
} from "pixi.js";
import type { Ticker } from "pixi.js";
import type { GameState } from "../game.svelte";
import { DEBUG_COLORS, OCEAN_DEEP, PROP_COLORS, SHADOW_TINT } from "../theme";
import { resolveInput } from "../world/autopilot";
import { GAUGE_HZ, MINIMAP_HZ, SIM_HZ, SPAWN_HEADING, T } from "../world/constants";
import {
  bankFactor,
  ease,
  landingFactor,
  move,
  readouts,
  stepFlight,
  stepsDue,
  turnToward,
  type Plane,
} from "../world/flight";
import { keysToVector } from "../world/input";
import { ellipses, landedOn, nearestIsland, stepLanding } from "../world/landing";
import { shortestDelta, wrap } from "../world/math";
import {
  localHour,
  parseHourParam,
  skyAt,
  sunSide,
  SKY_SUN_ALPHA_SCALE,
  SKY_SUN_CENTER,
  SKY_SUN_RADIUS,
  SKY_SUN_RGB,
  SKY_UPDATE_S,
  SKY_VIGNETTE_INNER,
  SKY_VIGNETTE_OUTER,
  SKY_VIGNETTE_RGB,
  SKY_WARM_ALPHA_SCALE,
  SKY_WARM_RGB,
  type RGB,
} from "../world/sky";
import { assetUrl, islandById, islands, SPAWN, WORLD, type Island, type Vec } from "../world/world";
import { buildAmbient } from "./ambient";
import { buildIslands, place9, pool9, type View } from "./islands";

const DT = 1 / SIM_HZ;
const STEP_MS = 1000 / SIM_HZ;
const PLANE_ANCHOR = { x: 16 / 32, y: 16.5 / 32 }; // visual center of the 32×32 art (Req 2.4)
const GAUGE_MS = 1000 / GAUGE_HZ;
// One write per MINI_MS while moving: at most MINIMAP_HZ, and at least MINIMAP_MIN_HZ since MINIMAP_HZ ≥ it.
const MINI_MS = 1000 / MINIMAP_HZ;
const ZERO: Vec = { x: 0, y: 0 };
// Req 8.6: focus here zeroes input; the open Info_Panel is the only `dialog`.
const TYPING = "input, textarea, dialog[open]";
const SKY_MS = SKY_UPDATE_S * 1000;
const SKY_BAKE_DIV = 4; // D7: gradient textures are baked at ¼ viewport size

const hex = ([r, g, b]: Readonly<RGB>): number => (r << 16) | (g << 8) | b;
/** Channel `i` from `a` to `b` at `f`, rounded. Module level, so the sky lerp makes no closure. */
const mix = (a: Readonly<RGB>, b: Readonly<RGB>, i: number, f: number): number =>
  Math.round(a[i] + (b[i] - a[i]) * f);

/**
 * D7: a radial gradient of `rgb` from alpha `a0` at radius `r0` to `a1` at `r1` around (cx, cy),
 * baked for a w×h CSS px viewport at 1/SKY_BAKE_DIV size. Show it at scale SKY_BAKE_DIV.
 */
function gradient(
  w: number,
  h: number,
  cx: number,
  cy: number,
  r0: number,
  r1: number,
  rgb: Readonly<RGB>,
  a0: number,
  a1: number,
): Texture {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.ceil(w / SKY_BAKE_DIV));
  canvas.height = Math.max(1, Math.ceil(h / SKY_BAKE_DIV));
  const ctx = canvas.getContext("2d")!;
  ctx.scale(1 / SKY_BAKE_DIV, 1 / SKY_BAKE_DIV);
  const g = ctx.createRadialGradient(cx, cy, r0, cx, cy, r1);
  const [r, gr, b] = rgb;
  g.addColorStop(0, `rgba(${r},${gr},${b},${a0})`);
  g.addColorStop(1, `rgba(${r},${gr},${b},${a1})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  return Texture.from(canvas, true); // skipCache: the caller destroys it on rebake
}

/**
 * `?debug` overlay (Req 19.5): world bounds, both ellipses of every island, FPS, and the
 * island-art texture memory from `textureBytes`.
 */
function buildDebug(
  game: GameState,
  textureBytes: () => number,
): {
  layer: Container;
  update(cam: Vec, view: View, deltaMS: number): void;
} {
  const layer = new Container();
  const stroke = (color: number) => ({ width: 1, color });
  const bounds = pool9(layer, () =>
    new Graphics()
      .rect(-WORLD.w / 2, -WORLD.h / 2, WORLD.w, WORLD.h)
      .stroke(stroke(DEBUG_COLORS.bounds)),
  );
  const rings = islands.map((i) => ({ i, pool: pool9(layer, () => new Graphics()) }));
  // Redrawn once per second so live tuning of the margins shows up.
  const draw = (): void => {
    for (const { i, pool } of rings) {
      const { approach, landing } = ellipses(i);
      for (const g of pool) {
        g.clear()
          .ellipse(0, 0, ...approach)
          .stroke(stroke(DEBUG_COLORS.approach))
          .ellipse(0, 0, ...landing)
          .stroke(stroke(DEBUG_COLORS.landing));
      }
    }
  };
  draw();
  let frames = 0;
  let ms = 0;
  return {
    layer,
    update(cam, view, deltaMS) {
      const bx = shortestDelta(cam.x, WORLD.w / 2, WORLD.w);
      place9(
        bounds,
        bx,
        shortestDelta(cam.y, WORLD.h / 2, WORLD.h),
        WORLD.w / 2,
        WORLD.h / 2,
        view,
      );
      for (const { i, pool } of rings) {
        const [rx, ry] = ellipses(i).approach;
        const dx = shortestDelta(cam.x, i.x, WORLD.w);
        place9(pool, dx, shortestDelta(cam.y, i.y, WORLD.h), rx, ry, view);
      }
      frames++;
      ms += deltaMS;
      if (ms >= 1000) {
        game.debug = { fps: Math.round((frames * 1000) / ms), textureBytes: textureBytes() };
        frames = 0;
        ms = 0;
        draw();
      }
    },
  };
}

/** Builds the scene into `host` and starts the loop. Resolves to a teardown function. */
export async function start(
  host: HTMLElement,
  game: GameState,
  opts: { reducedMotion: boolean; coarse: boolean; startIsland?: string },
): Promise<() => void> {
  // Loaded before the app exists, so a rejection leaves nothing to clean up.
  const tex = await Assets.load<Texture>([
    "/plane.png",
    ...islands.map((i) => assetUrl(i, "frame0.png")),
  ]);
  for (const t of Object.values(tex)) t.source.scaleMode = "nearest";
  const planeTex = tex["/plane.png"];

  // The soft-light blend is a filter pass; at the default resolution 1 it would blur the
  // whole world on high-DPI screens. Blend filters are created on first use, after this.
  Filter.defaultOptions.resolution = "inherit";
  const app = new Application();
  await app.init({
    antialias: false,
    roundPixels: true,
    resolution: devicePixelRatio,
    autoDensity: true,
    resizeTo: window,
    preference: "webgl",
    useBackBuffer: true, // soft-light reads the back buffer on WebGL (D7)
  });
  host.appendChild(app.canvas);

  // Draw order: the tinted world (ocean, sparkles, boats, islands, approach highlight, cloud
  // shadows, plane shadow, plane, propeller, clouds, birds), then the lighting overlays (warm,
  // sun, vignette), then debug on top (D7, Req 23.7).
  const ocean = new TilingSprite({
    texture: Texture.WHITE,
    width: app.screen.width,
    height: app.screen.height,
    tint: OCEAN_DEEP,
  });
  const layer = new Container();
  const isles = buildIslands(tex);
  const shadow = new Sprite({ texture: planeTex, anchor: PLANE_ANCHOR, tint: SHADOW_TINT });
  const sprite = new Sprite({ texture: planeTex, anchor: PLANE_ANCHOR });
  const prop = new Sprite({ texture: Texture.WHITE, anchor: 0.5 });
  const ambient = buildAmbient();
  layer.addChild(ambient.water, isles.layer, ambient.shadows, shadow, sprite, prop, ambient.sky);
  const world = new Container(); // its tint is the sky multiply (Req 23.3)
  world.addChild(ocean, layer);
  const warm = new Sprite({ texture: Texture.WHITE, tint: hex(SKY_WARM_RGB) });
  warm.blendMode = "soft-light";
  // D7: anchored on the viewport center line, so a negative scale.x mirrors the glow west.
  const sun = new Sprite({ anchor: { x: 0.5, y: 0 } });
  sun.blendMode = "screen";
  const vignette = new Sprite();
  sun.scale.set(SKY_BAKE_DIV);
  vignette.scale.set(SKY_BAKE_DIV);
  app.stage.addChild(world, warm, sun, vignette);
  // Req 19.6: nothing is built without ?debug.
  const debug = new URLSearchParams(location.search).has("debug")
    ? buildDebug(game, isles.textureBytes)
    : undefined;
  if (debug) {
    app.stage.addChild(debug.layer);
    // Read by e2e/perf.spec.ts (Req 18.10); a getter, so the value is always current.
    Object.assign(window, {
      __portflyo: {
        get peakTextureBytes() {
          return isles.peakTextureBytes();
        },
      },
    });
  }

  // D7: the two gradients are re-baked on resize only; the old textures are destroyed.
  let baked: Texture[] = [];
  const resize = (w: number, h: number): void => {
    ocean.setSize(w, h);
    warm.setSize(w, h);
    sun.x = w / 2;
    const old = baked;
    const big = Math.max(w, h);
    baked = [
      gradient(
        w,
        h,
        SKY_SUN_CENTER.x * w,
        SKY_SUN_CENTER.y * h,
        0,
        SKY_SUN_RADIUS * big,
        SKY_SUN_RGB,
        1,
        0,
      ),
      gradient(
        w,
        h,
        w / 2,
        h / 2,
        SKY_VIGNETTE_INNER * Math.min(w, h),
        SKY_VIGNETTE_OUTER * big,
        SKY_VIGNETTE_RGB,
        0,
        1,
      ),
    ];
    [sun.texture, vignette.texture] = baked;
    for (const t of old) t.destroy(true);
  };
  resize(app.screen.width, app.screen.height);
  app.renderer.on("resize", resize);

  // D7, Req 23.8–23.10: skyAt runs at most once per SKY_UPDATE_S; frames in between blend
  // linearly from the previous result. `hour.fixed` is `?hour`, or the dev sky clock (13.7).
  const hour = { fixed: parseHourParam(location.search) };
  const hourNow = (): number => hour.fixed ?? localHour(new Date());
  // Req 23.8: `sunSide` is sampled with `skyAt` and blended the same way.
  const sampleSky = (h: number) => ({ ...skyAt(h), side: sunSide(h) });
  let skyFrom = sampleSky(hourNow());
  let skyTo = skyFrom;
  let skyMs = 0;
  let side: number = skyTo.side; // blended; the plane shadow falls away from it (Req 6.7)
  // Pixi setters skip unchanged values, so writing every frame costs nothing in steady light.
  const applySky = (f: number): void => {
    const a = skyFrom;
    const b = skyTo;
    side = a.side + (b.side - a.side) * f;
    // Req 23.5: the glow flips with the sampled side; `warm` is 0 at the switch hour.
    sun.scale.x = b.side * SKY_BAKE_DIV;
    const m0 = a.multiply;
    const m1 = b.multiply;
    world.tint = (mix(m0, m1, 0, f) << 16) | (mix(m0, m1, 1, f) << 8) | mix(m0, m1, 2, f);
    const w = a.warm + (b.warm - a.warm) * f;
    const v = a.vignette + (b.vignette - a.vignette) * f;
    warm.alpha = w * SKY_WARM_ALPHA_SCALE;
    sun.alpha = w * SKY_SUN_ALPHA_SCALE;
    vignette.alpha = v;
    warm.visible = w > 0;
    sun.visible = w > 0;
    vignette.visible = v > 0;
  };
  applySky(1); // Req 23.9: the first frame is lit at once

  // Plain loop-owned state (Req 18.2).
  const plane: Plane = { x: SPAWN.x, y: SPAWN.y, vx: 0, vy: 0, heading: SPAWN_HEADING, alt: 1 };
  const prev = { x: plane.x, y: plane.y };
  const clock = { t: 0 };
  const cam = { x: plane.x, y: plane.y, offsetY: 0 }; // offsetY in CSS px (D12)
  const view: View = { w: 0, h: 0 }; // viewport in world px
  let land = landedOn();
  const v0 = { x: 0, y: 0 }; // velocity on entering `landing`
  let acc = 0;
  let gaugeMs = GAUGE_MS; // write the first readout on the first frame
  let miniMs = MINI_MS; // and the first minimap position
  let turnRate = 0;
  let pilot: Island | null = null; // autopilot target
  const tick = { type: "tick" as const, pos: plane, input: false }; // reused every step

  // D12: the open-panel camera offset in CSS px (negative is up).
  const panelOffset = (): number =>
    -Math.min(T.PANEL_VIEW_FRACTION * app.screen.height, T.PANEL_VIEW_MAX_PX) / 2;

  // D3: a reset to `landed` on `id`, not a transition: teleport and deep-link starts.
  const landOn = (id: string): void => {
    land = landedOn(id);
    const i = islandById(id)!;
    plane.x = prev.x = i.x;
    plane.y = prev.y = i.y;
    plane.vx = plane.vy = plane.alt = 0;
    pilot = null;
    cam.offsetY = panelOffset();
  };
  // Req 14.3: a deep link is landed from the first frame; GameState already says so.
  if (opts.startIsland) landOn(opts.startIsland);

  // ponytail: render code allocates nothing per frame, but the pure world helpers it calls
  // (stepsDue, keysToVector, resolveInput, stepLanding, cloudPeriod) return a few small objects
  // per step, which die young. If the perf test (Req 18.1) shows GC pauses, give them out-params.
  const step = (): void => {
    prev.x = plane.x;
    prev.y = plane.y;
    const was = land;
    const { takeoff, heading, flyTo, teleport } = game.cmd;
    game.cmd.takeoff = false;
    game.cmd.heading = null;
    game.cmd.flyTo = null;
    game.cmd.teleport = null;
    if (flyTo) pilot = islandById(flyTo) ?? pilot; // sets or retargets (Req 11.8, 11.11)
    // Req 11.13, 14.3: setPhase below runs in this step.
    if (teleport) landOn(teleport);
    // D10: movement input is zero while landing or landed, or while typing (Req 8.6).
    // Req 8.1, 8.16: one source per device; coarse pointers ignore movement keys.
    const down = land.phase === "landing" || land.phase === "landed";
    const zero = down || document.activeElement?.closest(TYPING) != null;
    const manual = zero ? ZERO : opts.coarse ? game.joy : keysToVector(game.keys);
    // Req 11.9, 11.10: autopilot drives unless manual input cancels it; nothing moves while down.
    const auto = resolveInput(manual, pilot, plane);
    pilot = auto.target;
    const input = down ? ZERO : auto.input;
    const nonZero = input.x !== 0 || input.y !== 0;
    if (nonZero && !game.moved) game.moved = true; // Req 9.5
    tick.input = nonZero;
    land = stepLanding(land, tick);
    if (takeoff) {
      const from = land.phase;
      land = stepLanding(land, { type: "takeoff" });
      // D21, Req 8.19: a Key_Takeoff turns the plane at once. Set before `before` below,
      // so turnRate and the bank see no jump.
      if (from === "landed" && land.phase === "takingOff" && heading !== null) {
        plane.heading = heading;
      }
    }

    const { phase } = land;
    const grounded = phase === "landing" || phase === "landed";
    if (phase === "landing") {
      if (was.phase !== "landing") {
        v0.x = plane.vx;
        v0.y = plane.vy;
      }
      const k = landingFactor((land.ticks * STEP_MS) / T.LANDING_MS);
      plane.vx = v0.x * k;
      plane.vy = v0.y * k;
    } else if (phase === "landed") {
      plane.vx = 0;
      plane.vy = 0;
    } else stepFlight(plane, input, phase === "approaching");
    move(plane);

    // D4 easing; the heading holds while landing and landed (Req 7.7).
    const before = plane.heading;
    if (!grounded && (plane.vx !== 0 || plane.vy !== 0)) {
      const target = Math.atan2(plane.vx, -plane.vy);
      plane.heading = turnToward(plane.heading, target, T.HEADING_RATE, DT);
    }
    turnRate = (plane.heading - before) / DT;
    plane.alt = grounded
      ? ease(plane.alt, 0, T.ALT_LAND_RATE, DT)
      : ease(plane.alt, 1, T.ALT_FLY_RATE, DT);
    // D12: lift the plane above the open panel (Req 4.13–4.15).
    const camTarget = phase === "landed" ? panelOffset() : 0;
    cam.offsetY = opts.reducedMotion
      ? camTarget
      : ease(cam.offsetY, camTarget, T.CAMERA_OFFSET_RATE, DT);
    clock.t += DT;
    if (phase !== was.phase || land.island !== was.island) game.setPhase(phase, land.island);
  };

  const render = (alpha: number): void => {
    // D5: interpolate between the last two steps across seams; D19: the camera is that point.
    cam.x = wrap(prev.x + shortestDelta(prev.x, plane.x, WORLD.w) * alpha, WORLD.w);
    cam.y = wrap(prev.y + shortestDelta(prev.y, plane.y, WORLD.h) * alpha, WORLD.h);
    const zoom = T.ZOOM_DEFAULT;
    ocean.tilePosition.set(-cam.x * zoom, -cam.y * zoom);
    layer.position.set(
      Math.round(app.screen.width / 2),
      Math.round(app.screen.height / 2 + cam.offsetY),
    );
    layer.scale.set(zoom);
    view.w = app.screen.width / zoom;
    view.h = app.screen.height / zoom;
    // The clock is interpolated like the camera, so drift stays smooth above SIM_HZ.
    const t = clock.t + alpha * DT;
    const approaching = land.phase === "approaching" ? land.island : null;
    isles.update(cam, view, approaching, t, opts.reducedMotion);
    ambient.update(cam, view, t, opts.reducedMotion, side);

    // The plane sits at the camera, so its layer offset is 0 plus visual-only effects.
    const { heading: h, alt } = plane;
    const s = T.PLANE_SCALE_MIN + (1 - T.PLANE_SCALE_MIN) * alt;
    const bank = opts.reducedMotion ? 1 : bankFactor(turnRate);
    const bob = opts.reducedMotion ? 0 : Math.sin(clock.t * T.BOB_FREQ) * T.BOB_AMP * alt;
    sprite.position.set(0, bob);
    sprite.rotation = h;
    sprite.scale.set(s * bank, s);

    const off = T.SHADOW_BASE + T.SHADOW_ALT * alt;
    shadow.position.set(-side * off, off);
    shadow.rotation = h;
    shadow.scale.set(s * T.SHADOW_SCALE * bank, s * T.SHADOW_SCALE);
    shadow.alpha = T.SHADOW_ALPHA;

    prop.visible = alt > T.PROP_MIN_ALT;
    prop.position.set(Math.sin(h) * T.PROP_OFFSET_PX, bob - Math.cos(h) * T.PROP_OFFSET_PX);
    prop.rotation = h;
    prop.setSize(T.PROP_SIZE.w, T.PROP_SIZE.h);
    prop.tint = PROP_COLORS[opts.reducedMotion ? 0 : Math.floor(clock.t * T.PROP_HZ) % 2];
  };

  const frame = (ticker: Ticker): void => {
    try {
      skyMs += ticker.deltaMS;
      if (skyMs >= SKY_MS) {
        skyMs = 0;
        skyFrom = skyTo;
        skyTo = sampleSky(hourNow());
      }
      // Req 17.1: single steps under Reduced_Motion.
      applySky(opts.reducedMotion ? 1 : skyMs / SKY_MS);
      const due = stepsDue(acc, ticker.deltaMS);
      acc = due.accMs;
      for (let i = 0; i < due.steps; i++) step();
      render(acc / STEP_MS);
      // D17: at most GAUGE_HZ, and only when a readout changed (Req 18.4, 18.8).
      gaugeMs += ticker.deltaMS;
      if (gaugeMs >= GAUGE_MS) {
        gaugeMs = 0;
        const r = readouts(plane, land.phase, clock.t);
        const o = game.inst;
        if (
          r.kt !== o.kt ||
          r.ft !== o.ft ||
          r.heading !== o.heading ||
          r.spdLit !== o.spdLit ||
          r.altLit !== o.altLit
        ) {
          game.inst = r;
        }
      }
      // Req 11.6, 18.3, 18.4: minimap position only when it moved, nearest only on change.
      miniMs += ticker.deltaMS;
      if (miniMs >= MINI_MS) {
        miniMs = 0;
        const m = game.mini;
        if (m.x !== cam.x || m.y !== cam.y || m.heading !== plane.heading) {
          game.mini = { x: cam.x, y: cam.y, heading: plane.heading };
        }
        const near = nearestIsland(cam).id;
        if (near !== game.nearest) game.nearest = near;
        // D13; Req 26.7: no sheets before the first move, so first-visit transfer fits (Req 18.5).
        if (game.moved) isles.syncSheets(cam, view, clock.t);
      }
      if (debug) {
        debug.layer.position.copyFrom(layer.position);
        debug.layer.scale.copyFrom(layer.scale);
        debug.update(cam, view, ticker.deltaMS);
      }
    } catch (e) {
      console.error(e);
      app.ticker.stop();
      game.failed = true;
    }
  };
  app.ticker.add(frame);
  // UTILITY runs after the app's render listener, so the first frame is on screen.
  app.ticker.addOnce(() => (game.loading = false), undefined, UPDATE_PRIORITY.UTILITY);

  // Req 4.9: follow devicePixelRatio changes (zoom and plane position are unaffected).
  let dpr = matchMedia(`(resolution: ${devicePixelRatio}dppx)`);
  const onDpr = (): void => {
    app.renderer.resolution = devicePixelRatio;
    dpr.removeEventListener("change", onDpr);
    dpr = matchMedia(`(resolution: ${devicePixelRatio}dppx)`);
    dpr.addEventListener("change", onDpr);
  };
  dpr.addEventListener("change", onDpr);

  // Req 19.4: the DEV guard lets the production build drop Tweakpane entirely.
  let pane: { dispose(): void } | undefined;
  if (import.meta.env.DEV) {
    const { tune } = await import("./tuning");
    pane = tune(hour, hourNow);
  }

  return () => {
    pane?.dispose();
    dpr.removeEventListener("change", onDpr);
    app.ticker.remove(frame);
    app.destroy(true, { children: true });
    isles.destroy();
    ambient.destroy();
    for (const t of baked) t.destroy(true);
  };
}
