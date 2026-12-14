// Islands: 9 pooled copies per island at their nearest-copy offsets (design "Seams and tiling"),
// the approach highlight on the Landing_Ellipse (Req 7.3), the frame animation (Req 25.3–25.5),
// and Island_Sheet residency (Req 26.6–26.10, D13).

import {
  AnimatedSprite,
  Assets,
  Container,
  Graphics,
  type Spritesheet,
  type Texture,
  type TextureSource,
} from "pixi.js";
import { APPROACH_HIGHLIGHT } from "../theme";
import { ISLAND_FPS, ISLAND_FRAMES, T } from "../world/constants";
import { ellipses } from "../world/landing";
import { shortestDelta } from "../world/math";
import { residency, type Resident } from "../world/residency";
import { assetUrl, islands, WORLD, type Vec } from "../world/world";

type IslandEntry = (typeof islands)[number];

/** Viewport size in world px. */
export type View = { w: number; h: number };

/** 9 display objects added to `parent`, built once (Req 5.6). */
export function pool9<C extends Container>(parent: Container, make: () => C): C[] {
  const pool = Array.from({ length: 9 }, make);
  parent.addChild(...pool);
  return pool;
}

/**
 * Puts the 9 copies at the camera-relative nearest-copy offset (dx, dy) plus [−size, 0, size]
 * per axis. A copy is visible only when its box (±halfW, ±halfH) meets the viewport grown by
 * VIEW_MARGIN on every side (Req 5.5). `size` is the wrap period: WORLD, or CLOUD_PERIOD for clouds.
 */
export function place9(
  sprites: readonly Container[],
  dx: number,
  dy: number,
  halfW: number,
  halfH: number,
  view: View,
  size: { w: number; h: number } = WORLD,
): void {
  const reachX = view.w / 2 + T.VIEW_MARGIN + halfW;
  const reachY = view.h / 2 + T.VIEW_MARGIN + halfH;
  // A plain loop: this runs for every pool on every frame, so no callback closure.
  for (let k = 0; k < sprites.length; k++) {
    const s = sprites[k];
    const x = dx + ((k % 3) - 1) * size.w;
    const y = dy + (Math.floor(k / 3) - 1) * size.h;
    s.visible = Math.abs(x) < reachX && Math.abs(y) < reachY;
    if (s.visible) s.position.set(x, y);
  }
}

const bytes = (s: TextureSource): number => s.pixelWidth * s.pixelHeight * 4;

/**
 * The island layer. `tex` holds the loaded Static_Frames by `assetUrl(i, "frame0.png")`.
 * `update` runs every frame; `syncSheets` on the minimap tick (D13). `approaching` is the id of
 * the island to highlight, or null for none. Call `destroy` after the app is destroyed.
 */
