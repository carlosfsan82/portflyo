<script lang="ts">
  let { name }: { name: string } = $props();
</script>

<!-- Visual only; the live region announces the approach (Req 17.10, 24.10). -->
<p class="px" aria-hidden="true">{name} · release to land</p>

<style>
  p {
    margin: 0;
    padding: 6px 12px;
    font-size: 15px;
    white-space: nowrap;
  }

  /* Mobile_Layout only (Req 7.3, 24.10): hidden above LAYOUT_BREAKPOINT_PX (740). */
  @media (min-width: 741px) {
    p {
      display: none;
    }
  }
</style>
