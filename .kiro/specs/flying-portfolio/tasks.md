# Implementation Plan: Portflyo (flying-portfolio)

## Overview

Eighteen milestones in the order set by requirements.md. Each milestone ends with a checkpoint: `vp check`, `vp test`, and `vp build` pass, the site deploys with `pnpm wrangler deploy`, and it is playable. Each task is written once against the current requirements and design, so no later task undoes an earlier one. The only interim pieces are the old flat island PNGs used in milestones 5–6, which milestone 7 replaces with ringed `static/islands/<id>/frame0.png` files. Pure logic lives in `src/lib/world/` with required colocated unit tests. Property tests (fast-check, Properties 1–33 in design.md) and Playwright e2e tests are optional (`*`). CI (1.3) is optional; until it exists, deploys are manual. Language: TypeScript (strict), Svelte 5 runes, PixiJS 8; offline asset scripts in Python.

## Tasks

- [x] 1. Scaffold and tooling
  - [x] 1.1 Scaffold SvelteKit 3 + Svelte 5 + TypeScript strict with Vite+
    - Create the app at the repo root with `vp` (SvelteKit template); keep `static/`, `AGENTS.md`, `.kiro/`
    - `tsconfig.json` with `strict: true`; `vite.config.ts` test config is only `passWithNoTests: true` (removed in 2.3)
    - `src/routes/+layout.ts` exports `prerender = true`; `+layout.svelte` renders `{@render children()}`; `+page.svelte` shows a placeholder heading
    - `README.md`: commands from tech steering, the plane credit "Kenney – Pixel Shmup (CC0)"
    - _Requirements: 2.8, 14.5, 20.1, 20.2, 20.9_
  - [x] 1.2 Configure `@sveltejs/adapter-cloudflare` and `wrangler.jsonc`
    - Adapter (pinned) in `vite.config.js`; keep the default `handleHttpError: 'fail'` so a broken route fails the build
    - `wrangler.jsonc`: `main: .svelte-kit/cloudflare/_worker.js`, `assets.directory: .svelte-kit/cloudflare`, `compatibility_date`, preview URLs on
    - _Requirements: 14.6, 21.1, 21.2_
  - [ ]* 1.3 Add `.github/workflows/ci.yml`
    - Triggers: `push` to `main`; `pull_request` to `main` (opened, reopened, synchronize)
    - Steps in order: checkout → `voidzero-dev/setup-vp` (pinned) → `vp check` → `vp test` → `vp build` → `! grep -rqi tweakpane .svelte-kit/cloudflare` → `cloudflare/wrangler-action` (pinned)
    - `main`: `deploy`. PR: `versions upload`, then `gh pr comment` with the preview URL (`pull-requests: write`)
    - Credentials only from `secrets.CLOUDFLARE_API_TOKEN` and `secrets.CLOUDFLARE_ACCOUNT_ID`
    - _Requirements: 19.4, 21.3, 21.4, 21.5, 21.6, 21.7_
  - [x] 1.4 Checkpoint: scaffold deploys
    - `vp check`, `vp test`, `vp build` pass; the placeholder page prerenders and deploys manually with `pnpm wrangler deploy`.
    - Ensure all tests pass, ask the user if questions arise.

- [x] 2. Asset preparation
  - [x] 2.1 Rework `src/lib/world/constants.ts` and create `src/lib/theme.ts`
    - **Rework:** the constants table changed. Remove `ZOOM_WIDE_LANDED`, `ZOOM_EASE_MS`, `TURN_SMOOTHING`, `BOB_AMPLITUDE`, `BOB_PERIOD_MS`, `SHADOW_OFFSET`, `SHADOW_LAG`, the old `SHADOW_ALPHA` value, `CONTRAIL_*`, `LAND_SPEED_THRESHOLD`, `LANDED_SCALE`, `RESTING_HEADING`, `FOAM_PARALLAX`, `FOAM_TILE`, `BANNER_TYPE_MS_PER_CHAR`, `TOD_PERIODS`, `TOD_TRANSITION_MS`, `TOD_CHECK_S`, `HUD_BAR_MAX_VH`, `PANEL_MAX_VH`, `PANEL_EDGE_PX`, `THEME_MAX_SATURATION`, `ACCENT_HUE_RANGE`, and `OCEAN_DEEP`. Then add the new values below.
    - `T` (mutable, ✓ rows only): the design's `T` list with the table values (`HEADING_RATE` 7, `BANK_MAX` 0.28, `ALT_LAND_RATE` 5, `ALT_FLY_RATE` 4, `BOB_FREQ` 2.2, `BOB_AMP` 1.5, `PLANE_SCALE_MIN` 0.82, `SHADOW_ALPHA` 0.28, `SHADOW_BASE` 3, `SHADOW_ALT` 11, `PROP_*`, `PANEL_VIEW_*`, `CAMERA_OFFSET_RATE` 5, `CLOUD_*` ✓ rows, `BIRD_INTERVAL_S` [9, 17], `BIRD_SPEED`, `BOAT_SPEED_PX_S`, `KNOTS_PER_PX_S`, `FEET_PER_ALT`, `ALT_JITTER_FT`, and the kept ones)
    - Plain exports for every unmarked row except colors and `SKY_*`: `SPAWN_HEADING` 0, `SHOAL_RING_PX` 64, `LAYOUT_BREAKPOINT_PX` 740, `BOAT_COUNT` 4, `ISLAND_*`, `MAX_TEXTURE_PX`, `SHEET_LOAD_RANGE`, `MAX_RESIDENT_SHEETS`, `ISLAND_TEXTURE_BUDGET_MB`, `GAUGE_*`, `COMPASS_*`, `MINIMAP_*`, `PANEL_*`, `BANNER_*`, `EDGE_OFFSET_*`, and the rest of the table
    - `src/lib/theme.ts`: `PALETTE` (8 tokens from visual-design.md), `OCEAN_DEEP = PALETTE.deep` (`0x4d80ad`), and the world colors from the table (`SHADOW_TINT`, `PROP_COLORS`, `CLOUD_SHADOW_COLOR`, `BIRD_COLOR`, `BOAT_SAIL_COLORS`) as numbers
    - _Requirements: 2.5, 19.1, 22.4, 22.5_
  - [x] 2.2 Rework `src/lib/world/world.ts`
    - **Rework:** drop the `sprite` field and `isWide` (no landing zoom any more); set ringed sizes Projects 1120×400, Skills 928×400, Experience/GitHub/LinkedIn 576×576; add `landHalf(i)` (Land_Half_Size) and `assetUrl(i, file)` → `/islands/${id}/${file}` per design. Centers stay the Req 1.2 placeholders.
    - _Requirements: 1.1, 1.2, 1.3, 1.6_
  - [x] 2.3 Update `src/lib/world/world.test.ts`
    - Drop the `sprite` and foam assertions. Keep: unique ids, non-empty names, exactly one of `route`/`link`, centers inside `WORLD`, positive integer `w`/`h`, positive land size (`w − 2·SHOAL_RING_PX`, `h − 2·SHOAL_RING_PX`); every message names the `id`
    - No two Approach_Ellipses overlap with wrapped coordinates (radii `landHalf + T.APPROACH_MARGIN`; 360 sampled boundary points of each against the other plus a center check; `ponytail:` sampling can miss a sub-pixel tangent touch); the message names both ids
    - Keep the `plane.png` 32×32 check
    - The frame-size and pixel checks need ringed `frame0.png` files, which first exist in milestone 7, so they are added in 7.3. The Req 1.10 placement test fails on the placeholder centers, so it is added in 7.4.
    - Remove `passWithNoTests` from `vite.config.ts`
    - _Requirements: 1.1, 1.3, 1.6, 1.8, 1.9, 2.1_
  - [x] 2.4 Resolve the `plane.png` format wording
    - `plane.png` is the 8-bit RGBA coral variant; Req 2.1 already says "RGBA, transparent background".
    - _Requirements: 2.1_
  - [x] 2.5 Checkpoint: world data confirmed
    - `vp check`, `vp test`, `vp build` pass; site still deploys.
    - Ensure all tests pass, ask the user if questions arise.

- [x] 3. Wrap math and tests
  - [x] 3.1 Implement `src/lib/world/math.ts`
    - `wrap`, `shortestDelta` (`d = wrap(to − from)`; `d > size/2 ? d − size : d`), `wrappedDistance`, `insideEllipse` (edge counts as inside)
    - Throw `RangeError` on non-finite arguments, `size ≤ 0`, or radius `≤ 0`
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.10_
  - [x] 3.2 Write unit tests in `src/lib/world/math.test.ts`
    - Seams on both axes (within 1 unit of 0 and `WORLD`) and all 4 corners; `wrappedDistance((0,0), (W−1, H−1)) = √2` within 1e-6
    - `insideEllipse`: center true, just outside each of the 4 extremes false, across-seam point true for an ellipse near a seam
    - Each function throws on `NaN`, `±Infinity`, `size ≤ 0`, radius `≤ 0`
    - _Requirements: 3.10, 20.3, 20.4_
  - [ ]* 3.3 Write property test for wrap
    - **Property 1: wrap stays in range and is idempotent**
    - **Validates: Requirements 3.1, 3.6**
  - [ ]* 3.4 Write property test for shortestDelta range and round trip
    - **Property 2: shortestDelta range and round trip**
    - **Validates: Requirements 3.2, 3.7**
  - [ ]* 3.5 Write property test for shortestDelta antisymmetry
    - **Property 3: shortestDelta is antisymmetric except at the tie** (generator includes exact `b = a + s/2` ties)
    - **Validates: Requirements 3.8**
  - [ ]* 3.6 Write property test for wrappedDistance
    - **Property 4: wrappedDistance is bounded and zero only at the same point**
    - **Validates: Requirements 3.3**
  - [ ]* 3.7 Write property test for insideEllipse
    - **Property 5: insideEllipse matches the formula and is periodic**
    - **Validates: Requirements 3.4, 3.9**
  - [ ]* 3.8 Write property test for invalid arguments
    - **Property 6: Invalid wrap-math arguments throw**
    - **Validates: Requirements 3.10**
  - [x] 3.9 Checkpoint: wrap math verified
    - `vp check`, `vp test`, `vp build` pass; site still deploys.
    - Ensure all tests pass, ask the user if questions arise.

