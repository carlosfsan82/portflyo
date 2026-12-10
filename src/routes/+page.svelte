<script lang="ts">
  import { description, profile } from "../lib/content/profile";
  import Meta from "../lib/ui/Meta.svelte";
</script>

<!-- The game lives in the root layout (Req 14.2). -->
<Meta title="Portflyo · {profile.name}" {description} path="/" />
