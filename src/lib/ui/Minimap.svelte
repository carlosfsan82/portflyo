<script lang="ts">
  import { onMount } from "svelte";
  import { page } from "$app/state";
  import type { GameState } from "../game.svelte";
  import {
    MINIMAP_FRAME_W,
    MINIMAP_ISLAND_SCALE,
    MINIMAP_MOBILE_SIZE,
    MINIMAP_SIZE,
    MINIMAP_TARGET_PX,
    MIN_TOUCH_PX,
  } from "../world/constants";
  import { shortestDelta } from "../world/math";
  import { islands, landHalf, WORLD, type Island } from "../world/world";

  let { game }: { game: GameState } = $props();

  /** Half the plane triangle's height, in world units (about 11 px on the desktop map). */
  const PLANE_HALF = 80;
  // Req 11.2, 22.7: secret islands get no shape and no button.
  // Req 11.2: `land` is the drawn half size, so rects and buttons share it.
  const SHOWN = (islands as readonly Island[])
    .filter((i) => !i.secret)
    .map((i) => {
      const h = landHalf(i);
      return { ...i, land: { x: h.x * MINIMAP_ISLAND_SCALE, y: h.y * MINIMAP_ISLAND_SCALE } };
    });

  let reduced = false;
  const buttons: HTMLButtonElement[] = [];

  // Req 11.4: exactly one island is highlighted.
  let current = $derived(game.island ?? game.nearest);

  onMount(() => {
    reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Req 17.3: keyboard users can travel without flying.
    if (reduced && page.route.id === "/") buttons[0]?.focus();
  });

  // Req 11.8, 11.13: autopilot, or land right away under Reduced_Motion.
  function go(id: string): void {
    if (reduced) game.cmd.teleport = id;
    else game.cmd.flyTo = id;
  }
</script>

<nav
  class="minimap px"
  aria-label="Minimap"
  style:--frame-w="{MINIMAP_FRAME_W}px"
  style:--pad="{(MINIMAP_FRAME_W - MINIMAP_SIZE.w) / 2}px"
  style:--w="{MINIMAP_SIZE.w}px"
  style:--h="{MINIMAP_SIZE.h}px"
  style:--w-m="{MINIMAP_MOBILE_SIZE.w}px"
  style:--h-m="{MINIMAP_MOBILE_SIZE.h}px"
  style:--target="{MINIMAP_TARGET_PX}px"
  style:--touch="{MIN_TOUCH_PX}px"
>
  <div class="map">
    <!-- D6: world units centered on the plane; the default `meet` gives one uniform scale (Req 11.1). -->
    <svg aria-hidden="true" viewBox="{-WORLD.w / 2} {-WORLD.h / 2} {WORLD.w} {WORLD.h}">
      {#each SHOWN as i (i.id)}
        <rect
          class={{ cur: i.id === current }}
          x={shortestDelta(game.mini.x, i.x, WORLD.w) - i.land.x}
          y={shortestDelta(game.mini.y, i.y, WORLD.h) - i.land.y}
          width={i.land.x * 2}
          height={i.land.y * 2}
        />
      {/each}
      <!-- Heading is radians clockwise from north; the triangle points north at 0 (Req 11.3). -->
      <polygon
        class="plane"
        points="0,{-PLANE_HALF} {PLANE_HALF * 0.75},{PLANE_HALF} {-PLANE_HALF * 0.75},{PLANE_HALF}"
        transform="rotate({(game.mini.heading * 180) / Math.PI})"
      />
    </svg>
    <!-- ponytail: percent offsets assume the map and world aspect ratios match (under 0.5 px off). -->
    {#each SHOWN as i, n (i.id)}
      <button
        aria-label="Fly to {i.name}"
        style:left="{50 + (shortestDelta(game.mini.x, i.x, WORLD.w) * 100) / WORLD.w}%"
        style:top="{50 + (shortestDelta(game.mini.y, i.y, WORLD.h) * 100) / WORLD.h}%"
        style:width="max(var(--target), {(i.land.x * 200) / WORLD.w}%)"
        style:height="max(var(--target), {(i.land.y * 200) / WORLD.h}%)"
        onclick={() => go(i.id)}
        bind:this={buttons[n]}
      ></button>
    {/each}
  </div>
  <p class="foot">
    <a href="/boring">Boring view</a>
  </p>
</nav>

<style>
  .minimap {
    --mw: var(--w);
    --mh: var(--h);
    position: absolute;
    left: calc(var(--e) + env(safe-area-inset-left));
    bottom: calc(var(--e) + env(safe-area-inset-bottom));
    width: var(--frame-w);
    box-sizing: border-box;
    padding: var(--pad) var(--pad) 0;
    /* The whole frame box is outside the Joystick_Zone (Req 8.8, D18). */
    pointer-events: auto;
  }

  .map {
    position: relative;
    width: var(--mw);
    height: var(--mh);
    overflow: hidden;
    /* The ring sits on --deep water here, and inside each button so the clip can't cut it. */
    --focus-ring-color: var(--foam);
    --focus-ring-offset: calc(-1 * var(--focus-ring-width));
  }

  svg {
    display: block;
    width: 100%;
    height: 100%;
    background: var(--deep);
  }

  rect {
    fill: var(--grass);
  }

  .cur {
    fill: var(--sand);
  }

  .plane {
    fill: var(--coral);
    stroke: var(--ink);
    stroke-width: 2px;
    vector-effect: non-scaling-stroke;
  }

  /* Transparent targets over each island shape (D6, Req 11.7). */
  .map button {
    position: absolute;
    translate: -50% -50%;
    padding: 0;
    background: transparent;
    box-shadow: none;
    cursor: pointer;
  }

  /* Req 11.14: only the "Boring view" link, centered under the map. */
  .foot {
    display: flex;
    justify-content: center;
    margin: 0;
    font-size: 12px;
    white-space: nowrap;
  }

  /* Req 10.10: a text link with a MIN_TOUCH_PX target. */
  a {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: var(--touch);
    min-height: var(--touch);
    color: var(--card-ink);
  }

  /* Mobile_Layout (LAYOUT_BREAKPOINT_PX): smaller map (Req 10.3). */
  @media (max-width: 740px) {
    .minimap {
      --mw: var(--w-m);
      --mh: var(--h-m);
      width: auto;
    }
  }
</style>
