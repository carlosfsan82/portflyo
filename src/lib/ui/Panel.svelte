<script lang="ts">
  import { browser } from "$app/env";
  import { sections } from "../content";
  import type { GameState } from "../game.svelte";
  import {
    MIN_TOUCH_PX,
    PANEL_FADE_MS,
    PANEL_SLIDE_EASE,
    PANEL_SLIDE_EXTRA_PX,
    PANEL_SLIDE_MS,
    T,
  } from "../world/constants";
  import { islandById, type ContentIslandId } from "../world/world";
  import Section from "./Section.svelte";

  let { game, onclose }: { game: GameState; onclose: () => void } = $props();

  const titleId = $props.id();
  // `a[href]`, not `[href]`: the chip logos' SVG `<use href>` can't take focus.
  const FOCUSABLE = "button, a[href], input, select, textarea, [tabindex]:not([tabindex='-1'])";

  const isContent = (id: string): id is ContentIslandId => Object.hasOwn(sections, id);

  let island = $derived(game.island ? islandById(game.island) : undefined);

  // Open while landed; close as soon as the phase moves on, e.g. to `takingOff` (Req 7.13).
  // A prerendered `<dialog open>` is not modal, so it is reopened with showModal(), which
  // makes it modal and focuses "Take off" on a deep link (D2, Req 12.4).
  function sync(dialog: HTMLDialogElement): void {
    const landed = game.phase === "landed";
    if (landed && !dialog.matches(":modal")) {
      dialog.close();
      dialog.showModal();
    } else if (!landed && dialog.open) dialog.close();
  }

  function takeoff(): void {
    game.cmd.takeoff = true;
  }

  function onkeydown(e: KeyboardEvent): void {
    // Req 12.13: a held Enter or Space from before the panel opened must not press a control.
    // Other held keys, such as Page Down, keep scrolling the body.
    const press = e.key === "Enter" || e.key === " ";
    if (e.repeat && press && (e.target as Element).matches("button, a[href]")) {
      return e.preventDefault();
    }
    if (e.key !== "Tab") return;
    // Req 12.11: wrap Tab and Shift+Tab so focus never leaves for browser chrome.
    const items = (e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>(FOCUSABLE);
    const first = items[0];
    const last = items[items.length - 1];
    const edge = e.shiftKey ? first : last;
    if (document.activeElement === edge) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
    }
  }

  // Req 12.5: Escape requests takeoff; the phase change closes the dialog.
  function oncancel(e: Event): void {
    e.preventDefault();
    takeoff();
  }

  // D22, Req 12.17: a press that starts and ends outside the panel takes off. Backdrop presses
  // target the dialog itself; the start check stops a text-selection drag out of the panel.
  // Plain, not $state: nothing renders from it.
  let pressedOutside = false;

  function outside(e: MouseEvent): boolean {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  }

  function onpointerdown(e: PointerEvent): void {
    pressedOutside = e.target === e.currentTarget && outside(e);
  }

  function onclick(e: MouseEvent): void {
    if (pressedOutside && e.target === e.currentTarget && outside(e)) takeoff();
    pressedOutside = false;
  }
</script>

<!-- SSR only: a deep link prerenders the panel open, so its content reads without JS (Req 14.7). -->
<dialog
  class="px"
  aria-labelledby={titleId}
  open={!browser && game.phase === "landed"}
  {@attach sync}
  {onkeydown}
  {oncancel}
  {onclose}
  {onpointerdown}
  {onclick}
  style:--PANEL_MAX_W_PX={T.PANEL_MAX_W_PX}
  style:--PANEL_SIDE_GAP_PX={T.PANEL_SIDE_GAP_PX}
  style:--PANEL_BOTTOM_PX={T.PANEL_BOTTOM_PX}
  style:--PANEL_MAX_H_VH={T.PANEL_MAX_H_VH}
  style:--PANEL_MOBILE_SIDE_GAP_PX={T.PANEL_MOBILE_SIDE_GAP_PX}
  style:--PANEL_MOBILE_MAX_H_VH={T.PANEL_MOBILE_MAX_H_VH}
  style:--PANEL_MOBILE_BOTTOM_PX={T.PANEL_MOBILE_BOTTOM_PX}
  style:--slide="calc(100% + {PANEL_SLIDE_EXTRA_PX}px)"
  style:--slide-ms="{PANEL_SLIDE_MS}ms"
  style:--slide-ease={PANEL_SLIDE_EASE}
  style:--fade-ms="{PANEL_FADE_MS}ms"
  style:--touch="{MIN_TOUCH_PX}px"
