<script lang="ts">
  import { onMount } from "svelte";
  import { fly, scale } from "svelte/transition";
  import { backOut, cubicOut } from "svelte/easing";
  import { BANNER_ABOVE_PLANE_PX, BANNER_RISE_PX, T } from "../world/constants";
  import { greetingAt, localHour, parseHourParam } from "../world/sky";

  let { moved }: { moved: boolean } = $props();

  // Set after mount: the greeting needs the visitor's hour (Req 9.1).
  let greeting = $state<string>();
  let reduced = $state(false);

  onMount(() => {
    greeting = greetingAt(parseHourParam(location.search) ?? localHour(new Date()));
    reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  });
</script>

<!-- A speech bubble from the plane at screen center. Pops in, then fades and rises
     on the first move and leaves the DOM for good (Req 9.5–9.7). -->
{#if greeting && !moved}
  <div
    class="bubble px"
    style:bottom="calc(50% + {BANNER_ABOVE_PLANE_PX}px)"
    in:scale={{ start: reduced ? 1 : 0.6, duration: T.HINT_FADE_MS, easing: backOut }}
    out:fly={{ y: reduced ? 0 : -BANNER_RISE_PX, duration: T.HINT_FADE_MS, easing: cubicOut }}
  >
    <p class="hello">{greeting} 👋</p>
    <p>My name is Carlos Felipe and welcome to my little island on the internet</p>
    <!-- Both hints are in the markup; the pointer media query shows one (Req 9.3, 9.4). -->
    <p class="keys">WASD or arrows to fly around</p>
    <p class="drag">Drag to fly around</p>
    <p class="small">Are you a recruiter in a hurry? <a href="/boring">Boring view</a></p>
  </div>
{/if}

<style>
  .bubble {
    position: absolute;
    left: 50%;
    translate: -50% 0; /* `translate`, not `transform`, so the transitions don't override it */
    transform-origin: 50% 100%; /* pops out of the tail */
    width: max-content;
    max-width: min(560px, calc(100vw - 28px));
    padding: 22px 16px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
    text-align: center;
  }

  /* The Pixel_Frame's ink edges without its drop shadow, which clashed with the tail. */
  .bubble.px {
    box-shadow:
      0 -4px 0 0 var(--ink),
      0 4px 0 0 var(--ink),
      -4px 0 0 0 var(--ink),
      4px 0 0 0 var(--ink);
  }

  /* The tail: five 4 px steps pointing down at the plane. The ink layer cuts through
     the frame's bottom edge and the card layer fills it, so the bubble stays one shape. */
  .bubble::before,
  .bubble::after {
    content: "";
    position: absolute;
    top: 100%;
    left: 50%;
  }

  .bubble::before {
    width: 40px;
    height: 20px;
    margin-left: -20px;
    background: var(--ink);
    clip-path: polygon(
      0 0,
      40px 0,
      40px 4px,
      36px 4px,
      36px 8px,
      32px 8px,
      32px 12px,
      28px 12px,
      28px 16px,
      24px 16px,
      24px 20px,
      16px 20px,
      16px 16px,
      12px 16px,
      12px 12px,
      8px 12px,
      8px 8px,
      4px 8px,
      4px 4px,
      0 4px
    );
  }

  .bubble::after {
    width: 32px;
    height: 16px;
    margin-left: -16px;
    background: var(--card);
    clip-path: polygon(
      0 0,
      32px 0,
      32px 4px,
      28px 4px,
      28px 8px,
      24px 8px,
      24px 12px,
      20px 12px,
      20px 16px,
      12px 16px,
      12px 12px,
      8px 12px,
      8px 8px,
      4px 8px,
      4px 4px,
      0 4px
    );
  }

  p {
    margin: 0;
  }

  .hello {
    font-weight: 500;
    font-size: 22px;
    line-height: 1.2;
  }

  .keys {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .small {
    font-size: 14px;
    color: var(--card-muted);
  }

  a {
    color: var(--card-ink);
  }

  .drag {
    display: none;
  }

  @media (pointer: coarse) {
    .keys {
      display: none;
    }

    .drag {
      display: block;
    }
  }
</style>
