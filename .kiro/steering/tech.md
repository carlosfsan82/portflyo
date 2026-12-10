---
inclusion: always
---

# Tech stack and conventions

## Stack

- **Svelte 5** (runes only), **SvelteKit 3**, **TypeScript** (strict).
- **Vite+** (`vp`) as the toolchain: `vp dev`, `vp check` (Oxfmt + Oxlint + type checks), `vp test` (Vitest), `vp build`. Package manager: pnpm, wrapped by Vite+. Vite+ is beta; pin versions and don't add separate ESLint/Prettier/Jest.
- **PixiJS 8** for the world canvas. **Svelte DOM** for all HUD, panels, and text.
- **Tweakpane** for a dev-only tuning panel. **@sveltejs/enhanced-img** for images.
- **Cloudflare Workers with Static Assets** via `@sveltejs/adapter-cloudflare`; `wrangler.jsonc`; everything prerendered.

## Svelte 5 rules (strict)

- Use `$state`, `$derived`, `$effect`, `$props`, `$bindable`. Shared reactive state lives in `.svelte.ts` modules (classes with `$state` fields).
- Never use Svelte 4 syntax: no `export let`, no `$:` statements, no `on:click` (use `onclick`), no `createEventDispatcher` (use callback props), no `<slot>` (use snippets and `{@render}`), no `svelte/store` for new state.
- Do not drive per-frame animation through `$state` or `$effect`. The Pixi ticker owns the frame loop and mutates plain objects; it pushes to reactive state only when HUD-relevant values change (or throttled to ~15 Hz for the minimap).

## PixiJS 8 rules

- Initialize with `const app = new Application(); await app.init({...})`. Not the v7 constructor options.
- Load with `Assets.load`. Set `texture.source.scaleMode = 'nearest'` on pixel art. Use `roundPixels: true`, `antialias: false`.
- Import Pixi dynamically inside `onMount` so it never runs during SSR/prerender.
- Pool display objects; toggle `visible` instead of creating/destroying each frame.
- Always destroy the application and ticker listeners on component teardown.
- PixiJS code lives in `src/lib/render/`. `src/lib/world/` holds only pure logic.
- No texture side over 4096 px. Island animations are packed into grids with a PixiJS spritesheet JSON. Keep each island's static frame loaded; load an animated sheet only near the camera, and keep at most 2 loaded.

## Rendering constants

- 1 world unit = 1 art pixel. Art is on a 16-px grid.
- Zoom is always 2× integer. Never mix pixel densities between sprites.

## Math

- The world is a torus. All distances/directions use `wrap`, `shortestDelta`, `wrappedDistance`, `insideEllipse` from `src/lib/world/math.ts`. Never subtract raw positions.
- Simulation runs on a fixed 60 Hz timestep.

## Quality bar

- Every module in `src/lib/world/` that contains logic has a colocated `*.test.ts`.
- Accessibility: WCAG AA contrast, full keyboard operability, `prefers-reduced-motion` honored, canvas `aria-hidden`.
- No `localStorage`/`sessionStorage`; no cookies.
- Keep the initial (non-Pixi) JS bundle small; Pixi loads as a lazy chunk.

## Commands

- Dev: `vp dev` · Check: `vp check` · Unit tests: `vp test` · Build: `vp build` · E2E: `pnpm exec playwright test` · Deploy: `pnpm wrangler deploy`

## Rules

- Keep game logic (`flight.ts`, `landing.ts`, `autopilot.ts`, `input.ts`, `math.ts`, `decor.ts`, `sky.ts`, `residency.ts`) **pure and framework-free** so it is unit testable. Pixi and Svelte code call into it.
- Content files export typed data only; no markup.
- Island routes render their content as real HTML and tell the game which island to start landed on.
- Python tools in `utils/` (island art generation and packing) run offline only. Commit their output; the build never runs Python.
- New islands are added by editing `world.ts`, adding `static/islands/<id>/`, and adding a content file; no renderer changes should be needed.
