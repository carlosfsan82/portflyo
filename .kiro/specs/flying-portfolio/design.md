# Design Document: Portflyo (flying-portfolio)

## Overview

Portflyo is a prerendered SvelteKit site with one lazy PixiJS canvas. The design has three layers:

1. **Pure logic** in `src/lib/world/`: `constants`, `world`, `math`, `flight`, `landing`, `autopilot`, `input`, `decor`, `sky`, `residency`. No Svelte, Pixi, or DOM. Each logic module has a colocated test.
2. **PixiJS** in `src/lib/render/`, loaded with a dynamic `import()` inside `onMount`, so it is its own chunk and never runs during prerender.
   - `scene.ts`: the app, frame loop, plane, camera, ocean, time-of-day lighting, and the `?debug` overlay.
   - `islands.ts`: static frames, `AnimatedSprite`s on the shared World_Clock, viewport gating, and sheet loading and eviction.
   - `ambient.ts`: clouds, cloud shadows, birds, boats, and sparkles.
   - `tuning.ts`: Tweakpane, dev builds only.
3. **Svelte DOM** in `src/lib/ui/` for everything a person reads or clicks. One `GameState` class (`$state` fields) is the only bridge between the loop and the DOM.

Content lives in typed data files. One `Section.svelte` renders it for the panel, the island routes, and `/boring`.

### Facts checked while designing