- [x] 4. Ocean, plane, camera, flight model, debug overlay, tuning
  - [x] 4.1 Implement `src/lib/world/flight.ts`
    - `Plane` type; `stepFlight(p, input, approach)`: accel → drag `v *= exp(−(DRAG [+ APPROACH_DRAG])·dt)` → clamp to `CRUISE_SPEED`; `move(p)` integrates and wraps (velocity unchanged)
    - `ease(cur, target, rate, dt)` = `cur + (target − cur)·min(1, dt·rate)`; `turnToward(h, t, rate, dt)` via `shortestDelta(…, 2π)`; `bankFactor(turnRate)` = `1 − min(BANK_MAX, |turnRate|·BANK_FACTOR)`
    - `stepsDue(accMs, frameMs)` capped at `MAX_STEPS_PER_FRAME` (extra time dropped); `loopSeconds(ids)` = Σ `wrappedDistance` / `CRUISE_SPEED`
    - Read `T.*` at call time
    - _Requirements: 3.5, 5.1, 6.1, 6.2, 6.3, 6.4, 6.5, 6.9, 6.10_
  - [x] 4.2 Write unit tests in `src/lib/world/flight.test.ts`
    - One step from rest with known input equals hand-computed values (accel → drag → clamp order); wrap at each edge keeps velocity; `stepsDue` cap drops extra time; `bankFactor(0) === 1`
    - `loopSeconds` for spawn → Projects → GitHub → LinkedIn → Skills → Experience → spawn is inside `LOOP_TARGET_S` (about 17.6 s with the placeholder centers)
    - _Requirements: 5.1, 6.2, 6.5, 6.9_
  - [ ]* 4.3 Write property test for speed cap and bounds
    - **Property 7: Flight keeps speed capped and position in bounds**
    - **Validates: Requirements 5.1, 6.2, 6.10**
  - [ ]* 4.4 Write property test for approach drag
    - **Property 8: Approach drag never speeds the plane up**
    - **Validates: Requirements 6.3**
  - [ ]* 4.5 Write property test for the fixed-step accumulator
    - **Property 9: The fixed-step accumulator ignores frame rate** (30, 60, 144 fps sequences)
    - **Validates: Requirements 6.1**
  - [ ]* 4.6 Write property test for heading easing
    - **Property 10: Heading easing closes a fixed fraction of the gap**
    - **Validates: Requirements 6.4**
  - [ ]* 4.7 Write property test for easing
    - **Property 11: Easing converges monotonically without overshoot**
    - **Validates: Requirements 4.13, 4.14**
  - [ ]* 4.8 Write property test for Altitude easing
    - **Property 12: Altitude stays in [0, 1] and moves toward its phase target**
    - **Validates: Requirements 6.12, 6.13**
  - [x] 4.9 Implement keyboard mapping in `src/lib/world/input.ts` with `input.test.ts`
    - `keysToVector(keys)`: WASD/arrows summed, opposite keys cancel, normalized; `clampLength(v, max)`
    - Tests: diagonal (two keys) has length 1 ± 0.001; W+S gives 0 on y; unrelated keys ignored
    - _Requirements: 8.2, 8.3, 8.4, 20.1, 20.6_
  - [ ]* 4.10 Write property test for the keyboard vector
    - **Property 19: Keyboard vector follows the mapping and has length ≤ 1**
    - **Validates: Requirements 8.2, 8.4, 8.14**
  - [x] 4.11 Create `GameState` in `src/lib/game.svelte.ts`
    - Fields used so far: `loading`, `failed`, `debug` (`$state` / `$state.raw`); plain `keys` Set and `cmd` object. Later milestones add the other design fields when they are first used.
    - Created in `+layout.svelte` and passed as a prop, never a module singleton
    - _Requirements: 18.2, 18.3_
  - [x] 4.12 Add `ellipses(i)` to `src/lib/world/landing.ts`
    - Approach radii `landHalf + APPROACH_MARGIN`, Landing radii `landHalf − LANDING_INSET`; switch the 2.3 overlap test to use it
    - Add to `world.test.ts`: the radii equal those formulas for every island; `SPAWN` is outside every Approach_Ellipse (the rest of `landing.ts` and `landing.test.ts` come in 5.1 and 5.2)
    - _Requirements: 1.4, 20.11_
  - [x] 4.13 Implement the core of `src/lib/render/scene.ts`
    - `start(host, game, opts)`: `new Application()` + `await app.init({ antialias: false, roundPixels: true, resolution: devicePixelRatio, autoDensity: true, resizeTo: window, preference: 'webgl' })`; one `Assets.load` for `plane.png` with `source.scaleMode = 'nearest'`; rejection rejects `start()`
    - Ocean: viewport-sized `TilingSprite` with a solid `OCEAN_DEEP` tile from `theme.ts`, `tilePosition = −cam · ZOOM_DEFAULT`
    - Fixed 60 Hz loop via `stepsDue` → keyboard input → `stepFlight(…, false)` → `move` → heading `turnToward` while speed > 0 (`HEADING_RATE`, D4) → `clock.t += dt`; render position interpolated with `shortestDelta` (D5); camera tracks the simulated position (D19); world layer at the screen center, scale `ZOOM_DEFAULT` (2) in every state, whole-pixel positions
    - Plane anchored at (16/32, 16.5/32), start heading `SPAWN_HEADING`, `alt = 1`; uniform scale `PLANE_SCALE_MIN + (1 − PLANE_SCALE_MIN)·alt`, then `scale.x *= bankFactor(turnRate)`; bob `sin(t·BOB_FREQ)·BOB_AMP·alt` on the sprite only; bob and bank off under Reduced_Motion
    - Shadow (plane texture, `SHADOW_TINT`, `SHADOW_ALPHA`, offset `SHADOW_BASE + SHADOW_ALT·alt`, scale × `SHADOW_SCALE`, same rotation and bank); propeller (`Texture.WHITE`, `PROP_SIZE`, `PROP_OFFSET_PX` ahead, `PROP_COLORS` at `PROP_HZ`, first color only under Reduced_Motion, hidden at `alt ≤ PROP_MIN_ALT`). No contrail.
    - Resize and `matchMedia('(resolution: Xdppx)')` keep zoom and plane position; frame body in one `try/catch` → `game.failed`; teardown removes ticker and media listeners and calls `app.destroy(true, { children: true })`
    - _Requirements: 2.2, 2.3, 2.4, 2.5, 2.6, 4.1, 4.2, 4.3, 4.4, 4.7, 4.8, 4.9, 4.12, 5.1, 5.2, 5.3, 6.1, 6.4, 6.5, 6.6, 6.7, 6.11, 6.14, 6.15, 6.16, 18.2_
  - [x] 4.14 Create `src/lib/ui/Game.svelte` and mount it in `+layout.svelte`
    - World root `<div tabindex="-1">` with an `aria-hidden="true"` canvas host; `onMount` reads `prefers-reduced-motion`, dynamically imports `scene.ts`, calls `start`, runs teardown on destroy
    - `<svelte:window onkeydown onkeyup onblur>` and `visibilitychange` keep `game.keys` (cleared on blur and hidden); `preventDefault` on arrows and Space only when focus is on the body or world root
    - Loader: pixel propeller ≤ `LOADER_MAX_PX`, `role="status"` labeled "Loading", turning with `steps()`, static under Reduced_Motion, removed on first frame or failure
    - On `game.failed`: remove canvas and loader and show the note "The plane is resting today, so here's everything in one place." (full content in 12.6)
    - _Requirements: 4.1, 4.11, 8.3, 8.5, 8.15, 14.2, 15.4, 15.5, 15.6, 15.7_
  - [x] 4.15 Add placeholder islands and the `?debug` overlay
    - Create `src/lib/render/islands.ts` with `place9(sprites, dx, dy, halfW, halfH, view)`: nearest-copy offset `shortestDelta(cam, pos)` plus `[−size, 0, size]`, visible only when the box meets the viewport grown by `VIEW_MARGIN`; 9 pooled copies per island, built once
    - Draw each island as a placeholder `Graphics` ellipse of its land size from `landHalf` (replaced by sprites in 5.10)
    - `?debug` only, in `scene.ts`: world bounds, approach and landing ellipses in different colors (wrapped copies via `place9`), FPS into `game.debug` once per second, shown as DOM text by `Game.svelte`; nothing rendered without `?debug`
    - _Requirements: 1.4, 5.5, 5.6, 5.7, 19.5, 19.6_
  - [x] 4.16 Add the dev-only Tweakpane panel in `src/lib/render/tuning.ts`
    - Tweakpane as an exact-pinned devDependency; imported from `scene.ts` only inside `if (import.meta.env.DEV)`
    - Bind every key of `T` (tuples and objects as per-element controls); edits apply on the next step without resetting the plane; nothing persisted
    - _Requirements: 19.1, 19.2, 19.3, 19.4_
  - [x] 4.17 Checkpoint: plane flies over a wrapping ocean
    - Keyboard flies the plane at 2× over placeholder ellipses; seams wrap; `?debug` works. `vp check`, `vp test`, `vp build` pass; `! grep -rqi tweakpane .svelte-kit/cloudflare` succeeds after `vp build`.
    - Ensure all tests pass, ask the user if questions arise.

