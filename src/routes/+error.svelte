<script lang="ts">
  import { page } from "$app/state";
  import { profile } from "../lib/content/profile";
  import Meta from "../lib/ui/Meta.svelte";

  const lost = $derived(page.status === 404);
</script>

<Meta
  title="{lost ? 'Lost at sea' : 'Turbulence'} · {profile.name}"
  description={lost ? "This island isn't on the map." : "The plane hit some turbulence."}
  path={page.url.pathname}
/>

<!-- Req 14.11: the layout mounts no game here, so this is the page's only <main>. -->
<main class="body">
  <h1>{lost ? "This island isn't on the map" : "Something went wrong"}</h1>
  <p>{lost ? "Let's get you back on course." : "The plane hit some turbulence."}</p>
  <ul>
    <li><a href="/">Fly home</a></li>
    <li><a href="/boring">See the boring view</a></li>
  </ul>
</main>

<style>
  main {
    max-width: 720px;
    margin: 0 auto;
    padding: 48px 20px;
  }

  h1 {
    font-family: "Pixelify Sans", "Courier New", monospace;
    font-weight: 700;
    margin: 0 0 8px;
  }

  ul {
    display: flex;
    flex-wrap: wrap;
    gap: 16px;
    list-style: none;
    padding: 0;
  }

  a {
    color: var(--card-ink);
  }
</style>
