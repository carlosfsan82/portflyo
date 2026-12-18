<script lang="ts">
  import type { GameState } from "../game.svelte";
  import {
    EDGE_OFFSET_MOBILE_PX,
    EDGE_OFFSET_PX,
    TOAST_DESKTOP_DELAY_MS,
  } from "../world/constants";
  import { islandById } from "../world/world";
  import ApproachToast from "./ApproachToast.svelte";
  import Compass from "./Compass.svelte";
  import Gauges from "./Gauges.svelte";
  import Minimap from "./Minimap.svelte";
  import WelcomeBanner from "./WelcomeBanner.svelte";

  // `banner` is false on deep-linked starts (Req 9.8).
  let { game, banner }: { game: GameState; banner: boolean } = $props();

  let approaching = $derived(
    game.phase === "approaching" && game.island ? islandById(game.island)?.name : undefined,
  );

  // A minute after the first move with no landing, the desktop gets the toast too, until the
  // first landing. A landing inside the minute means it never shows there.
  let late = $state(false);
  $effect(() => {
    if (!game.moved) return;
    const id = setTimeout(() => (late = true), TOAST_DESKTOP_DELAY_MS);
    return () => clearTimeout(id);
  });
</script>

<!-- DOM layer above the canvas (Req 10.1). Nothing sits bottom-right: that corner is Joystick_Zone (Req 10.13). -->
<div class="hud" style:--edge="{EDGE_OFFSET_PX}px" style:--edge-m="{EDGE_OFFSET_MOBILE_PX}px">
  <!-- The one polite live region, present from first render (Req 10.6). -->
  <p class="sr" aria-live="polite">{game.announce}</p>
  <div class="top">
    <Gauges inst={game.inst} />
    <div class="center">
      <Compass heading={game.inst.heading} landed={game.phase === "landed"} />
      {#if approaching}
        <ApproachToast name={approaching} desktop={late && !game.landedOnce} />
      {/if}
    </div>
  </div>
  {#if banner}
    <WelcomeBanner moved={game.moved} />
  {/if}
  <Minimap {game} />
</div>

<style>
  .hud {
    --e: var(--edge);
    position: fixed;
    inset: 0;
    pointer-events: none;
  }

  /* Only controls take pointer input; the world gets the rest. */
  .hud :global(:is(a, button)) {
    pointer-events: auto;
  }

  /* Desktop_Layout: Gauges top-left, Compass top-center; the toast hides itself (Req 10.2, 10.4). */
  .top {
    position: absolute;
    top: calc(var(--e) + env(safe-area-inset-top));
    left: calc(var(--e) + env(safe-area-inset-left));
    right: calc(var(--e) + env(safe-area-inset-right));
    display: grid;
    /* minmax(0, …) keeps the Compass centered even when the Gauges column is squeezed. */
    grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
    align-items: start;
  }

  .center {
    /* Stays in the middle column when the Gauges are hidden on Mobile_Layout. */
    grid-column: 2;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
  }

  /* Mobile_Layout (LAYOUT_BREAKPOINT_PX): Gauges hidden, Compass and toast stay top-center (Req 10.3). */
  @media (max-width: 740px) {
    .hud {
      --e: var(--edge-m);
    }
  }
</style>