- [x] 5. Static islands, landing state machine, empty panel
  - [x] 5.1 Implement the rest of `src/lib/world/landing.ts`
    - `Phase`, `Landing`, `LandingEvent` types from the design; `landedOn(id?)` reset (D3); `stepLanding(s, e)` with only the 6 allowed transitions
    - `flying → approaching` for the first island in data order whose Approach_Ellipse holds the position, skipping the cooldown island; cooldown cleared on the first tick outside its Approach_Ellipse; `approaching → flying` on leaving; `approaching → landing` when inside the Landing_Ellipse and `input` is false (no speed check, D11)
    - Timers: `landing → landed` after `ceil(LANDING_MS / (1000/SIM_HZ))` ticks; `takingOff → flying` after `ceil(TAKEOFF_MS / …)` ticks, setting the cooldown; `takeoff` acts only in `landed`; `tick` input ignored in `landing`/`landed`
    - `nearestIsland(pos)` (min `wrappedDistance`, ties → first in data); add `landingFactor(p) = (1 − p)²` to `flight.ts`
    - _Requirements: 7.1, 7.2, 7.5, 7.6, 7.7, 7.8, 7.12, 7.14, 7.15, 7.16, 11.4_
  - [x] 5.2 Write unit tests in `src/lib/world/landing.test.ts`
    - Each allowed transition with its trigger; every other state pair rejected; no `tick` changes `landing` (before its timer) or `landed`; `takeoff` only acts in `landed`
    - `approaching → landing` only inside the Landing_Ellipse with zero input; non-zero input there keeps `approaching` at any speed; after takeoff the same island cannot re-enter `approaching` until the plane leaves its Approach_Ellipse; `nearestIsland` tie goes to the first island
    - In `flight.test.ts`: `landingFactor(0) = 1`, `landingFactor(1) = 0`
    - _Requirements: 7.1, 7.2, 7.6, 7.7, 7.15, 11.4, 20.5, 20.12_
  - [ ]* 5.3 Write property test for allowed transitions
    - **Property 13: The landing machine only makes allowed transitions**
    - **Validates: Requirements 7.1, 7.16**
  - [ ]* 5.4 Write property test for release to land
    - **Property 14: Release to land, inside the ellipses only**
    - **Validates: Requirements 7.2, 7.5, 7.6**
  - [ ]* 5.5 Write property test for the cooldown
    - **Property 15: Cooldown blocks re-approach until the plane leaves**
    - **Validates: Requirements 7.2**
  - [ ]* 5.6 Write property test for landing and takeoff timing
    - **Property 16: Landing and takeoff take their configured time** (restore `T` in `afterEach`)
    - **Validates: Requirements 7.8, 7.14**
  - [ ]* 5.7 Write property test for leaving landed
    - **Property 17: Only takeoff leaves landed**
    - **Validates: Requirements 7.12, 7.15**
  - [ ]* 5.8 Write property test for landing speed
    - **Property 18: Landing speed falls monotonically to zero**
    - **Validates: Requirements 7.7**
  - [ ]* 5.9 Write property test for the nearest island
    - **Property 23: Nearest island uses wrapped distance and breaks ties by data order**
    - **Validates: Requirements 11.4**
  - [x] 5.10 Draw static island sprites in `src/lib/render/islands.ts`
    - Replace the placeholder ellipses with sprites from the old flat PNGs, centered on each island, through the same `place9` pools; nearest scale mode; loaded in the one `Assets.load` call with the plane
    - Interim: a temporary id → flat filename map with a `ponytail:` comment (old un-ringed art inside the ringed box); deleted in 7.2
    - Approach highlight: one `SAND` 2 px `Graphics` ellipse stroke per copy at the Landing_Ellipse radii, visible only for the approaching island
    - _Requirements: 1.4, 1.5, 2.2, 5.5, 5.6, 5.7, 7.3_
  - [x] 5.11 Wire landing into `scene.ts`
    - Per step: movement input zero in `landing`/`landed` (D10); `stepLanding` tick, then `takeoff` if `cmd.takeoff` was set; physics by phase: `landing` uses `v0 · landingFactor(ms / LANDING_MS)`, `landed` velocity 0, otherwise `stepFlight(…, phase === 'approaching')`
    - Altitude eased toward 0 in `landing`/`landed` (`ALT_LAND_RATE`) and toward 1 otherwise (`ALT_FLY_RATE`); heading unchanged while landing and landed
    - Call `game.setPhase(phase, island)` once per phase change
    - _Requirements: 6.3, 6.12, 6.13, 7.4, 7.7, 7.13, 7.15_
  - [x] 5.12 Add `setPhase`, the live region, and `src/lib/ui/Hud.svelte`
    - `GameState` gains `phase`, `island`, `announce`, `setPhase`: `announce` = "Approaching {name}" / "Landed on {name}" once per transition, names from `world.ts`
    - `Hud.svelte` in `Game.svelte`: exactly one `aria-live="polite"` region from first render; a plain approaching label with the island name (replaced by `ApproachToast` in 10.8), removed within one step after leaving `approaching`
    - _Requirements: 7.3, 10.1, 10.6, 10.7, 10.8, 10.9_
  - [x] 5.13 Create `src/lib/ui/Panel.svelte` (behavior and position, no content)
    - Native `<dialog aria-labelledby>` opened with `showModal()` on `landed`; header with the island name and the "Take off" button, first in DOM order with `autofocus`; no other close control
    - `keydown` with `e.repeat` → `preventDefault`; Tab/Shift+Tab wrap inside the dialog; `cancel` (Escape) → `preventDefault` + `cmd.takeoff`; "Take off" → `cmd.takeoff`; closes when the phase becomes `takingOff`; focus returns to the world root
    - `Game.svelte` keydown: Escape sets `cmd.takeoff` only while landed
    - Bottom center: `width: min(560px, 100vw − 40px)`, `max-height: 62vh`, bottom `28px + env(safe-area-inset-bottom)`; body scrolls under the header (the Harbor Days look, mobile sheet, and motion come in 12.4)
    - _Requirements: 7.12, 8.7, 12.1, 12.4, 12.5, 12.6, 12.7, 12.11, 12.12, 12.13_
  - [x] 5.14 Checkpoint: land and take off
    - Approach, release to land, see the panel, take off with the button or Escape; the island cannot be re-landed until left. `vp check`, `vp test`, `vp build` pass.
    - Ensure all tests pass, ask the user if questions arise.

- [x] 6. Asset repacking and spritesheet JSON
  - [x] 6.1 Parameterize `utils/generate_island_variants.py`
    - CLI arguments (argparse): `--input`, `--out`, `--id`, `--dock X,Y`, `--lighthouse X,Y`, `--path-row Y`, `--beam` (also draw the rotating beam), `--no-lighthouse` (draw none; an argparse error with `--beam` or `--lighthouse`); remove hard-coded paths; output only the Village style (the old level variants and `xp-variants.json` go)
    - `pack(frames, out, id)`: pick the columns × rows grid (product `ISLAND_FRAMES`) with the smallest longer side where both sides ≤ 4096; write `sheet.png`, `sheet.json` (PixiJS spritesheet format, frames `f00`…`f15` in play order, each `w` × `h`, `animations.loop`), and `frame0.png` from frame 0
    - `--strip <png>`: skip generation, split a horizontal strip into 16 frames, call `pack()`
    - `utils/requirements.txt` (numpy, scipy, pillow, pinned); `utils/README.md` with both commands; the build never runs Python
    - _Requirements: 25.2, 26.3, 26.4, 26.12, 26.13_
  - [x] 6.2 Repack the Experience sheet
    - Run `--strip static/islands/xp-village-sheet.png --out static/islands/xp --id xp`; commit `frame0.png`, `sheet.png` (4 × 4, 2304 × 2304), `sheet.json`
    - _Requirements: 26.1, 26.3, 26.4, 26.5_
  - [x] 6.3 Checkpoint: Experience sheet packed
    - `vp check`, `vp test`, `vp build` pass; site still deploys and plays with the flat PNGs.
    - Ensure all tests pass, ask the user if questions arise.