- **Ringed sizes.** The current un-ringed PNGs are 992×272 (Projects), 800×272 (Skills), and 448×448 (the other three). Adding `SHOAL_RING_PX` (64) on every side gives the Req 2.1 sizes: 1120×400, 928×400, 576×576. The existing `static/islands/xp-village-sheet.png` is 9216×576, so its frames are already ringed.
- **Pixi 8 tint is inherited and multiplies** down through children, including `TilingSprite` and `Graphics` ([Pixi scene docs](https://github.com/pixijs/pixijs/blob/dev/src/scene/__docs__/scene.md)). One `tint` on the world container is the Req 23.3 multiply.
- **Pixi 8 blend modes.** `screen`, `multiply`, and `add` are native GPU blend equations with no filter. `soft-light` is an advanced mode: it needs `import 'pixi.js/advanced-blend-modes'` and `useBackBuffer: true`, and it runs as a filter pass ([Pixi blend-modes skill](https://github.com/pixijs/pixijs/blob/dev/skills/pixijs-blend-modes/SKILL.md)).
- **`pngjs@7.0.0` is already in `pnpm-lock.yaml`**, pulled in by `@vitest/browser` through Vite+. Adding it as a pinned direct devDependency downloads nothing new.
- **Shallow routing in SvelteKit 3** uses `goto(url, { state, shallow: true })`; `pushState` is deprecated ([SvelteKit docs](https://svelte.dev/e/kit/push_state_deprecated)).
- **adapter-cloudflare for Workers** uses `wrangler.jsonc` with `main: .svelte-kit/cloudflare/_worker.js` and `assets.directory: .svelte-kit/cloudflare` ([adapter docs](https://svelte.dev/docs/kit/adapter-cloudflare)). The current `wrangler.jsonc` already matches.

### Design decisions

| #   | Decision | Why |
| --- | --- | --- |
| D1  | One dynamic route `src/routes/[island]/` with `entries()` built from `world.ts`. | Paths come from data (Req 1.5, 14.1). A new content island needs no route file. `/boring` is a static route and wins over `[island]`. Unknown slugs return 404. |
| D2  | The Info_Panel is a native `<dialog>` opened with `showModal()`, plus an 8-line Tab/Shift+Tab wrap. | Built-in modal semantics, inert background, top layer, Escape `cancel` event (Req 12.4, 12.5). The wrap keeps focus out of browser chrome (Req 12.11). Prerender outputs `<dialog open>`, so content reads without JS. |
| D3  | Deep links, reduced-motion "fly to", and back/forward call `landedOn(id)` / `landedOn()` to **reset** the Landing_Machine. These are not transitions. | Keeps the Req 7.1 transition set and the Req 7.16 invariant intact while meeting Req 11.13 and 14.3. |
| D4  | All easing (heading, Altitude, camera offset) runs once per Sim_Step with `dt = 1 / SIM_HZ`, using one helper `ease(cur, target, rate, dt)` = `cur + (target − cur) · min(1, dt · rate)`. Heading uses `shortestDelta(…, 2π)`. | The Req 4.13, 6.4, 6.12, and 6.13 formulas with the step length as `dt`. The feel is identical at 30, 60, and 144 fps (Req 6.1). Render interpolation (D5) keeps it smooth. |
| D5  | Render positions are interpolated between the last two Sim_Steps with `shortestDelta`. | Avoids judder on 120/144 Hz screens where some frames run 0 steps. About 4 lines. |
| D6  | The Minimap is inline SVG with `viewBox="-W/2 -H/2 W H"` in world units, centered on the plane, drawn `aria-hidden`. Transparent HTML `<button>`s sit over each island at the same map position, at least `MINIMAP_TARGET_PX` square. | Island positions are just `shortestDelta` values and SVG does the uniform scale (Req 11.1, 11.2). Real `<button>`s give Enter, Space, focus, and accessible names for free (Req 11.7), without ARIA on SVG nodes. |
| D7  | **Lighting**: `tint` on the world container for multiply; above it three overlay sprites: a flat `soft-light` warm wash, a `screen` sun glow, and a `normal` vignette. The two gradient textures are baked on a 2D canvas at ¼ viewport size on resize only. Uniform values change at most once per `SKY_UPDATE_S`, with a per-frame lerp of alphas and tint. Each overlay has `visible = false` while its alpha is 0. The sun glow is mirrored by `sunSide` by flipping the one baked sun sprite with negative `scale.x` (anchored at the viewport center line), not by baking a second texture. | Cost on mobile: tint is free (vertex color). Sun and vignette are one native-blend full-screen quad each. Soft-light costs one back-buffer copy per frame (`useBackBuffer`) plus one filter pass while `warm > 0`. A custom filter that does all four layers in one shader would render the whole world to a texture plus one pass **every** frame, all day, and needs ~40 lines of GLSL. The overlay version uses only built-in parts and is cheaper outside dawn and dusk. `ponytail:` if Pixel 6a misses `PERF_FPS_TARGET` during warm hours, the soft-light pass is the first suspect; the upgrade path is that single custom filter. |
| D8  | Link islands call `window.open(link, '_blank', 'noopener,noreferrer')` once and ignore the result. | With `noopener` the call always returns `null`, so a blocked popup cannot be detected. The "Visit {name} ↗" button is always shown (Req 7.10, 7.11). |
| D9  | `fast-check` (pinned devDependency) for property tests. | Wrap math has float edge cases (exact `±size/2` ties, `-0`, large values). fast-check biases toward them and shrinks failures. It never ships. |
| D10 | Four DOM events leave a landed island: the "Take off" button, Escape, a press outside the panel (D22), and a Key_Takeoff (D21). All of them set `cmd.takeoff`; a Key_Takeoff also sets `cmd.heading`. The Input_Vector is zeroed while the phase is `landing` or `landed`. | One trigger path keeps the machine small (Req 7.12, 7.15, 12.7); the Landing_Machine still has a single `takeoff` event. The modal makes the world inert anyway. |
| D11 | **Release to land**: `approaching → landing` when the position is inside the Landing_Ellipse and the Input_Vector is zero. No speed check. Autopilot outputs zero inside the Landing_Ellipse. | Requirements Decision 18, Req 7.6. Manual and autopilot landing use the same rule. |
| D12 | **Camera offset**: a plain `cam.offsetY` in CSS px eases toward `−min(PANEL_VIEW_FRACTION · vh, PANEL_VIEW_MAX_PX) / 2` while the panel is open and toward 0 while closed (D4 helper, `CAMERA_OFFSET_RATE`). Reduced_Motion and deep-link starts set it to the target at once. | Req 4.13–4.15, 14.3. The world layer's `y` adds the offset, so nothing else changes. |
| D13 | **Residency**: one pure function, run on the minimap tick (`MINIMAP_HZ`), not per frame. Loading sheets count as resident. Eviction happens **before** the next load is requested. | The cap holds during loads, so peak memory never exceeds 2 sheets (Req 26.8, 18.9). Reusing `MINIMAP_HZ` avoids a new constant; 5 islands cost nothing to check. |
| D14 | **Repack inside the generator**: `utils/generate_island_variants.py` gets a `pack()` step that every run uses, plus a `--strip` mode that splits an existing horizontal strip and packs it. No second script. | One file, one packing rule (Req 26.3–26.5). Pillow is already required. |
| D15 | **Pixel_Frame as a `.px` utility class** in `src/app.css`, not a component. | Works on any element, including `<dialog>` and `<button>`, with no wrapper element or snippet (Req 22.6, 22.7). |
| D16 | **One focus ring**: `:focus-visible { outline: var(--focus-ring-width) solid var(--focus-ring-color); outline-offset: var(--focus-ring-offset) }` with tokens `light-dark(--ink, --foam)`, 3 px, 2 px. No component writes its own focus style; a surface where the ring fails 3:1 sets only the tokens for its subtree (panel header: `--ink` on `--grass`; Minimap: `--foam` on `--deep`, negative offset inside the clip). | Requirements Decision 17, Req 17.7. Replaces the accepted dark-scheme exception. |
| D17 | **Instruments without per-frame `$state`**: the loop computes integer readouts (`kt`, `ft`, `heading`, lit segment counts) and writes one `$state.raw` object at most `GAUGE_HZ` times per second, and only when a value changed. Components bind `class:lit={i < inst.spdLit}`; Svelte only touches a segment whose result flipped. The Compass smooths its tape between writes with a CSS transition on an unwrapped heading (see Compass.svelte), so the browser animates it and the loop still writes at most `GAUGE_HZ`. | Req 18.4, 18.8 with no DOM refs passed into the Pixi chunk. |
| D18 | The Joystick_Zone is one fixed `div` over the bottom `JOYSTICK_ZONE_FRACTION` of the viewport, stacked **below** the Minimap. The open panel is a modal, so the zone is inert under it. | "Minus the Minimap box and the open panel" (Req 8.8) falls out of stacking order and `showModal()`, with no geometry code. |
| D19 | The Camera tracks the simulated plane position. Bob (Req 6.6) is a visual offset of at most `BOB_AMP · ZOOM_DEFAULT` = 3 CSS px on the sprite only. | Req 4.3's 1 px rule applies to the tracked position; otherwise Req 4.3 and 6.6 conflict. |
| D20 | **No Island_Buttons, simpler Minimap**: there is no `IslandButtons.svelte` and no `ISLAND_BUTTONS_MIN_W`. Minimap rects are land size × `MINIMAP_ISLAND_SCALE` (0.5); each "Fly to" button is at least `MINIMAP_TARGET_PX` square, or the scaled rect size if larger. The footer holds only the "Boring view" link, centered under the map. | Requirements Decision 24, Req 10.11, 10.12, 11.2, 11.14, 19.8. The Minimap buttons and `/boring` already reach every island, so a second set of buttons added code without adding a path. Half-size islands keep the small radar uncluttered. |
| D21 | **Key_Takeoff** lives in `Game.svelte`'s existing window `keydown` handler, which also sees keys pressed inside the dialog (they bubble). Fine pointer only and only while `game.phase === 'landed'`: after adding `e.code` to `game.keys`, it calls the pure `takeoffHeading(game.keys, e.code, e.repeat)` from `input.ts`; a number sets `cmd.takeoff = true` and `cmd.heading`. While landed it also calls `preventDefault` on the four arrow keys wherever focus is. The loop applies `cmd.heading` right after the `takeoff` event moves the phase to `takingOff`, before the D4 heading step, so `turnRate` and the bank see no jump. | Req 8.18–8.21, Decision 9, 21. The rule (repeat, key, direction) is pure and unit tested; the DOM part is 4 lines. `takingOff` already processes the Input_Vector, and the panel close returns focus to the world, so a held key keeps flying with no new code. |
| D22 | **Press outside the panel**: the dialog's `pointerdown` handler records whether the press started outside the dialog's `getBoundingClientRect()`; its `click` handler sets `cmd.takeoff` only when `e.target` is the dialog itself (the backdrop), the click point is outside the rect, and the press also started outside. | Req 12.17. A modal's backdrop clicks target the `<dialog>` element. The start check stops a text-selection drag from inside the panel from taking off. The native `closedby="any"` light dismiss would do this with no code, but stable Safari does not support it yet; it is only in Safari Technology Preview ([caniuse](https://caniuse.com/wf-dialog-closedby), [MDN](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/dialog)). |
| D23 | **Tunable panel layout**: the 7 layout constants (`PANEL_MAX_W_PX`, `PANEL_SIDE_GAP_PX`, `PANEL_BOTTOM_PX`, `PANEL_MAX_H_VH`, `PANEL_MOBILE_SIDE_GAP_PX`, `PANEL_MOBILE_MAX_H_VH`, `PANEL_MOBILE_BOTTOM_PX`) move into `T`, so the existing `bind(pane, T)` creates their controls. `Panel.svelte` sets them as unitless inline custom properties named after the constant (`style:--PANEL_MAX_W_PX={T.PANEL_MAX_W_PX}`), and its CSS adds the unit (`calc(var(--PANEL_MAX_W_PX) * 1px)`). In `tuning.ts`, `pane.on('change')` copies every `PANEL_*` key of `T` onto the dialog's `style` with `setProperty('--' + key, …)`. | Req 19.10, Decision 25. Inline properties are in the prerendered HTML, so production and SSR need no JS. Matching names mean one loop with no mapping table. No `$state` and no per-frame work: CSS applies the change on the next frame. Writing to `:root` would not work, because the dialog's own inline properties win over inherited ones. |
| D24 | **Logo sprite**: all tech logos live in one static `static/logos.svg` of `<symbol>`s, referenced by `<use href>`; `logos.ts` maps each tech name to a symbol id. | Req 13.20, Decision 26. About 55 KB of path data stays out of the JS bundle and is fetched once, only when a chip first renders, then cached. Brand colors live in the sprite, so switching to palette colors later is a change to the script, not to components. No icon package is added. |

Island centers are final (Req 1.2). The loop time (Req 6.9), the placement rules (Req 1.10), and Approach_Ellipse overlap (Req 1.9) are unit tests, so they re-run if a center ever changes.

## Architecture

```mermaid
flowchart LR
  subgraph Pure["src/lib/world (pure, tested)"]
    C[constants] --- W[world]
    M[math] --- F[flight] --- L[landing]
    A[autopilot] --- I[input]
    D[decor] --- SK[sky] --- R[residency]
  end
  subgraph Lazy["Pixi chunk (browser only)"]
    S[render/scene.ts]
    IS[render/islands.ts]
    AM[render/ambient.ts]
    T[render/tuning.ts<br/>dev only]
  end
  G[game.svelte.ts<br/>GameState]
  subgraph DOM["src/lib/ui"]
    Game[Game.svelte] --> Hud[Hud.svelte]
    Hud --> HUDc[Gauges · Compass · ApproachToast<br/>WelcomeBanner · Minimap]
    Game --> Panel[Panel.svelte] --> Sec[Section.svelte]
    Game --> Joy[Joystick.svelte]
    Ev[Everything.svelte] --> Sec
  end
  CT[src/lib/content/*]

  Game -- "onMount: import()" --> S
  S --> IS & AM
  S & IS & AM --> Pure
  S -- "on change / ≤15 Hz" --> G
  HUDc -- "reads $state, writes cmd" --> G
  G -- "cmd, keys, joy (plain)" --> S
  Sec --> CT
```

### Frame loop (`scene.ts`, Pixi ticker)

Plain objects owned by the loop: `plane {x, y, vx, vy, heading, alt}`, `prev` (last step's position), `cam {offsetY}`, `clock {t}`, `landing` (Landing_Machine state), `pilot` (autopilot target).

1. `stepsDue(acc, deltaMs)` returns how many 1/`SIM_HZ` steps to run, capped at `MAX_STEPS_PER_FRAME` (extra time is dropped after a hidden tab).
2. Each Sim_Step:
   1. Read and clear `game.cmd` (`takeoff`, `heading`, `flyTo`, `teleport`).
   2. Manual input: `joystickToVector` on coarse pointers, `keysToVector(keys)` on fine pointers. Zero while focus is in an input, a textarea, or `dialog[open]`, or while the phase is `landing` or `landed` (D10).
   3. `resolveInput(manual, pilot, pos)` gives the Input_Vector and the new autopilot target. The first non-zero Input_Vector sets `game.moved` once.
   4. `stepLanding(landing, { type: 'tick', pos, input: nonZero })`, then `{ type: 'takeoff' }` if `cmd.takeoff` was set. If that moved the phase to `takingOff` and `cmd.heading` is a number (Key_Takeoff, D21), set `plane.heading` to it at once.
   5. Physics by phase: `landing` sets velocity to `v0 · landingFactor(ms / LANDING_MS)`; `landed` keeps velocity 0; otherwise `stepFlight(plane, input, phase === 'approaching')`. Then `move(plane)` wraps the position.
   6. D4 easing: heading toward the velocity direction while speed > 0 (`HEADING_RATE`); `alt` toward 0 in `landing`/`landed` (`ALT_LAND_RATE`) and toward 1 otherwise (`ALT_FLY_RATE`); `cam.offsetY` toward its target (`CAMERA_OFFSET_RATE`, or at once under Reduced_Motion). `turnRate` = heading change / `dt`.
   7. `clock.t += dt` (the World_Clock).
   8. If the phase changed: `game.setPhase(phase, island)`.
3. Render (once per frame):
   - Interpolated position (D5) is the camera. The world layer sits at the screen center plus `cam.offsetY`, scaled by `ZOOM_DEFAULT`; every object is placed at its camera-relative offset (see "Seams and tiling").
   - Plane: `rotation = heading`; uniform scale `s = PLANE_SCALE_MIN + (1 − PLANE_SCALE_MIN) · alt`; `scale.x = s · (1 − min(BANK_MAX, |turnRate| · BANK_FACTOR))`; `y += sin(t · BOB_FREQ) · BOB_AMP · alt`. Under Reduced_Motion, bob and bank are 0.
   - Shadow: plane texture, tint `SHADOW_TINT`, alpha `SHADOW_ALPHA`, offset y = `SHADOW_BASE + SHADOW_ALT · alt` and x = `−side · (SHADOW_BASE + SHADOW_ALT · alt)`, where `side` is the blended `sunSide`, scale `s · SHADOW_SCALE`, same rotation and bank.
   - Propeller: a `Texture.WHITE` sprite sized `PROP_SIZE`, rotated with the heading, `PROP_OFFSET_PX` ahead of the anchor, tinted `PROP_COLORS[floor(t · PROP_HZ) % 2]` (first color only under Reduced_Motion), visible only while `alt > PROP_MIN_ALT`.
   - `islands.update(cam, view, t, reducedMotion)` and `ambient.update(cam, view, t, reducedMotion, side)`.
   - Sky: every `SKY_UPDATE_S`, `skyAt(hour)` becomes the new target; each frame lerps tint and overlay alphas from the previous result over `SKY_UPDATE_S` (a single step under Reduced_Motion, none on the first frame). `sunSide(hour)` is sampled with `skyAt` and blended per frame the same way (a single step under Reduced_Motion).
4. Throttled writes to `GameState`:
   - At most `GAUGE_HZ`: compute `readouts(plane, phase, t)`; write `game.inst` only if a field changed.
   - At most `MINIMAP_HZ` (and at least `MINIMAP_MIN_HZ` while moving): write `game.mini`, then `game.nearest` if it changed, then run `islands.syncSheets(cam, view, t)` (D13).
   - Under `?debug`, once per second: `game.debug = { fps, textureBytes }`.

The whole frame body runs in one `try/catch`. An error stops the ticker and sets `game.failed`.

### Landing state machine

```mermaid
stateDiagram-v2
  [*] --> flying
  [*] --> landed: deep link (landedOn)
  flying --> approaching: enters Approach_Ellipse (cooldown island skipped)
  approaching --> flying: leaves Approach_Ellipse
  approaching --> landing: inside Landing_Ellipse and Input_Vector is zero
  landing --> landed: LANDING_MS elapsed (input ignored)
  landed --> takingOff: takeoff cmd (Take off, Escape, press outside, or movement key)
  takingOff --> flying: TAKEOFF_MS elapsed (sets cooldown island)
```

The cooldown island is cleared on the first tick where the position is outside its Approach_Ellipse.

### Routing and mounting

- `+layout.ts`: `export const prerender = true`.
- `+layout.svelte`: imports `app.css` and the Fontsource CSS, creates `GameState`, renders the skip link (except on `/boring`), then `<Game startIsland={page.data.island} />` unless `page.route.id === '/boring'` or `page.error`, then `{@render children()}`.
- `[island]/+page.ts`: `entries()` returns the island routes from `world.ts`. `load` finds the island by route or throws `error(404)`, and returns `{ island: id }`.
- `[island]/+page.svelte`, `+page.svelte`: only `<Meta>`. `boring/+page.svelte`: `<Meta>` and `<Everything />`.
- `+error.svelte`: not-found page with links to `/` and `/boring` (Req 14.11).
- Island content renders **once**, inside the panel in `Game.svelte`. During SSR the panel is `<dialog open>` with `<Section id={startIsland}>`, so the prerendered HTML has the full content (Req 14.7). After hydration it is reopened with `showModal()`, which applies `autofocus` to "Take off".
- Deep-link start: `landedOn(id)`, plane at the island center, `alt = 0`, `heading = SPAWN_HEADING`, and `cam.offsetY` already at its open-panel target, so the first frame matches Req 14.3. The Welcome_Banner is not shown (Req 9.8).
- On landing: `goto(island.route, { shallow: true })`. On takeoff: `goto('/', { shallow: true })`. One `$effect` on `page.url.pathname` handles back/forward: `/` while landed → `cmd.takeoff`; an island route while not landed there → `cmd.teleport`. When our own `goto` caused the change, the state already matches and the effect does nothing.

### Seams and tiling

- **Nearest-copy placement.** For each island and decoration, `d = shortestDelta(cam, pos, size)` per axis, then the 9 offsets `d + [−size, 0, size]`. A copy is visible only if its bounding box meets the viewport grown by `VIEW_MARGIN` (Req 5.5). One helper, `place9(sprites, dx, dy, halfW, halfH, view)`, does this for islands, boats, birds, sparkles, and the debug ellipses. Pools are built once (Req 5.6).
- **Ocean**: one `TilingSprite` with a solid `OCEAN_DEEP` tile, `tilePosition = −cam · ZOOM_DEFAULT` (Req 5.3). A solid tile has no seam whatever `WORLD` is.
- **Clouds** wrap on their own period `CLOUD_PERIOD = WORLD · CLOUD_PARALLAX` (3360 × 2160). Position = `wrap(cloud + drift · t − cam · CLOUD_PARALLAX, CLOUD_PERIOD)`, then the 9-copy helper on that period. When the camera wraps by `WORLD.w`, the offset moves by exactly one period, so clouds never jump (Req 16.6). Shadows use the same transform plus an offset of x = `−side · CLOUD_SHADOW_OFFSET.x` and y = `CLOUD_SHADOW_OFFSET.y`, where `side` is the blended `sunSide` from `scene.ts`, in a container below the plane.
- **Boats** move along full-loop lanes (see "Boat lanes"), so their position is `wrap(start + speed · t, size)` on the lane axis.
- **Birds** live in world coordinates and wrap like any decoration. **Sparkles** are fixed world points.
- `ponytail:` sparkles use 9 pooled 2×2 sprites each (2,340 sprites, almost all `visible = false`). If the perf test shows a cost, keep only the nearest copy; that is exact while the viewport's half-size plus the object size is under `WORLD / 2`, which holds at 2× up to about 5,600 CSS px wide.

**Draw order.** Stage → world layer (tinted): ocean, sparkles, boats, islands, approach highlight, cloud shadows, plane shadow, plane, propeller, clouds, birds. Then the lighting overlays (warm, sun, vignette), then the debug overlay.

### Boat lanes (`decor.ts`)

A lane is a full horizontal line `y = at` or vertical line `x = at` that loops around the torus. A horizontal lane misses an island's Approach_Ellipse exactly when `|shortestDelta(at, island.y, WORLD.h)| > ry`, and a vertical one when the same holds for x and `rx`. So:

1. Candidates: every `TILE` row and column (`at = k · TILE`).
2. Keep a candidate only if it misses every Approach_Ellipse.
3. For each of `BOAT_COUNT` boats, pick a lane, start, direction, speed in `BOAT_SPEED_PX_S`, sail color, and one of `BOAT_KINDS` art variants from the seeded RNG. Lanes may repeat.
4. If no candidate survives, throw; the Decor test then fails and names the cause.

With the Req 1.2 centers, the free rows are y ∈ (96, 304) and (884, 1116), and the free columns are x ∈ (1860, 1916) and, across the seam, (2684, 2800) ∪ [0, 44). The test re-checks this if a center changes.

### Island rendering and residency (`islands.ts`)

- Each island has 9 pooled `AnimatedSprite`s with `autoUpdate = false` and anchor 0.5. While the sheet is not resident, `textures = [staticFrame]`. While it is resident, `textures` is the sheet's 16 frames.
- Each frame: `idx = floor(t · ISLAND_FPS) % ISLAND_FRAMES`. Visible copies of resident islands call `gotoAndStop(idx)`; every other copy shows frame 0. Reduced_Motion shows frame 0 on all (Req 25.3–25.5). Frame 0 equals the Static_Frame, so the swap is invisible (Req 25.6).
- Approach highlight: one `Graphics` ellipse stroke per copy (`SAND`, 2 px, Landing_Ellipse radii), shown only for the approaching island, so the pilot sees where to release.
- `syncSheets(cam, view, now)` calls `residency(...)`. For each `evict` id it calls `Assets.unload(url)` and resets that island's copies to the Static_Frame **before** it starts any `load`. Loads use `Assets.load('/islands/<id>/sheet.json')`. A failed load marks the island as failed; failed islands are left out of later `residency` calls, so their Static_Frame stays (Req 26.10).
- `textureBytes()` sums `w · h · 4` over resident Static_Frames and sheets, for the debug overlay and the perf test.

## Components and Interfaces

### Files

```
src/
  app.html                    Cloudflare Web Analytics beacon (defer)
  app.css                     tokens, dark-scheme blocks, .px frame, focus ring, base fonts
  lib/
    theme.ts       (+test)    palette numbers for Pixi; test also checks app.css and contrast
    game.svelte.ts            GameState
    world/
      constants.ts            T (✓ tunables, mutable) + fixed constants
      world.ts       (+test)  WORLD, SPAWN, islands, helpers; test also checks committed assets
      math.ts        (+test)
      flight.ts      (+test)  flight, easing, step accumulator, loop time, HUD readouts
      landing.ts     (+test)
      autopilot.ts   (+test)
      input.ts       (+test)
      decor.ts       (+test)
      sky.ts         (+test)
      residency.ts   (+test)
    content/
      profile.ts projects.ts experience.ts skills.ts education.ts certifications.ts
      logos.ts                tech name → logo id in static/logos.svg
      index.ts  content.test.ts
    assets/                   project screenshots (enhanced-img)
    render/
      scene.ts  islands.ts  ambient.ts  tuning.ts
    ui/
      Game.svelte  Hud.svelte  Gauges.svelte  Compass.svelte  ApproachToast.svelte
      WelcomeBanner.svelte  Minimap.svelte  Panel.svelte
      Joystick.svelte  Section.svelte  Everything.svelte  Meta.svelte
  routes/
    +layout.ts  +layout.svelte  +page.svelte  +error.svelte
    [island]/+page.ts  [island]/+page.svelte
    boring/+page.svelte
static/
  plane.png  og.png  logos.svg
  islands/<id>/frame0.png  islands/<id>/sheet.png  islands/<id>/sheet.json
utils/
  generate_island_variants.py  build_logo_sprite.py  requirements.txt  README.md
e2e/
  site.spec.ts  perf.spec.ts
vite.config.ts  wrangler.jsonc  .github/workflows/ci.yml  README.md
```

The old flat files (`static/islands/*Island.png`, `xp-village-sheet.png`, `static/variants.json`) are deleted once the per-island folders exist.

### Pure modules (`src/lib/world/`)

```ts
// constants.ts — target state (values from the Tunable Constants table)
export const T = { ZOOM_DEFAULT, CRUISE_SPEED, ACCEL, DRAG, APPROACH_DRAG, LOOP_TARGET_S,
  HEADING_RATE, BANK_FACTOR, BANK_MAX, ALT_LAND_RATE, ALT_FLY_RATE, BOB_FREQ, BOB_AMP,
  PLANE_SCALE_MIN, SHADOW_ALPHA, SHADOW_BASE, SHADOW_ALT, SHADOW_SCALE, PROP_OFFSET_PX, PROP_HZ,
  PROP_MIN_ALT, APPROACH_MARGIN, LANDING_INSET, LANDING_MS, TAKEOFF_MS, PANEL_VIEW_FRACTION,
  PANEL_VIEW_MAX_PX, CAMERA_OFFSET_RATE, PANEL_MAX_W_PX, PANEL_SIDE_GAP_PX, PANEL_BOTTOM_PX,
  PANEL_MAX_H_VH, PANEL_MOBILE_SIDE_GAP_PX, PANEL_MOBILE_MAX_H_VH, PANEL_MOBILE_BOTTOM_PX, VIEW_MARGIN, CLOUD_DRIFT_PX_S, CLOUD_PARALLAX, CLOUD_ALPHA,
  CLOUD_SHADOW_ALPHA, CLOUD_SHADOW_OFFSET, BIRD_INTERVAL_S, BIRD_SPEED, BOAT_SPEED_PX_S,
  KNOTS_PER_PX_S, FEET_PER_ALT, ALT_JITTER_FT, JOYSTICK_DEAD_ZONE, HINT_FADE_MS };
// Every unmarked constant is a plain export (SIM_HZ, MAX_STEPS_PER_FRAME, TILE, SHOAL_RING_PX,
// SPAWN_HEADING, CLOUD_*, BIRD_*, BOAT_*, SPARKLE_COUNT, DECOR_SEED, GAUGE_*, COMPASS_*, JOYSTICK_*,
// LAYOUT_BREAKPOINT_PX = 740, EDGE_OFFSET_*, MINIMAP_* (incl. MINIMAP_ISLAND_SCALE = 0.5), PANEL_SLIDE_*, PANEL_FADE_MS, BANNER_*,
// ISLAND_FRAMES, ISLAND_FPS, MAX_TEXTURE_PX, SHEET_LOAD_RANGE, MAX_RESIDENT_SHEETS,
// ISLAND_TEXTURE_BUDGET_MB, PERF_*, MAX_HIGHLIGHTS, MAX_TECH_TAGS).
// Removed: zoom-wide, contrail, foam, TOD periods, banner typing, LAND_SPEED_THRESHOLD,
// LANDED_SCALE, RESTING_HEADING, TURN_SMOOTHING, OCEAN_DEEP (moves to theme.ts),
// ISLAND_BUTTONS_MIN_W (D20).
// Colors live in theme.ts; SKY_* constants live in sky.ts.

// world.ts
export const WORLD = { w: 2800, h: 1800 } as const;
export const SPAWN = { x: 1400, y: 900 } as const;
export const islands = [/* Req 1.2, sizes from Req 2.1 */] as const satisfies readonly Island[];
export type ContentIslandId = Extract<(typeof islands)[number], { route: string }>['id'];
export const islandById: (id: string) => Island | undefined;
export const landHalf: (i: Island) => { x: number; y: number };   // Land_Half_Size
export const assetUrl: (i: Island, file: 'frame0.png' | 'sheet.json') => string; // `/islands/${id}/${file}`

// math.ts — all throw RangeError on non-finite input, size <= 0, or radius <= 0
export function wrap(v: number, size: number): number;
export function shortestDelta(from: number, to: number, size: number): number; // in (−size/2, size/2]
export function wrappedDistance(a: Vec, b: Vec): number;
export function insideEllipse(p: Vec, c: Vec, rx: number, ry: number): boolean;

// flight.ts
export function stepFlight(p: Plane, input: Vec, approach: boolean): void; // accel → drag → clamp
export function move(p: Plane): void;                                     // integrate + wrap
export function ease(cur: number, target: number, rate: number, dt: number): number;
export function turnToward(heading: number, target: number, rate: number, dt: number): number;
export function landingFactor(p: number): number;                         // (1 − p)², p ∈ [0, 1]
export function stepsDue(accMs: number, frameMs: number): { steps: number; accMs: number };
export function loopSeconds(ids: readonly string[]): number;              // Σ wrappedDistance / CRUISE_SPEED
export function readouts(p: Plane, phase: Phase, t: number): Inst;        // Req 24.2, 24.3, 24.7

// landing.ts
export function landedOn(id?: string): Landing;                 // initial / reset state (D3)
export function stepLanding(s: Landing, e: LandingEvent): Landing;
export function ellipses(i: Island): { approach: [rx: number, ry: number]; landing: [rx: number, ry: number] };
export function nearestIsland(pos: Vec): Island;                // min wrappedDistance; ties → first in data

// autopilot.ts
export function steer(pos: Vec, target: Island): Vec;           // unit vector along shortestDelta; zero inside Landing_Ellipse
export function resolveInput(manual: Vec, target: Island | null, pos: Vec):
  { input: Vec; target: Island | null };                        // non-zero manual input cancels; arrival clears target

// input.ts
export function keysToVector(keys: ReadonlySet<string>): Vec;
export function joystickToVector(dx: number, dy: number, radius: number, deadZone: number): Vec;
export function clampLength(v: Vec, max: number): Vec;          // also places the knob
export function takeoffHeading(keys: ReadonlySet<string>, code: string, repeat: boolean): number | null;
  // Key_Takeoff (D21): null if `repeat` or `code` is not a Movement_Key; else atan2(x, −y) of
  // keysToVector(keys) (keys already holds `code`), or of `code`'s own direction if that vector is zero

// decor.ts
export function rng(seed: number): () => number;                // mulberry32 (no seeded RNG in stdlib)
export function freeLanes(): Lane[];
export function placeDecor(seed?: number): Decor;               // default DECOR_SEED

// sky.ts
export const SKY_KEYFRAMES: readonly SkyKeyframe[];             // Req 23.1
export function skyAt(hour: number): Sky;
export function greetingAt(hour: number): string;
export function timeLabel(hour: number): string;                // minutes from the fractional hour, floored
export function localHour(d: Date): number;                     // h + m/60 + s/3600
export function parseHourParam(search: string): number | null;  // ?hour=<finite in [0, HOUR_MAX)>
export const SKY_SUN_SWITCH_HOUR = 12;
export function sunSide(hour: number): 1 | -1;                   // Req 23.13: 1 (east) below the switch hour, −1 (west) from it

// residency.ts
export function residency(cam: Vec, view: { w: number; h: number }, islands: readonly Island[],
  resident: readonly Resident[], now: number): { load: string[]; evict: string[]; resident: Resident[] };
```

**Flight defaults.** With `v' = ACCEL · input − DRAG · v`, top speed without the clamp is `ACCEL / DRAG` = 450 px/s; the clamp holds 320. Drag is `v *= exp(−(DRAG [+ APPROACH_DRAG]) · dt)`. Final values are tuned in Milestone 4. Heading: `atan2(vx, −vy)`, degrees clockwise from north, equal to the sprite's `rotation`. The plane anchor is `(16 / 32, 16.5 / 32)` (Req 2.4).

**Residency algorithm** (pure, D13). The load rectangle is camera-centered with half-extent `SHEET_LOAD_RANGE · view`. An island is in range when its nearest copy's box meets that rectangle; the nearest copy is enough because any other copy is at least as far on each axis.

1. Set `lastIn = now` for every in-range resident.
2. `want` = in-range islands that are not resident, nearest first.
3. For each `w` in `want`: if `resident.length < MAX_RESIDENT_SHEETS`, add it to `load`. Otherwise evict the resident with the smallest `lastIn` that is not in range now, then load `w`. If every resident is in range, stop.

So at most `MAX_RESIDENT_SHEETS` sheets are ever resident or loading, only in-range islands load, and eviction is least recently in range first.

`scene.ts` calls `syncSheets` only once `game.moved` is set (Req 26.7), so no sheet is requested before the first move. The first-visit transfer then stays within `PERF_TOTAL_TRANSFER_MB` (Req 18.5), and islands stay on frame 0 under the Welcome_Banner until then.

### `theme.ts`

```ts
export const PALETTE = { deep: 0x4d80ad, shoal: 0x94c7e0, foam: 0xdff6f5, grass: 0xb6d53c,
  sand: 0xfee480, clay: 0xcb815e, ink: 0x434a5f, coral: 0xf28c60 } as const;
export const OCEAN_DEEP = PALETTE.deep;
```

Only the palette is mirrored; scheme tokens exist only in CSS because the world never changes with the scheme (Req 22.5).

### `app.css`

- `:root`: the 8 palette tokens (Req 22.1), the 5 scheme tokens with light values (Req 22.2) as the fallback, then an `@supports (color: light-dark(red, red))` `:root` block with their `light-dark()` values and the ring color, `--focus-ring-color: var(--ink)`, `--focus-ring-width: 3px`, `--focus-ring-offset: 2px`, and layout values from constants as custom properties (edge offsets, slide timing). The Info_Panel size and position are inline properties on the dialog instead (D23).
- Dark values once, as `--token: light-dark(<light>, <dark>)` on `:root` with `color-scheme: light dark`; `:root[data-theme="light"|"dark"]` sets only `color-scheme` (Req 22.3).
- `.px`: the stepped box-shadow from `visual-design.md` on `var(--card)`, `border-radius: 0`, no `backdrop-filter` (Req 22.6, 22.7). Buttons inside: `border: 0; box-shadow: 0 3px 0 var(--ink)` (Req 22.8).
- One `:focus-visible` rule (D16).
- Fonts: `+layout.svelte` imports `@fontsource/pixelify-sans/500.css`, `/700.css`, `@fontsource/lexend/400.css`, `/600.css` (pinned devDependencies, self-hosted, Req 22.10). Base families: Pixelify Sans with `'Courier New', monospace`; `.body` text Lexend with `system-ui, sans-serif`.
- The breakpoint is a literal `740px` in media queries, each with a comment naming `LAYOUT_BREAKPOINT_PX`, because CSS custom properties do not work inside media queries.
- No `linear` timing and no `text-transform: uppercase` anywhere (Req 22.11, 22.13).

### `GameState` (`src/lib/game.svelte.ts`)

```ts
export class GameState {
  phase = $state<Phase>('flying');
  island = $state<string | null>(null);      // approaching or landed island
  nearest = $state<string | null>(null);
  mini = $state.raw({ x: SPAWN.x, y: SPAWN.y, heading: 0 }); // ≤ MINIMAP_HZ
  inst = $state.raw<Inst>({ kt: 0, ft: 1200, heading: 0, spdLit: 0, altLit: 10 }); // ≤ GAUGE_HZ, on change
  announce = $state('');                      // live region text
  moved = $state(false);                      // first non-zero input → banner fades
  loading = $state(true);
  failed = $state(false);
  debug = $state.raw<{ fps: number; textureBytes: number } | null>(null); // ?debug only, 1 Hz
  cmd = { takeoff: false, heading: null as number | null, // heading: Key_Takeoff only (D21)
    flyTo: null as string | null, teleport: null as string | null }; // plain
  keys = new Set<string>();                   // plain, held keys
  joy = { x: 0, y: 0 };                       // plain, joystick output
  setPhase(phase: Phase, island: string | null): void;
}
```

`setPhase` runs once per transition. It sets `announce` only for `approaching` ("Approaching {name}") and `landed` ("Landed on {name}"). On `landed` it calls `goto(route, { shallow: true })` for content islands, or makes one `window.open` call for link islands. On `takingOff` it calls `goto('/', { shallow: true })`. It is created in `+layout.svelte` and passed down as a prop, never as a module singleton.

### Svelte components (`src/lib/ui/`)

All HUD surfaces use `.px`. Edge-anchored elements sit `EDGE_OFFSET_PX` (14 px on mobile) plus `env(safe-area-inset-*)` from the edge. The HUD layer has `pointer-events: none`; its controls set `auto`.

- **Game.svelte**: the world root `<div tabindex="-1">` with the `aria-hidden` canvas host; the loader (`role="status"`, label "Loading", a pixel propeller turning with `steps()`, static under Reduced_Motion, at most `LOADER_MAX_PX`); `Hud`; `Panel`; `Joystick` on coarse pointers. In `onMount` it reads `matchMedia` for `pointer: coarse` and `prefers-reduced-motion`, imports `scene.ts`, and calls `start(...)`. A rejection sets `game.failed`, which swaps everything for `<Everything note="The plane is resting today, so here's everything in one place.">` (Req 15.4). Keyboard: `<svelte:window onkeydown onkeyup onblur>` and `visibilitychange` keep `game.keys`; `preventDefault` on arrows and Space when focus is on the body or world root, and on arrows wherever focus is while landed on a fine pointer (Req 8.21); Escape sets `cmd.takeoff` when landed; a non-repeat movement key while landed on a fine pointer makes a Key_Takeoff (D21). Focus returns to the world root when the panel closes. Under Reduced_Motion on `/`, focus goes to the first Minimap button (Req 17.3).
- **Hud.svelte**: lays out the children and holds the single `aria-live="polite"` region showing `game.announce`.
- **Gauges.svelte** (top-left, `aria-hidden`): `GAUGE_W_PX` wide, padding 10/12/12. Two rows, "Airspeed" (kt) and "Altitude" (ft): label Pixelify 13 px `--card-muted`, value 700 at 24 px, unit 13 px muted. Bars of `GAUGE_SEGMENTS` (7 px tall, 2 px gaps): airspeed lit `--grass`, segments from `GAUGE_HIGH_SEGMENT` up `--clay`; altitude lit `--shoal`; unlit `--seg-off`. Reads `game.inst` (D17). Mobile: hidden (`display: none`). No boost chip.
- **Compass.svelte** (top-center, `aria-hidden`): `min(360px, 52vw)` × 44 px; the inner window has `mask-image` fading the outer 16% on each side. The tape is the 24-tick strip (15° every 28 px = 672 px) repeated 3 times and shifted by `translateX(−(672 + (deg mod 360) / 15 · 28 + 14))`. Smoothing (D17): the component keeps an unwrapped heading `deg`, adding `shortestDelta(deg, inst.heading, 360)` on each update, and sets it as `--deg`, a custom property registered with `@property` as `<number>`. CSS eases `--deg` over `COMPASS_EASE_MS` with `ease-out` and folds it with `mod(var(--deg), 360)` inside the transform, so the tape glides the short way through 0° and never jumps (the strip repeats, so the fold is invisible). Under Reduced_Motion the transition is `none`. Labels only at 45° multiples; N, E, S, W bold `--card-ink` 15 px; others show degrees. `--clay` 12 × 8 px `clip-path` triangle needle at the top center. No heading readout (Decision 23). Opacity 0 while landed, with an ease-out transition. Mobile: top-center (the Gauges are hidden), 62vw × 38 px, with the Approach_Toast under it.
- **ApproachToast.svelte** (`aria-hidden`): placed by `Hud` under the Compass while `game.phase === 'approaching'`: "{name} · release to land" in Pixelify. Mobile_Layout only: its CSS sets `display: none` above the 740 px breakpoint (`@media (min-width: 741px)`), so the Desktop_Layout shows no toast (Req 7.3, 24.10). The live region in `Hud` still announces the approach on every layout.
- **WelcomeBanner.svelte**: rendered after mount (the greeting needs the visitor's hour) and only when not deep-linked. A `.px` speech bubble centered on the plane, its bottom at `calc(50% + BANNER_ABOVE_PLANE_PX)`; the stepped 20 px tail is two `clip-path` pseudo-elements (an ink layer that cuts through the frame's bottom edge, and a card layer that fills it). The bubble overrides the frame's `box-shadow` with the four ink edges only, so no drop shadow clashes with the tail. It uses `translate`, not `transform`, so the transitions don't override the centering. Lines: "{`greetingAt(hour)`} Captain {first name} here." in Pixelify 700 22 px; the Keycap_Hint; "In a hurry? [Boring view]" at 14 px `--card-muted` with a link to `/boring`. Two hint variants are in the markup and CSS `@media (pointer: …)` shows one: W, A, S, D keycaps on `--chip` plus "or arrows to fly", or "Drag to fly". An `in:scale` from the tail (`backOut`, start 0.6, start 1 under Reduced_Motion) pops it in. When `game.moved` becomes true, a Svelte `out:` transition fades it and moves it up `BANNER_RISE_PX` over `HINT_FADE_MS` with ease-out (fade only under Reduced_Motion), then removes it (Req 9.5–9.7).
- **Minimap.svelte** (bottom-left): a `.px` frame `MINIMAP_FRAME_W` wide around a `MINIMAP_SIZE` map (D6). The SVG fills `--deep`, draws each non-secret island as a `--grass` `rect` of land size × `MINIMAP_ISLAND_SCALE` at `shortestDelta(game.mini, island)`, fills one of them `--sand` (`game.island ?? game.nearest`), and draws the plane as a `--coral` triangle rotated to the heading with a 2 px `--ink` stroke (`vector-effect: non-scaling-stroke`). No text in the SVG. Over it, one transparent `<button aria-label="Fly to {name}">` per island, at least `MINIMAP_TARGET_PX` square, or the scaled rect size if larger, in data order. Activation sets `cmd.flyTo`, or `cmd.teleport` under Reduced_Motion. Footer row under the map: only a "Boring view" text link to `/boring`, centered horizontally, with a 44 px target, on every layout (D20). Mobile size `MINIMAP_MOBILE_SIZE`.
- **Panel.svelte**: native `<dialog aria-labelledby>` (D2) with class `px`, at the bottom center: `width: min(860px, 100vw − 40px)`, `max-height: 62vh`, bottom `28px + env(safe-area-inset-bottom)`. Mobile: `100vw − 24px`, docked `4px + env(safe-area-inset-bottom)` from the bottom, `max-height: 70vh`. These numbers are the `T` defaults; the dialog reads them from inline `--PANEL_*` custom properties so the Tuning_Panel can change them live (D23). Header bar on `--grass`: island name (heading, Pixelify 700 28 px, `--ink`) and the "Take off" button on `--foam` with a 3 px `--ink` bottom shadow. "Take off" is first in DOM order and has `autofocus`. The body scrolls under the fixed header: Lexend 15 px, line height 1.6, sections split by 2 px dashed `--ink` at 30%; chips on `--chip` with a 2 px `--ink` shadow at 45%. Content islands render `Section`; link islands render a `--sand` CTA link `<a target="_blank" rel="noopener noreferrer">` "Visit {name} ↗" (arrow `aria-hidden`), Pixelify 18 px with a 4 px ink shadow. Handlers: `keydown` with `e.repeat` of Enter or Space on a button or link → `preventDefault`, other held keys still scroll (Req 12.13); Tab/Shift+Tab wrap (D2); `cancel` → `preventDefault` and `cmd.takeoff`; "Take off" → `cmd.takeoff`; `pointerdown` and `click` on the backdrop → `cmd.takeoff` (D22). The dialog closes when the phase becomes `takingOff`. Motion: `transform: translateY(calc(100% + 60px))` ↔ `none` over 400 ms with `cubic-bezier(.3,1.25,.5,1)` on open and ease-out on close, through `@starting-style` and `transition-behavior: allow-discrete`; Reduced_Motion uses only a 200 ms opacity fade. A landscape-phone media query (`pointer: coarse`, landscape, `max-height: 500px`) lowers `max-height` so "Take off" stays on screen (Req 10.5).
- **Joystick.svelte**: rendered only on coarse pointers. The zone is one fixed `div` over the bottom third with `touch-action: none`, stacked below the Minimap (D18). Pointer Events with `setPointerCapture` on the first pointer only. The base (112 px, `rgba(223,246,245,.25)`, 4 px `--ink` ring) appears at the pointerdown point; the knob (44 px `--sand`, ink ring, 4 px drop) follows `clampLength`. It writes the plain `game.joy` and the knob `style.transform` directly; `$state` holds only shown/hidden. No HUD element sits bottom-right, so that corner is part of the zone (Req 10.13).
- **Section.svelte**: renders one content island by id from `content/index.ts`: projects, skills (7 groups in order; `level` only when set), or experience (jobs; with `full`, which only Everything sets, then education and certifications, Req 13.17). Images use `<enhanced:img>` with alt from data and `sizes="min(860px, 100vw)"`. External links get `target="_blank" rel="noopener noreferrer"`. One `chip` snippet renders every tech chip (project tech, skills, and experience highlights): an `aria-hidden` 16 px `<svg><use href="/logos.svg#{id}"></svg>` when `logos.ts` has the name, then the name (D24, Req 13.20). Each experience highlight is its sentence with its chip row under it; highlights are 12 px apart (Req 13.21).
- **Everything.svelte**: profile (résumé link only when set), every section via `Section`, the plane credit "Kenney – Pixel Shmup (CC0)", and an optional `note`. Used by `/boring` and the failure fallback.
- **Meta.svelte**: `<svelte:head>` with title, description, `og:*` tags (absolute `og:image` from `SITE_URL`), and the canonical URL.

### Scene (`src/lib/render/scene.ts`)

`start(host, game, opts): Promise<() => void>`:

- `new Application()`, `await app.init({ antialias: false, roundPixels: true, resolution: devicePixelRatio, autoDensity: true, resizeTo: window, preference: 'webgl', useBackBuffer: true })`, and `import 'pixi.js/advanced-blend-modes'` for the warm layer (D7).
- One `Assets.load` call for `plane.png` and the 5 `frame0.png` files, each set to `source.scaleMode = 'nearest'`. A rejection rejects `start()`.
- Builds layers in the draw order above, the pools, and the lighting overlays. Watches `matchMedia('(resolution: Xdppx)')` for DPR changes; resize re-bakes the two gradient textures.
- If `import.meta.env.DEV`, imports `tuning.ts`. If the URL has `?debug`, builds the debug overlay and sets `window.__portflyo = { peakTextureBytes }` for the perf test.
- The returned teardown removes the ticker listener and the media listeners, then calls `app.destroy(true, { children: true })`.

Hour source: `parseHourParam(location.search) ?? localHour(new Date())`, re-read every `SKY_UPDATE_S`, unless the dev sky-clock scrubber sets it.

### Tuning panel (`tuning.ts`, dev only)

Tweakpane (pinned devDependency) binds every key of `T`, so edits apply on the next step (Req 19.1, 19.2). A sky-clock folder has an hour slider over [0, `HOUR_MAX`) and a read-only `timeLabel(hour)`. The Info_Panel layout keys are part of `T`, so they get controls from the same `bind`; one `pane.on('change')` handler copies every `PANEL_*` key of `T` onto the dialog's inline `--PANEL_*` properties (D23, Req 19.10). Nothing persists (Req 19.3). The production build has no Tweakpane code (Req 19.4); CI checks this with a grep.

## Asset pipeline

`utils/generate_island_variants.py` (numpy, scipy, pillow in `utils/requirements.txt`, documented in `utils/README.md`) is offline only. The build never runs Python (Req 26.13).

`utils/build_logo_sprite.py` (standard library only) writes `static/logos.svg` from a pinned Simple Icons release: one `<symbol id="{slug}" viewBox="0 0 24 24">` per slug in its `SLUGS` list, filled with the brand hex, or `currentColor` for the near-black slugs in `INK` (Decision 26). Logos whose licence is not CC0 get a comment with the licence and source. It downloads `index.mjs` from unpkg, or reads a local copy with `--input`. After adding a slug, add the name to `logos.ts` and re-run it.

- **Generate**: `python utils/generate_island_variants.py --input <ringed island png> --out static/islands/<id> --id <id> --dock X,Y --lighthouse X,Y --path-row Y [--beam | --no-lighthouse]`. It draws the 16 Village frames (Req 25.1) on the ringed island, then calls `pack()`. A lighthouse is drawn by default; `--beam` adds the rotating beam, and `--no-lighthouse` drops the lighthouse (an error together with `--beam` or `--lighthouse`). The hard-coded paths in the current script become these arguments.
- **Repack**: `--strip static/islands/xp-village-sheet.png --out static/islands/xp --id xp` skips generation, splits the 9216 × 576 strip into 16 frames, and calls `pack()` (Req 26.5).
- **`pack(frames, out, id)`**: picks the columns × rows grid (product 16) with the smallest longer side where both sides are ≤ `MAX_TEXTURE_PX`, and writes `sheet.png`, `sheet.json` (PixiJS spritesheet format, frames `f00`…`f15` in play order, each `w` × `h`, plus an `animations.loop` list), and `frame0.png` (frame 0, so the two are pixel-identical by construction).

| Island | Frame | Grid | Sheet |
| --- | --- | --- | --- |
| Experience, GitHub, LinkedIn | 576 × 576 | 4 × 4 | 2304 × 2304 |
| Projects | 1120 × 400 | 2 × 8 | 2240 × 3200 (4 × 4 would be 4480 wide) |
| Skills | 928 × 400 | 2 × 8 | 1856 × 3200 (4 × 4 gives a 3712 px side) |

The ringed `frame0.png` files replace the old un-ringed PNGs, each 128 px larger per axis.

### Texture memory (`w · h · 4`, MB = 2²⁰ bytes)

| Texture | Bytes | MB |
| --- | --- | --- |
| frame0, Projects 1120 × 400 | 1,792,000 | 1.71 |
| frame0, Skills 928 × 400 | 1,484,800 | 1.42 |
| frame0, each 576 × 576 (× 3) | 1,327,104 | 1.27 |
| **All 5 frame0s (always resident)** | 7,258,112 | **6.92** |
| sheet, each 576 island 2304 × 2304 | 21,233,664 | 20.25 |
| sheet, Projects 2240 × 3200 | 28,672,000 | 27.34 |
| sheet, Skills 1856 × 3200 | 23,756,800 | 22.66 |

Worst case with `MAX_RESIDENT_SHEETS` = 2 is Projects + Skills: 52,428,800 bytes (50.00 MB) plus 6.92 MB of frame0s = **56.92 MB**, under the 64 MB budget with 7.08 MB to spare. Because eviction runs before the next load (D13), a third sheet never overlaps the other two.

**First visit.** At `SPAWN` the load rectangle's half-extent is half the viewport in CSS px (2× zoom). Projects (box x 40–1160) enters it on viewports wider than 480 CSS px. Experience (box x 1912–2488) enters it on viewports wider than 1024 CSS px. So a desktop visit loads 2 sheets at once, and a phone in portrait loads none until the plane moves. The current Experience sheet is 213 KB, so two sheets are roughly 0.5 MB of the 1.5 MB first-visit budget, next to the Pixi chunk, fonts, and frame0s. This is tight; the perf test measures it (Req 18.5, 18.10). Skills (box y 1500–1900) enters it only on viewports taller than 1200 CSS px.

`ponytail:` the formula counts GPU texture bytes only. Browsers may also keep a decoded copy of each PNG; the perf test is the check that the phone survives.

## Data Models

```ts
type Vec = { x: number; y: number };

type Island = {
  id: string; name: string;
  x: number; y: number;          // center, world px
  w: number; h: number;          // sprite size including the Shoal_Ring = frame0.png size
  secret?: boolean;
} & ({ route: `/${string}`; link?: never } | { link: `https://${string}`; route?: never });
// Assets: static/islands/<id>/. The old `sprite` field is removed.

type Plane = { x: number; y: number; vx: number; vy: number; heading: number; alt: number }; // plain

type Phase = 'flying' | 'approaching' | 'landing' | 'landed' | 'takingOff';
type Landing = {
  phase: Phase;
  island: string | null;
  ms: number;                     // time in the current phase
  v0: Vec;                        // velocity on entering `landing`
  cooldown: string | null;        // island left by takeoff; cleared once outside its Approach_Ellipse
};
type LandingEvent =
  | { type: 'tick'; pos: Vec; input: boolean }   // input = Input_Vector is non-zero
  | { type: 'takeoff' };

type Inst = { kt: number; ft: number; heading: number; spdLit: number; altLit: number }; // integers

type Lane = { axis: 'x' | 'y'; at: number };    // 'x': horizontal line y = at; 'y': vertical line x = at
type Decor = {
  clouds: { x: number; y: number; cols: number; rows: number; blocks: { x: number; y: number; lower: boolean }[]; drift: Vec }[]; // CLOUD_PERIOD space; (x, y) is the grid center; blocks are CLOUD_BLOCK_PX cells, lower = shaded underside
  boats: { lane: Lane; start: number; speed: number; sail: number; kind: number }[]; // signed speed; sail = BOAT_SAIL_COLORS index; kind < BOAT_KINDS (dinghy, sloop, square-rigger)
  sparkles: { x: number; y: number; phase: number }[];
  nextFlock: (cam: Vec) => { delayS: number; size: number; pos: Vec; heading: number }; // same RNG stream
};

type SkyKeyframe = { hour: number; multiply: [number, number, number]; warm: number; vignette: number };
type Sky = { multiply: [number, number, number]; warm: number; vignette: number };

type Resident = { id: string; lastIn: number };  // World_Clock seconds; loading sheets included
```

**Content models are unchanged** (`Project`, `Job`, `Skill`, `SkillGroup`, `Education`, `Certification`, `Profile`, and the `sections` map with `satisfies Record<ContentIslandId, Section>`). Each content file also exports a `description` (≤ 160 characters). There is no phone field (Req 13.19). `cv.md` is a source document only and nothing reads it at build or run time (Req 13.11).

## Correctness Properties

_A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees._

Properties cover the pure modules only. Rendering, layout, and DOM behavior are tested with examples (see Testing Strategy).

### Property 1: wrap stays in range and is idempotent

For any finite `v` in `[-1e6, 1e6]` and `size` in `(0, 1e6]`, `wrap(v, size)` is in `[0, size)` and `wrap(wrap(v, size), size)` equals `wrap(v, size)` within `1e-9`.

**Validates: Requirements 3.1, 3.6**

### Property 2: shortestDelta range and round trip

For any finite `a`, `b` in `[-1e6, 1e6]` and `s` in `(0, 1e6]`, `d = shortestDelta(a, b, s)` is in `(−s/2, s/2]`, and the circular difference between `wrap(a + d, s)` and `wrap(b, s)` is at most `1e-6`.

**Validates: Requirements 3.2, 3.7**

### Property 3: shortestDelta is antisymmetric except at the tie

For any `a`, `b`, `s` as in Property 2, if `|shortestDelta(a, b, s)| < s/2 − 1e-9` then `shortestDelta(a, b, s) = −shortestDelta(b, a, s)` within `1e-6`; if the points are exactly `s/2` apart, both calls return `+s/2`. The generator includes exact ties.

**Validates: Requirements 3.8**

### Property 4: wrappedDistance is bounded and zero only at the same point

For any points `a`, `b` with coordinates in `[-1e6, 1e6]`, `wrappedDistance(a, b)` is in `[0, hypot(WORLD.w/2, WORLD.h/2)]`, and it is 0 only when both coordinates wrap to the same values.

**Validates: Requirements 3.3**

### Property 5: insideEllipse matches the formula and is periodic

For any point `p`, center `c`, radii in `(0, WORLD.h/2]`, and integers `m`, `n` in `[-10, 10]`, `insideEllipse(p, c, rx, ry)` equals `(dx/rx)² + (dy/ry)² ≤ 1` with `dx`, `dy` from `shortestDelta`, and equals `insideEllipse(p + (m·WORLD.w, n·WORLD.h), c, rx, ry)`. Points within `1e-6` of the edge are skipped.

**Validates: Requirements 3.4, 3.9**

### Property 6: Invalid wrap-math arguments throw

For any call to `wrap`, `shortestDelta`, `wrappedDistance`, or `insideEllipse` with at least one `NaN` or `±Infinity` argument, a `size ≤ 0`, or a radius `≤ 0`, the call throws.

**Validates: Requirements 3.10**

### Property 7: Flight keeps speed capped and position in bounds

For any plane with position in `[0, WORLD)`, any velocity, any Input_Vector of length ≤ 1, and either approach flag, after `stepFlight` and `move` the speed is ≤ `CRUISE_SPEED` (within `1e-9`) and `0 ≤ x < WORLD.w`, `0 ≤ y < WORLD.h`, with velocity unchanged by the wrap.

**Validates: Requirements 5.1, 6.2, 6.10**

### Property 8: Approach drag never speeds the plane up

For any plane and Input_Vector, the speed after `stepFlight(p, input, true)` is ≤ the speed after `stepFlight(copy(p), input, false)`.

**Validates: Requirements 6.3**

### Property 9: The fixed-step accumulator ignores frame rate

For any sequence of frame durations in `(0, 100]` ms that never hits `MAX_STEPS_PER_FRAME`, the total steps from `stepsDue` equal `floor(total / (1000 / SIM_HZ))`. Feeding those steps to `stepFlight` with the same input sequence gives identical plane states for 30, 60, and 144 fps frame sequences of the same total length.

**Validates: Requirements 6.1**

### Property 10: Heading easing closes a fixed fraction of the gap

For any heading `h`, target `t`, rate in `(0, SIM_HZ)`, and `dt = 1/SIM_HZ`, with `k = min(1, dt · rate)`, `|shortestDelta(turnToward(h, t, rate, dt), t, 2π)|` equals `(1 − k) · |shortestDelta(h, t, 2π)|` within `1e-9`, and the turn goes the short way round.

**Validates: Requirements 6.4**

### Property 11: Easing converges monotonically without overshoot

For any `cur`, `target`, `rate > 0`, and `dt > 0`, `ease(cur, target, rate, dt)` lies between `cur` and `target` (inclusive), and `|target − result| = (1 − min(1, dt · rate)) · |target − cur|`. So repeated calls approach the camera-offset target monotonically.

**Validates: Requirements 4.13, 4.14**

### Property 12: Altitude stays in [0, 1] and moves toward its phase target

For any starting `alt` in `[0, 1]` and any sequence of phases, easing `alt` each step toward 0 (`landing`, `landed`, rate `ALT_LAND_RATE`) or 1 (other phases, rate `ALT_FLY_RATE`) keeps `alt` in `[0, 1]`, and each step does not move `alt` away from that step's target.

**Validates: Requirements 6.12, 6.13**

### Property 13: The landing machine only makes allowed transitions

For any initial state (`landedOn()` or `landedOn(id)`) and any sequence of `tick` and `takeoff` events with random positions and input flags, every consecutive pair of phases is either unchanged or one of `flying→approaching`, `approaching→landing`, `approaching→flying`, `landing→landed`, `landed→takingOff`, `takingOff→flying`.

**Validates: Requirements 7.1, 7.16**

### Property 14: Release to land, inside the ellipses only

For any position, input flag, and cooldown island: a `tick` from `flying` enters `approaching` for the first island in data order whose Approach_Ellipse contains the position, unless that island is the cooldown island; a `tick` from `approaching` returns to `flying` when the position is outside that island's Approach_Ellipse; it enters `landing` exactly when the position is inside the Landing_Ellipse and `input` is false; otherwise the phase is unchanged. A `true` input keeps `approaching` at any position inside the Approach_Ellipse.

**Validates: Requirements 7.2, 7.5, 7.6**

### Property 15: Cooldown blocks re-approach until the plane leaves

For any island and any sequence of tick positions after a takeoff from it, the machine enters `approaching` for that island only after at least one earlier tick (after `takingOff → flying`) whose position was outside that island's Approach_Ellipse.

**Validates: Requirements 7.2**

### Property 16: Landing and takeoff take their configured time

For any `LANDING_MS` in `[400, 600]` and `TAKEOFF_MS` in `[100, 299]`, a machine in `landing` reaches `landed` after exactly `ceil(LANDING_MS / (1000 / SIM_HZ))` ticks, and a machine in `takingOff` reaches `flying` after exactly `ceil(TAKEOFF_MS / (1000 / SIM_HZ))` ticks.

**Validates: Requirements 7.8, 7.14**

### Property 17: Only takeoff leaves landed

For any machine in `landing` or `landed` and any sequence of `tick` events with any positions and input flags, `landing` changes only to `landed` when its timer ends, and `landed` stays `landed`. Only a `takeoff` event moves `landed` to `takingOff`, and `takeoff` in any other phase changes nothing.

**Validates: Requirements 7.12, 7.15**

### Property 18: Landing speed falls monotonically to zero

For any `p1 ≤ p2` in `[0, 1]`, `landingFactor(p2) ≤ landingFactor(p1)`, `landingFactor(0) = 1`, and `landingFactor(1) = 0`.

**Validates: Requirements 7.7**

### Property 19: Keyboard vector follows the mapping and has length ≤ 1

For any set of held keys (WASD, arrows, and unrelated keys), `keysToVector` equals the normalized sum of the mapped directions (zero if the sum is zero), so opposite keys cancel, a diagonal has components `±1/√2` within `1e-6`, and the length is ≤ 1.

**Validates: Requirements 8.2, 8.4, 8.14**

### Property 20: Joystick vector is clamped, dead-zoned, and has length ≤ 1

For any finite offset `(dx, dy)`, `joystickToVector(dx, dy, r, dz)` is zero when `hypot(dx, dy) < dz · r`, otherwise equals `clampLength((dx, dy), r) / r`, and its length is ≤ 1.

**Validates: Requirements 8.10, 8.11, 8.14**

### Property 21: Autopilot takes the short way and stops to land

For any plane position and island, including positions across either seam or at corners, `steer(pos, island)` is zero when `pos` is inside the island's Landing_Ellipse; otherwise it is a unit vector parallel to `(shortestDelta(pos.x, island.x, W), shortestDelta(pos.y, island.y, H))`, so the straight path along it has length `wrappedDistance(pos, island)`.

**Validates: Requirements 11.8, 11.12**

### Property 22: Manual input overrides the autopilot in the same tick

For any manual Input_Vector, target (island or `null`), and position, `resolveInput` returns `{ input: manual, target: null }` when `manual` is non-zero, and `{ input: steer(pos, target), target }` when `manual` is zero and a target is set.

**Validates: Requirements 11.9, 11.10**

### Property 23: Nearest island uses wrapped distance and breaks ties by data order

For any position, `nearestIsland(pos)` has the minimum `wrappedDistance` of all islands, and among islands at that distance it is the first in World_Data.

**Validates: Requirements 11.4**

### Property 24: Instrument readouts stay in range

For any plane with speed in `[0, CRUISE_SPEED]`, `alt` in `[0, 1]`, any phase, and any `t`, `readouts` gives `spdLit` and `altLit` in `[0, GAUGE_SEGMENTS]`, `kt = round(speed · KNOTS_PER_PX_S)`, `ft ≥ 0`, and `ft = round(alt · FEET_PER_ALT)` whenever the phase is not `flying`, and `heading` is a whole number in `[0, 360)`.

**Validates: Requirements 24.2, 24.3, 24.7**

### Property 25: Decor is deterministic per seed

For any integer seed and any sequence of camera positions, two calls to `placeDecor(seed)` give identical clouds, boats, and sparkles, and the same `nextFlock` results for that camera sequence.

**Validates: Requirements 16.11, 16.13**

### Property 26: Decor keeps clear of islands and inside its ranges

For any integer seed, `placeDecor(seed)` has exactly `CLOUD_COUNT` clouds, `BOAT_COUNT` boats, and `SPARKLE_COUNT` sparkles; no sparkle, no point on any boat lane (checked as `|shortestDelta(lane.at, center, size)| > r`), and no `nextFlock` spawn position is inside any Approach_Ellipse; cloud widths are in `CLOUD_WIDTH_PX`, drift speeds in `CLOUD_DRIFT_PX_S`, boat speeds in `BOAT_SPEED_PX_S`, flock sizes in `BIRD_FLOCK_SIZE`, delays in `BIRD_INTERVAL_S`, and spawn positions are `BIRD_SPAWN_DIST_PX` from the camera.

**Validates: Requirements 16.8, 16.9, 16.10, 16.12, 16.18, 16.20**

### Property 27: skyAt hits its keyframes and wraps

For every keyframe, `skyAt(k.hour)` equals that keyframe's values exactly; `skyAt(0)` equals `skyAt(24)`; and for any finite hour and integer `n` in `[-10, 10]`, `skyAt(hour + 24n)` equals `skyAt(hour)` within `1e-9`.

**Validates: Requirements 23.1, 23.2**

### Property 28: skyAt interpolates between its neighbours

For any hour in `[0, 24)`, each component of `skyAt(hour)` equals the linear mix of the same component of the two surrounding keyframes at the hour's fraction between them, so it lies between those two values and is continuous across keyframe hours.

**Validates: Requirements 23.2**

### Property 29: greetingAt and timeLabel are total and match the boundaries

For any hour in `[0, 24)`, `greetingAt(hour)` is one of the 4 Req 23.11 strings, chosen by `GREETING_HOURS`, and `timeLabel(hour)` matches `^(Night|Sunrise|Daytime|Golden hour|Dusk) · (1[0-2]|[1-9]):[0-5]\d (am|pm)$`, with the name chosen by `TIME_LABEL_HOURS` and the clock time equal to the floored minutes of `hour`.

**Validates: Requirements 23.11, 23.12**

### Property 30: The hour parameter accepts only valid hours

For any string `s`, `parseHourParam(s)` is `null` or a finite number in `[0, HOUR_MAX)`; for any `h` in `[0, HOUR_MAX)`, `parseHourParam('?hour=' + h)` equals `h`.

**Validates: Requirements 23.10**

### Property 31: Residency respects the cap, the range, and LRU order

For any camera, viewport, resident list (with any `lastIn` times), and `now` later than every `lastIn`, `residency(...)` returns a `resident` list of at most `MAX_RESIDENT_SHEETS` entries; every loaded id is in range; no in-range resident is evicted; and each evicted id has a `lastIn` no larger than any resident that was kept and is out of range.

**Validates: Requirements 26.7, 26.8**

### Property 32: Residency is the same across seams

For any inputs as in Property 31 and integers `m`, `n` in `[-10, 10]`, moving the camera by `(m·WORLD.w, n·WORLD.h)` gives the same `load`, `evict`, and `resident` results.

**Validates: Requirements 26.7**

### Property 33: Key_Takeoff only on a fresh movement key, heading toward the keys

For any set of held keys and any key code `c` added to it: `takeoffHeading(keys, c, true)` is `null`; `takeoffHeading(keys, c, false)` is `null` when `c` is not a Movement_Key; otherwise it is `atan2(v.x, −v.y)` for `v = keysToVector(keys)` when `v` is non-zero, and the direction of `c` alone when `v` is zero (opposite keys cancel).

**Validates: Requirements 8.18, 8.19, 8.20**

## Error Handling

| Failure | Handling |
| --- | --- |
| No WebGL, `app.init` rejects, or the plane or a frame0 fails to load | `start()` rejects → `game.failed = true` → canvas and HUD removed, `<Everything note>` on the current URL, loader removed, no uncaught error (Req 15.4, 15.6). |
| An island sheet fails to load | The island is marked failed and keeps its Static_Frame for the session; no fallback page (Req 26.10). |
| Exception inside the frame loop | One `try/catch` stops the ticker and takes the fallback path above. |
| Invalid argument to Wrap_Math | `RangeError` (Req 3.10). A programming error; in production it ends in the frame-loop fallback. |
| `window.open` blocked on a link island | Ignored (D8). The "Visit {name} ↗" link is always there. |
| Tab hidden or window blur | `keys` cleared and `joy` reset (Req 8.15). Time beyond `MAX_STEPS_PER_FRAME` is dropped, so the plane does not jump. |
| Pointer lost (`pointercancel`, `lostpointercapture`) | Joystick outputs zero and hides (Req 8.13). |
| `?hour` missing or invalid | `parseHourParam` returns `null`; local time is used (Req 23.10). |
| Unknown URL | `[island]/+page.ts` throws `error(404)` → `+error.svelte` with links to `/` and `/boring`. The game is not mounted on error pages. |
| A route fails to prerender | SvelteKit's default `handleHttpError: 'fail'` fails `vp build` with the route path (Req 14.6, 21.2). |
| Invalid world, content, or asset data | `world.test.ts`, `content.test.ts`, and `theme.test.ts` fail and name the island id, file, or token. Type errors fail `vp check` (Req 1.8, 13.7). |
| Analytics script blocked | Loaded with `defer`; nothing reads from it (Req 21.10). |
| Any CI step fails | Later steps, including deploy, are skipped; the live deploy is unchanged (Req 21.5, 21.6). |

## Testing Strategy

All unit and property tests run with Vitest through `vp test`, with no browser, canvas, Pixi, or Svelte runtime (Req 20.9).

**Property tests**

- `fast-check` (pinned devDependency), used as `fc.assert(fc.property(...))` inside Vitest `test()`.
- Each file that uses it starts with `fc.configureGlobal({ seed: 1, numRuns: 100 })`, so runs are deterministic and each property runs at least 100 cases.
- Each correctness property is one test, tagged `// Feature: flying-portfolio, Property {n}: {title}`.
- Tests that change `T` (Property 16) restore the defaults in `afterEach`.

**Unit (example) tests**, colocated:

- `math.test.ts`: seams and 4 corners; `wrappedDistance((0,0), (W−1, H−1)) = √2`; `insideEllipse` center true, just outside each axis extreme false, across-seam true (Req 20.3, 20.4). Properties 1–6.
- `world.test.ts`: World_Data shape, unique ids, exactly one of `route`/`link`, centers in bounds, positive land size, failure messages naming the id (Req 1.1, 1.3, 1.6, 1.8); ellipse radii equal Land_Half_Size ± margin (Req 20.11); no two Approach_Ellipses overlap, checked by sampling 360 boundary points of each against the other plus a center-containment check, with wrapped coordinates (Req 1.9; `ponytail:` sampling can miss a near-tangent touch of under about 1 px); the Req 1.10 placement rules. **Committed assets**, in the same file to avoid another test file: frame0 size equals `w` × `h` and the Req 2.1 list; `plane.png` 32 × 32; each `sheet.json` lists `ISLAND_FRAMES` frames of `w` × `h` in the Req 26.3 grid; each sheet side ≤ `MAX_TEXTURE_PX`; the outer 1 px border of each frame0 and of every sheet frame is `#4d80ad` at alpha 255 or alpha 0; sheet frame 0 equals `frame0.png` byte for byte in RGBA (Req 2.1, 2.9, 20.14, 25.6, 26.2). Sizes come from the PNG IHDR header (already in the test); pixel checks decode with `pngjs` `PNG.sync.read` (pinned devDependency `pngjs@7.0.0`, already in the lockfile; see "Facts checked"). Doing the pixel checks in Python instead would keep them out of `vp test` and CI.
- `flight.test.ts`: one step from rest matches hand-computed values (Req 6.2 order); bank factor is 1 at zero turn rate (Req 6.5); `loopSeconds` of the Req 6.9 loop is inside `LOOP_TARGET_S`. Properties 7–12, 18, 24.
- `landing.test.ts`: each allowed transition with its trigger; every other state pair rejected; no movement input changes `landing` or `landed`; cooldown clears after leaving (Req 20.5, 20.12). Properties 13–17, 23.
- `input.test.ts`: dead zone → `{0,0}`, beyond radius → clamped, two keys → length 1 ± 0.001 (Req 20.6); `takeoffHeading`: repeat → `null`, a non-movement key → `null`, `KeyD` alone → π/2, W + D → π/4, W held then S pressed → π (S's own direction), arrow keys match WASD (Req 20.15). Properties 19–20, 33.
- `autopilot.test.ts`: seams on x, y, and both, path length equals `wrappedDistance` ± 0.001 (Req 20.7); retarget replaces the target (Req 11.11). Properties 21–22.
- `decor.test.ts`: 2 runs with `DECOR_SEED` identical; counts; no boat, sparkle, or lane point inside any Approach_Ellipse (Req 20.8). Properties 25–26.
- `sky.test.ts`: each keyframe exact, the midpoint of each adjacent pair, 0 vs 24, hours outside [0, 24); `greetingAt` and `timeLabel` on both sides of every boundary in `GREETING_HOURS` and `TIME_LABEL_HOURS`, plus 12 am and 12 pm (Req 20.10); `sunSide` on both sides of `SKY_SUN_SWITCH_HOUR`, at 0 and 24, and for wrapped hours (Req 23.13). Properties 27–30.
- `residency.test.ts`: only in-range islands load; cap after every call; LRU eviction order; seam positions equal wrapped ones (Req 20.13). Properties 31–32.
- `theme.test.ts`: every `app.css` palette token equals its `theme.ts` number (Req 22.4); scheme tokens defined in both dark blocks (Req 22.3); WCAG ratios for the declared pairs in both schemes: `--card-ink` and `--card-muted` on `--card`, `--card-ink` on `--chip`, `--ink` on `--grass`, `--sand`, and `--foam`, white on `--ink` (banner outline), and the light focus ring `--ink` against `--card` at ≥ 3:1 (Req 12.16, 17.8, 17.11); no `#000000`/`#ffffff` page or surface backgrounds, no `linear` timing, no `uppercase` in `app.css` and `src/lib/ui/*.svelte` read as text (Req 22.11–22.13).
- `content.test.ts`: as before: counts, order, 7 skill groups in `cv.md` order, `level` only on Spoken Languages, non-empty alt text, descriptions ≤ 160 characters, profile links equal the World_Data links, no phone digits in any content file, every `logos.ts` name is a content tech name and its id is a `<symbol>` in `static/logos.svg` (Req 13.3–13.6, 13.10, 13.12–13.16, 13.19, 13.22).

**End-to-end** (Playwright, against `vp build` + preview; optional per the task list):

- `site.spec.ts`: prerendered island routes and `/boring` contain their content with JavaScript disabled and no `<canvas>` (Req 4.1, 14.7, 15.3); `/boring` requests no Pixi chunk (Req 15.2); unique titles and descriptions, OG tags (Req 14.8, 14.9); skip link first (Req 14.10); unknown URL → not-found links (Req 14.11); deep link `/projects` opens landed with focus on "Take off", a repeated Enter does not take off, Tab cycles inside the panel (Req 12.4, 12.11, 12.13); "Fly to Skills" → lands → URL `/skills` → Escape → URL `/` (Req 7.9, 7.13, 11.7); link island stubs `window.open` and sees one call plus "Visit GitHub ↗" (Req 7.10); reduced-motion emulation focuses the first "Fly to" button and lands at once (Req 11.13, 17.3); no storage or cookies apart from SvelteKit's own `sveltekit:*` session keys (Req 18.7); no debug overlay without `?debug` (Req 19.6).
- `perf.spec.ts`: loads `/?debug` with an empty cache, records transferred bytes until the network is idle for 2 s and the JS before the Pixi chunk request (Req 18.5); then flies the Req 6.9 loop by activating each Minimap button in turn and waiting for `landed`, and reads `window.__portflyo.peakTextureBytes`, failing above `ISLAND_TEXTURE_BUDGET_MB` (Req 18.9, 18.10).

**Manual checks** (launch milestone): seams and crispness at different DPRs; 60 fps median on Pixel 6a / iPhone 12 for 30 s, including a warm hour via `?hour=18.3` (Req 18.1, D7); Lighthouse LCP on 4G (Req 18.6); safe areas and a landscape phone (Req 10.4, 10.5); Tuning_Panel live edits and the sky clock (Req 19.1–19.3, 19.7, 19.8). Full WCAG conformance needs testing with assistive technology and an expert review; the automated checks cover only part of it.

## CI and deploy

`.github/workflows/ci.yml` runs on `push` to `main` and on `pull_request`: checkout → `voidzero-dev/setup-vp` → `vp check` → `vp test` → `vp build` → `! grep -rqi tweakpane .svelte-kit/cloudflare` (Req 19.4) → `cloudflare/wrangler-action`. On `main` it runs `deploy`; on PRs it runs `versions upload` and posts the preview URL with `gh pr comment`. Each step runs only if the earlier ones passed. `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` come from repository secrets. `wrangler.jsonc` already enables preview URLs.

## Deferred: static bases with animated overlays

**Not part of the first release.** This is the written design that the "Deferred follow-up" in the requirements' Out of Scope asks for. Nothing here is built yet, and Req 25 and 26 still describe the shipped behavior.

**Idea.** Each island keeps only its `frame0.png`, redrawn as a still base (no smoke, sails, flags, or people). The moving parts are small sprites from one shared overlay atlas, placed on the base from data. The 16-frame Island_Sheets go away.

**Data.** A sibling file `src/lib/world/overlays.ts`, so `world.ts` stays small:

```ts
type OverlayKind = 'smoke' | 'windmill' | 'villager' | 'rowboat' | 'flag' | 'campfire' | 'butterfly' | 'fish';
export const KINDS = { smoke: { frames: 8, fps: 6 }, windmill: { frames: 4, fps: 4 } /* … */ } satisfies Record<OverlayKind, { frames: number; fps: number }>;
type Overlay = { kind: OverlayKind; x: number; y: number; phase?: number }; // x, y: world px from the island center; phase: frames
export const overlays = { projects: [/* … */], skills: [], xp: [], github: [], linkedin: [] } satisfies Record<IslandId, readonly Overlay[]>;
```

The generator already computes cottage, dock, and windmill positions, so it writes this list as committed output (the build still runs no Python). A colocated `overlays.test.ts` checks that every overlay box sits inside its island's land box and that every kind has `frames` frames in the atlas JSON.

**Rendering** (`islands.ts`):
- Each of an island's 9 pooled copies becomes a `Container` holding the base sprite and that island's overlay sprites, all built once. `place9` positions and hides the 9 containers exactly as today, so overlays follow their island across seams with no new code.
- Frame per overlay: `floor(t · fps + phase) mod frames`, with `t` the shared World_Clock. Every torus copy shows the same frame (as in Req 25.3); `phase` keeps 20 chimneys from puffing in sync.
- Only visible containers update their overlays' frames (as in Req 25.4). Under Reduced_Motion every overlay shows frame 0 (Req 25.5, 17.1).
- All overlays use one texture, so they batch into one draw call.
- Sprite count from the Req 25.1 inventory: 20 smoke + 1 windmill + 4 villagers + 1 rowboat + 3 flags + 1 campfire + 5 butterflies + 1 fish = 36 per island, × 9 copies × 5 islands = 1,620 pooled sprites, almost all hidden.

**Residency.** Not needed. The atlas loads once in the startup `Assets.load` call next to the frame0s and every island animates all the time. `residency.ts`, its tests, `syncSheets`, `SHEET_LOAD_RANGE`, `MAX_RESIDENT_SHEETS`, and the `sheet.png`/`sheet.json` files get deleted. If the atlas fails to load, islands show their still base (the same rule as Req 26.10).

**Memory** (`w · h · 4` bytes, MB = 2²⁰ bytes):

| | Today: sheet per animated island | With overlays: extra per island |
| --- | --- | --- |
| Projects | 1120 · 400 · 4 · 16 = 28,672,000 B = 27.34 MB | 0 |
| Skills | 928 · 400 · 4 · 16 = 23,756,800 B = 22.66 MB | 0 |
| Each 576 island | 576 · 576 · 4 · 16 = 21,233,664 B = 20.25 MB | 0 |

- Atlas: about 60 cells of 16 × 16 px (smoke 8 × 2 cells, windmill 4 × 4, rowboat 4 × 2, villager, flag, and campfire 4 each, fish 6, butterfly 2), which fits in 256 × 256 (256 cells). 256 · 256 · 4 = 262,144 B = 0.25 MB, shared by all islands.
- Today, worst case: 6.92 MB of frame0s + 2 sheets (Projects + Skills, 50.00 MB) = 56.92 MB, with only 2 islands animated. All 5 sheets would be 116,129,792 B = 110.75 MB, which is why the cap exists.
- With overlays: 7,258,112 B of frame0s + 262,144 B of atlas = 7,520,256 B = 7.17 MB, with all 5 islands animated. That is about 8× less than today's worst case and well under `ISLAND_TEXTURE_BUDGET_MB` (64). First-visit transfer also drops by the two sheets loaded at spawn (about 0.5 MB, see "First visit").

**Cost.** Whole-island effects in Req 25.1 (tree sway, shoreline lapping, water glints, about 70 swaying wildflowers) do not fit small overlays; they become still in the base, and the existing water sparkles cover the glints. Adopting this design means changing Req 25.1–25.6 and Req 26 first.
