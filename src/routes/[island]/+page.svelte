<script lang="ts">
  import { descriptions } from "../../lib/content";
  import { profile } from "../../lib/content/profile";
  import Meta from "../../lib/ui/Meta.svelte";
  import { islands } from "../../lib/world/world";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();

  const island = $derived(islands.filter((i) => "route" in i).find((i) => i.id === data.island));
</script>

<!-- The content renders once, in the layout's Info_Panel (Req 14.7). Meta is fixed per route, so
     crawlers and shared links get the island's own title (Req 14.8, 14.9). -->
{#if island}
  <Meta
    title="{island.name} · {profile.name}"
    description={descriptions[data.island]}
    path={island.route}
  />
{/if}
