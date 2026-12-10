<script lang="ts">
  import type { Inst } from "../world/flight";
  import { GAUGE_HIGH_SEGMENT, GAUGE_SEGMENTS, GAUGE_W_PX } from "../world/constants";

  let { inst }: { inst: Inst } = $props();

  const SEGMENTS = Array.from({ length: GAUGE_SEGMENTS }, (_, i) => i);
</script>

{#snippet row(label: string, value: number, unit: string, lit: number, kind: string)}
  <div class="row">
    <span class="label">{label}</span>
    <span class="value">{value}<small> {unit}</small></span>
    <div class="bar {kind}">
      {#each SEGMENTS as i (i)}
        <i class:lit={i < lit} class:high={i >= GAUGE_HIGH_SEGMENT - 1}></i>
      {/each}
    </div>
  </div>
{/snippet}

<!-- Decorative: speed and height are never announced (Req 17.10). -->
<div class="gauges px" aria-hidden="true" style:--w="{GAUGE_W_PX}px">
  {@render row("Airspeed", inst.kt, "kt", inst.spdLit, "spd")}
  {@render row("Altitude", inst.ft, "ft", inst.altLit, "alt")}
</div>

<style>
  .gauges {
    width: var(--w);
    box-sizing: border-box;
    padding: 10px 12px 12px;
    display: grid;
    gap: 8px;
  }

  .row {
    display: grid;
    gap: 2px;
  }

  .label,
  small {
    font-size: 13px;
    color: var(--card-muted);
  }

  .value {
    font-size: 24px;
    font-weight: 700;
    line-height: 1;
    font-variant-numeric: tabular-nums;
  }

  small {
    font-weight: 500;
  }

  .bar {
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: 1fr;
    gap: 2px;
    margin-top: 4px;
  }

  i {
    height: 7px;
    background: var(--seg-off);
  }

  .spd .lit {
    background: var(--grass);
  }

  .spd .lit.high {
    background: var(--clay);
  }

  .alt .lit {
    background: var(--shoal);
  }

  /* Mobile_Layout (LAYOUT_BREAKPOINT_PX): hidden (Req 24.4). */
  @media (max-width: 740px) {
    .gauges {
      display: none;
    }
  }
</style>
