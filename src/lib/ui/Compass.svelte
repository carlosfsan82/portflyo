<script lang="ts">
  import {
    COMPASS_EASE_MS,
    COMPASS_FADE_FRACTION,
    COMPASS_H_PX,
    COMPASS_LABEL_DEG,
    COMPASS_MAX_W_PX,
    COMPASS_MOBILE_H_PX,
    COMPASS_MOBILE_W_VW,
    COMPASS_TICK_DEG,
    COMPASS_TICK_PX,
    COMPASS_W_VW,
  } from "../world/constants";
  import { shortestDelta } from "../world/math";

  let { heading, landed }: { heading: number; landed: boolean } = $props();

  const CARDINAL: Record<number, string> = { 0: "N", 90: "E", 180: "S", 270: "W" };
  const TICKS = 360 / COMPASS_TICK_DEG;
  const STRIP_PX = TICKS * COMPASS_TICK_PX; // one full turn of tape
  // Three copies of the strip so the window never runs off either end (design: Compass).
  const CELLS = Array.from({ length: TICKS * 3 }, (_, k) => {
    const deg = (k * COMPASS_TICK_DEG) % 360;
    const label = deg % COMPASS_LABEL_DEG === 0 ? (CARDINAL[deg] ?? String(deg)) : "";
    return { k, label, cardinal: deg in CARDINAL };
  });

  // Unwrapped heading: each new reading moves the short way round, so the eased tape never
  // spins the long way at the 359°→0° seam. CSS `mod()` folds it onto the middle strip (D17).
  let unwrapped = 0;
  let deg = $derived.by(() => (unwrapped += shortestDelta(unwrapped, heading, 360)));
</script>

<!-- Decorative: the heading is never announced (Req 17.10). -->
<div
  class={["compass", { landed }]}
  aria-hidden="true"
  style:--w="min({COMPASS_MAX_W_PX}px, {COMPASS_W_VW}vw)"
  style:--h="{COMPASS_H_PX}px"
  style:--w-m="{COMPASS_MOBILE_W_VW}vw"
  style:--h-m="{COMPASS_MOBILE_H_PX}px"
  style:--fade="{COMPASS_FADE_FRACTION * 100}%"
  style:--tick="{COMPASS_TICK_PX}px"
  style:--strip="{STRIP_PX}px"
  style:--px-per-deg="{COMPASS_TICK_PX / COMPASS_TICK_DEG}px"
  style:--ease="{COMPASS_EASE_MS}ms"
>
  <div class="frame px">
    <div class="window">
      <div class="tape" style:--deg={deg}>
        {#each CELLS as cell (cell.k)}
          <span class={["cell", { major: cell.label }]}>
            <b class={{ cardinal: cell.cardinal }}>{cell.label}</b>
          </span>
        {/each}
      </div>
    </div>
    <span class="needle"></span>
  </div>
</div>

<style>
  /* Registered so the browser can ease it between readouts. */
  @property --deg {
    syntax: "<number>";
    inherits: false;
    initial-value: 0;
  }

  .compass {
    --cw: var(--w);
    --ch: var(--h);
    display: flex;
    flex-direction: column;
    align-items: center;
    transition: opacity 0.3s ease-out;
  }

  /* Req 24.9 */
  .landed {
    opacity: 0;
  }

  .frame {
    position: relative;
    width: var(--cw);
    height: var(--ch);
  }

  .window {
    position: absolute;
    inset: 0;
    overflow: hidden;
    mask-image: linear-gradient(
      to right,
      transparent,
      #000 var(--fade),
      #000 calc(100% - var(--fade)),
      transparent
    );
  }

  /* Puts the heading's spot on the middle strip at the window center, under the needle (Req 24.7). */
  .tape {
    position: absolute;
    top: 0;
    left: 50%;
    display: flex;
    transform: translateX(
      calc(-1 * (var(--strip) + mod(var(--deg), 360) * var(--px-per-deg) + var(--tick) / 2))
    );
    transition: --deg var(--ease) ease-out;
  }

  .cell {
    width: var(--tick);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    padding-top: 10px;
  }

  .cell::before {
    content: "";
    width: 2px;
    height: 5px;
    background: var(--card-muted);
  }

  .major::before {
    height: 8px;
    background: var(--card-ink);
  }

  b {
    font-size: 12px;
    font-weight: 500;
    line-height: 1;
    color: var(--card-muted);
  }

  .cardinal {
    font-size: 15px;
    font-weight: 700;
    color: var(--card-ink);
  }

  .needle {
    position: absolute;
    top: 0;
    left: 50%;
    width: 12px;
    height: 8px;
    translate: -50% 0;
    background: var(--clay);
    clip-path: polygon(0 0, 100% 0, 50% 100%);
  }

  /* Mobile_Layout (LAYOUT_BREAKPOINT_PX): smaller (Req 10.3). */
  @media (max-width: 740px) {
    .compass {
      --cw: var(--w-m);
      --ch: var(--h-m);
    }

    .cell {
      padding-top: 8px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .tape {
      transition: none;
    }
  }
</style>