- [x] 7. Static ringed island frames and final centers
  - [x] 7.1 Add a `--pad` mode to the generator and pad the four other islands
    - `--pad <png> --out static/islands/<id> --id <id>`: pad by `SHOAL_RING_PX` (64) on each side with `--deep` `#4d80ad` at alpha 255, set any non-`--deep`, non-transparent pixel on the outer 1 px border to `--deep`, write `frame0.png` only
    - Run it for projects, skills, github, linkedin; commit the four `frame0.png` files (1120×400, 928×400, 576×576, 576×576)
    - _Requirements: 2.1, 2.9, 26.1_
  - [x] 7.2 Load islands from their folders
    - `islands.ts` and `scene.ts` load `assetUrl(i, 'frame0.png')` for every island; delete the temporary filename map from 5.10
    - Delete `static/islands/*Island.png`, `static/islands/xp-village-sheet.png`, and `static/variants.json`
    - _Requirements: 1.4, 1.5, 2.1, 2.6, 26.1, 26.6_
  - [x] 7.3 Add the asset tests to `world.test.ts`
    - Add `pngjs@7.0.0` as an exact-pinned devDependency (already in the lockfile)
    - Each `frame0.png` size equals the island's `w` × `h` and the Req 2.1 list; outer 1 px border only `#4d80ad` at alpha 255 or alpha 0
    - Each committed `sheet.json`: `ISLAND_FRAMES` frames of `w` × `h` in the Req 26.3 grid; sheet sides ≤ `MAX_TEXTURE_PX`; border rule on every frame; frame 0 equals `frame0.png` in RGBA. Islands without a sheet yet are skipped; 16.1 removes the skip. If the repacked xp border fails, fix it in the generator, not in the test.
    - _Requirements: 1.3, 1.8, 2.1, 2.9, 20.14, 25.6, 26.2, 26.3, 26.4_
  - [x] 7.4 Finalize island centers in `world.ts`
    - With the ringed sizes, move Skills south so its y is greater than LinkedIn's and GitHub's; keep every center in bounds, `SPAWN` outside every Approach_Ellipse, and no Approach_Ellipse overlap including across seams
    - Add the Req 1.10 placement test to `world.test.ts`; the 4.2 loop test must stay inside `LOOP_TARGET_S`
    - Update requirements.md (Req 1.2 centers without the "placeholders" sentence, Decision 6 leg lengths and total, remove OQ-2) and the OQ-2 open point in design.md
    - _Requirements: 1.2, 1.9, 1.10, 6.9, 20.11_
  - [x] 7.5 Checkpoint: ringed islands in place
    - `vp check`, `vp test`, `vp build` pass; all 5 islands load from `static/islands/<id>/frame0.png`.
    - Ensure all tests pass, ask the user if questions arise.

- [x] 8. Landing camera offset
  - [x] 8.1 Ease the camera offset while the panel is open
    - Plain `cam.offsetY` in CSS px eased with `ease(…, CAMERA_OFFSET_RATE)` toward `−min(PANEL_VIEW_FRACTION·vh, PANEL_VIEW_MAX_PX) / 2` while landed (panel open) and toward 0 otherwise; set to the target at once under Reduced_Motion; the world layer's `y` adds it
    - Deep-link starts use this target at once; that wiring lands with the routes in 12.5
    - _Requirements: 4.13, 4.14, 4.15, 12.2_
  - [x] 8.2 Checkpoint: landed island stays visible above the panel
    - `vp check`, `vp test`, `vp build` pass.
    - Ensure all tests pass, ask the user if questions arise.

- [x] 9. Visual tokens and pixel frame
  - [x] 9.1 Write `src/app.css` and load the fonts
    - `:root`: the 8 palette tokens, the 5 scheme tokens (light), `--focus-ring-color: var(--ink)`, `--focus-ring-width: 3px`, `--focus-ring-offset: 2px`; dark values under `@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) }` and `:root[data-theme="dark"]`
    - One `:focus-visible` rule from the three tokens; `.px` frame (visual-design.md box-shadow on `var(--card)`, `border-radius: 0`, no `backdrop-filter`); `.px button { border: 0; box-shadow: 0 3px 0 var(--ink) }`
    - Fontsource `@fontsource/pixelify-sans` (500, 700) and `@fontsource/lexend` (400, 600), exact-pinned, imported in `+layout.svelte`; base Pixelify Sans with `'Courier New', monospace`, body Lexend with `system-ui, sans-serif`; no `linear`, no `uppercase`
    - Apply `.px` to the existing Panel and loader
    - _Requirements: 17.7, 22.1, 22.2, 22.3, 22.6, 22.7, 22.8, 22.9, 22.10, 22.11, 22.12, 22.13_
  - [x] 9.2 Write `src/lib/theme.test.ts`
    - Every `app.css` palette value equals its `theme.ts` number; scheme tokens present in both dark blocks
    - WCAG ratios in both schemes: `--card-ink` and `--card-muted` on `--card`, `--card-ink` on `--chip`, `--ink` on `--grass`, `--sand`, `--foam`, white on `--ink`; light focus ring `--ink` against `--card` ≥ 3:1
    - No `#000000`/`#ffffff` page or surface backgrounds, no `linear` timing, no `uppercase` in `app.css` and `src/lib/ui/*.svelte` (read as text)
    - _Requirements: 12.16, 17.8, 17.11, 22.3, 22.4, 22.11, 22.12, 22.13_
  - [x] 9.3 Checkpoint: Harbor Days tokens
    - `vp check`, `vp test`, `vp build` pass.
    - Ensure all tests pass, ask the user if questions arise.

- [x] 10. HUD layout and instruments
  - [x] 10.1 Add `readouts` and `headingLabel` to `flight.ts` with unit tests
    - `readouts(p, phase, t)` → `{ kt, ft, heading, spdLit, altLit }` per Req 24.2, 24.3 (jitter only while `flying`); `headingLabel(deg)` → `"000°"`…`"359°"`, 360 → `000°`
    - Tests in `flight.test.ts`: segment counts at 0 and `CRUISE_SPEED`, `ft` without jitter when not flying, 359.6 → `000°`
    - _Requirements: 24.2, 24.3, 24.8_
  - [ ]* 10.2 Write property test for instrument readouts
    - **Property 24: Instrument readouts stay in range**
    - **Validates: Requirements 24.2, 24.3, 24.7**
  - [x] 10.3 Create `src/lib/world/sky.ts` with the greeting and hour helpers, and `sky.test.ts`
    - `GREETING_HOURS`, `HOUR_MAX`, `greetingAt(hour)`, `localHour(d)`, `parseHourParam(search)`; keyframes, `skyAt`, and `timeLabel` follow in 13.1 (pure additions, no rework)
    - Tests: `greetingAt` on both sides of 5, 12, 18; `parseHourParam` accepts `?hour=18.3`, rejects missing, `NaN`, `-1`, `24`
    - _Requirements: 9.1, 23.10, 23.11_
  - [ ]* 10.4 Write property test for the hour parameter
    - **Property 30: The hour parameter accepts only valid hours**
    - **Validates: Requirements 23.10**
  - [x] 10.5 Add `joystickToVector` to `input.ts` with unit tests
    - Zero below `deadZone × radius`; otherwise `clampLength((dx, dy), radius) / radius`
    - Tests: below dead zone → `{ x: 0, y: 0 }`; beyond radius → length 1
    - _Requirements: 8.10, 8.11, 8.14, 20.6_
  - [ ]* 10.6 Write property test for the joystick vector
    - **Property 20: Joystick vector is clamped, dead-zoned, and has length ≤ 1**
    - **Validates: Requirements 8.10, 8.11, 8.14**
  - [x] 10.7 Input by device and throttled instruments
    - `GameState` gains `inst`, `moved`, plain `joy`; `Game.svelte` reads `pointer: coarse` and passes it to `start`
    - `scene.ts`: `pointer: fine` → keyboard only; `pointer: coarse` → `game.joy` only, movement keys ignored; zero input while focus is in an input, a textarea, or `dialog[open]`; `game.moved = true` on the first non-zero Input_Vector
    - Write `game.inst` from `readouts` at most `GAUGE_HZ` times per second and only when a field changed (D17)
    - _Requirements: 8.1, 8.6, 8.16, 9.5, 18.3, 18.4, 18.8_
  - [x] 10.8 Lay out the HUD: Gauges, Compass, ApproachToast
    - `Hud.svelte`: `pointer-events: none` layer, controls `auto`; edge offsets 24 px (14 px at ≤ 740 px) plus `env(safe-area-inset-*)`; nothing in the bottom-right corner
    - `Gauges.svelte` (top-left, `aria-hidden`): `GAUGE_W_PX`, padding 10/12/12, Airspeed and Altitude rows, 10-segment bars (7 px, 2 px gaps; `--grass`, `--clay` from segment 7, `--shoal`, `--seg-off`); mobile: numbers in one row, no bars
    - `Compass.svelte` (top-center, `aria-hidden`): `min(360px, 52vw)` × 44 px, masked fade over the outer 16%, tape per design (15° per 28 px, labels at 45°, bold N E S W), `--clay` 12 × 8 needle, desktop readout `headingLabel` 76 px from the top; opacity 0 while landed; mobile under the Gauges at 62vw × 38 px, no readout
    - `ApproachToast.svelte` (`aria-hidden`, `.px`): under the Compass while approaching, "{name} · release to land"; replaces the 5.12 label
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.13, 17.10, 22.6, 24.1, 24.2, 24.3, 24.4, 24.5, 24.6, 24.7, 24.8, 24.9, 24.10_
  - [x] 10.9 Create `src/lib/ui/WelcomeBanner.svelte`
    - Create a stub `src/routes/boring/+page.svelte` (heading + plane credit) so the prerender link crawl passes; `+layout.svelte` skips `Game` on `/boring` (filled in 12.6)
    - Rendered after mount, only when not deep-linked; a `.px` speech bubble with a stepped tail, `BANNER_ABOVE_PLANE_PX` above the plane; "{`greetingAt(parseHourParam(location.search) ?? localHour(new Date()))`} Captain {first name} here." in Pixelify 700 22 px; Keycap_Hint shown by `@media (pointer: …)` (W A S D keycaps + "or arrows to fly", or "Drag to fly"); "In a hurry? Boring view" with the link
    - On `game.moved`: `out:` fade and rise `BANNER_RISE_PX` over `HINT_FADE_MS` with ease-out (fade only under Reduced_Motion), then removed
    - _Requirements: 2.8, 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 9.7, 9.8, 15.2, 17.9_
  - [x] 10.10 Create `src/lib/ui/Joystick.svelte`
    - Rendered only on `pointer: coarse`; zone is one fixed `div` over the bottom `JOYSTICK_ZONE_FRACTION` with `touch-action: none`, stacked below the other HUD controls (D18)
    - Base (112 px, `rgba(223,246,245,.25)`, 4 px `--ink` ring) at the pointerdown point; knob (44 px `--sand`, ink ring, 4 px drop) placed with `clampLength`; `setPointerCapture` on the first pointer only; writes plain `game.joy` and the knob `style.transform`; `$state` only for shown/hidden
    - `pointerup`, `pointercancel`, `lostpointercapture`, blur, hidden → zero vector and hide
    - _Requirements: 8.8, 8.9, 8.10, 8.12, 8.13, 8.15, 8.17, 10.13_
  - [x] 10.11 Checkpoint: instruments and same flight on desktop and mobile
    - Keyboard on desktop, joystick on touch, never both; the banner fades on first move. `vp check`, `vp test`, `vp build` pass.
    - Ensure all tests pass, ask the user if questions arise.

