import type { Inst } from "./world/flight";
import type { Phase } from "./world/landing";
import { islandById, SPAWN, type Vec } from "./world/world";

/**
 * The one bridge between the Pixi frame loop and the DOM.
 * Reactive fields are written sparingly by the loop (Req 18.3);
 * `cmd` and `keys` are plain so per-frame reads cost nothing (Req 18.2).
 * Created once per `Game.svelte` mount and passed down as a prop, never a module singleton.
 */
export class GameState {
  phase = $state<Phase>("flying");
  /** The approaching or landed island id. */
  island = $state<string | null>(null);
  /** Island with the smallest `wrappedDistance` to the plane, written only on change (Req 18.3). */
  nearest = $state<string | null>(null);
  /** Minimap plane position and heading, written at most `MINIMAP_HZ` (Req 11.6, 18.4). */
  mini = $state.raw<Vec & { heading: number }>({ x: SPAWN.x, y: SPAWN.y, heading: 0 });
  /** Live region text (Req 10.6–10.9). */
  announce = $state("");
  /** Gauge and compass readouts, written at most `GAUGE_HZ` and only on change (D17). */
  inst = $state.raw<Inst>({ kt: 0, ft: 1200, heading: 0, spdLit: 0, altLit: 10 });
  /** Set once on the first non-zero Input_Vector; the Welcome_Banner fades (Req 9.5). */
  moved = $state(false);
  /** Set on the first landing, or at once on a deep link; ends the desktop Approach_Toast. */
  landedOnce = $state(false);
  loading = $state(true);
  failed = $state(false);
  /** `?debug` only, written about once per second. */
  debug = $state.raw<{ fps: number; textureBytes: number } | null>(null);
  /** Plain: DOM sets a command, the loop consumes and clears it. `heading`: Key_Takeoff only (D21). */
  cmd = {
    takeoff: false,
    heading: null as number | null,
    flyTo: null as string | null,
    teleport: null as string | null,
  };
  /** Plain: currently held keys. */
  keys = new Set<string>();
  /** Plain: the Joystick's output vector (coarse pointers only). */
  joy = { x: 0, y: 0 };
  /** Plain: browser navigation, set by Game.svelte on mount; null during SSR and in tests. */
  nav: { go(path: string): void; open(url: string): void } | null = null;

  /** A deep link starts landed, so SSR already renders the open panel (Req 14.3, 14.7). */
  constructor(startIsland?: string) {
    if (startIsland) {
      this.phase = "landed";
      this.island = startIsland;
      this.landedOnce = true;
    }
  }

  /** The loop calls this once per phase change; a repeat call changes nothing (Req 10.9). */
  setPhase(phase: Phase, island: string | null): void {
    if (phase === this.phase && island === this.island) return;
    // Veering off clears the text, so approaching the same island again is announced (Req 10.7).
    if (phase === "flying" && this.phase === "approaching") this.announce = "";
    this.phase = phase;
    this.island = island;
    const i = island ? islandById(island) : undefined;
    if (phase === "approaching" && i) this.announce = `Approaching ${i.name}`;
    if (phase === "landed" && i) {
      this.announce = `Landed on ${i.name}`;
      this.landedOnce = true;
      if (i.route) this.nav?.go(i.route); // Req 7.9
      else if (i.link) this.nav?.open(i.link); // Req 7.10: the one automatic attempt (D8)
    }
    if (phase === "takingOff") this.nav?.go("/"); // Req 7.13
  }
}
