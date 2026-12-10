<script lang="ts">
  import { profile } from "../../lib/content/profile";
  import Everything from "../../lib/ui/Everything.svelte";
  import Meta from "../../lib/ui/Meta.svelte";
</script>

<Meta
  title="The boring view · {profile.name}"
  description="No plane, no islands: experience, projects, skills, education, and certifications for {profile.name}, all on one plain page."
  path="/boring"
/>

<!-- Req 15.1, 15.3: everything in one plain page, no game. -->
<Everything />
