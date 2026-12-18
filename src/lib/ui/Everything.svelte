<!--
  The whole portfolio on one plain page (Req 15.1): used by /boring and the
  failure fallback (Req 15.4). Everything comes from src/lib/content/.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import { profile } from "../content/profile";
  import { islands, type ContentIslandId } from "../world/world";
  import Section from "./Section.svelte";

  // `children`: optional content above the header, e.g. the /boring link back to the game.
  let { note, children }: { note?: string; children?: Snippet } = $props();

  // Content islands in World_Data order, so a new island needs no change here (Req 1.5).
  type ContentIsland = Extract<(typeof islands)[number], { id: ContentIslandId }>;
  const content = islands.filter((i): i is ContentIsland => "route" in i);
</script>

<main class="everything">
  {#if note}<p class="note">{note}</p>{/if}
  {@render children?.()}

  <header>
    <h1>{profile.name}</h1>
    <p class="tagline">{profile.tagline}</p>
    <p class="body">{profile.bio}</p>
    <ul class="contact body">
      <li><a href="mailto:{profile.email}">{profile.email}</a></li>
      <li><a href={profile.github} target="_blank" rel="noopener noreferrer">GitHub</a></li>
      <li><a href={profile.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn</a></li>
      <!-- Req 13.18: no résumé link until one is set. -->
      {#if profile.resume}
        <li><a href={profile.resume} target="_blank" rel="noopener noreferrer">Résumé</a></li>
      {/if}
    </ul>
  </header>

  {#each content as island (island.id)}
    <section aria-labelledby="section-{island.id}">
      <h2 id="section-{island.id}">{island.name}</h2>
      <Section id={island.id} full />
    </section>
  {/each}

  <footer class="body">
    <p>Plane art: Kenney - Pixel Shmup (CC0)</p>
  </footer>
</main>

<style>
  .everything {
    max-width: 780px;
    margin: 0 auto;
    padding: 24px 20px 48px;
  }

  h1,
  h2 {
    font-weight: 700;
    margin: 0 0 8px;
  }

  .note {
    margin: 0 0 24px;
  }

  .tagline {
    margin: 0 0 12px;
    font-size: 1.125rem;
  }

  .contact {
    display: flex;
    flex-wrap: wrap;
    gap: 16px;
    list-style: none;
    padding: 0;
  }

  /* Sections are split by 2 px dashed ink at 30% (visual-design.md). */
  section {
    border-top: 2px dashed color-mix(in srgb, var(--ink) 30%, transparent);
    margin-top: 24px;
    padding-top: 24px;
  }

  a {
    color: var(--card-ink);
  }

  footer {
    margin-top: 32px;
    color: var(--card-muted);
  }
</style>