export function buildIslands(tex: Record<string, Texture>): {
  layer: Container;
  update(cam: Vec, view: View, approaching: string | null, t: number, reducedMotion: boolean): void;
  syncSheets(cam: Vec, view: View, now: number): void;
  /** Island-art texture memory: resident Static_Frames and Island_Sheets (Req 18.9). */
  textureBytes: () => number;
  peakTextureBytes: () => number;
  destroy(): void;
} {
  const layer = new Container();
  const copies = islands.map((i) => {
    const still = [tex[assetUrl(i, "frame0.png")]]; // the textures while no sheet is resident
    return {
      i,
      still,
      sheet: null as Spritesheet | null,
      load: 0, // id of this island's live load; 0 when none (a stale load sees a different id)
      pool: pool9(
        layer,
        () => new AnimatedSprite({ textures: still, autoUpdate: false, anchor: 0.5 }),
      ),
    };
  });
  type Entry = (typeof copies)[number];
  const entry = (id: string): Entry => copies.find((c) => c.i.id === id)!;
  const ring = pool9(layer, () => new Graphics()); // added last, so drawn above the islands
  let ringFor: IslandEntry | undefined;
  let ringRx = 0; // ringFor's Landing_Ellipse radii
  let ringRy = 0;

  // Loaded and loading sheets, as `residency` expects (D13).
  let resident: Resident[] = [];
  const failed = new Set<string>(); // Req 26.10: never requested again this session
  const unloads = new Map<string, Promise<unknown>>(); // the last unload per island
  let seq = 0;
  const textureBytes = (): number =>
    copies.reduce(
      (n, c) => n + bytes(c.still[0].source) + (c.sheet ? bytes(c.sheet.textureSource) : 0),
      0,
    );
  let peak = textureBytes();

  const load = (c: Entry): void => {
    const id = (c.load = ++seq);
    const live = (): boolean => c.load === id;
    const url = assetUrl(c.i, "sheet.json");
    // A reload waits for the island's pending unload, so it never gets the sheet being destroyed.
    (unloads.get(c.i.id) ?? Promise.resolve())
      .then(() => (live() ? Assets.load<Spritesheet>(url) : null))
      .then((sheet) => {
        if (!sheet || !live()) return; // evicted while loading: its unload frees the sheet
        sheet.textureSource.scaleMode = "nearest";
        for (const s of c.pool) s.textures = sheet.animations.loop;
        c.sheet = sheet;
        peak = Math.max(peak, textureBytes());
      })
      .catch(() => {
        // Req 26.10: a missing or broken sheet keeps the Static_Frame, quietly.
        if (!live()) return;
        c.load = 0;
        failed.add(c.i.id);
        resident = resident.filter((r) => r.id !== c.i.id);
      });
  };

  return {
    layer,
    update(cam, view, approaching, t, reducedMotion) {
      // Req 25.3–25.5: one frame for every copy; frame 0 off screen and under Reduced_Motion.
      // Without a sheet, `totalFrames` is 1, so every copy shows the Static_Frame (Req 26.9).
      const idx = reducedMotion ? 0 : Math.floor(t * ISLAND_FPS) % ISLAND_FRAMES;
      for (const { i, pool } of copies) {
        const dx = shortestDelta(cam.x, i.x, WORLD.w);
        place9(pool, dx, shortestDelta(cam.y, i.y, WORLD.h), i.w / 2, i.h / 2, view);
        for (const s of pool) s.gotoAndStop(s.visible ? idx % s.totalFrames : 0);
      }
      // Looked up and redrawn only when the island changes, so steady frames allocate nothing;
      // a live LANDING_INSET edit shows on the next approach.
      if (approaching !== (ringFor?.id ?? null)) {
        ringFor = islands.find((i) => i.id === approaching);
        if (ringFor) {
          [ringRx, ringRy] = ellipses(ringFor).landing;
          for (const g of ring) {
            g.clear().ellipse(0, 0, ringRx, ringRy).stroke(APPROACH_HIGHLIGHT);
          }
        }
      }
      if (!ringFor) {
        for (const g of ring) g.visible = false;
        return;
      }
      const dx = shortestDelta(cam.x, ringFor.x, WORLD.w);
      place9(ring, dx, shortestDelta(cam.y, ringFor.y, WORLD.h), ringRx, ringRy, view);
    },
    syncSheets(cam, view, now) {
      const ok = islands.filter((i) => !failed.has(i.id));
      const r = residency(cam, view, ok, resident, now);
      resident = r.resident;
      // Req 26.8: every evict is under way before any load starts.
      for (const id of r.evict) {
        const c = entry(id);
        c.load = 0;
        c.sheet = null;
        for (const s of c.pool) s.textures = c.still;
        unloads.set(
          id,
          Assets.unload(assetUrl(c.i, "sheet.json")).catch(() => {}),
        );
      }
      for (const id of r.load) load(entry(id));
    },
    textureBytes,
    peakTextureBytes: () => peak,
    destroy() {
      for (const c of copies) c.load = 0; // pending loads stop or skip
      for (const r of resident)
        Assets.unload(assetUrl(entry(r.id).i, "sheet.json")).catch(() => {});
      resident = [];
    },
  };
}