- [x] 11. Minimap and autopilot
  - [x] 11.1 Implement `src/lib/world/autopilot.ts`
    - `steer(pos, island)`: unit vector along `shortestDelta` on both axes; zero inside the Landing_Ellipse
    - `resolveInput(manual, target, pos)`: non-zero manual → `{ input: manual, target: null }`; else `{ input: steer(pos, target), target }`; arrival clears the target
    - _Requirements: 11.8, 11.9, 11.10, 11.12_
  - [x] 11.2 Write unit tests in `src/lib/world/autopilot.test.ts`
    - Plane and island across the x seam, the y seam, and both: path length equals `wrappedDistance` ± 0.001
    - Zero inside the Landing_Ellipse; retargeting replaces the target; manual input cancels
    - _Requirements: 11.10, 11.11, 11.12, 20.7_
  - [ ]* 11.3 Write property test for autopilot direction
    - **Property 21: Autopilot takes the short way and stops to land**
    - **Validates: Requirements 11.8, 11.12**
  - [ ]* 11.4 Write property test for manual override
    - **Property 22: Manual input overrides the autopilot in the same tick**
    - **Validates: Requirements 11.9, 11.10**
  - [x] 11.5 Wire autopilot and minimap state into `scene.ts`
    - `cmd.flyTo` sets or replaces the target; `resolveInput` each step; autopilot output counts for `game.moved`
    - `cmd.teleport`: `landedOn(id)`, plane at the island center, `alt = 0`, offset at target, `setPhase('landed')` within one frame
    - `GameState` gains `nearest` and `mini`; write `game.mini` at most `MINIMAP_HZ` and at least `MINIMAP_MIN_HZ` while moving, `game.nearest` only on change
    - _Requirements: 9.5, 11.6, 11.8, 11.9, 11.10, 11.11, 11.13, 18.3, 18.4_
  - [x] 11.6 Create `src/lib/ui/Minimap.svelte`
    - Bottom-left `.px` frame `MINIMAP_FRAME_W` around a `MINIMAP_SIZE` inline SVG (`aria-hidden`, `viewBox` in world units centered on the plane, D6): `--deep` fill, non-secret islands as `--grass` rects of land size at `shortestDelta(game.mini, island)`, one `--sand` (`game.island ?? game.nearest`), `--coral` plane triangle with a 2 px `--ink` non-scaling stroke, no text
    - Transparent `<button aria-label="Fly to {name}">` over each island, ≥ `MINIMAP_TARGET_PX` square, data order; activation sets `cmd.flyTo`, or `cmd.teleport` under Reduced_Motion; under Reduced_Motion on `/`, focus the first button
    - Footer: "Tap to fly there" (hidden at ≤ 740 px) and a "Boring view" text link to `/boring` with a 44 px target; mobile size `MINIMAP_MOBILE_SIZE`
    - _Requirements: 1.7, 10.2, 10.3, 10.10, 11.1, 11.2, 11.3, 11.4, 11.7, 11.13, 11.14, 17.3, 17.5, 22.6_
  - [x] 11.7 Create `src/lib/ui/IslandButtons.svelte`
    - Top-right; one `.px` button per non-secret Content_Island in data order, Pixelify 15 px; `aria-current="true"` and `--sand` on the landed island; activation same as a Minimap island; `display: none` below 900 px
    - _Requirements: 1.7, 10.11, 10.12_
    - Superseded by 11.10
  - [ ]* 11.8 Set up Playwright and write minimap e2e tests
    - Exact-pin `@playwright/test`; `playwright.config.ts` runs `vp build` + preview; one file `e2e/site.spec.ts`; Vitest excludes `e2e/**`
    - Tab to "Fly to Skills", activate, plane lands on Skills; reduced-motion emulation focuses the first "Fly to" button and activation lands at once
    - _Requirements: 11.7, 11.8, 11.13, 17.3_
  - [x] 11.10 Drop Island_Buttons and simplify the Minimap
    - Delete `src/lib/ui/IslandButtons.svelte` and its commented-out mount and import in `src/lib/ui/Hud.svelte`, and drop Island_Buttons from the Hud Desktop_Layout comment
    - Remove `ISLAND_BUTTONS_MIN_W` from `src/lib/world/constants.ts` and any tests referencing it
    - Add `MINIMAP_ISLAND_SCALE = 0.5` to `src/lib/world/constants.ts`; in `Minimap.svelte` draw the rects at land size × `MINIMAP_ISLAND_SCALE` and size each "Fly to" button from the scaled size (at least `MINIMAP_TARGET_PX` square, or the scaled size if larger)
    - Remove the "Tap to fly there" span and its styles from the Minimap footer
    - Center the "Boring view" link horizontally in the footer row under the map, keeping its 44 px target
    - `vp check` and `vp build` pass
    - _Requirements: 1.7, 10.2, 10.3, 10.10, 10.11, 10.12, 11.2, 11.7, 11.14, 17.5_
  - [x] 11.9 Checkpoint: fly anywhere from the minimap
    - `vp check`, `vp test`, `vp build` pass.
    - Ensure all tests pass, ask the user if questions arise.

