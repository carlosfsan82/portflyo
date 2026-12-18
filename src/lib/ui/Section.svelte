<!--
  One content island's section, rendered from src/lib/content/ only (Req 13.9).
  Used by the Info_Panel, the island routes, and Everything. The caller owns the
  island name heading (h2 in both); Section starts at h3.
  `full`: Experience also lists education and certifications (Everything only; the panel hides them).
-->
<script lang="ts">
  import { sections } from "../content";
  import { logos } from "../content/logos";
  import type { YearMonth } from "../content/experience";
  import type { ContentIslandId } from "../world/world";

  let { id, full = false }: { id: ContentIslandId; full?: boolean } = $props();

  const month = (d: YearMonth): string =>
    new Date(Date.UTC(d.year, d.month - 1)).toLocaleDateString("en-US", {
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
  const iso = (d: YearMonth): string => `${d.year}-${String(d.month).padStart(2, "0")}`;
</script>

<!-- A tech chip: the name, with its logo from static/logos.svg when there is one. -->
{#snippet chip(name: string, level?: string)}
  <li>
    {#if logos[name]}
      <svg class="logo" aria-hidden="true"><use href="/logos.svg#{logos[name]}" /></svg>
    {/if}
    {name}{#if level}: {level}{/if}
  </li>
{/snippet}

<!-- Req 12.8: every cross-origin link opens in a new tab without an opener. -->
{#snippet ext(href: string, label: string)}
  <a {href} target="_blank" rel="noopener noreferrer">{label}</a>
{/snippet}

<div class="section body">
  {#if id === "projects"}
    <ul class="entries">
      {#each sections.projects as p (p.title)}
        <li>
          <article>
            <h3>{p.title}</h3>
            <p class="meta">{p.role}</p>
            <!-- The panel is at most PANEL_MAX_W_PX (860) wide; sizes makes enhanced-img emit smaller widths. -->
            <enhanced:img src={p.image.src} alt={p.image.alt} sizes="min(860px, 100vw)" />
            <p>{p.summary}</p>
            <ul class="chips" aria-label="Tech">
              {#each p.tech as t (t)}{@render chip(t)}{/each}
            </ul>
            {#if p.live || p.repo}
              <p class="links">
                {#if p.live}{@render ext(p.live, `${p.title} live site`)}{/if}
                {#if p.repo}{@render ext(p.repo, `${p.title} source code`)}{/if}
              </p>
            {/if}
          </article>
        </li>
      {/each}
    </ul>
  {:else if id === "skills"}
    <!-- Req 13.5, 13.14: groups in cv.md order; level only when set. -->
    {#each sections.skills as g (g.name)}
      <section>
        <h3>{g.name}</h3>
        <ul class="chips">
          {#each g.skills as s (s.name)}{@render chip(s.name, s.level)}{/each}
        </ul>
      </section>
    {/each}
  {:else if id === "xp"}
    <!-- Req 13.17: jobs, then education, then certifications. -->
    <section>
      <h3>Work</h3>
      <ul class="entries">
        {#each sections.xp.experience as j (j.company + j.role)}
          <li>
            <article>
              <h4>{j.role}, {j.company}</h4>
              <p class="meta">
                {j.location} ·
                <time datetime={iso(j.start)}>{month(j.start)}</time> –
                {#if j.end === "present"}present{:else}<time datetime={iso(j.end)}
                    >{month(j.end)}</time
                  >{/if}
              </p>
              <ul class="highlights">
                {#each j.highlights as h (h.text)}
                  <li>
                    {h.text}
                    {#if h.tech}
                      <ul class="chips" aria-label="Tech">
                        {#each h.tech as t (t)}{@render chip(t)}{/each}
                      </ul>
                    {/if}
                  </li>
                {/each}
              </ul>
            </article>
          </li>
        {/each}
      </ul>
    </section>
    {#if full}
      <section>
        <h3>Education</h3>
        <ul class="entries">
          {#each sections.xp.education as e (e.school)}
            <li>
              <article>
                <h4>{e.school}</h4>
                <p>
                  {e.degree}, {e.field}{#if e.concentration}, concentration in {e.concentration}{/if}
                </p>
                <p class="meta">
                  {e.location} ·
                  {#if e.expected}Expected {e.expected}{:else}{e.start} – {e.end}{/if}
                  {#if e.gpa}· GPA {e.gpa}{/if}
                  {#if e.honors}· {e.honors}{/if}
                </p>
              </article>
            </li>
          {/each}
        </ul>
      </section>
      <section>
        <h3>Certifications</h3>
        <ul>
          {#each sections.xp.certifications as c (c.name)}<li>{c.name}</li>{/each}
        </ul>
      </section>
    {/if}
  {/if}
</div>

<style>
  .section {
    font-size: 0.9375rem;
    line-height: 1.6;
  }

  h3,
  h4 {
    font-family: "Pixelify Sans", "Courier New", monospace;
    font-weight: 700;
    margin: 0 0 4px;
  }

  p {
    margin: 0 0 8px;
  }

  .meta {
    color: var(--card-muted);
  }

  /* Sections and entries are split by 2 px dashed ink at 30% (visual-design.md). */
  section + section,
  .entries > li + li {
    border-top: 2px dashed color-mix(in srgb, var(--ink) 30%, transparent);
    margin-top: 12px;
    padding-top: 12px;
  }

  .entries {
    list-style: none;
    margin: 0;
    padding: 0;
  }

  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    list-style: none;
    margin: 0 0 8px;
    padding: 0;
  }

  .chips li {
    display: flex;
    align-items: center;
    gap: 6px;
    background: var(--chip);
    color: var(--card-ink);
    padding: 2px 8px;
    box-shadow: 0 2px 0 color-mix(in srgb, var(--ink) 45%, transparent);
  }

  /* Space each sentence and its chips apart so a job doesn't read as one block. */
  .highlights > li + li {
    margin-top: 12px;
  }

  .highlights .chips {
    margin: 6px 0 0;
  }

  .logo {
    width: 16px;
    height: 16px;
    flex: none;
  }

  .links {
    display: flex;
    gap: 16px;
  }

  a {
    color: var(--card-ink);
  }

  .section :global(img) {
    display: block;
    max-width: 100%;
    height: auto;
    margin-bottom: 8px;
  }
</style>
