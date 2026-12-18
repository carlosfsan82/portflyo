<script lang="ts">
  import { onMount, untrack } from "svelte";
  import { goto } from "$app/navigation";
  import { profile } from "../content/profile";
  import { GameState } from "../game.svelte";
  import { LOADER_MAX_PX } from "../world/constants";
  import { takeoffHeading } from "../world/input";
  import { islands } from "../world/world";
  import Everything from "./Everything.svelte";
  import Hud from "./Hud.svelte";
  import Joystick from "./Joystick.svelte";
  import Panel from "./Panel.svelte";

  // `startIsland`: the page loaded on that island's route (Req 14.3). Read once: later
  // moves are shallow and the loop owns them.
  let { startIsland }: { startIsland?: string } = $props();

  // One state per mount, so coming back from /boring or an error page starts fresh.
  // Built landed on a deep link, so SSR already renders the open panel (Req 14.3, 14.7).
  const game = new GameState(untrack(() => startIsland));

  // Keys the browser would use to scroll the page (Req 8.5).
  const SCROLL_KEYS = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"]);
  const NOTE = "The plane is resting today, so here's everything in one place.";

  let root = $state<HTMLElement>();
  let host = $state<HTMLDivElement>();
  // Req 8.1: coarse pointers fly by Joystick, everything else by keyboard. Set in onMount.
  let coarse = $state(false);
  let stop: (() => void) | undefined;
  let destroyed = false;

  function teardown(): void {
    stop?.();
    stop = undefined;
  }

  onMount(() => {
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    coarse = matchMedia("(pointer: coarse)").matches;
    game.nav = {
      // Shallow: the URL changes with no load or page swap (Req 7.9, 7.13). Skipped when the
      // URL already matches, e.g. after back/forward, so the forward history survives.
      go: (path) => {
        if (location.pathname !== path) void goto(path, { shallow: true });
      },
      open: (url) => window.open(url, "_blank", "noopener,noreferrer"),
    };
    // Dynamic import keeps Pixi in a lazy chunk that never runs during prerender (Req 4.1).
    import("../render/scene")
      .then(({ start }) => start(host!, game, { reducedMotion, coarse, startIsland }))
      .then((s) => {
        stop = s;
        // start() may resolve after unmount or after a failure: tear down right away.
        if (destroyed || game.failed) teardown();
      })
      .catch((e: unknown) => {
        console.error(e);
        game.failed = true;
      });
    return () => {
      destroyed = true;
      game.nav = null;
      teardown();
    };
  });

  // Back/forward across our shallow entries. In SvelteKit 3 `page.url` stays on the rendered
  // page during shallow routing, so read the browser URL. Our own goto() fires no popstate,
  // so this never reacts to a URL change the game made.
  function onpopstate(): void {
    const path = location.pathname;
    if (path === "/") {
      if (game.phase === "landed") game.cmd.takeoff = true;
      return;
    }
    const i = islands.find((i) => "route" in i && i.route === path);
    if (i && !(game.phase === "landed" && game.island === i.id)) game.cmd.teleport = i.id;
  }

  // A frame error after start() resolved stops the ticker; free the app too (Req 15.4).
  $effect(() => {
    if (game.failed) teardown();
  });

  function onkeydown(e: KeyboardEvent): void {
    game.keys.add(e.code);
    // Req 8.7: Escape takes off only while landed; otherwise it does nothing.
    if (e.code === "Escape" && game.phase === "landed") game.cmd.takeoff = true;
    // D21, Req 8.16, 8.18: a fresh movement key takes off toward the held keys, wherever focus is.
    const landedFine = !coarse && game.phase === "landed";
    const heading = landedFine ? takeoffHeading(game.keys, e.code, e.repeat) : null;
    if (heading !== null) {
      game.cmd.takeoff = true;
      game.cmd.heading = heading;
    }
    // Req 8.5, 8.21: while landed, arrows never scroll the panel; Page Up/Down and Tab still work.
    const focus = document.activeElement;
    const world = focus === document.body || focus === root;
    const arrow = landedFine && e.code.startsWith("Arrow");
    if (!game.failed && SCROLL_KEYS.has(e.code) && (world || arrow)) e.preventDefault();
  }

  function onkeyup(e: KeyboardEvent): void {
    game.keys.delete(e.code);
  }

  // Req 8.15: no stuck keys after the window or tab loses focus.
  function clearKeys(): void {
    game.keys.clear();
  }

  function onvisibilitychange(): void {
    if (document.hidden) clearKeys();
  }
</script>

<svelte:window {onkeydown} {onkeyup} {onpopstate} onblur={clearKeys} />
<svelte:document {onvisibilitychange} />

<!-- Req 15.4: no canvas or HUD, the whole portfolio on the current URL. -->
{#if game.failed}
  <Everything note={NOTE} />
{:else}
  <!-- The page's one landmark and heading, prerendered, so screen readers and crawlers learn
       whose site this is; the canvas itself is decorative. -->
  <main class="world" tabindex="-1" bind:this={root}>
    <h1 class="sr">{profile.name}</h1>
    <p class="sr">{profile.tagline}. Use the minimap to fly to an island.</p>
    <div class="host" aria-hidden="true" bind:this={host}></div>
  </main>
  <!-- Before Hud so the Minimap stacks above the zone (D18); not in the DOM on fine pointers (Req 8.9). -->
  {#if coarse}
    <Joystick {game} />
  {/if}
  <Hud {game} banner={!startIsland} />
  <!-- Req 12.6: focus returns to the world so movement keys work right away. The guard skips
       the close event from reopening the prerendered panel as a modal (Panel `sync`). -->
  <Panel
    {game}
    onclose={() => {
      if (game.phase !== "landed") root?.focus();
    }}
  />
  {#if game.debug}
    <p class="debug">
      {game.debug.fps} fps · {(game.debug.textureBytes / 2 ** 20).toFixed(1)} MB island art
    </p>
  {/if}
  {#if game.loading}
    <div class="loader px" role="status" aria-label="Loading" style:--size="{LOADER_MAX_PX}px">
      <span class="prop"></span>
    </div>
  {/if}
{/if}

<style>
  .world {
    position: fixed;
    inset: 0;
    background: var(--deep);
  }

  .host {
    position: absolute;
    inset: 0;
  }

  .host :global(canvas) {
    display: block;
  }

  .loader {
    position: fixed;
    inset: 0;
    margin: auto;
    width: var(--size);
    height: var(--size);
    display: grid;
    place-items: center;
    pointer-events: none;
  }

  /* A two-blade pixel propeller: one bar with a square hub. */
  .prop {
    position: relative;
    width: calc(100% - 8px); /* plus the 4 px ring stays within LOADER_MAX_PX */
    height: 8px;
    background: var(--clay);
    box-shadow: 0 0 0 4px var(--ink);
    animation: turn 0.4s steps(4) infinite;
  }

  .prop::after {
    content: "";
    position: absolute;
    inset: -4px calc(50% - 8px);
    background: var(--ink);
  }

  @keyframes turn {
    to {
      rotate: 180deg;
    }
  }

  /* Req 15.7: static propeller under Reduced_Motion. */
  @media (prefers-reduced-motion: reduce) {
    .prop {
      animation: none;
    }
  }

  /* ?debug only (Req 19.5). */
  .debug {
    position: fixed;
    right: 8px;
    bottom: 8px;
    margin: 0;
    padding: 2px 6px;
    font: 12px monospace;
    color: var(--foam);
    background: var(--ink);
    pointer-events: none;
  }
</style>
