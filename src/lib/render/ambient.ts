// Ambient life (Req 16): sparkles, boats, cloud shadows, clouds, and birds. Every placement
// comes from Decor (Req 16.21); pools are built once and toggled only through `visible` (Req 5.6).

import { Color, Container, Graphics, GraphicsContext, Sprite, Texture } from "pixi.js";
import {
  BIRD_COLOR,
  BOAT_CABIN_COLOR,
  BOAT_HULL_COLOR,
  BOAT_SAIL_COLORS,
  BOAT_TRIM_COLOR,
  BOAT_WAKE_COLOR,
  CLOUD_COLOR,
  CLOUD_SHADE_COLOR,
  CLOUD_SHADOW_COLOR,
  SPARKLE_COLOR,
} from "../theme";
import {
  BIRD_FLAP_HZ,
  BIRD_FLOCK_SIZE,
  BIRD_LIFETIME_S,
  BOAT_WAKE_LINES,
  CLOUD_BLOCK_PX,
  T,
} from "../world/constants";
import { cloudPeriod, placeDecor, type Boat, type Flock } from "../world/decor";
import { shortestDelta } from "../world/math";
import { WORLD, type Vec } from "../world/world";
import { place9, pool9, type View } from "./islands";

const SPARKLE_PX = 2; // world px square
const SPARKLE_ALPHA = 0.8; // at the top of the twinkle
const SPARKLE_RATE = 2; // rad/s
const BOAT_HALF_PX = 24; // culling half-size; covers the largest hull, rig, and wake
const BOAT_WAKE_ALPHA = 0.6;
const BIRD_GAP_PX = 8; // V-formation spacing
const BIRD_HALF_PX = 4; // culling half-size
// ponytail: slots for the flocks one lifetime can hold at the shortest interval, read once at
// load. If BIRD_INTERVAL_S is tuned shorter, a flock that finds no free slot is skipped.
const FLOCK_SLOTS = Math.ceil(BIRD_LIFETIME_S / T.BIRD_INTERVAL_S[0]) + 1;

// Boat art is a side view with the bow to the west (−x), the deck at y = 0, the hull below
// it, and the rig above it. One world px per unit.

/** Hull rows from the deck down; the bow tapers faster than the stern, with a raised tip. */
const hull = (c: GraphicsContext, half: number, depth: number): GraphicsContext => {
  for (let k = 0; k < depth; k++) c.rect(-half + 2 * k, k, 2 * half - 3 * k, 1);
  return c.rect(-half - 2, -1, 3, 1);
};

/** A stepped triangular sail beside the mast at x = m, widest at its foot; dir +1 aft, −1 forward. */
const jib = (
  c: GraphicsContext,
  m: number,
  top: number,
  foot: number,
  w: number,
  dir: 1 | -1,
): GraphicsContext => {
  for (let y = top; y < foot; y++) {
    const s = Math.max(1, Math.round((w * (y - top + 1)) / (foot - top)));
    c.rect(dir > 0 ? m + 1 : m - s, y, s, 1);
  }
  return c;
};

/** The BOAT_KINDS variants, each drawn with sail color `s`. */
const BOAT_ART: readonly ((c: GraphicsContext, s: number) => number)[] = [
  // Dinghy: one mast, one mainsail.
  (c, s) => {
    hull(c, 8, 3).fill(BOAT_HULL_COLOR);
    jib(c, -1, -12, -1, 7, 1).fill(s);
    c.rect(-1, -13, 1, 13).fill(BOAT_TRIM_COLOR);
    return 8;
  },
  // Sloop: a mainsail and a jib, with a small cabin.
  (c, s) => {
    hull(c, 11, 4).rect(1, -3, 7, 3).fill(BOAT_HULL_COLOR);
    c.rect(2, -2, 5, 1).fill(BOAT_CABIN_COLOR);
    jib(c, -2, -18, -4, 10, 1);
    jib(c, -2, -16, -1, 7, -1).fill(s);
    c.rect(-2, -19, 1, 19).fill(BOAT_TRIM_COLOR);
    return 11;
  },
  // Square-rigger: one bellied square sail on a yard, a pennant, and a raised stern.
  (c, s) => {
    hull(c, 13, 4).rect(7, -3, 6, 3).fill(BOAT_HULL_COLOR);
    c.rect(-5, -18, 11, 13).rect(-6, -15, 13, 7).rect(1, -21, 3, 1).fill(s);
    c.rect(0, -21, 1, 21).rect(-6, -19, 13, 1).fill(BOAT_TRIM_COLOR);
    return 13;
  },
];