- [x] 12. Content, panel, routes, deep links, `/boring`, SEO
  - [x] 12.1 Create content data in `src/lib/content/`
    - Design types and a `description` export (≤ 160 chars) per file; content transcribed by hand from `cv.md` (nothing imports or reads `cv.md`)
    - `profile.ts`: name "Carlos Felipe Santiago Alvarez", tagline "Full stack software engineer", bio = `cv.md` Professional Summary, email from `cv.md`, GitHub/LinkedIn URLs read from `world.ts`, optional `resume` (unset); no phone field
    - `experience.ts`: the 2 `cv.md` jobs, newest first (Charter Communications, then GFSM Investment); each `cv.md` bullet is one highlight `{ text, tech? }`, where `tech` lists the tech names the sentence mentions
    - `skills.ts`: the 7 `cv.md` groups in order with every listed skill, plus project tech; `level` only on Spoken Languages: English "Native", Spanish "Native", French "Intermediate"
    - `logos.ts`: tech name → Simple Icons slug in `static/logos.svg`, built by `utils/build_logo_sprite.py`
    - `education.ts`: Regis University, then Pfeiffer University; `certifications.ts`: the 2 `cv.md` certifications
    - `projects.ts`: the real projects (SILIA, ALSIE, Sport Car Care) with live links; sRGB, metadata-free screenshots in `src/lib/assets/` imported with `?enhanced`; add `@sveltejs/enhanced-img` (exact pin) to `vite.config.ts`
    - `index.ts`: `sections = { projects, skills, xp: { experience, education, certifications } }` `satisfies Record<ContentIslandId, Section>`
    - `WelcomeBanner` reads the name from `profile.ts`
    - _Requirements: 13.1, 13.2, 13.3, 13.4, 13.5, 13.6, 13.7, 13.8, 13.10, 13.11, 13.12, 13.13, 13.14, 13.15, 13.16, 13.19_
  - [x] 12.2 Write `src/lib/content/content.test.ts`
    - 1–`MAX_TECH_TAGS` tech tags, 1–`MAX_HIGHLIGHTS` highlights; ≥ 3 projects, exactly 2 jobs, 2 education entries, 2 certifications
    - Jobs and education newest first; exactly 7 skill groups in `cv.md` order, each with ≥ 1 skill; only Spoken Languages skills have a `level`
    - Non-empty alt text; descriptions ≤ 160 chars; profile links equal the world links
    - No content file contains a phone number; every `logos.ts` name is a content tech name and its id is a `<symbol>` in `static/logos.svg`
    - _Requirements: 13.3, 13.4, 13.5, 13.6, 13.10, 13.13, 13.14, 13.15, 13.16, 13.19, 13.22_
  - [x] 12.3 Create `Section.svelte` and `Everything.svelte`
    - `Section` renders one content island by id; `<enhanced:img>` with alt from data and `sizes="min(560px, 100vw)"`; one `chip` snippet for every tech chip, with its logo when `logos.ts` has one; experience highlights each followed by their chip row; external links `target="_blank" rel="noopener noreferrer"`; skills groups in order with `level` only when set; `xp`: jobs, then education, then certifications
    - `Everything`: profile (résumé link only when set), every section via `Section`, plane credit, optional `note`
    - _Requirements: 12.8, 13.9, 13.10, 13.14, 13.17, 13.18, 13.19, 13.20, 13.21, 15.1_
  - [x] 12.4 Finish `Panel.svelte`: content and Harbor Days look
    - Content islands render `Section`; link islands render a `--sand` CTA button "Visit {name} ↗" (Pixelify 18 px, 4 px ink shadow) calling `window.open(link, '_blank', 'noopener,noreferrer')`
    - Header bar on `--grass`: name in Pixelify 700 28 px `--ink`, "Take off" on `--foam` with a 3 px ink shadow; body Lexend 15 px / 1.6, sections split by 2 px dashed ink at 30%; chips on `--chip` with a 2 px ink shadow at 45%
    - Mobile (≤ 740 px): `100vw − 24px`, docked above the bottom safe area, `max-height: 70vh`; landscape phone (`pointer: coarse`, `max-height: 500px`) keeps "Take off" on screen with a 44 px target
    - Motion: `translateY(calc(100% + 60px))` ↔ `none` over 400 ms with `cubic-bezier(.3,1.25,.5,1)` on open, ease-out on close, via `@starting-style` and `transition-behavior: allow-discrete`; Reduced_Motion: 200 ms opacity fade only
    - _Requirements: 7.10, 7.11, 10.5, 12.1, 12.3, 12.8, 12.9, 12.10, 12.14, 12.15, 12.16, 17.4_
  - [x] 12.5 Add the `[island]` route, deep links, and shallow navigation
    - `src/routes/[island]/+page.ts`: `entries()` from content islands in `world.ts`; `load` finds the island by route or throws `error(404)`; returns `{ island }`; `[island]/+page.svelte`
    - `Game` gets `startIsland`: `landedOn(id)`, plane at the island center, `alt = 0`, heading `SPAWN_HEADING`, `cam.offsetY` at its open-panel target, panel open on the first frame, no banner
    - SSR renders the panel as `<dialog open>` with `Section`; after hydration it reopens with `showModal()`, so a deep link focuses "Take off"
    - `setPhase`: on `landed`, `goto(route, { shallow: true })` for content islands, one `window.open` for link islands; on `takingOff`, `goto('/', { shallow: true })`; `$effect` on `page.url.pathname` for back/forward (`/` while landed → `cmd.takeoff`; island route while not landed there → `cmd.teleport`)
    - _Requirements: 1.5, 4.13, 7.9, 7.10, 7.13, 9.8, 14.1, 14.2, 14.3, 14.4, 14.7_
  - [x] 12.6 Complete `/boring`, the not-found page, the failure fallback, and the skip link
    - `boring/+page.svelte` renders `Everything`; layout mounts no `Game` on `/boring` or error pages
    - `+error.svelte`: not-found page with links to `/` and `/boring`
    - `game.failed` renders `<Everything note="The plane is resting today, so here's everything in one place.">` on the current URL
    - Skip link to `/boring` as the first focusable element on every route except `/boring`, visually hidden until focused
    - _Requirements: 2.7, 14.10, 14.11, 15.1, 15.2, 15.3, 15.4_
  - [x] 12.7 Create `Meta.svelte` and use it on every route
    - Unique `<title>` and description per route (island routes use content `description`); `og:title`, `og:description`, `og:url`, absolute `og:image` from a `SITE_URL` constant; add `static/og.png` (from existing island art)
    - _Requirements: 14.8, 14.9_
  - [ ]* 12.8 Write e2e tests for routes and content
    - JS disabled: `/projects`, `/skills`, `/experience`, `/boring` contain their content and no `<canvas>`; `/boring` requests no Pixi chunk; `/experience` and `/boring` include education and certifications; no page contains the `cv.md` phone number
    - Unique titles and descriptions; OG tags; skip link first; unknown URL shows the not-found links
    - Deep link `/projects` opens landed with focus on "Take off"; a repeated Enter does not take off; Tab cycles inside the panel; "Fly to Skills" → lands → URL `/skills` → Escape → URL `/`
    - Stubbed `window.open` called once on GitHub; "Visit GitHub ↗" present
    - _Requirements: 4.1, 7.9, 7.10, 7.11, 7.13, 12.4, 12.11, 12.13, 13.17, 13.19, 14.3, 14.7, 14.8, 14.9, 14.10, 14.11, 15.1, 15.2, 15.3_
  - [x] 12.10 Mobile-only Approach_Toast, more ways to take off, and tunable panel layout
    - `src/lib/ui/ApproachToast.svelte`: hide on the Desktop_Layout with `@media (min-width: 741px) { display: none }` (comment naming `LAYOUT_BREAKPOINT_PX`); leave the `Hud.svelte` live region unchanged so the approach is still announced on every layout
    - `src/lib/world/input.ts`: add `takeoffHeading(keys, code, repeat): number | null` per the design (null on repeat or a non-Movement_Key; else `atan2(x, −y)` of `keysToVector(keys)`, or of `code`'s own direction when that vector is zero); reuse the existing `DIRS` map
    - `src/lib/world/input.test.ts`: repeat → `null`; `KeyQ` → `null`; `KeyD` alone → π/2; W + D → π/4; W held then `KeyS` pressed → π; `ArrowRight` equals `KeyD`
    - `src/lib/game.svelte.ts`: add `heading: null as number | null` to the plain `cmd`
    - `src/lib/ui/Game.svelte` `onkeydown`: when not `coarse` and `game.phase === 'landed'`, call `takeoffHeading(game.keys, e.code, e.repeat)` after `game.keys.add(e.code)`; a number sets `cmd.takeoff = true` and `cmd.heading`; also `preventDefault` on the four arrow keys wherever focus is (D21)
    - `src/lib/render/scene.ts`: read and clear `cmd.heading` with the other commands; right after the `takeoff` event moves the phase to `takingOff`, set `plane.heading` to `cmd.heading` when it is a number, before `before` is captured, so `turnRate` and the bank see no jump
    - `src/lib/ui/Panel.svelte`: `pointerdown` records whether the press started outside the dialog's `getBoundingClientRect()`; `click` sets `cmd.takeoff` only when `e.target` is the dialog, the point is outside the rect, and the press started outside (D22)
    - `src/lib/world/constants.ts`: move `PANEL_MAX_W_PX`, `PANEL_SIDE_GAP_PX`, `PANEL_BOTTOM_PX`, `PANEL_MAX_H_VH`, `PANEL_MOBILE_SIDE_GAP_PX`, `PANEL_MOBILE_MAX_H_VH` into `T` with their current values, and add `PANEL_MOBILE_BOTTOM_PX: 4` to `T`; update imports that read the old plain exports
    - `src/lib/ui/Panel.svelte`: replace the `--max-w`, `--gap`, `--bottom`, `--max-h`, `--gap-m`, `--max-h-m` inline properties with unitless `style:--PANEL_*={T.PANEL_*}` for the 7 keys; CSS adds units with `calc(var(--PANEL_MAX_W_PX) * 1px)` and `* 1vh`; the mobile `bottom` uses `--PANEL_MOBILE_BOTTOM_PX` instead of the literal `4px`
    - `src/lib/render/tuning.ts`: `pane.on('change')` copies every `PANEL_*` key of `T` onto the dialog with `style.setProperty('--' + key, String(value))` (D23); no `$state`, nothing persisted
    - `vp check`, `vp test`, `vp build` pass; `! grep -rqi tweakpane .svelte-kit/cloudflare` still succeeds
    - _Requirements: 7.3, 7.12, 7.15, 8.5, 8.6, 8.7, 8.16, 8.18, 8.19, 8.20, 8.21, 10.2, 12.1, 12.7, 12.17, 19.1, 19.10, 20.15, 24.10_
  - [ ]* 12.11 Write property test for Key_Takeoff
    - **Property 33: Key_Takeoff only on a fresh movement key, heading toward the keys**
    - **Validates: Requirements 8.18, 8.19, 8.20**
  - [x] 12.9 Checkpoint: all content reachable with and without flying
    - Runs after 12.10 (and 12.11 if done).
    - `vp check`, `vp test`, `vp build` pass; the build prerenders exactly the 5 routes.
    - Ensure all tests pass, ask the user if questions arise.

- [x] 13. Time of day
  - [x] 13.1 Complete `src/lib/world/sky.ts`
    - `SKY_KEYFRAMES` (Req 23.1), `skyAt(hour)` (wrap, linear interpolation, exact at keyframes), `TIME_LABEL_HOURS`, `timeLabel(hour)`, and the `SKY_*` lighting constants
    - _Requirements: 23.1, 23.2, 23.12_
  - [x] 13.2 Extend `src/lib/world/sky.test.ts`
    - `skyAt` exact at each keyframe, midpoint of each adjacent pair, 0 equals 24, hours outside [0, 24) wrap; `timeLabel` on both sides of every `TIME_LABEL_HOURS` boundary, plus 12 am and 12 pm
    - _Requirements: 20.10_
  - [ ]* 13.3 Write property test for skyAt keyframes and wrapping
    - **Property 27: skyAt hits its keyframes and wraps**
    - **Validates: Requirements 23.1, 23.2**
  - [ ]* 13.4 Write property test for skyAt interpolation
    - **Property 28: skyAt interpolates between its neighbours**
    - **Validates: Requirements 23.2**
  - [ ]* 13.5 Write property test for greetingAt and timeLabel
    - **Property 29: greetingAt and timeLabel are total and match the boundaries**
    - **Validates: Requirements 23.11, 23.12**
  - [x] 13.6 Add lighting to `scene.ts` (D7)
    - `app.init` adds `useBackBuffer: true`; `import 'pixi.js/advanced-blend-modes'`
    - World container `tint` = `multiply`; overlays above it: flat `soft-light` warm wash (`SKY_WARM_RGB`, alpha `warm × SKY_WARM_ALPHA_SCALE`), `screen` sun glow, `normal` vignette; the two gradient textures baked on a 2D canvas at ¼ viewport size on resize only; each overlay `visible = false` at alpha 0; DOM untouched
    - Hour from `parseHourParam(location.search) ?? localHour(new Date())`; `skyAt` at most once per `SKY_UPDATE_S` with a per-frame linear blend; first frame applied at once; single steps under Reduced_Motion
    - _Requirements: 17.1, 22.5, 23.3, 23.4, 23.5, 23.6, 23.7, 23.8, 23.9, 23.10_
  - [x] 13.7 Add the sky clock to `tuning.ts`
    - Hour slider over [0, `HOUR_MAX`) that overrides the hour source, read-only `timeLabel(hour)`; dev only
    - _Requirements: 19.7, 19.9_
  - [x] 13.9 Mirror the sun glow and plane shadow by `sunSide`
    - `sky.ts`: `SKY_SUN_SWITCH_HOUR`, `sunSide(hour)`; `sky.test.ts`: `sunSide` on both sides of the switch hour, at 0 and 24, and for wrapped hours
    - `scene.ts`: sample `sunSide` with `skyAt` and blend it per frame like the other sky values (single step under Reduced_Motion); mirror the sun sprite in x when the side is −1 (one baked texture); plane shadow x offset `−side × (SHADOW_BASE + SHADOW_ALT·alt)`, y unchanged
    - _Requirements: 6.7, 23.5, 23.8, 23.13_
  - [x] 13.8 Checkpoint: light follows the clock
    - `vp check`, `vp test`, `vp build` pass; `?hour=18.3` shows golden hour; `?hour=7` puts the glow top-right with the shadow left of the plane, and `?hour=18.3` puts the glow top-left with the shadow right of it.
    - Ensure all tests pass, ask the user if questions arise.

- [x] 14. Ambient life
  - [x] 14.1 Implement `src/lib/world/decor.ts`
    - `rng(seed)` (mulberry32); `freeLanes()` from World_Data Approach_Ellipses (every `TILE` row and column that misses all of them; throw if none)
    - `placeDecor(seed = DECOR_SEED)`: `CLOUD_COUNT` clouds of `CLOUD_BLOCK_PX` blocks in `CLOUD_PERIOD` space (width `CLOUD_WIDTH_PX`, drift `CLOUD_DRIFT_PX_S`); `BOAT_COUNT` boats (lane, start, signed speed in `BOAT_SPEED_PX_S`, sail index); `SPARKLE_COUNT` sparkles with phases; `nextFlock(cam)` (delay `BIRD_INTERVAL_S`, size `BIRD_FLOCK_SIZE`, spawn `BIRD_SPAWN_DIST_PX` from the camera); candidates inside any Approach_Ellipse rejected, next drawn from the same RNG
    - _Requirements: 3.5, 16.8, 16.9, 16.10, 16.11, 16.12, 16.13, 16.18, 16.20_
  - [x] 14.2 Write unit tests in `src/lib/world/decor.test.ts`
    - Two runs with `DECOR_SEED` identical; counts equal `CLOUD_COUNT`, `BOAT_COUNT`, `SPARKLE_COUNT`; no boat, sparkle, or lane point inside any Approach_Ellipse
    - _Requirements: 20.8_
  - [ ]* 14.3 Write property test for decor determinism
    - **Property 25: Decor is deterministic per seed**
    - **Validates: Requirements 16.11, 16.13**
  - [ ]* 14.4 Write property test for decor clearance and ranges
    - **Property 26: Decor keeps clear of islands and inside its ranges**
    - **Validates: Requirements 16.8, 16.9, 16.10, 16.12, 16.18, 16.20**
  - [x] 14.5 Create `src/lib/render/ambient.ts` and wire it into `scene.ts`
    - Sparkles (pooled 2×2 sprites, `place9`), boats with sail and `BOAT_WAKE_LINES` wake, clouds above islands at `CLOUD_ALPHA` wrapping on `CLOUD_PERIOD` with `CLOUD_PARALLAX`, cloud shadows below the plane, offset `(−side × CLOUD_SHADOW_OFFSET.x, CLOUD_SHADOW_OFFSET.y)` so they fall away from the sun like the plane shadow, birds (2-frame flap at `BIRD_FLAP_HZ`, `BIRD_SPEED`, removed after `BIRD_LIFETIME_S`, `BIRD_COLOR`) in the cloud layer; draw order per design
    - All pools built once; `update(cam, view, t, reducedMotion, side)`, where `side` is the blended `sunSide` from `scene.ts`; under Reduced_Motion nothing moves, no new flocks, sparkles static
    - _Requirements: 5.5, 5.6, 5.7, 6.7, 16.6, 16.7, 16.8, 16.9, 16.10, 16.19, 16.21, 17.1, 23.13_
  - [x] 14.6 Checkpoint: gentle world
    - `vp check`, `vp test`, `vp build` pass; cloud shadows fall on the same side as the plane shadow at `?hour=7` and `?hour=18.3`.
    - Ensure all tests pass, ask the user if questions arise.

- [x] 15. Animated islands with viewport gating and sheet residency
  - [x] 15.1 Implement `src/lib/world/residency.ts`
    - Pure `residency(cam, view, islands, resident, now)` per the design algorithm: in range = nearest copy's box meets the camera-centered rectangle of half-extent `SHEET_LOAD_RANGE · view`; refresh `lastIn`; load nearest first; evict the least recently in-range out-of-range resident before each load; at most `MAX_RESIDENT_SHEETS` (loading counts)
    - _Requirements: 26.7, 26.8, 26.11_
  - [x] 15.2 Write unit tests in `src/lib/world/residency.test.ts`
    - Only in-range islands load; cap after every call; LRU eviction order; seam-crossing camera positions equal their wrapped equivalents
    - _Requirements: 20.13_
  - [ ]* 15.3 Write property test for the residency cap and LRU
    - **Property 31: Residency respects the cap, the range, and LRU order**
    - **Validates: Requirements 26.7, 26.8**
  - [ ]* 15.4 Write property test for residency across seams
    - **Property 32: Residency is the same across seams**
    - **Validates: Requirements 26.7**
  - [x] 15.5 Animate islands in `islands.ts`
    - Island copies become `AnimatedSprite`s (`autoUpdate = false`, anchor 0.5) with `textures = [frame0]` until the sheet is resident; `idx = floor(t · ISLAND_FPS) % ISLAND_FRAMES` on visible copies, frame 0 elsewhere and on all copies under Reduced_Motion
    - `syncSheets(cam, view, t)` on the minimap tick: `Assets.unload` and reset to frame0 for each evict **before** any `Assets.load(assetUrl(i, 'sheet.json'))`; a failed load (including a missing sheet before milestone 16) marks the island failed and leaves it out of later calls
    - `textureBytes()`; the `?debug` overlay shows it; `window.__portflyo = { peakTextureBytes }` under `?debug`
    - _Requirements: 18.9, 19.5, 25.2, 25.3, 25.4, 25.5, 25.7, 26.6, 26.7, 26.8, 26.9, 26.10_
  - [x] 15.6 Checkpoint: Experience animates near the camera
    - `vp check`, `vp test`, `vp build` pass.
    - Ensure all tests pass, ask the user if questions arise.

- [x] 16. Village art for the four remaining islands
  - [x] 16.1 Generate and commit the Projects, Skills, GitHub, and LinkedIn sheets
    - Run the generator on each ringed `frame0.png` from 7.1, kept as `utils/islands/<id>-island.png` so it is not deployed; tune `--dock`, `--lighthouse`, and `--path-row` by hand for the wide islands (generalize the square-canvas assumption in the script if needed); commit `frame0.png`, `sheet.png`, `sheet.json` per island (Projects and Skills 2 × 8, GitHub and LinkedIn 4 × 4)
    - Lighthouses: Projects and Skills with `--beam`; GitHub, LinkedIn, and Experience with `--no-lighthouse` (Experience is the repacked strip from 6.2)
    - Remove the "no sheet yet" skip from the 7.3 asset test so every island must have a valid sheet
    - _Requirements: 2.9, 20.14, 25.1, 25.2, 25.6, 26.1, 26.2, 26.3, 26.4, 26.13_
  - [x] 16.2 Write the design for static island bases with data-placed animated overlays (deferred, no implementation)
    - Short design note: static base plus small overlay sprites (smoke, windmill, villagers, boat, flags) placed from data, and the expected memory per island
    - _Requirements: 18.9_
  - [x] 16.3 Checkpoint: every island is a living village
    - `vp check`, `vp test`, `vp build` pass.
    - Ensure all tests pass, ask the user if questions arise.

- [x] 17. Memory and performance test
  - [x] 17.1 Write `e2e/perf.spec.ts`
    - Load `/?debug` with an empty cache; record gzipped JS before the Pixi chunk request (≤ `PERF_INITIAL_JS_KB_GZ`) and total transfer until 2 s network idle (≤ `PERF_TOTAL_TRANSFER_MB`)
    - Fly the Req 6.9 loop by activating each Minimap button in turn and waiting for `landed`; read `window.__portflyo.peakTextureBytes` and fail above `ISLAND_TEXTURE_BUDGET_MB`
    - _Requirements: 18.5, 18.9, 18.10_
  - [x] 17.2 Checkpoint: budgets hold
    - `vp check`, `vp test`, `vp build` pass; if 17.1 exists, it passes.
    - Ensure all tests pass, ask the user if questions arise.

- [x] 18. Accessibility pass and launch
  - [x] 18.1 Reduced-motion audit
    - Check and fix every item in Req 17.1 across `scene.ts`, `islands.ts`, `ambient.ts`, and lighting; camera offset instant; banner fade only; panel fade only; loader static
    - _Requirements: 4.15, 9.7, 12.10, 15.7, 17.1, 17.4_
  - [x] 18.2 DOM accessibility pass
    - Every Req 17.5 control reachable with Tab/Shift+Tab and activatable with Enter/Space; no focus trap while the panel is closed; no component sets its own focus style
    - Landscape phone and safe areas: Minimap, "Boring view", and "Take off" fully visible with 44 px targets
    - Contrast in both schemes, with `?hour` at 0, 6, 12, 18.3, and 20.5 confirming lighting never touches DOM; live region announces approach and landing once
    - _Requirements: 10.4, 10.5, 10.6, 12.11, 17.5, 17.6, 17.7, 17.8, 17.9, 17.10_
  - [x] 18.3 Write e2e tests for accessibility and privacy
    - Tab order reaches every Req 17.5 control; Tab stays inside the open panel; no `localStorage`, `sessionStorage` (apart from SvelteKit's `sveltekit:*` keys), or cookies after a session; no debug overlay without `?debug`
    - _Requirements: 12.11, 17.5, 17.6, 18.7, 19.6, 21.8_
  - [x] 18.4 Performance pass in `scene.ts`
    - No allocations or display-object creation in the frame body after build; `$state` writes only per Req 18.3, 18.4, 18.8; one `Assets.load` for the plane and frame0s; Pixi only through the dynamic import; Tweakpane absent from the build
    - _Requirements: 2.6, 5.6, 18.2, 18.3, 18.4, 18.5, 18.8, 19.4_
  - [x] 18.5 Launch configuration
    - Cloudflare Web Analytics beacon in `src/app.html` with `defer`, cookieless, nothing depends on it; no consent banner
    - README: adding an island (`world.ts`, `static/islands/<id>/`, content file), the generator commands, CI secrets (only if 1.3 is done), plane credit
    - _Requirements: 1.5, 2.8, 21.8, 21.9, 21.10_
  - [x] 18.6 Final checkpoint: launch
    - `vp check`, `vp test`, `vp build` pass; deploy with `pnpm wrangler deploy` (or CI on `main` if 1.3 is done).
    - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked `*` (property tests, e2e tests, CI, and the deferred overlay design) are optional. Unit tests for every `src/lib/world/` logic module, plus `content.test.ts` and `theme.test.ts`, are required.
- 17.1 is optional like the other e2e tasks, but it is the only automated check for Req 18.9 and 18.10 (texture memory and first-visit transfer). Run it before launch.
- Property test files start with `fc.configureGlobal({ seed: 1, numRuns: 100 })` with `fast-check` exact-pinned; each property test has the comment `// Feature: flying-portfolio, Property {n}: {title}`.
- Interim assets: milestones 5–6 draw the old flat PNGs through a temporary filename map in `islands.ts`. 7.2 deletes the map and the flat files.
- Manual checks for the site owner (not coding tasks): median 60 fps on a Pixel 6a and an iPhone 12 for 30 s, including a warm hour (`?hour=18.3`, the soft-light pass in D7); Lighthouse LCP within 2.5 s on 4G; seams and crispness at each DPR; safe areas on real devices; live Tuning_Panel edits and the sky clock; a screen-reader review. Full WCAG conformance needs testing with assistive technology and an expert review.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.3", "2.1", "2.2"] },
    { "id": 1, "tasks": ["2.3"] },
    { "id": 2, "tasks": ["3.1"] },
    { "id": 3, "tasks": ["3.2"] },
    { "id": 4, "tasks": ["3.3"] },
    { "id": 5, "tasks": ["3.4"] },
    { "id": 6, "tasks": ["3.5"] },
    { "id": 7, "tasks": ["3.6"] },
    { "id": 8, "tasks": ["3.7"] },
    { "id": 9, "tasks": ["3.8"] },
    { "id": 10, "tasks": ["4.1", "4.9", "4.11"] },
    { "id": 11, "tasks": ["4.2", "4.10", "4.12"] },
    { "id": 12, "tasks": ["4.3", "4.13"] },
    { "id": 13, "tasks": ["4.4", "4.14"] },
    { "id": 14, "tasks": ["4.5", "4.15"] },
    { "id": 15, "tasks": ["4.6", "4.16"] },
    { "id": 16, "tasks": ["4.7"] },
    { "id": 17, "tasks": ["4.8"] },
    { "id": 18, "tasks": ["5.1"] },
    { "id": 19, "tasks": ["5.2", "5.10", "5.12"] },
    { "id": 20, "tasks": ["5.3", "5.8", "5.11", "5.13"] },
    { "id": 21, "tasks": ["5.4"] },
    { "id": 22, "tasks": ["5.5"] },
    { "id": 23, "tasks": ["5.6"] },
    { "id": 24, "tasks": ["5.7"] },
    { "id": 25, "tasks": ["5.9"] },
    { "id": 26, "tasks": ["6.1"] },
    { "id": 27, "tasks": ["6.2"] },
    { "id": 28, "tasks": ["7.1"] },
    { "id": 29, "tasks": ["7.2"] },
    { "id": 30, "tasks": ["7.3"] },
    { "id": 31, "tasks": ["7.4"] },
    { "id": 32, "tasks": ["8.1"] },
    { "id": 33, "tasks": ["9.1"] },
    { "id": 34, "tasks": ["9.2"] },
    { "id": 35, "tasks": ["10.1", "10.3", "10.5"] },
    { "id": 36, "tasks": ["10.2", "10.4", "10.6", "10.7"] },
    { "id": 37, "tasks": ["10.8", "10.10"] },
    { "id": 38, "tasks": ["10.9"] },
    { "id": 39, "tasks": ["11.1"] },
    { "id": 40, "tasks": ["11.2", "11.6"] },
    { "id": 41, "tasks": ["11.3", "11.5", "11.7"] },
    { "id": 42, "tasks": ["11.4", "11.8", "11.10"] },
    { "id": 43, "tasks": ["12.1"] },
    { "id": 44, "tasks": ["12.2", "12.3"] },
    { "id": 45, "tasks": ["12.4"] },
    { "id": 46, "tasks": ["12.5"] },
    { "id": 47, "tasks": ["12.6"] },
    { "id": 48, "tasks": ["12.7", "12.10"] },
    { "id": 49, "tasks": ["12.8", "12.11"] },
    { "id": 50, "tasks": ["13.1"] },
    { "id": 51, "tasks": ["13.2", "13.6"] },
    { "id": 52, "tasks": ["13.3", "13.7"] },
    { "id": 53, "tasks": ["13.4", "13.9"] },
    { "id": 54, "tasks": ["13.5"] },
    { "id": 55, "tasks": ["14.1"] },
    { "id": 56, "tasks": ["14.2", "14.5"] },
    { "id": 57, "tasks": ["14.3"] },
    { "id": 58, "tasks": ["14.4"] },
    { "id": 59, "tasks": ["15.1"] },
    { "id": 60, "tasks": ["15.2", "15.5"] },
    { "id": 61, "tasks": ["15.3", "16.1"] },
    { "id": 62, "tasks": ["15.4", "16.2", "17.1"] },
    { "id": 63, "tasks": ["18.1", "18.2", "18.5"] },
    { "id": 64, "tasks": ["18.3", "18.4"] }
  ]
}
```
