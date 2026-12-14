# Portflyo

A portfolio you fly through: a cozy pixel-art plane over a wrapping ocean, with islands for each section.

## Commands

| Task       | Command                |
| ---------- | ---------------------- |
| Dev        | `vp dev`               |
| Check      | `vp check`             |
| Unit tests | `vp test`              |
| Build      | `vp build`             |
| Deploy     | `pnpm wrangler deploy` |

## Adding an island

1. Make the art: generate `static/islands/<id>/` with `frame0.png`, `sheet.png` and `sheet.json`. The commands are in [utils/README.md](utils/README.md).
2. Add an entry to `islands` in `src/lib/world/world.ts` with a unique `id`, a `name`, a center `x`/`y`, `w`/`h` equal to the size of `frame0.png`, and either a `route` (a content island) or a `link` (an external site). Add `secret: true` to keep it off the minimap.
3. For a content island, add a content file in `src/lib/content/` and register it under the same `id` in `sections` and `descriptions` in `src/lib/content/index.ts`. If its data has a new shape, add a branch for it in `src/lib/ui/Section.svelte`.

The renderer, minimap, landing and autopilot read the island from `world.ts`, and the route is prerendered from it, so nothing else changes. `vp test` fails and names the island if the entry is invalid, for example if `w`/`h` don't match `frame0.png`.

## Analytics

`src/app.html` loads the Cloudflare Web Analytics beacon with `defer`. It sets no cookies and uses no storage, so there is no consent banner, and nothing on the site depends on it. Replace `REPLACE_WITH_CLOUDFLARE_WEB_ANALYTICS_TOKEN` with the site token from the Cloudflare dashboard (Analytics & Logs › Web Analytics).

## Credits

Plane art: Kenney – Pixel Shmup (CC0)