/** One boat context: the art, then BOAT_WAKE_LINES lines fanning back from the stern. */
function boatContext(kind: number, sail: number): GraphicsContext {
  const c = new GraphicsContext();
  const half = BOAT_ART[kind](c, sail);
  for (let k = 0; k < BOAT_WAKE_LINES; k++) c.rect(half + 1 + 2 * k, 1 + k, 4, 1);
  return c.fill({ color: BOAT_WAKE_COLOR, alpha: BOAT_WAKE_ALPHA });
}

/**
 * Points the bow along the lane. Horizontal lanes use the art as drawn (sail up), vertical
 * lanes a quarter turn (bow north, sail to the right). Boats going east or south are
 * mirrored (scale.x = −1, applied before the turn), so the wake still trails behind.
 * Quarter turns and ±1 scales only, so the pixel art stays on the grid.
 */
const boatPose = ({ lane, speed }: Boat): { rotation: number; scale: Vec } => ({
  rotation: lane.axis === "x" ? 0 : Math.PI / 2,
  scale: { x: speed > 0 ? -1 : 1, y: 1 },
});

/**
 * The ambient layers and their per-frame update. Add `water` below the islands, `shadows`
 * between the approach highlight and the plane shadow, and `sky` above the propeller.
 */
export function buildAmbient(): {
  water: Container;
  shadows: Container;
  sky: Container;
  update(cam: Vec, view: View, t: number, reducedMotion: boolean, side: number): void;
  destroy(): void;
} {
  const decor = placeDecor();
  const water = new Container();
  const shadows = new Container({ tint: CLOUD_SHADOW_COLOR });
  const clouds = new Container();
  const birdLayer = new Container();
  const sky = new Container();
  sky.addChild(clouds, birdLayer);

  const sparkles = decor.sparkles.map((s) => ({
    s,
    pool: pool9(water, () => {
      const p = new Sprite({ texture: Texture.WHITE, anchor: 0.5, tint: SPARKLE_COLOR });
      p.setSize(SPARKLE_PX);
      return p;
    }),
  }));

  const boatCtx = BOAT_ART.map((_, kind) => BOAT_SAIL_COLORS.map((s) => boatContext(kind, s)));
  const boats = decor.boats.map((b) => {
    const look = { context: boatCtx[b.kind][b.sail], ...boatPose(b) };
    return { b, pool: pool9(water, () => new Graphics(look)) };
  });

  // One small canvas texture per cloud, painted once in two flat shades with nearest scaling.
  // The shadow reuses it; at CLOUD_SHADOW_ALPHA the two shades are indistinguishable.
  const fill = [new Color(CLOUD_COLOR).toHex(), new Color(CLOUD_SHADE_COLOR).toHex()];
  const cloudTex: Texture[] = [];
  const cloudList = decor.clouds.map((c) => {
    const canvas = document.createElement("canvas");
    canvas.width = c.cols * CLOUD_BLOCK_PX;
    canvas.height = c.rows * CLOUD_BLOCK_PX;
    const ctx = canvas.getContext("2d")!;
    for (const b of c.blocks) {
      ctx.fillStyle = fill[b.lower ? 1 : 0];
      ctx.fillRect(b.x * CLOUD_BLOCK_PX, b.y * CLOUD_BLOCK_PX, CLOUD_BLOCK_PX, CLOUD_BLOCK_PX);
    }
    const texture = Texture.from(canvas);
    texture.source.scaleMode = "nearest";
    cloudTex.push(texture);
    return {
      c,
      halfW: canvas.width / 2,
      halfH: canvas.height / 2,
      pool: pool9(clouds, () => new Sprite({ texture, anchor: 0.5 })),
      shade: pool9(shadows, () => new Sprite({ texture, anchor: 0.5 })),
    };
  });

  // A "v" that flips to "^" for the 2-frame wing flap (Req 16.19).
  const birdCtx = new GraphicsContext()
    .rect(-3, -1, 1, 1)
    .rect(3, -1, 1, 1)
    .rect(-2, 0, 2, 1)
    .rect(1, 0, 2, 1)
    .rect(0, 1, 1, 1)
    .fill(BIRD_COLOR);
  const bird9 = (): Graphics[] => pool9(birdLayer, () => new Graphics(birdCtx));
  const slots = Array.from({ length: FLOCK_SLOTS }, () => ({
    born: 0,
    flock: null as Flock | null, // null while the slot is free
    birds: Array.from({ length: BIRD_FLOCK_SIZE[1] }, bird9),
  }));

  // Ambient time: the World_Clock with Reduced_Motion spans left out, so everything already
  // on screen holds still under it (Req 17.1).
  let at = 0;
  let lastT = 0;
  let nextFlockAt = 0;

  // Built once, not per frame, so `update` creates no closures.
  const near = (
    cam: Vec,
    view: View,
    x: number,
    y: number,
    pool: readonly Container[],
    half: number,
  ): void =>
    place9(
      pool,
      shortestDelta(cam.x, x, WORLD.w),
      shortestDelta(cam.y, y, WORLD.h),
      half,
      half,
      view,
    );

  return {
    water,
    shadows,
    sky,
    update(cam, view, t, reducedMotion, side) {
      if (!reducedMotion) at += t - lastT;
      lastT = t;

      for (const { s, pool } of sparkles) {
        near(cam, view, s.x, s.y, pool, SPARKLE_PX / 2);
        const a = SPARKLE_ALPHA * (0.5 + 0.5 * Math.sin(at * SPARKLE_RATE + s.phase));
        for (const p of pool) if (p.visible) p.alpha = a;
      }

      // shortestDelta wraps, so this is wrap(start + speed · t, size) on the lane axis.
      for (const { b, pool } of boats) {
        const along = b.start + b.speed * at;
        const horizontal = b.lane.axis === "x";
        near(
          cam,
          view,
          horizontal ? along : b.lane.at,
          horizontal ? b.lane.at : along,
          pool,
          BOAT_HALF_PX,
        );
      }

      // Design "Seams and tiling": wrap(cloud + drift · t − cam · CLOUD_PARALLAX, CLOUD_PERIOD).
      // Shadows take the same offset plus CLOUD_SHADOW_OFFSET, away from the sun (Req 16.7).
      const period = cloudPeriod();
      const k = T.CLOUD_PARALLAX;
      const sx = -side * T.CLOUD_SHADOW_OFFSET.x;
      const sy = T.CLOUD_SHADOW_OFFSET.y;
      clouds.alpha = T.CLOUD_ALPHA;
      shadows.alpha = T.CLOUD_SHADOW_ALPHA;
      for (const { c, halfW, halfH, pool, shade } of cloudList) {
        const dx = shortestDelta(cam.x * k, c.x + c.drift.x * at, period.w);
        const dy = shortestDelta(cam.y * k, c.y + c.drift.y * at, period.h);
        place9(pool, dx, dy, halfW, halfH, view, period);
        place9(shade, dx + sx, dy + sy, halfW, halfH, view, period);
      }

      // Req 16.8: no new flocks under Reduced_Motion. The flock's delay is the wait to the next.
      if (!reducedMotion && at >= nextFlockAt) {
        const f = decor.nextFlock(cam);
        nextFlockAt = at + f.delayS;
        const slot = slots.find((s) => !s.flock);
        if (slot) {
          slot.flock = f;
          slot.born = at;
        }
      }
      for (const s of slots) {
        const age = at - s.born;
        if (s.flock && age >= BIRD_LIFETIME_S) s.flock = null; // back to the pool (Req 16.19)
        const f = s.flock;
        for (let i = 0; i < s.birds.length; i++) {
          const pool = s.birds[i];
          if (!f || i >= f.size) {
            for (const g of pool) g.visible = false;
            continue;
          }
          // A V: the leader, then pairs one gap further back and out on each side.
          const fx = Math.sin(f.heading); // forward; right is (−fy, fx)
          const fy = -Math.cos(f.heading);
          const row = Math.ceil(i / 2);
          const back = T.BIRD_SPEED * age - row * BIRD_GAP_PX;
          const out = (i % 2 ? row : -row) * BIRD_GAP_PX;
          const x = f.pos.x + fx * back - fy * out;
          const y = f.pos.y + fy * back + fx * out;
          near(cam, view, x, y, pool, BIRD_HALF_PX);
          const flap = Math.floor(at * BIRD_FLAP_HZ + i / 2) % 2 ? -1 : 1;
          for (const g of pool) g.scale.y = flap;
        }
      }
    },
    // The display objects go with the app; the shared contexts and textures are not owned by any of them.
    destroy() {
      for (const c of [...boatCtx.flat(), birdCtx]) c.destroy();
      for (const t of cloudTex) t.destroy(true);
    },
  };
}
