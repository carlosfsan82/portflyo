<script lang="ts">
  import "@fontsource/pixelify-sans/500.css";
  import "@fontsource/pixelify-sans/700.css";
  import "@fontsource/lexend/400.css";
  import "@fontsource/lexend/600.css";
  import "../app.css";
  import { page } from "$app/state";
  import Game from "../lib/ui/Game.svelte";
  import type { LayoutProps } from "./$types";

  let { children }: LayoutProps = $props();

  // `page.route` and `page.error` describe the last real navigation; shallow moves don't touch
  // them, and /boring and error pages are always real navigations.
  const boring = $derived(page.route.id === "/boring");
</script>

<!-- Req 14.10: the first focusable element everywhere except /boring. -->
{#if !boring}
  <a class="skip px" href="/boring">Skip to the boring view</a>
{/if}

<!-- Req 15.2, 14.11: /boring and error pages mount no canvas or HUD and request no Pixi chunk.
     Mounted once otherwise, so navigation keeps the same canvas (Req 14.2). -->
{#if !boring && !page.error}
  <Game startIsland={page.data.island} />
{/if}

{@render children()}

<style>
  .skip {
    position: fixed;
    top: 14px;
    left: 14px;
    z-index: 10;
    padding: 8px 12px;
    font-weight: 700;
    color: var(--card-ink);
    text-decoration: none;
  }

  /* Visually hidden until focused; clip-path also hides the frame's shadow. */
  .skip:not(:focus) {
    width: 1px;
    height: 1px;
    padding: 0;
    overflow: hidden;
    white-space: nowrap;
    clip-path: inset(50%);
  }
</style>
