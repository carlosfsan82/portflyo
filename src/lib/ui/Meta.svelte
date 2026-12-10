<script lang="ts">
  import { SITE_URL } from "../world/constants";

  // Req 14.8, 14.9: one title, description, canonical, and og:* set per route.
  let { title, description, path }: { title: string; description: string; path: string } = $props();

  const url = $derived(new URL(path, SITE_URL).href);
</script>

<svelte:head>
  <title>{title}</title>
  <meta name="description" content={description} />
  <link rel="canonical" href={url} />
  <meta property="og:type" content="website" />
  <meta property="og:title" content={title} />
  <meta property="og:description" content={description} />
  <meta property="og:url" content={url} />
  <meta property="og:image" content={new URL("/og.png", SITE_URL).href} />
</svelte:head>