>
  <header>
    <!-- h2 under the page's h1 (the name, in Game), as in Everything; Section starts at h3. -->
    <h2 id={titleId}>{island?.name}</h2>
    <!-- The only close control (Req 12.7); showModal() focuses it (Req 12.4). -->
    <!-- svelte-ignore a11y_autofocus -->
    <button type="button" autofocus onclick={takeoff}>Take off</button>
  </header>
  <!-- A Tab stop, so keyboard users can scroll sections with no links (Skills, Experience). -->
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div class="body" tabindex="0">
    {#if island?.link}
      <!-- Req 7.10, 7.11: always shown, since a blocked new tab can't be detected. A real link,
           so the URL can be seen, copied, and middle-clicked. -->
      <a class="cta" href={island.link} target="_blank" rel="noopener noreferrer">
        Visit {island.name}&nbsp;<span aria-hidden="true">↗</span>
      </a>
    {:else if island && isContent(island.id)}
      <Section id={island.id} />
    {/if}
  </div>
</dialog>

<style>
  /* The --PANEL_* inline properties are unitless T values (D23); units are added here. */
  dialog {
    --bottom: calc(var(--PANEL_BOTTOM_PX) * 1px);
    inset: auto 0 calc(var(--bottom) + env(safe-area-inset-bottom));
    margin: 0 auto;
    padding: 0;
    width: min(var(--PANEL_MAX_W_PX) * 1px, 100vw - var(--PANEL_SIDE_GAP_PX) * 1px);
    max-width: none;
    /* svh: the visible height with mobile browser toolbars shown, so the panel never sits higher than planned. */
    --mh: calc(var(--PANEL_MAX_H_VH) * 1svh);
    max-height: var(--mh);
    /* Req 12.9: closing slides back down with an ease-out curve. */
    transform: translateY(var(--slide));
    transition-property: transform, overlay, display;
    transition-duration: var(--slide-ms);
    transition-timing-function: ease-out;
    transition-behavior: allow-discrete;
  }

  /* Req 12.12: the header stays put while the body scrolls. */
  dialog[open] {
    display: flex;
    flex-direction: column;
    transform: none;
    /* Req 12.9: opening uses the spring-like curve. */
    transition-timing-function: var(--slide-ease);
  }

  @starting-style {
    dialog[open] {
      transform: translateY(var(--slide));
    }
  }

  /* Req 12.3: name and "Take off" on a --grass bar. Fixed palette tokens, so contrast holds in both schemes. */
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 8px 12px;
    background: var(--grass);
    color: var(--ink);
    /* The scheme ring (--foam in dark) is too faint on --grass. */
    --focus-ring-color: var(--ink);
  }

  h2 {
    margin: 0;
    font-weight: 700;
    font-size: 1.75rem;
    line-height: 1.1;
  }

  /* Req 10.5: a MIN_TOUCH_PX target on every layout; the 3 px ink shadow comes from `.px button`. */
  header button {
    flex: none;
    min-height: var(--touch);
    padding: 0 14px;
    background: var(--foam);
    color: var(--ink);
    font-size: 1rem;
    cursor: pointer;
  }

  .body {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    /* At the end of the scroll, don't chain into the page (mobile pull-to-refresh and bounce). */
    overscroll-behavior: contain;
    padding: 12px 16px 16px;
  }

  /* Req 12.15: --sand call to action with a 4 px ink shadow. */
  .cta {
    display: inline-flex;
    align-items: center;
    min-height: var(--touch);
    padding: 0 16px;
    background: var(--sand);
    color: var(--ink);
    font-family: "Pixelify Sans", "Courier New", monospace;
    font-weight: 500;
    font-size: 1.125rem;
    text-decoration: none;
    box-shadow: 0 4px 0 var(--ink);
  }

  /* Mobile_Layout (LAYOUT_BREAKPOINT_PX): a bottom sheet (Req 12.1). */
  @media (max-width: 740px) {
    dialog {
      bottom: calc(var(--PANEL_MOBILE_BOTTOM_PX) * 1px + env(safe-area-inset-bottom));
      width: calc(100vw - var(--PANEL_MOBILE_SIDE_GAP_PX) * 1px);
      --mh: calc(var(--PANEL_MOBILE_MAX_H_VH) * 1svh);
    }
  }

  /* Req 10.5: landscape phone (LANDSCAPE_PHONE_MAX_H) keeps the header, and so "Take off", inside the visible viewport. */
  @media (pointer: coarse) and (orientation: landscape) and (max-height: 500px) {
    dialog {
      max-height: min(var(--mh), 100dvh - var(--bottom) - env(safe-area-inset-top) - 8px);
    }
  }

  /* Req 12.10, 17.4: fade only, no position change. */
  @media (prefers-reduced-motion: reduce) {
    dialog {
      transform: none;
      opacity: 0;
      transition-property: opacity, overlay, display;
      transition-duration: var(--fade-ms);
    }

    dialog[open] {
      opacity: 1;
      transition-timing-function: ease-out;
    }

    @starting-style {
      dialog[open] {
        transform: none;
        opacity: 0;
      }
    }
  }
</style>
