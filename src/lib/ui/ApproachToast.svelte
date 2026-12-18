<script lang="ts">
  // `desktop`: also show on the Desktop_Layout (the first-landing hint, see Hud).
  let { name, desktop }: { name: string; desktop: boolean } = $props();
</script>

<!-- Visual only; the live region announces the approach (Req 17.10, 24.10). -->
<p class={["px", { desktop }]} aria-hidden="true">{name} · release to land</p>

<style>
  p {
    margin: 0;
    padding: 6px 12px;
    font-size: 15px;
    white-space: nowrap;
  }

  /* Hidden above LAYOUT_BREAKPOINT_PX (740) unless `desktop` (Req 7.3, 24.10). */
  @media (min-width: 741px) {
    p:not(.desktop) {
      display: none;
    }
  }
</style>
