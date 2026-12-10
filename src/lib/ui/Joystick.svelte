<script lang="ts">
  import type { GameState } from "../game.svelte";
  import {
    JOYSTICK_BASE_PX,
    JOYSTICK_KNOB_PX,
    JOYSTICK_ZONE_FRACTION,
    T,
  } from "../world/constants";
  import { clampLength, joystickToVector } from "../world/input";

  let { game }: { game: GameState } = $props();

  const RADIUS = JOYSTICK_BASE_PX / 2; // Req 8.10

  // Only shown/hidden is reactive; the pointer path writes plain values and styles (Req 18.2).
  let shown = $state(false);
  let zone: HTMLDivElement;
  let base: HTMLDivElement;
  let knob: HTMLDivElement;
  let tracked: number | null = null;
  let ox = 0;
  let oy = 0;

  function move(dx: number, dy: number): void {
    const k = clampLength({ x: dx, y: dy }, RADIUS);
    knob.style.transform = `translate(${k.x}px, ${k.y}px)`;
    const v = joystickToVector(dx, dy, RADIUS, T.JOYSTICK_DEAD_ZONE);
    game.joy.x = v.x;
    game.joy.y = v.y;
  }

  // Req 8.8, 8.12: the first pointer in the zone owns the joystick; others are ignored.
  function onpointerdown(e: PointerEvent): void {
    if (tracked !== null) return;
    tracked = e.pointerId;
    zone.setPointerCapture(e.pointerId);
    ox = e.clientX;
    oy = e.clientY;
    base.style.transform = `translate(${ox - RADIUS}px, ${oy - RADIUS}px)`;
    move(0, 0);
    shown = true;
  }

  function onpointermove(e: PointerEvent): void {
    if (e.pointerId === tracked) move(e.clientX - ox, e.clientY - oy);
  }

  // Req 8.13, 8.15: zero vector and hidden.
  function reset(): void {
    const id = tracked;
    tracked = null; // first, so the lostpointercapture this triggers is ignored
    if (id !== null && zone.hasPointerCapture(id)) zone.releasePointerCapture(id);
    game.joy.x = 0;
    game.joy.y = 0;
    shown = false;
  }

  function end(e: PointerEvent): void {
    if (e.pointerId === tracked) reset();
  }

  function onvisibilitychange(): void {
    if (document.hidden) reset();
  }
</script>

<svelte:window onblur={reset} />
<svelte:document {onvisibilitychange} />

<!-- Touch-only affordance; stacked below the Minimap, and inert under the modal panel (D18). -->
<div
  class="zone"
  aria-hidden="true"
  style:height="{JOYSTICK_ZONE_FRACTION * 100}%"
  bind:this={zone}
  {onpointerdown}
  {onpointermove}
  onpointerup={end}
  onpointercancel={end}
  onlostpointercapture={end}
>
  <div
    class="base"
    hidden={!shown}
    style:--base="{JOYSTICK_BASE_PX}px"
    style:--knob="{JOYSTICK_KNOB_PX}px"
    bind:this={base}
  >
    <div class="knob" bind:this={knob}></div>
  </div>
</div>

<style>
  .zone {
    position: fixed;
    inset: auto 0 0;
    touch-action: none;
  }

  /* Round by spec (Req 8.17); every other HUD surface stays square. */
  .base {
    position: fixed;
    top: 0;
    left: 0;
    width: var(--base);
    height: var(--base);
    box-sizing: border-box;
    border: 4px solid var(--ink);
    border-radius: 50%;
    background: rgba(223, 246, 245, 0.25);
    pointer-events: none;
  }

  .knob {
    position: absolute;
    inset: 0;
    margin: auto;
    width: var(--knob);
    height: var(--knob);
    box-sizing: border-box;
    border: 4px solid var(--ink);
    border-radius: 50%;
    background: var(--sand);
    box-shadow: 0 4px 0 var(--ink);
  }
</style>
