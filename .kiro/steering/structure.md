---
inclusion: always
---

# Project structure

```
src/
  lib/
    world/        pure, tested logic
    render/       PixiJS only (lazy chunk)
    ui/           Svelte HUD and pages
    content/      typed content data
    theme.ts
    game.svelte.ts
  app.css
  routes/
static/
utils/
e2e/
cv.md
```

- `src/lib/world/`: pure, tested logic (`constants`, `world`, `math`, `flight`, `landing`, `autopilot`, `input`, `decor`, `sky` (time-of-day keyframes and `skyAt(hour)`), `residency` (which island sheets to load/evict)), each with a colocated `*.test.ts`.
- `src/lib/render/`: PixiJS only, lazy chunk: `scene.ts` (app, frame loop, plane, camera, lighting, debug overlay), `islands.ts` (static frames, animated sprites, sheet residency), `ambient.ts` (clouds, birds, boats, sparkles), `tuning.ts` (dev-only Tweakpane).
- `src/lib/ui/`: Svelte HUD and pages: `Game`, `Hud`, `Gauges`, `Compass`, `ApproachToast`, `WelcomeBanner`, `Minimap`, `Panel`, `Joystick`, `Section`, `Everything`, `Meta`.
- `src/lib/content/`: typed content data (transcribed from `cv.md`), no markup.
- `src/lib/theme.ts` (palette numbers for Pixi), `src/lib/game.svelte.ts` (the one reactive bridge between the loop and the DOM), `src/app.css` (tokens, pixel frame, focus ring).
- `src/routes/`: `/`, `[island]` (projects, skills, experience), `boring`, `+error`.
- `static/plane.png`; `static/islands/<id>/` with `frame0.png`, `sheet.png`, `sheet.json`.
- `utils/`: offline Python island generator and packer (`generate_island_variants.py`, `requirements.txt`, `README.md`); never run by the build.
- `e2e/`: Playwright tests, including the texture-memory and transfer perf test.
- `cv.md`: source document for content; not read by the site.
