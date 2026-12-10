<script lang="ts">
  import { profile } from "../../lib/content/profile";
  import Everything from "../../lib/ui/Everything.svelte";
  import Meta from "../../lib/ui/Meta.svelte";
  import { MIN_TOUCH_PX } from "../../lib/world/constants";
</script>

<Meta
  title="The boring view · {profile.name}"
  description="No plane, no islands: experience, projects, skills, education, and certifications for {profile.name}, all on one plain page."
  path="/boring"
/>

<!-- Req 15.1, 15.3: everything in one plain page, no game. -->
<Everything>
  <a class="fly" href="/" style:--touch="{MIN_TOUCH_PX}px"
    >Back to the game &nbsp;<span aria-hidden="true">✈</span>
  </a>
</Everything>

<style>
  /* The panel's call-to-action look: --sand with a 4 px ink shadow. */
  .fly {
    display: inline-flex;
    align-items: center;
    min-height: var(--touch);
    margin-bottom: 24px;
    padding: 0 16px;
    background: var(--sand);
    color: var(--ink);
    font-size: 1.125rem;
    font-weight: 700;
    text-decoration: none;
    box-shadow: 0 4px 0 var(--ink);
  }
</style>
