# Requirements Document

## Introduction

Portflyo is a personal portfolio website built as a cozy 2D pixel-art flying game. Visitors fly a small coral plane over a wrapping (torus) ocean and land on islands. Each island is a portfolio section: Projects, Skills, Experience, GitHub, LinkedIn. All content also exists as prerendered, accessible HTML, and `/boring` shows everything without the game.

Stack and conventions follow `.kiro/steering/tech.md` and `.kiro/steering/product.md`: Svelte 5 runes, SvelteKit, TypeScript strict, Vite+ (`vp`), PixiJS 8, Tweakpane (dev only), `@sveltejs/enhanced-img`, Cloudflare Workers with Static Assets. Game logic in `src/lib/world/` is pure, framework-free, and has colocated tests. PixiJS rendering code lives in `src/lib/render/`. The HUD follows the "Harbor Days" direction in `.kiro/steering/visual-design.md`; where this document and that file differ, this document wins (see Decisions 14, 15, 17, 23, and 26).

### Decisions (please review)

1. **Ocean color.** The ocean is the `--deep` token (`#4d80ad`). Every island image's outer border is `--deep` or fully transparent, so no seam shows where art meets ocean (Req 2.9).
2. **Fallback route.** The fallback page is `/boring`. The product steering file already uses `/boring`, so no steering change is needed.
3. **No browser storage.** No `localStorage`, `sessionStorage`, or cookies. Nothing persists between reloads. The one exception is SvelteKit's own router, which keeps `sveltekit:*` scroll and snapshot keys in `sessionStorage`. Those keys last only for the tab and hold nothing personal, and SvelteKit has no setting to turn them off.
4. **Link islands.** Browsers block `window.open` calls that do not come from a user gesture, and landing is triggered by releasing input. On landing, the system tries to open the link in a new tab, and the panel always shows a labeled link button as the reliable fallback. External links use `rel="noopener noreferrer"`.
5. **Asset paths.** Each island has a folder `static/islands/<id>/` holding its static frame-0 PNG, its animation sheet, and the sheet's PixiJS spritesheet JSON. The plane is `static/plane.png`, already recolored to the coral variant.
6. **Loop time check (Req 6.9).** With the Req 1.2 centers, the center-to-center wrapped path spawn → Projects → GitHub → LinkedIn → Skills → Experience → spawn is about 5,993 world px (894 + 1,345 + 901 + 934 + 1,063 + 854). At 320 px/s that is about 18.7 s, inside the 15–20 s target.
7. **Input source by device.** Input source is chosen by device: keyboard on fine-pointer devices, joystick on coarse-pointer devices. They never mix. Keyboard users on touch devices (e.g. a tablet with a keyboard) still reach every island through the Minimap buttons (Tab/Enter) and Escape.
8. **Not-found page.** A not-found page links to `/` and `/boring` (Req 14.11).
9. **Leaving an island.** Four things leave a landed island: the "Take off" button, Escape, a click or tap outside the Info_Panel, and (on fine-pointer devices) pressing a movement key. A movement key takes off with the plane turned at once to that key's direction (or the combined held-key direction) and keeps flying while it is held, even when focus is inside the open Info_Panel. Key-repeat events are ignored, so a key held from before landing does not take off. The joystick and movement keys on coarse-pointer devices do nothing while landed. Clicks and taps inside the panel do nothing extra.
10. **Bottom-center panel with camera offset.** The Info_Panel sits at the bottom center (a bottom sheet on mobile). When it opens, the camera eases the plane upward so the landed island stays visible above the panel (Req 4.13). The world stays at 2× zoom in every state.
11. **Panel focus.** "Take off" sits in the panel header, so it is the first focusable element. When the panel opens, focus goes to "Take off", so Enter or Space takes off at once. Screen readers still announce the dialog by its island name. Keyboard users reach the content links with Tab. Key-repeat events are ignored so a held Enter can't take off by accident. Because a movement key takes off (Decision 9), the arrow keys do not scroll the panel while landed; Page Up, Page Down, the mouse wheel, and touch still scroll it, and Tab still reaches every link.
12. **Content source.** Panel content comes from `cv.md`, transcribed into typed files in `src/lib/content/`. The phone number is not published. Projects are the owner's real client sites (SILIA, ALSIE, Sport Car Care), described by the owner rather than `cv.md`, with screenshots in `src/lib/assets/`.
13. **Harbor Days direction.** The HUD uses the palette, pixel frame, fonts, and component measurements in `visual-design.md` (Req 22, 24). Color schemes change the HUD only; the world never changes with the scheme.
14. **Minimap bottom-left, touch zone in the bottom third.** The Minimap sits bottom-left (overriding `visual-design.md`'s bottom-right). On coarse-pointer devices the Joystick_Zone is the whole bottom third of the viewport except the Minimap's box and the open Info_Panel. No HUD element sits in the bottom-right corner, so on coarse-pointer devices that corner is part of the Joystick_Zone.
15. **Controls hint inside the banner.** The controls line (W, A, S, D keycaps with "or arrows to fly" on fine-pointer devices, "Drag to fly" on coarse-pointer devices) is part of the Welcome_Banner speech bubble. It sits between the greeting and the recruiter line and disappears with the banner on the first move. There is no separate corner hint, so the bottom-right corner stays empty on desktop (Req 9.3–9.8, 10.2, 10.13).
16. **Renderer location.** PixiJS rendering code lives in `src/lib/render/`. `src/lib/world/` holds only pure, tested logic (including `sky.ts` and `residency.ts`).
17. **One focus ring.** A single `:focus-visible` rule draws a 3 px `--ink` ring offset by 2 px in both color schemes, defined through three tokens in `src/app.css` (`--focus-ring-color`, `--focus-ring-width`, `--focus-ring-offset`), overriding `visual-design.md`'s `--sand` ring. In the light scheme the ring meets 3:1 against adjacent colors (Req 17.11). In the dark scheme the ring is about 1.4:1 against the dark card; this is accepted for now as a known exception. Changing it later means overriding `--focus-ring-color` in the two dark-scheme blocks, with no component changes.
18. **Landing rule.** The plane lands when movement input is released while it is inside the Landing_Ellipse. There is no speed-threshold alternative. Autopilot outputs zero input inside the Landing_Ellipse, so it lands too.
19. **Sheet residency.** An island's animation sheet loads when its sprite comes within one viewport of the camera (a camera-centered box twice the viewport size each way). At most 2 sheets stay resident; the rest show their static frame. On desktop windows wider than about 1024 CSS px, both the Projects and Experience sheets load at spawn (about 0.5 MB of the first-visit budget); this is accepted, and the performance test (Req 18.10) checks the transfer and memory budgets.
20. **No visited marker.** The minimal radar Minimap does not mark visited islands (old Req 11.5 removed).
21. **Landed heading.** The plane keeps its last heading while landing and landed; there is no resting heading. Deep-link loads use `SPAWN_HEADING` (north). A takeoff by movement key sets the heading at once, with no easing, to the key direction (the plane is on the ground). The "Take off" button, Escape, and a press outside the panel take off with the current heading.
22. **Minimap hit areas.** Each Minimap island's hit area is at least `MINIMAP_TARGET_PX` × `MINIMAP_TARGET_PX` (24 px, WCAG 2.5.8 AA), smaller than `MIN_TOUCH_PX` (Req 11.7). The Minimap stays simple and minimal, with no extra tap list on mobile.
23. **Lighter mobile instruments, no heading readout.** The Mobile_Layout starts at 740 CSS px wide and below (`LAYOUT_BREAKPOINT_PX`, was 700). On the Mobile_Layout the Gauges are hidden, and the Compass takes the top-center slot with the Approach_Toast under it. The Approach_Toast shows on the Mobile_Layout only; on the Desktop_Layout the approach shows through the island highlight, and the live region announces it on every layout. The Compass has no `000°` heading readout on any layout; the tape alone shows the heading (old Req 24.8 removed). This overrides `visual-design.md`, which has been updated to match.
24. **No Island_Buttons, simpler Minimap.** The top-right Island_Buttons are removed, along with `ISLAND_BUTTONS_MIN_W` (old Req 10.11, 10.12, and 19.8 removed). The Minimap's "Fly to {name}" buttons and `/boring` are the ways to travel without flying, and keyboard users reach every island through the Minimap buttons. The Minimap draws each island at its land size × `MINIMAP_ISLAND_SCALE` (0.5); each "Fly to" button stays at least `MINIMAP_TARGET_PX` square, or the drawn (scaled) island size if larger. The Minimap footer row holds only the "Boring view" link, centered horizontally under the map, with its `MIN_TOUCH_PX` target; there is no "Tap to fly there" text on any layout. `visual-design.md` has been updated to match.
25. **Tunable panel layout.** The Info_Panel's open size and position (`PANEL_MAX_W_PX`, `PANEL_SIDE_GAP_PX`, `PANEL_MAX_H_VH`, `PANEL_BOTTOM_PX`, `PANEL_MOBILE_SIDE_GAP_PX`, `PANEL_MOBILE_MAX_H_VH`, and the new `PANEL_MOBILE_BOTTOM_PX`, which replaces a hard-coded 4 px) are Tuning_Panel controls in dev builds. The current values stay as the defaults, and production builds use them unchanged.
26. **Tech logos in brand colors.** Tech chips show the technology's logo next to its name (Req 13.20). Logos use their brand colors, an exception to the Harbor Days palette in `visual-design.md` that may later switch to palette colors. Near-black brand colors (Angular, Express, GitHub, Robot Framework, MCP, Confluence) use the chip's text color so they stay visible in the dark scheme. Logos come from Simple Icons; a technology with no free logo there (such as AWS, C#, Playwright, Salesforce, Kiro) gets a text-only chip.

### Milestones

Tasks follow this order. Each milestone SHALL leave the site deployable and playable.

1. Scaffold and tooling
2. Asset preparation
3. Wrap math and tests
4. Ocean, plane, camera, torus wrapping, flight model, `?debug` overlay, Tweakpane tuning
5. Static islands with 9-copy wrapping, landing state machine, empty panel
6. Asset repacking and spritesheet JSON
7. Static ringed island frames with the new ellipse sizes
8. Landing and camera changes (release-to-land rule, cooldown, panel camera offset)
9. Visual tokens and pixel frame
10. HUD layout and instruments (gauges, compass, approach toast, welcome banner with its controls line, input and joystick)
11. Minimap and autopilot
12. Content data, panel, routes with deep links, prerendering, `/boring`, SEO
13. Time of day
14. Ambient life
15. Animated islands with viewport gating and sheet residency
16. Generate the four remaining Village islands
17. Memory and performance test
18. Accessibility pass and launch

### Out of Scope

3D, physics engines, a backend or CMS, user accounts, multiplayer, and any persistence beyond the in-memory session.

**Deferred follow-up (not first release, written design required):** split each island into a static base plus small animated overlay sprites placed from data (smoke, windmill, villagers, boat, flags), so island-art memory drops to a few MB per island.

## Glossary

- **Site**: The whole SvelteKit application, including all routes.
- **World**: The torus-shaped game space of size `WORLD`, defined in `src/lib/world/world.ts`.
- **World_Data**: The typed data module `src/lib/world/world.ts` (world size, spawn, islands, decorations, secrets).
- **Wrap_Math**: The pure module `src/lib/world/math.ts` exporting `wrap`, `shortestDelta`, `wrappedDistance`, `insideEllipse`.
- **Renderer**: The PixiJS 8 canvas code in `src/lib/render/` that draws the ocean, islands, plane, ambient life, and lighting.
- **Island_Renderer**: The module `src/lib/render/islands.ts` that draws island sprites.
- **Ambient_Renderer**: The module `src/lib/render/ambient.ts` that draws clouds, birds, boats, and sparkles.
- **Camera**: The view transform that follows the plane position, plus a vertical screen offset used while the Info_Panel is open.
- **World_Clock**: One shared simulation time in seconds, advanced by the Sim_Step loop, that drives every animation.
- **Flight_Model**: The pure module `src/lib/world/flight.ts` that updates plane velocity and position.
- **Landing_Machine**: The pure module `src/lib/world/landing.ts` that owns plane states.
- **Autopilot**: The pure module `src/lib/world/autopilot.ts` that produces steering input toward a target island.
- **Decor**: The pure module `src/lib/world/decor.ts` that places ambient objects with a seeded RNG.
- **Sky_Model**: The pure module `src/lib/world/sky.ts` exporting the sky keyframes, `skyAt`, `greetingAt`, and `timeLabel`.
- **Residency**: The pure module `src/lib/world/residency.ts` that decides which island sheets to load and evict.
- **Altitude**: The plane's visual height `alt` in [0, 1]: 1 in flight, 0 on the ground.
- **Input_System**: The code that turns the device's active input source (keyboard or Joystick) into one Input_Vector.
- **Input_Vector**: A normalized `{ x, y }` with each component in [-1, 1] and length ≤ 1.
- **Joystick**: The floating virtual touch joystick shown on coarse-pointer devices.
- **Joystick_Zone**: The bottom `JOYSTICK_ZONE_FRACTION` of the viewport height, minus the Minimap's frame box and, while open, the Info_Panel's box.
- **HUD**: Svelte DOM elements drawn over the canvas (gauges, compass, toast, minimap, banner, live region).
- **Pixel_Frame**: The stepped box-shadow frame from `visual-design.md`, provided once as `PixelFrame.svelte` or a `.px` utility class.
- **Gauges**: The top-left HUD frame showing airspeed and altitude (Desktop_Layout only).
- **Compass**: The top-center HUD heading tape and needle.
- **Approach_Toast**: The HUD message under the Compass shown while approaching an island, on the Mobile_Layout only.
- **Movement_Key**: W, A, S, D, or an arrow key (`KeyW`, `KeyA`, `KeyS`, `KeyD`, `ArrowUp`, `ArrowLeft`, `ArrowDown`, `ArrowRight`).
- **Key_Takeoff**: A takeoff request made by a non-repeat Movement_Key keydown while landed on a fine-pointer device (Requirement 8 criteria 18–21).
- **Welcome_Banner**: The speech bubble above the plane shown at load until the first move: the greeting with the profile's first name, the Keycap_Hint, and the recruiter line.
- **Keycap_Hint**: The controls line inside the Welcome_Banner (W, A, S, D keycaps with "or arrows to fly" on fine pointer, "Drag to fly" on coarse pointer).
- **Minimap**: The radar-style inline SVG map in the HUD, with one "Fly to {name}" button per non-secret island and a footer row.
- **Info_Panel**: The dialog that shows island content when landed.
- **Content_Island**: An island with a route (Projects, Skills, Experience).
- **Link_Island**: An island with an external link (GitHub, LinkedIn).
- **Shoal_Ring**: The `SHOAL_RING_PX` band of shallow water on every side of each island sprite.
- **Land_Half_Size**: For an island with sprite size `w` × `h`: `((w − 2·SHOAL_RING_PX) / 2, (h − 2·SHOAL_RING_PX) / 2)`.
- **Approach_Ellipse**: An ellipse at the island center with radii = Land_Half_Size + `APPROACH_MARGIN`.
- **Landing_Ellipse**: An ellipse at the island center with radii = Land_Half_Size − `LANDING_INSET`.
- **Static_Frame**: An island's frame-0 PNG, kept resident at all times.
- **Island_Sheet**: An island's `ISLAND_FRAMES`-frame animation texture plus its PixiJS spritesheet JSON.
- **Asset_Script**: The offline scripts in `utils/` that generate and repack island art. The build never runs them.
- **Boring_Page**: The `/boring` route: a plain, canvas-free portfolio page.
- **Tuning_Panel**: The Tweakpane panel, present only in dev builds.
- **Debug_Overlay**: The overlay shown when the URL has `?debug` (world bounds, ellipses, FPS).
- **Theme**: The tokens defined in `src/app.css` as CSS custom properties, with the palette mirrored in `src/lib/theme.ts`.
- **Mobile_Layout**: The layout used when the viewport width is `LAYOUT_BREAKPOINT_PX` CSS px or less; the Desktop_Layout is used otherwise.
- **Reduced_Motion**: The state where `prefers-reduced-motion: reduce` matches.
- **Sim_Step**: One fixed simulation tick of `1 / SIM_HZ` seconds.

## Tunable Constants

All values below are named constants in code (`src/lib/world/constants.ts`, `World_Data`, `src/lib/world/sky.ts`, or `src/lib/theme.ts`). The Tuning_Panel exposes those marked ✓. CSS sizes from `visual-design.md` that only styles read (font sizes, paddings, shadow offsets) live as CSS custom properties or component styles, not in this table.

| Constant | Value | Panel |
| --- | --- | --- |
| `WORLD` | `{ w: 2800, h: 1800 }` world px | |
| `SPAWN` | `{ x: 1400, y: 900 }` | |
| `SPAWN_HEADING` | 0° (north, screen up; degrees clockwise) | |
| `TILE` | 16 px | |
| `ZOOM_DEFAULT` | 2 | |
| `SIM_HZ` | 60 | |
| `CRUISE_SPEED` | 320 world px/s | ✓ |
| `ACCEL` | tuned to meet `LOOP_TARGET_S` | ✓ |
| `DRAG` | tuned to meet `LOOP_TARGET_S` | ✓ |
| `APPROACH_DRAG` | extra drag in approach | ✓ |
| `LOOP_TARGET_S` | `[15, 20]` | ✓ |
| `HEADING_RATE` | 7 /s | ✓ |
| `BANK_FACTOR` | 0.05 per rad/s | ✓ |
| `BANK_MAX` | 0.28 | ✓ |
| `ALT_LAND_RATE` | 5 /s | ✓ |
| `ALT_FLY_RATE` | 4 /s | ✓ |
| `BOB_FREQ` | 2.2 rad/s | ✓ |
| `BOB_AMP` | 1.5 world px | ✓ |
| `PLANE_SCALE_MIN` | 0.82 | ✓ |
| `SHADOW_TINT` | `0x000000` | |
| `SHADOW_ALPHA` | 0.28 | ✓ |
| `SHADOW_BASE` | 3 world px | ✓ |
| `SHADOW_ALT` | 11 world px | ✓ |
| `SHADOW_SCALE` | 0.9 | ✓ |
| `PROP_SIZE` | 8 × 1 world px (across the nose) | |
| `PROP_OFFSET_PX` | 10 world px ahead of the plane anchor | ✓ |
| `PROP_COLORS` | `#ffffff`, `#434a5f` | |
| `PROP_HZ` | 20 | ✓ |
| `PROP_MIN_ALT` | 0.3 | ✓ |
| `SHOAL_RING_PX` | 64 world px | |
| `APPROACH_MARGIN` | 60 world px | ✓ |
| `LANDING_INSET` | 20 world px | ✓ |
| `LANDING_MS` | 500 (range 400–600) | ✓ |
| `TAKEOFF_MS` | 250 (must be < 300) | ✓ |
| `PANEL_VIEW_FRACTION` | 0.62 | ✓ |
| `PANEL_VIEW_MAX_PX` | 420 CSS px | ✓ |
| `CAMERA_OFFSET_RATE` | 5 /s | ✓ |
| `VIEW_MARGIN` | culling margin for 9-copy rendering | ✓ |
| `CLOUD_COUNT` | 12 | |
| `CLOUD_BLOCK_PX` | 4 world px | |
| `CLOUD_WIDTH_PX` | `[90, 200]` world px | |
| `CLOUD_DRIFT_PX_S` | `[6, 14]` world px/s | ✓ |
| `CLOUD_PARALLAX` | 1.2 | ✓ |
| `CLOUD_ALPHA` | 0.92 | ✓ |
| `CLOUD_SHADOW_COLOR` | `#0d2a44` | |
| `CLOUD_SHADOW_ALPHA` | 0.13 | ✓ |
| `CLOUD_SHADOW_OFFSET` | `{ x: 50, y: 70 }` world px | ✓ |
| `BIRD_INTERVAL_S` | `[9, 17]` | ✓ |
| `BIRD_FLOCK_SIZE` | `[3, 5]` | |
| `BIRD_SPAWN_DIST_PX` | 520 world px | |
| `BIRD_SPEED` | 60 world px/s | ✓ |
| `BIRD_LIFETIME_S` | 18 | |
| `BIRD_FLAP_HZ` | 10 | |
| `BIRD_COLOR` | `#3b4560` | |
| `BOAT_COUNT` | 4 | |
| `BOAT_SAIL_COLORS` | `#ffffff`, `#e87a5d`, `#ffd25c` | |
| `BOAT_WAKE_LINES` | 3 | |
| `BOAT_SPEED_PX_S` | `[12, 18]` world px/s | ✓ |
| `SPARKLE_COUNT` | 260 | |
| `DECOR_SEED` | fixed integer seed | |
| `SKY_UPDATE_S` | 1 | |
| `SKY_KEYFRAMES` | see Requirement 23 | |
| `SKY_WARM_RGB` / `SKY_WARM_ALPHA_SCALE` | `255,170,90` / 0.35 | |
| `SKY_SUN_RGB` / `SKY_SUN_ALPHA_SCALE` | `255,140,40` / 2.2 | |
| `SKY_SUN_CENTER` | `(0.85, −0.1)` of viewport width, height; east (morning) center; mirrored in x from `SKY_SUN_SWITCH_HOUR` | |
| `SKY_SUN_SWITCH_HOUR` | 12 | |
| `SKY_SUN_RADIUS` | 1.1 × larger viewport side | |
| `SKY_VIGNETTE_RGB` | `20,16,50` | |
| `SKY_VIGNETTE_INNER` / `SKY_VIGNETTE_OUTER` | 0.30 of smaller side / 0.75 of larger side | |
| `GREETING_HOURS` | 5, 12, 18 | |
| `TIME_LABEL_HOURS` | 5, 7.5, 16, 19.5, 21 | |
| `HOUR_MAX` | 24 | |
| `KNOTS_PER_PX_S` | 0.32 | ✓ |
| `FEET_PER_ALT` | 1200 | ✓ |
| `ALT_JITTER_FT` | 8 | ✓ |
| `GAUGE_SEGMENTS` | 10 | |
| `GAUGE_HIGH_SEGMENT` | 7 (segments 7–10 light `--clay`) | |
| `GAUGE_HZ` | 15 | |
| `GAUGE_W_PX` | 176 CSS px | |
| `COMPASS_TICK_DEG` | 15 | |
| `COMPASS_TICK_PX` | 28 CSS px | |
| `COMPASS_LABEL_DEG` | 45 | |
| `COMPASS_FADE_FRACTION` | 0.16 per side | |
| `COMPASS_MAX_W_PX` / `COMPASS_W_VW` / `COMPASS_H_PX` | 360 / 52 / 44 | |
| `COMPASS_MOBILE_W_VW` / `COMPASS_MOBILE_H_PX` | 62 / 38 | |
| `COMPASS_EASE_MS` | 100 ms (tape glide between heading updates) | |
| `JOYSTICK_BASE_PX` | 112 | |
| `JOYSTICK_KNOB_PX` | 44 | |
| `JOYSTICK_DEAD_ZONE` | 0.1 | ✓ |
| `JOYSTICK_ZONE_FRACTION` | 1/3 (bottom of screen) | |
| `LAYOUT_BREAKPOINT_PX` | 740 | |
| `EDGE_OFFSET_PX` / `EDGE_OFFSET_MOBILE_PX` | 24 / 14 CSS px | |
| `LANDSCAPE_PHONE_MAX_H` | 500 CSS px | |
| `MIN_TOUCH_PX` | 44 CSS px | |
| `MINIMAP_SIZE` | 190 × 122 CSS px | |
| `MINIMAP_FRAME_W` | 206 CSS px | |
| `MINIMAP_MOBILE_SIZE` | 128 × 82 CSS px | |
| `MINIMAP_ISLAND_SCALE` | 0.5 (island land size on the Minimap, before the map scale) | |
| `MINIMAP_TARGET_PX` | 24 CSS px | |
| `MINIMAP_HZ` | 15 | |
| `MINIMAP_MIN_HZ` | 5 | |
| `PANEL_MAX_W_PX` | 860 CSS px | ✓ |
| `PANEL_SIDE_GAP_PX` | 40 CSS px | ✓ |
| `PANEL_BOTTOM_PX` | 28 CSS px | ✓ |
| `PANEL_MAX_H_VH` | 62 | ✓ |
| `PANEL_MOBILE_SIDE_GAP_PX` | 24 CSS px | ✓ |
| `PANEL_MOBILE_MAX_H_VH` | 70 | ✓ |
| `PANEL_MOBILE_BOTTOM_PX` | 4 CSS px (keeps the frame's ink edge on screen) | ✓ |
| `PANEL_SLIDE_MS` | 400 | |
| `PANEL_SLIDE_EXTRA_PX` | 60 CSS px | |
| `PANEL_SLIDE_EASE` | `cubic-bezier(.3, 1.25, .5, 1)` | |
| `PANEL_FADE_MS` | 200 | |
| `BANNER_ABOVE_PLANE_PX` | 60 CSS px (half the 64 px plane + 20 px tail + 8 px gap) | |
| `BANNER_RISE_PX` | 16 CSS px | |
| `HINT_FADE_MS` | Welcome_Banner fade time (the Keycap_Hint fades with it) | ✓ |
| `LOADER_MAX_PX` | 64 CSS px | |
| `ISLAND_FRAMES` | 16 | |
| `ISLAND_FPS` | 6 | |
| `MAX_TEXTURE_PX` | 4096 | |
| `SHEET_LOAD_RANGE` | 1 (viewports) | |
| `MAX_RESIDENT_SHEETS` | 2 | |
| `ISLAND_TEXTURE_BUDGET_MB` | 64 (MB = 2²⁰ bytes) | |
| `PERF_FPS_TARGET` | 60 | |
| `PERF_SAMPLE_S` | 30 | |
| `PERF_P5_FRACTION` | 0.9 | |
| `PERF_INITIAL_JS_KB_GZ` | 100 | |
| `PERF_TOTAL_TRANSFER_MB` | 1.5 | |
| `PERF_LCP_S` | 2.5 (4G) | |
| `MAX_HIGHLIGHTS` | 10 per experience entry | |
| `MAX_TECH_TAGS` | 8 per project | |

## Requirements

### Requirement 1: World data as single source of truth

**User Story:** As the site owner, I want the world defined in one data file, so that I can add or move islands without touching the renderer.

#### Acceptance Criteria

1. THE World_Data SHALL export `WORLD`, `SPAWN`, and an `islands` array where each entry has a unique `id`, a non-empty `name`, a center position `x` in [0, `WORLD.w`) and `y` in [0, `WORLD.h`) in world px, positive integer sprite size `w` and `h` in world px (Shoal_Ring included), and exactly one of `route` or `link`; the entry's asset folder is `static/islands/<id>/`.
2. THE World_Data SHALL contain these initial islands, each given as `id` "name" (center x, center y, target): `projects` "Projects" (600, 500, route `/projects`), `skills` "Skills" (1400, 1700, route `/skills`), `xp` "Experience" (2200, 600, route `/experience`), `github` "GitHub" (2400, 1400, link `https://github.com/carlosfsan82`), `linkedin` "LinkedIn" (500, 1450, link `https://www.linkedin.com/in/carlos-santiago-alvarez-a182ab223/`).
3. THE World_Data SHALL set each island's `w` and `h` equal to the pixel width and height of its Static_Frame (tolerance 0 px), and every module SHALL derive the island's land size as `w − 2·SHOAL_RING_PX` by `h − 2·SHOAL_RING_PX`.
4. THE Renderer, Minimap, Landing_Machine, Autopilot, Residency, island routes, and Boring_Page SHALL read island ids, names, positions, sizes, routes, and links only from World_Data, with no island-specific values hard-coded in those modules.
5. WHEN a new island entry is added to World_Data, its asset folder is added, and for a Content_Island a content file with the same `id` is added, THE Site SHALL draw the island, show it on the Minimap (unless it is secret), detect approach and landing on it, and (for a Content_Island) prerender its route, with no code change to the Renderer, Minimap, Landing_Machine, or Autopilot.
6. THE World_Data SHALL accept an optional `secret` boolean on each island entry, treating a missing value as `false`.
7. WHILE an entry is marked `secret: true`, THE Minimap SHALL omit that entry from its shapes and buttons.
8. IF any island entry has a duplicate `id`, both or neither of `route` and `link`, a center outside the `WORLD` bounds, `w`/`h` that differ from its Static_Frame size, or a land size that is not positive, THEN THE World_Data colocated test SHALL fail and name the offending entry `id`.
9. THE World_Data SHALL place islands so that no two Approach_Ellipses overlap, tested with torus-wrapped coordinates (including across seams); IF two overlap, THEN THE World_Data colocated test SHALL fail and name both `id`s.
10. THE World_Data SHALL place islands, with y growing downward, so that: Projects has x < `SPAWN.x` and y < `SPAWN.y`; Experience has x > `SPAWN.x` and y < `SPAWN.y`; LinkedIn has x < `SPAWN.x` and y > `SPAWN.y`; GitHub has x > `SPAWN.x` and y > `SPAWN.y`; Skills has x between LinkedIn's x and GitHub's x and y greater than both LinkedIn's y and GitHub's y; and from `SPAWN`, `shortestDelta` to Projects is negative on both axes and `shortestDelta` to Skills is positive on y.

### Requirement 2: Assets and pixel fidelity

**User Story:** As a visitor, I want crisp pixel art, so that the game looks clean and consistent.

#### Acceptance Criteria

1. THE Site SHALL load each island's Static_Frame from `static/islands/<id>/` at these sizes: Projects 1120×400 px, Skills 928×400 px, Experience 576×576 px, GitHub 576×576 px, LinkedIn 576×576 px; and the plane from `static/plane.png` (32×32 px, RGBA, transparent background, coral variant with the light blue replaced by `#f28c60`, the dark blue by `#ce6246`, and the outline kept); with every texture's loaded width and height equal to these listed dimensions.
2. THE Renderer SHALL set nearest-neighbor scaling on every texture, so that at `ZOOM_DEFAULT` each art pixel renders as a solid 2×2 logical-pixel square with no blended edge colors between adjacent art pixels.
3. THE Renderer SHALL draw every sprite, including the plane, at `ZOOM_DEFAULT` (2×) in every plane state and at whole-pixel screen positions, so that no two sprites on screen use different pixel densities.
4. THE Renderer SHALL use the plane's visual center (16, 16.5) in texture pixels as the sprite's rotation and position anchor, so that rotating the plane through 360° keeps that point fixed on screen.
5. THE Renderer SHALL fill the ocean with `OCEAN_DEEP`, the number exported by `src/lib/theme.ts` for the `--deep` token (`#4d80ad`).
6. THE Renderer SHALL load the plane texture and each island's Static_Frame exactly once per page session through `Assets.load`, with no repeat network request for those files during flight, landing, takeoff, or route changes.
7. IF the plane texture or any Static_Frame fails to load, THEN THE Site SHALL use the fallback in Requirement 15 criterion 4.
8. THE Site SHALL credit the plane art as "Kenney – Pixel Shmup (CC0)" as visible text on the Boring_Page and in the repository README.
9. THE Site SHALL ship island art whose outermost 1 px border, in each Static_Frame and in every frame of each Island_Sheet, contains only pixels that equal `--deep` (`#4d80ad`, alpha 255) or are fully transparent (alpha 0), checked by a test.

### Requirement 3: Torus wrap math

**User Story:** As a developer, I want one set of torus helpers, so that every distance and direction is correct across seams.

#### Acceptance Criteria

1. THE Wrap_Math SHALL implement `wrap(v, size)` returning `((v % size) + size) % size`. For any finite `v` and any finite `size > 0`, the result SHALL be in the half-open range `[0, size)`.
2. THE Wrap_Math SHALL implement `shortestDelta(from, to, size)`. It SHALL accept any finite `from` and `to`, wrapped or not, and return the signed offset `d` in the half-open range `(-size / 2, size / 2]` such that `wrap(from + d, size)` equals `wrap(to, size)`. If the two points are exactly `size / 2` apart, the result SHALL be `+size / 2`.
3. THE Wrap_Math SHALL implement `wrappedDistance(a, b)` for points with `x` and `y` coordinates. It SHALL return the hypotenuse of `shortestDelta(a.x, b.x, WORLD.w)` and `shortestDelta(a.y, b.y, WORLD.h)`. The result SHALL be in the range `[0, hypot(WORLD.w / 2, WORLD.h / 2)]` (about 1664.3 for a 2800 × 1800 world), and SHALL be 0 only when `a` and `b` wrap to the same point.
4. THE Wrap_Math SHALL implement `insideEllipse(p, center, rx, ry)` with `dx = shortestDelta(center.x, p.x, WORLD.w)` and `dy = shortestDelta(center.y, p.y, WORLD.h)`. It SHALL return true only when `(dx / rx)² + (dy / ry)² ≤ 1`, so points exactly on the edge count as inside.
5. THE Flight_Model, Landing_Machine, Autopilot, Decor, Residency, Minimap, and Renderer SHALL compute world-position distances and directions only by calling Wrap_Math. None of them SHALL subtract one raw world coordinate from another.
6. FOR ALL finite v in the range `[-1e6, 1e6]` and sizes s in the range `(0, 1e6]`, `wrap(wrap(v, s), s)` SHALL equal `wrap(v, s)` within an absolute tolerance of `1e-9` (idempotence).
7. FOR ALL finite a and b in the range `[-1e6, 1e6]` and s in the range `(0, 1e6]`, the circular difference between `wrap(a + shortestDelta(a, b, s), s)` and `wrap(b, s)` SHALL be at most `1e-6` (round trip). A difference near 0 and a difference near `s` both count as equal.
8. FOR ALL a, b, and s in the ranges from criterion 7, IF `|shortestDelta(a, b, s)| < s / 2` (beyond a tolerance of `1e-9`), THEN `shortestDelta(a, b, s)` SHALL equal `-shortestDelta(b, a, s)` within `1e-6`. IF the absolute value is exactly `s / 2`, THEN both calls SHALL return `+s / 2`.
9. FOR ALL points p and centers c with coordinates in the range `[-1e6, 1e6]`, all `rx` and `ry` in the range `(0, WORLD.h / 2]`, and all integers m and n in the range `[-10, 10]`, `insideEllipse({x: p.x + m·WORLD.w, y: p.y + n·WORLD.h}, c, rx, ry)` SHALL return the same result as `insideEllipse(p, c, rx, ry)`. Points within `1e-6` of the ellipse edge are excluded from this check.
10. IF `size` is not a finite number greater than 0, or `rx` or `ry` is not a finite number greater than 0, or any coordinate argument is not finite, THEN THE Wrap_Math SHALL throw an error and SHALL NOT return a number or boolean.

### Requirement 4: Rendering and camera

**User Story:** As a visitor, I want a steady, crisp view that follows my plane, so that flying feels calm and readable.

#### Acceptance Criteria

1. THE Renderer SHALL draw the world on exactly one canvas element, created only in the browser after `onMount` runs, with PixiJS imported dynamically inside `onMount` so that no PixiJS code executes during prerender and the prerendered HTML contains no canvas.
2. THE Renderer SHALL initialize PixiJS with `await app.init(...)`, `antialias: false`, and `roundPixels: true`, and SHALL set every pixel-art texture's scale mode to `'nearest'`.
3. WHILE the Info_Panel is closed and the Camera's vertical offset is 0, THE Camera SHALL keep the screen position of the plane's simulated position within 1 CSS pixel of the canvas center on every rendered frame and SHALL convey plane movement only by moving the world. The visual-only sprite effects of Requirement 6 (bob of up to `BOB_AMP` × `ZOOM_DEFAULT` CSS px, banking, and scale) move only the drawn sprite and are exempt from this 1 CSS pixel bound.
4. THE Camera SHALL render all world sprites at exactly `ZOOM_DEFAULT` (2×) on every frame and in every plane state.
5. _Removed: the world stays at `ZOOM_DEFAULT` in every state, so there is no landing zoom change._
6. _Removed: the world stays at `ZOOM_DEFAULT` in every state, so there is no takeoff zoom change._
7. THE Renderer SHALL apply one shared zoom factor to every world sprite, including the plane, so that at any frame all sprites have the same on-screen pixels per art pixel.
8. THE Renderer SHALL size the canvas backing buffer to its CSS size multiplied by `devicePixelRatio` while keeping the logical zoom (CSS pixels per art pixel) equal to `ZOOM_DEFAULT`.
9. WHEN the viewport is resized or `devicePixelRatio` changes, THE Renderer SHALL resize the canvas and backing buffer to the new values within 1 rendered frame without changing the zoom or the plane's world position.
10. _Removed: no zoom change exists for reduced motion to shorten (see criterion 15 for the camera offset)._
11. THE Renderer SHALL set `aria-hidden="true"` on the canvas.
12. WHEN the hosting component unmounts, THE Renderer SHALL remove all ticker listeners it added and destroy the PixiJS application, leaving no canvas element in the DOM.
13. WHILE the Info_Panel is open, THE Camera SHALL ease the plane's vertical screen offset from the canvas center toward `−min(PANEL_VIEW_FRACTION × viewportHeight, PANEL_VIEW_MAX_PX) / 2` CSS px (negative is up) by a factor of `min(1, dt × CAMERA_OFFSET_RATE)` of the remaining difference per rendered frame, where `dt` is the frame time in seconds.
14. WHILE the Info_Panel is closed, THE Camera SHALL ease the plane's vertical screen offset toward 0 by the same per-frame factor as criterion 13.
15. WHILE Reduced_Motion is active, THE Camera SHALL set the vertical screen offset to its target value from criterion 13 or 14 within one rendered frame, with no easing.

### Requirement 5: Seamless torus rendering

**User Story:** As a visitor, I want to fly off any edge and keep going, so that the world feels endless.

#### Acceptance Criteria

1. WHEN a fixed 60 Hz simulation step moves the plane to x < 0, x ≥ `WORLD.w`, y < 0, or y ≥ `WORLD.h`, THE Flight_Model SHALL set each axis of the plane position to `wrap(value, size)` in the same step, so that 0 ≤ x < `WORLD.w` and 0 ≤ y < `WORLD.h`, with velocity and heading unchanged.
2. WHEN the plane position wraps on either axis, THE Camera SHALL take the wrapped plane position in the same step, so that the plane sprite's screen position changes by 0 px.
3. THE Renderer SHALL draw the ocean as one `TilingSprite` that covers 100% of the viewport at all times, including after a resize, with `tilePosition` set to the negative Camera position times `ZOOM_DEFAULT`.
4. _Removed: the scrolling water layer is replaced by seeded sparkles (Requirement 16 criterion 10)._
5. THE Renderer SHALL, on every rendered frame, check all 9 offsets `[-WORLD.w, 0, WORLD.w] × [-WORLD.h, 0, WORLD.h]` for each island and decoration, using positions relative to the Camera, and set a copy visible only when its bounding box intersects the viewport grown by `VIEW_MARGIN` world px on every side.
6. THE Renderer SHALL create at most 9 pooled display objects per island and decoration when the scene is built, and SHALL create or destroy 0 display objects per frame after that, showing and hiding copies only through `visible`.
7. WHILE the plane crosses a seam on one or both axes (corners included), THE Renderer SHALL show each island and decoration copy that is visible in the frames just before and just after the crossing at the same screen position (±1 px at `ZOOM_DEFAULT`). It SHALL show no ocean gap and no copy that appears or disappears inside the viewport.

### Requirement 6: Flight model and plane visuals

**User Story:** As a visitor, I want soft, forgiving controls and a lively little plane, so that flying is relaxing.

#### Acceptance Criteria

1. THE Flight_Model SHALL advance the simulation in Sim_Steps of exactly `dt = 1 / SIM_HZ` seconds, so that for the same input sequence the plane's position and velocity after N Sim_Steps are identical at render rates of 30, 60, and 144 frames per second.
2. WHEN a Sim_Step runs, THE Flight_Model SHALL update velocity in this order: (a) `velocity += input * ACCEL * dt`, where `input` is a 2D vector with magnitude clamped to the range 0 to 1; (b) apply `DRAG`; (c) clamp speed to at most `CRUISE_SPEED` (320 world px/s).
3. WHILE the plane is inside an Approach_Ellipse, THE Flight_Model SHALL apply `APPROACH_DRAG` in addition to `DRAG` in step (b) of each Sim_Step, and SHALL still accept player input.
4. WHILE plane speed is greater than 0, THE Renderer SHALL rotate the plane sprite toward the velocity direction by a fraction `min(1, dt × HEADING_RATE)` of the remaining shortest angular difference per rendered frame, where `dt` is the frame time in seconds; WHILE plane speed is 0, THE Renderer SHALL keep the last heading.
5. THE Renderer SHALL scale the plane sprite horizontally (across its wings) by `1 − min(BANK_MAX, |turnRate| × BANK_FACTOR)`, where `turnRate` is the rendered heading change in radians per second, giving a factor of exactly 1 when the turn rate is 0.
6. THE Renderer SHALL offset the plane sprite vertically by `sin(t × BOB_FREQ) × BOB_AMP × alt` world px, where `t` is the World_Clock in seconds and `alt` is the current Altitude.
7. THE Renderer SHALL draw a shadow from the plane sprite tinted `SHADOW_TINT` at alpha `SHADOW_ALPHA`, offset by `SHADOW_BASE + SHADOW_ALT × alt` world px on the y axis and by `−side × (SHADOW_BASE + SHADOW_ALT × alt)` world px on the x axis, where `side` is the Renderer's current blended `sunSide` value (Requirement 23), so that the shadow falls away from the sun (left of the plane in the morning, right of the plane from noon), scaled to the plane's scale times `SHADOW_SCALE`, with the same rotation and horizontal bank factor as the plane.
8. _Removed: the plane leaves no trail particles (visual-design.md)._
9. WHEN tuned with default constants and flown at `CRUISE_SPEED` along the shortest wrapped path, THE Flight_Model SHALL let a pilot complete the loop spawn → Projects → GitHub → LinkedIn (via the seam) → Skills → Experience → spawn in a time from 15 s to 20 s (`LOOP_TARGET_S`), measured as total wrapped path length divided by `CRUISE_SPEED`.
10. FOR ALL inputs and states, THE Flight_Model SHALL keep speed ≤ `CRUISE_SPEED` after each Sim_Step (invariant).
11. THE Renderer SHALL apply rotation, banking, bob, scale, Altitude, shadow, and propeller as visual-only effects that do not change the plane's simulated position or velocity.
12. WHILE the plane state is `landing` or `landed`, THE Renderer SHALL ease Altitude toward 0 by a factor of `min(1, dt × ALT_LAND_RATE)` of the remaining difference per rendered frame.
13. WHILE the plane state is `flying`, `approaching`, or `takingOff`, THE Renderer SHALL ease Altitude toward 1 by a factor of `min(1, dt × ALT_FLY_RATE)` of the remaining difference per rendered frame.
14. THE Renderer SHALL scale the plane sprite uniformly by `PLANE_SCALE_MIN + (1 − PLANE_SCALE_MIN) × alt`, before the bank factor of criterion 5.
15. WHILE Altitude is greater than `PROP_MIN_ALT`, THE Renderer SHALL draw a propeller line of `PROP_SIZE` across the heading, centered `PROP_OFFSET_PX` ahead of the plane anchor along the heading, switching between the two `PROP_COLORS` `PROP_HZ` times per second; WHILE Altitude is at or below `PROP_MIN_ALT`, THE Renderer SHALL hide the propeller.
16. WHEN the page loads, THE Renderer SHALL set the plane heading to `SPAWN_HEADING` and Altitude to 1 (flying) or 0 (landed on an island route).

### Requirement 7: Landing state machine

**User Story:** As a visitor, I want landing to be easy and never trap me, so that exploring stays low-pressure.

#### Acceptance Criteria

1. THE Landing_Machine SHALL use only the states `flying`, `approaching`, `landing`, `landed`, `takingOff`, start in `flying` (or in `landed` when the page loads on an island route), and allow only the transitions `flying → approaching`, `approaching → landing`, `landing → landed`, `landed → takingOff`, `takingOff → flying`, and `approaching → flying`.
2. WHEN the state is `flying` and the plane's position enters an island's Approach_Ellipse (tested with torus-wrapped coordinates), THE Landing_Machine SHALL enter `approaching` for that island, except that after a takeoff from an island, that island SHALL NOT trigger `approaching` (and so cannot be landed on) until the plane's position has been outside that island's Approach_Ellipse for at least one Sim_Step.
3. WHILE the state is `approaching`, THE Renderer SHALL show a highlight on that island in both layouts, and WHILE the Mobile_Layout is also active, THE HUD SHALL show the Approach_Toast for that island; both SHALL be removed within 1 Sim_Step after the state leaves `approaching` for `flying`. WHILE the Desktop_Layout is active, THE HUD SHALL show no Approach_Toast (the live-region announcement of Requirement 10 criterion 7 applies in both layouts).
4. WHILE the state is `approaching`, THE Input_System SHALL apply pilot input to the flight model the same way as in `flying`, with no change to speed, turn rate, or heading caused by the Landing_Machine.
5. WHEN the state is `approaching` and the plane's position leaves that island's Approach_Ellipse, THE Landing_Machine SHALL enter `flying`.
6. WHEN the state is `approaching`, the plane's position is inside that island's Landing_Ellipse, and the Input_Vector is zero (no movement key held, no joystick drag, and no non-zero Autopilot output), THE Landing_Machine SHALL enter `landing`.
7. WHILE the state is `landing`, THE Flight_Model SHALL reduce plane speed monotonically to 0 by the end of `LANDING_MS`, and THE Renderer SHALL drive the landing visuals only through the Altitude easing of Requirement 6 criterion 12, keeping the plane heading unchanged.
8. WHEN `LANDING_MS` of simulation time (within 1 fixed 60 Hz step) has elapsed since entering `landing`, THE Landing_Machine SHALL enter `landed`.
9. WHEN the state becomes `landed` on a Content_Island, THE Site SHALL open the Info_Panel with that island's content and change the URL to that island's route from the world data using shallow navigation, with no page reload.
10. WHEN the state becomes `landed` on a Link_Island, THE Site SHALL make exactly one attempt to open that island's link in a new tab and SHALL open the Info_Panel containing a button labeled "Visit {name} ↗", where {name} is the island name.
11. IF the new-tab attempt for a Link_Island is blocked by the browser, THEN THE Site SHALL make no further automatic attempts during that landing and THE Info_Panel SHALL keep the "Visit {name} ↗" button, which opens the link in a new tab when activated by mouse, touch, Enter, or Space.
12. WHEN the state is `landed` and the pilot activates the Info_Panel "Take off" button, presses Escape, presses outside the Info_Panel (Requirement 12 criterion 17), or makes a Key_Takeoff (Requirement 8 criterion 18), THE Landing_Machine SHALL enter `takingOff`.
13. WHEN the state becomes `takingOff`, THE Site SHALL close the Info_Panel and change the URL to `/` using shallow navigation with no page reload, and THE Renderer SHALL drive the takeoff visuals only through the Altitude easing of Requirement 6 criterion 13.
14. WHEN `TAKEOFF_MS` of simulation time (within 1 fixed 60 Hz step) has elapsed since entering `takingOff`, THE Landing_Machine SHALL enter `flying`.
15. WHILE the state is `landing` or `landed`, THE Landing_Machine SHALL ignore the Input_Vector, so the Input_Vector neither moves the plane nor triggers `takingOff`, and SHALL leave `landed` only on a takeoff request from criterion 12; in every other state it SHALL process the Input_Vector.
16. FOR ALL event sequences, including events that do not apply to the current state, THE Landing_Machine SHALL only produce transitions listed in criterion 1, and an event that matches no listed transition SHALL leave the state unchanged (invariant).

### Requirement 8: Unified input

**User Story:** As a visitor on any device, I want the same controls feel, so that desktop and mobile play the same.

#### Acceptance Criteria

1. THE Input_System SHALL produce exactly one Input_Vector per Sim_Step from exactly one source: WHERE the device matches `pointer: fine`, the keyboard; WHERE the device matches `pointer: coarse`, the Joystick. THE Flight_Model SHALL read only that Input_Vector.
2. THE Input_System SHALL map W and ArrowUp to screen-up (0, −1), A and ArrowLeft to screen-left (−1, 0), S and ArrowDown to screen-down (0, 1), and D and ArrowRight to screen-right (1, 0). Held directions SHALL be summed, so two opposing held directions (for example W and S) give 0 on that axis.
3. THE Input_System SHALL track held keys in a Set, add a key on keydown, remove it on keyup, and read the Set once per Sim_Step.
4. WHEN two perpendicular directions are held, THE Input_System SHALL normalize the diagonal to length 1 (each component ±1/√2, within a tolerance of 1e-6).
5. WHILE the world has focus, THE Input_System SHALL call `preventDefault` on keydown of the four arrow keys and Space, and on no other keys; criterion 21 adds the arrow keys while landed.
6. WHILE focus is inside an input, a textarea, or the open Info_Panel, THE Input_System SHALL output a zero Input_Vector, even if movement keys are still in the held-key Set. A Movement_Key keydown inside the open Info_Panel still makes a Key_Takeoff (criterion 18); once the panel closes, focus returns to the world (Requirement 12 criterion 6) and the held keys drive the plane.
7. WHEN Escape is pressed, THE Input_System SHALL request takeoff if the plane is landed and close the Info_Panel if it is open, keeping the current heading. If neither is true, Escape SHALL have no effect.
8. WHERE the device matches `pointer: coarse`, WHEN the first pointerdown happens inside the Joystick_Zone, THE Joystick SHALL appear centered on that point. A pointerdown outside the Joystick_Zone (including on the Minimap or the open Info_Panel) SHALL NOT show the Joystick.
9. WHERE the device matches `pointer: fine`, THE Site SHALL not render the Joystick or the Joystick_Zone in the DOM.
10. THE Joystick SHALL have a base diameter of `JOYSTICK_BASE_PX` CSS pixels (radius = `JOYSTICK_BASE_PX` ÷ 2). It SHALL clamp the knob offset to that radius and output the clamped offset ÷ radius.
11. WHILE the knob offset is less than `JOYSTICK_DEAD_ZONE` × radius (5.6 CSS px with the current constants), THE Joystick SHALL output a zero vector.
12. THE Joystick SHALL use Pointer Events with `setPointerCapture` on the first pointer only, SHALL ignore other pointers while it is tracking one, and the Joystick_Zone SHALL have `touch-action: none`.
13. WHEN the tracked pointer fires pointerup, pointercancel, or lostpointercapture, THE Joystick SHALL output a zero vector and hide.
14. FOR ALL raw inputs from the active source, THE Input_System SHALL output an Input_Vector with length ≤ 1 (invariant).
15. WHEN the window fires blur or the document becomes hidden, THE Input_System SHALL clear the held-key Set and reset the Joystick to a zero vector and hidden. The Input_Vector SHALL be zero from the next Sim_Step.
16. WHERE the device matches `pointer: coarse`, THE Input_System SHALL ignore movement keys (WASD and arrow keys) for flight and for takeoff.
17. THE Joystick SHALL draw its base as a `JOYSTICK_BASE_PX` circle filled `rgba(223,246,245,.25)` with a 4 px `--ink` ring, and its knob as a `JOYSTICK_KNOB_PX` `--sand` circle with an `--ink` ring and a 4 px drop shadow.
18. WHERE the device matches `pointer: fine`, WHILE the state is `landed`, WHEN a Movement_Key keydown with `event.repeat` false occurs, with focus anywhere on the page including inside the open Info_Panel, THE Input_System SHALL request takeoff (a Key_Takeoff), so that the Landing_Machine enters `takingOff` and, while the key stays held, the plane accelerates in that key's direction.
19. WHEN a Key_Takeoff is requested, THE Renderer SHALL set the plane heading within the same Sim_Step, with no easing and no bank from the change, to the direction of the held-key Input_Vector (criterion 2, including the new key), or to the pressed key's own direction if that vector is zero.
20. IF a Movement_Key keydown has `event.repeat` true, THEN THE Input_System SHALL make no Key_Takeoff, so that a key held from before landing does not take off.
21. WHERE the device matches `pointer: fine`, WHILE the state is `landed`, THE Input_System SHALL call `preventDefault` on keydown of the four arrow keys wherever focus is, so the arrow keys do not scroll the Info_Panel; Page Up, Page Down, the mouse wheel, touch scrolling, and Tab SHALL keep working in the panel.

### Requirement 9: Welcome banner and controls hint

**User Story:** As a first-time visitor, I want a friendly greeting with clear controls, so that I know what to do.

#### Acceptance Criteria

1. WHEN the Site loads with the plane at `SPAWN` (not landed on an island route), THE HUD SHALL show the Welcome_Banner as a Pixel_Frame speech bubble centered horizontally above the plane, with its bottom edge `BANNER_ABOVE_PLANE_PX` above the screen center and a stepped 20 px tail (five 4 px steps, 40 px wide) pointing down at the plane. The bubble keeps the Pixel_Frame's ink edges but drops its drop shadow, which would clash with the tail. Its first line SHALL be "`greetingAt(hour)` Captain {first name} here." (Requirement 23 criterion 11), for example "Good morning! Captain Carlos here.", in Pixelify Sans 700 at 22 px. The bubble SHALL pop in from its tail with a spring ease over `HINT_FADE_MS` (fade only under Reduced_Motion).
2. THE Welcome_Banner SHALL show, as its last line, "In a hurry? Boring view" in `--card-muted` at 14 px, in which "Boring view" is a keyboard-focusable link to the Boring_Page, and THE HUD SHALL expose the full banner text and link to assistive technology from the moment the banner appears.
3. WHERE the device matches `pointer: fine`, THE Welcome_Banner SHALL show the Keycap_Hint under the greeting as framed W, A, S, D keycaps followed by the caption "or arrows to fly".
4. WHERE the device matches `pointer: coarse`, THE Welcome_Banner SHALL show the Keycap_Hint under the greeting as the text "Drag to fly".
5. WHEN the first non-zero Input_Vector occurs after the banner appears (from keyboard, Joystick, or Autopilot), THE HUD SHALL fade the Welcome_Banner, including the Keycap_Hint, from full opacity to zero while moving it up by `BANNER_RISE_PX`, over `HINT_FADE_MS` with an ease-out curve.
6. WHEN the fade completes, THE HUD SHALL remove the Welcome_Banner, including the Keycap_Hint, from the accessibility tree and focus order, and SHALL NOT show the Welcome_Banner again until the next page load.
7. WHILE Reduced_Motion is active, THE HUD SHALL fade the Welcome_Banner, including the Keycap_Hint, with no upward movement.
8. IF the Site loads landed on an island route, THEN THE HUD SHALL NOT show the Welcome_Banner.

### Requirement 10: HUD layout

**User Story:** As a visitor on any screen, I want HUD controls that fit my screen, so that nothing blocks the world or my thumbs.

#### Acceptance Criteria

1. THE HUD SHALL render all controls and text as DOM elements layered above the canvas, with no HUD control drawn inside the canvas.
2. WHILE the Desktop_Layout is active, THE HUD SHALL place the Gauges at the top-left, the Compass at the top-center, the Minimap at the bottom-left, the Info_Panel at the bottom-center, and the Welcome_Banner (with its Keycap_Hint) per Requirement 9 criterion 1, SHALL show no Approach_Toast (Requirement 7 criterion 3), and SHALL leave the bottom-right corner empty.
3. WHILE the Mobile_Layout is active, THE HUD SHALL hide the Gauges, place the Compass at the top-center at `COMPASS_MOBILE_W_VW` vw wide and `COMPASS_MOBILE_H_PX` px tall with the Approach_Toast under it, size the Minimap at `MINIMAP_MOBILE_SIZE`, and show the Info_Panel as a bottom sheet per Requirement 12 criterion 1.
4. THE HUD SHALL inset each edge-anchored element from the viewport edge by `EDGE_OFFSET_PX` (Desktop_Layout) or `EDGE_OFFSET_MOBILE_PX` (Mobile_Layout) plus the matching `env(safe-area-inset-*)` value (top, right, bottom, left).
5. WHILE the primary pointer is coarse and the viewport is in landscape orientation with a height of `LANDSCAPE_PHONE_MAX_H` CSS px or less, THE HUD SHALL keep the Minimap, the "Boring view" link, and the Info_Panel "Take off" button fully inside the visible viewport, with the "Boring view" link and "Take off" button each having a touch target of at least `MIN_TOUCH_PX` × `MIN_TOUCH_PX` CSS px.
6. THE HUD SHALL contain exactly one `aria-live="polite"` region that is present in the DOM from first render and exposed to assistive technology.
7. WHEN the plane state changes to `approaching`, THE HUD SHALL set the live region text to "Approaching {name}", where {name} is the target island's name from `world.ts`, once per transition.
8. WHEN the plane state changes to `landed`, THE HUD SHALL set the live region text to "Landed on {name}", where {name} is the landed island's name from `world.ts`, once per transition.
9. IF the plane state stays the same between updates, THEN THE HUD SHALL leave the live region text unchanged so no announcement repeats.
10. THE HUD SHALL show the Minimap footer's "Boring view" link to the Boring_Page in every plane state and in both layouts, reachable by Tab key, with a touch target of at least `MIN_TOUCH_PX` × `MIN_TOUCH_PX` CSS px and WCAG AA text contrast against its background.
11. (Removed by Decision 24: Island_Buttons dropped.)
12. (Removed by Decision 24: Island_Buttons dropped.)
13. WHERE the device matches `pointer: coarse`, THE HUD SHALL place no HUD element in the bottom-right corner, so that a pointerdown there falls inside the Joystick_Zone (Requirement 8 criterion 8).

### Requirement 11: Minimap and autopilot

**User Story:** As a visitor, I want a map I can tap to fly anywhere, so that I can reach any section quickly.

#### Acceptance Criteria

1. THE Minimap SHALL render as inline SVG of `MINIMAP_SIZE` inside a Pixel_Frame `MINIMAP_FRAME_W` CSS px wide, filled `--deep`, with the plane at its center, using one uniform scale `min(mapWidth / WORLD.w, mapHeight / WORLD.h)` so the whole world fits, and SHALL place each island at the island's `shortestDelta` from the plane, so that no island shape is ever drawn split across a world seam.
2. THE Minimap SHALL draw each island in World_Data that is not marked secret as one `--grass` shape whose size is the island's land size times `MINIMAP_ISLAND_SCALE` times the map scale, with no text labels inside the SVG, and SHALL draw no shape or button for islands marked secret.
3. THE Minimap SHALL draw the plane as a `--coral` triangle at the map center with a 2 px `--ink` outline, pointing in the plane's current heading direction.
4. THE Minimap SHALL fill exactly one island shape with `--sand` at a time: the island the plane is landed on or approaching, otherwise the island with the smallest `wrappedDistance` to the plane; on a distance tie, the island listed first in World_Data.
5. _Removed: the minimal radar design has no visited marker (Decision 20)._
6. WHILE the plane position is changing, THE Minimap SHALL update the plane-relative island positions no more often than `MINIMAP_HZ` (15 Hz) and no less often than `MINIMAP_MIN_HZ` (5 Hz, once every 200 ms).
7. THE Minimap SHALL make each non-secret island shape a keyboard-focusable button in World_Data focus order, with the accessible name "Fly to {name}", a hit area of at least `MINIMAP_TARGET_PX` × `MINIMAP_TARGET_PX` CSS px, and activation by mouse click, touch tap, Enter, and Space.
8. WHEN an island shape or island button is activated while Reduced_Motion is not active, THE Autopilot SHALL engage and steer the plane toward the island center along `shortestDelta`; WHEN the plane is inside that island's Landing_Ellipse, THE Autopilot SHALL output a zero Input_Vector so the Landing_Machine lands the plane, then disengage.
9. WHILE Autopilot is engaged, THE Autopilot SHALL produce the Input_Vector, and keyboard and joystick input that is zero SHALL NOT change the Input_Vector.
10. IF any non-zero keyboard or joystick input occurs while Autopilot is engaged, THEN THE Autopilot SHALL disengage within the same simulation tick, the manual input SHALL become the Input_Vector, and the Flight_Model SHALL continue from the current velocity with no jump in position or heading.
11. WHEN an island shape or island button is activated while Autopilot is already engaged, THE Autopilot SHALL retarget to the newly activated island.
12. FOR ALL plane and island positions, including positions on opposite sides of a seam and at world corners, THE Autopilot SHALL choose a direction whose wrapped path length to the island equals `wrappedDistance` between the plane and the island.
13. WHILE Reduced_Motion is active, WHEN an island shape or island button is activated, THE Site SHALL place the plane in the landed state on that island within one frame, with no flight animation and without engaging the Autopilot.
14. THE Minimap SHALL show, in both layouts, a footer row under the map whose only content is a "Boring view" text-styled link to `/boring`, centered horizontally in the row (Decision 24).

### Requirement 12: Info panel

**User Story:** As a visitor, I want to read section content in a cozy panel, so that the content is easy to read.

#### Acceptance Criteria

1. THE Info_Panel SHALL open at the bottom center of the viewport with width `min(PANEL_MAX_W_PX, viewportWidth − PANEL_SIDE_GAP_PX)`, maximum height `PANEL_MAX_H_VH` vh, and its bottom edge `PANEL_BOTTOM_PX` plus `env(safe-area-inset-bottom)` above the viewport bottom; WHILE the Mobile_Layout is active, THE Info_Panel SHALL instead have width `viewportWidth − PANEL_MOBILE_SIDE_GAP_PX`, be docked to the viewport bottom with its bottom edge `PANEL_MOBILE_BOTTOM_PX` plus `env(safe-area-inset-bottom)` above it, and have maximum height `PANEL_MOBILE_MAX_H_VH` vh.
2. WHILE the Info_Panel is open, THE Info_Panel SHALL be drawn above the canvas and HUD, and THE Camera SHALL apply the vertical offset of Requirement 4 criterion 13 so the landed island stays visible above the panel.
3. THE Info_Panel SHALL use the Pixel_Frame with a header bar on `--grass` containing the island name in `--ink`, Pixelify Sans 700 at 28 px, and the "Take off" button on `--foam` with a 3 px `--ink` bottom shadow.
4. WHEN the Info_Panel opens, THE Info_Panel SHALL expose itself as a modal dialog whose accessible name is the island name, and SHALL move keyboard focus to its "Take off" button, which is the panel's first focusable element, so that pressing Enter or Space takes off.
5. WHEN Escape is pressed while focus is inside the Info_Panel, THE Info_Panel SHALL close and request takeoff, so the Landing_Machine enters `takingOff`.
6. WHEN the Info_Panel closes, THE Info_Panel SHALL move keyboard focus to the world, so movement keys drive the plane without an extra click or Tab press.
7. THE Info_Panel SHALL include a button whose visible label and accessible name are "Take off", and no other button or link that closes the panel (Escape, a press outside the panel per criterion 17, and a Key_Takeoff per Requirement 8 criterion 18 also close it); WHEN that button is activated by click, tap, Enter, or Space, THE Info_Panel SHALL close and request takeoff.
8. THE Info_Panel SHALL render every link that points to a different origin than the Site with `target="_blank"` and `rel="noopener noreferrer"`.
9. WHILE Reduced_Motion is inactive, THE Info_Panel SHALL open by animating `transform` from `translateY(calc(100% + PANEL_SLIDE_EXTRA_PX))` to `none` over `PANEL_SLIDE_MS` with `PANEL_SLIDE_EASE`, and SHALL close by animating back to `translateY(calc(100% + PANEL_SLIDE_EXTRA_PX))` over `PANEL_SLIDE_MS` with an ease-out curve.
10. WHILE Reduced_Motion is active, THE Info_Panel SHALL open and close with an opacity fade of `PANEL_FADE_MS` and no position or scale change.
11. WHILE the Info_Panel is open, THE Info_Panel SHALL keep Tab and Shift+Tab focus cycling within the panel's focusable elements.
12. IF the panel body is taller than the space left under the header, THEN THE Info_Panel SHALL scroll the body inside the panel while keeping the header and its "Take off" button visible and reachable by keyboard and pointer.
13. IF a keydown inside the Info_Panel is an auto-repeat (`event.repeat` is true), THEN THE Info_Panel SHALL ignore it, so that holding Enter from a Minimap button or deep link does not take off the moment the panel opens.
14. THE Info_Panel SHALL set body text in Lexend 15 px with a 1.6 line height and separate body sections with 2 px dashed lines in `--ink` at 30% opacity.
15. THE Info_Panel SHALL render tags as chips on `--chip` with a 2 px `--ink` bottom shadow at 45% opacity, and its call-to-action button on `--sand` with a 4 px `--ink` bottom shadow in Pixelify Sans 18 px.
16. THE Info_Panel SHALL meet WCAG AA text contrast (at least 4.5:1 for body text, at least 3:1 for large text) against its own background in both color schemes.
17. WHILE the state is `landed`, WHEN a mouse click or touch tap both starts and ends outside the Info_Panel's box, THE Info_Panel SHALL close and request takeoff, keeping the current heading, the same as the "Take off" button; a click or tap that starts or ends inside the panel's box SHALL have no effect beyond its normal effect on the element under it.

### Requirement 13: Content data

**User Story:** As the site owner, I want content in typed data files, so that I can edit my portfolio without touching markup.

#### Acceptance Criteria

1. THE Site SHALL store all portfolio content in `src/lib/content/` as TypeScript modules that export only typed data: no HTML strings, no Svelte components, and no imports from Svelte or Pixi.
2. THE content modules SHALL key section content by the Content_Island id from World_Data (`projects`, `skills`, `xp`), so that each id resolves to exactly one section (`xp` resolves to experience, education, and certifications).
3. THE `projects.ts` file SHALL export an array of entries, each with a required title, summary, role, 1 to `MAX_TECH_TAGS` (8) tech tags, and image, plus optional live and repo links.
4. THE `experience.ts` file SHALL export an array of entries, each with company, role, location, 1 to `MAX_HIGHLIGHTS` (10) highlights (each a sentence plus an optional list of the tech names it mentions), a start date (year and month), and an end date that is either a year and month or "present", ordered newest start date first.
5. THE `skills.ts` file SHALL export exactly seven groups in this order: Languages; Frameworks & Libraries; Cloud & Infrastructure; Databases; Testing; Tools & Platforms; Spoken Languages. Each group SHALL contain 1 or more skills, where each skill has a name and an optional free-text `level`.
6. THE `profile.ts` file SHALL export name, tagline, short bio, email, GitHub URL, LinkedIn URL, and an optional résumé link, where the GitHub and LinkedIn URLs equal the `link` values of the `github` and `linkedin` islands in World_Data.
7. IF a content entry is missing a required field or has a field of the wrong type, THEN `vp check` SHALL fail with a type error that names the file.
8. THE `projects.ts` file SHALL contain at least 3 real projects (Decision 12), each with a live link and a screenshot of the site from `src/lib/assets/`. Committed screenshots SHALL be sRGB PNGs with no metadata chunks (no EXIF, text, DPI, or color profile).
9. THE Info_Panel, the island routes, and the Boring_Page SHALL render content only from the `src/lib/content/` modules, so that one edit to a content file changes the text in all three.
10. THE Site SHALL render every content image through `@sveltejs/enhanced-img` with a `sizes` attribute matching the Info_Panel's maximum width, and give each one non-empty alt text taken from the content data.
11. THE `profile.ts`, `experience.ts`, `skills.ts`, `education.ts`, and `certifications.ts` files SHALL hold content transcribed by hand from `cv.md` at the repository root. `cv.md` is a source document only, and THE Site SHALL NOT read `cv.md` at build time or run time.
12. THE `profile.ts` file SHALL set name to "Carlos Felipe Santiago Alvarez", tagline to "Full stack software engineer", bio to the `cv.md` Professional Summary, and email and GitHub URL to the values in `cv.md`.
13. THE `experience.ts` file SHALL contain exactly the 2 `cv.md` jobs, newest first: Senior Software Engineer at Charter Communications, Charlotte, NC (Jul 2022 – present), then Software Engineer at GFSM Investment, Miami, FL (Jul 2021 – Jul 2022), with each `cv.md` bullet as one highlight.
14. THE `skills.ts` file SHALL contain every skill listed in `cv.md` in its `cv.md` group, and MAY list skills `cv.md` does not (such as the tech named in `projects.ts`). Only the Spoken Languages skills SHALL set `level`: English "Native", Spanish "Native", French "Intermediate".
15. THE `education.ts` file SHALL export an array of entries, each with school, location, degree, field, optional concentration, either a start and end year or an expected year, optional GPA, and optional honors. It SHALL contain the 2 `cv.md` entries, newest first: Regis University and Pfeiffer University.
16. THE `certifications.ts` file SHALL export an array of entries, each with a name, and SHALL contain the 2 certifications listed in `cv.md`.
17. THE Experience Info_Panel and the prerendered `/experience` route SHALL show the education entries and then the certifications after the experience entries.
18. WHILE the `profile.ts` résumé link is not set, THE Info_Panel, island routes, and Boring_Page SHALL render no résumé link.
19. THE Site SHALL NOT render the phone number from `cv.md` on any route. The email SHALL be the only contact detail shown besides the GitHub and LinkedIn links.
20. THE Site SHALL render each tech name in Projects, Skills, and Experience as a chip. WHERE `src/lib/content/logos.ts` maps the name to a logo, THE chip SHALL show that logo from `static/logos.svg` at 16 px before the name, hidden from assistive technology; otherwise THE chip SHALL show the name only (Decision 26).
21. THE Experience section SHALL show each highlight's tech chips in a row directly under its sentence, and SHALL space consecutive highlights apart, so that a job does not read as one block of text.
22. THE content tests SHALL fail IF a `logos.ts` name is not a tech name used in the content, or IF its logo id is not a `<symbol>` in `static/logos.svg`.

### Requirement 14: Routes, deep links, and prerendering

**User Story:** As a visitor arriving from a shared link or a search result, I want to land straight on the right section, so that I see the content immediately.

#### Acceptance Criteria

1. THE Site SHALL provide exactly the routes `/`, `/projects`, `/skills`, `/experience`, and `/boring`, with each island route path taken from that island's route field in `world.ts`.
2. THE Site SHALL mount the canvas and HUD once in the root `+layout.svelte`, so that client-side navigation between any two routes keeps the same canvas DOM element and does not trigger a full page reload.
3. WHEN a visitor opens `/projects`, `/skills`, or `/experience` by direct URL load, THE Site SHALL show the plane in the `landed` state at Altitude 0 on the island whose route matches the URL on the first rendered frame, with the Camera on that island at its open-panel vertical offset (Requirement 4 criterion 13) and the Info_Panel open and showing that island's content.
4. WHEN a visitor opens `/` by direct URL load, THE Site SHALL show the plane at `SPAWN` in the `flying` state on the first rendered frame, with the Info_Panel closed.
5. THE Site SHALL set `prerender = true` in the root layout, so that the build output contains one static HTML file for each of the 5 routes in criterion 1.
6. IF any route cannot be prerendered, THEN THE Site SHALL fail the build with an error identifying that route.
7. THE prerendered HTML of each island route SHALL contain all of that island's content text, headings, and links as real HTML elements, readable with JavaScript disabled and matching the content shown in the Info_Panel.
8. THE Site SHALL give each route a `<title>` and a meta description of 160 characters or fewer, with no two routes sharing the same title or the same description.
9. THE Site SHALL give each route `og:title`, `og:description`, `og:url`, and `og:image` tags, where `og:image` is an absolute URL to an image that is included in the build output.
10. THE Site SHALL render a skip link to the Boring_Page as the first focusable element of every route except `/boring`; the link SHALL be visually hidden until it receives keyboard focus, then visible, and SHALL navigate to `/boring` when activated.
11. IF a visitor opens a URL that matches none of the routes in criterion 1, THEN THE Site SHALL show a not-found page with links to `/` and `/boring`.

### Requirement 15: Boring page and failure fallback

**User Story:** As a recruiter in a hurry, I want a plain page with all content, so that I can review experience and skills without playing.

#### Acceptance Criteria

1. THE Boring_Page SHALL render the profile (name, tagline, bio, email, GitHub and LinkedIn links, and the résumé link only when set), every experience entry, every education entry, every certification, every skill group, and every project entry from the content files in `src/lib/content/`, with no content duplicated in Boring_Page markup.
2. WHEN a visitor opens `/boring`, THE Site SHALL skip mounting the root-layout canvas and HUD, and SHALL request no PixiJS chunk.
3. THE prerendered Boring_Page HTML SHALL contain all content listed in criterion 1, and every link on the Boring_Page SHALL work with JavaScript disabled.
4. IF WebGL is unavailable, PixiJS initialization rejects, or the plane texture or any Static_Frame fails to load, THEN THE Site SHALL remove the canvas and HUD and render the Boring_Page content in place on the current URL, preceded by the note "The plane is resting today, so here's everything in one place.", with no blank screen and no uncaught error.
5. WHILE textures load, THE Site SHALL show a spinning-propeller loading indicator no larger than `LOADER_MAX_PX` × `LOADER_MAX_PX` CSS px, exposed to assistive technology as a status with an accessible "Loading" label.
6. WHEN the Renderer draws its first frame or the fallback in criterion 4 triggers, THE Site SHALL remove the loading indicator.
7. WHILE Reduced_Motion is active, THE loading indicator SHALL show a static, non-rotating propeller.

### Requirement 16: Ambient life

**User Story:** As a visitor, I want a gently moving world, so that the site feels calm and alive.

#### Acceptance Criteria

1. _Removed: palette rules moved to Requirement 22._
2. _Removed: palette rules moved to Requirement 22._
3. _Removed: palette rules moved to Requirement 22._
4. _Removed: palette rules moved to Requirement 22._
5. _Removed: the plane art is the coral variant (Requirement 2 criterion 1)._
6. THE Ambient_Renderer SHALL draw `CLOUD_COUNT` clouds in a layer above the islands at alpha `CLOUD_ALPHA`, each moving at its own drift speed plus `CLOUD_PARALLAX` times the Camera's displacement, and wrapping across the torus seams with no visible gap or jump.
7. THE Ambient_Renderer SHALL draw one shadow per visible cloud, with the cloud's shape in `CLOUD_SHADOW_COLOR` at alpha `CLOUD_SHADOW_ALPHA`, offset from the cloud by `(−side × CLOUD_SHADOW_OFFSET.x, CLOUD_SHADOW_OFFSET.y)` world px, where `side` is the same blended `sunSide` value the plane shadow uses (Requirement 6 criterion 7, Requirement 23 criterion 8), so that cloud shadows fall left of their clouds in the morning and right of them from noon and slide with the plane shadow at the switch (a single step under Reduced_Motion), and drawn below the islands' top layer.
8. WHILE Reduced_Motion is inactive, THE Ambient_Renderer SHALL start one bird flock at an interval drawn from `BIRD_INTERVAL_S` seconds, with `BIRD_FLOCK_SIZE` birds entering from a direction drawn from the RNG at `BIRD_SPAWN_DIST_PX` world px from the Camera.
9. THE Ambient_Renderer SHALL draw `BOAT_COUNT` small sailboats, each with a sail in one of `BOAT_SAIL_COLORS` and a wake of `BOAT_WAKE_LINES` lines, moving at a speed drawn from `BOAT_SPEED_PX_S` along its lane.
10. THE Ambient_Renderer SHALL draw `SPARKLE_COUNT` water sparkles, each animated with its own phase drawn from the RNG, at positions outside every Approach_Ellipse.
11. THE Decor SHALL place all clouds, birds, boats, boat lanes, and sparkles using a seeded RNG seeded with `DECOR_SEED` and no other source of randomness.
12. IF a candidate boat, sparkle, or bird spawn position falls inside any Approach_Ellipse, using `insideEllipse` with wrapped coordinates, THEN THE Decor SHALL reject that candidate and draw the next candidate from the same RNG.
13. FOR ALL runs with the same `DECOR_SEED`, THE Decor SHALL produce identical counts, positions, sizes, phases, speeds, and paths for every placed decoration.
14. _Removed: time-of-day lighting moved to Requirement 23._
15. _Removed: time-of-day lighting moved to Requirement 23._
16. _Removed: time-of-day lighting moved to Requirement 23._
17. _Removed: time-of-day lighting moved to Requirement 23._
18. THE Decor SHALL build each cloud from `CLOUD_BLOCK_PX` square blocks, with a width drawn from `CLOUD_WIDTH_PX` and a drift speed drawn from `CLOUD_DRIFT_PX_S`.
19. THE Ambient_Renderer SHALL move each bird at `BIRD_SPEED`, remove it after `BIRD_LIFETIME_S`, animate it with a 2-frame wing flap at `BIRD_FLAP_HZ`, color it `BIRD_COLOR`, and draw it in the cloud layer.
20. THE Decor SHALL derive every boat lane from World_Data island positions and Approach_Ellipses, with no lane coordinates hard-coded, so that no point on any lane lies inside any Approach_Ellipse (tested with wrapped coordinates).
21. THE Site SHALL keep all ambient rendering code in `src/lib/render/ambient.ts`, calling Decor for every placement.

### Requirement 17: Accessibility

**User Story:** As a visitor using a keyboard, screen reader, or reduced motion, I want full access to all content, so that the game never blocks me.

#### Acceptance Criteria

1. WHILE Reduced_Motion is active, THE Renderer SHALL keep the plane moving only in response to the Input_Vector or Autopilot; SHALL apply no plane bob, no bank squash, and a static propeller; SHALL show every island on frame 0; SHALL keep clouds, cloud shadows, boats, and birds already on screen visible but not moving, start no new bird flocks, and draw sparkles static; and SHALL still apply time-of-day lighting, changing it in single steps with no smooth blend.
2. _Removed: the world zoom never changes, so there is nothing to shorten._
3. WHILE Reduced_Motion is active, WHEN the `/` route loads, THE Site SHALL place the plane at `SPAWN` in the `flying` state and move keyboard focus to the first Minimap "Fly to {name}" button.
4. WHILE Reduced_Motion is active, THE Info_Panel SHALL open and close with an opacity fade of at most `PANEL_FADE_MS` and with zero position or scale change.
5. THE HUD SHALL let a keyboard-only user reach every interactive control (each Minimap "Fly to {name}" button, the "Boring view" link, the Welcome_Banner link, the skip link, the Info_Panel "Take off" button, and every Info_Panel link) with Tab and Shift+Tab, and activate it with Enter (and Space for buttons).
6. WHILE the Info_Panel is closed, THE Site SHALL allow focus to leave every HUD control with Tab or Shift+Tab, so that no element traps keyboard focus.
7. WHEN any interactive element receives keyboard focus, THE Site SHALL draw the focus ring from one `:focus-visible` rule in `src/app.css` that reads only the tokens `--focus-ring-color` (`var(--ink)`), `--focus-ring-width` (3 px), and `--focus-ring-offset` (2 px), and no component SHALL set its own focus style (contrast: criterion 11).
8. THE Site SHALL meet WCAG AA contrast for all text in both color schemes and at every hour: at least 4.5:1 for body text and at least 3:1 for large text (≥ 24 px, or ≥ 18.66 px bold) and for UI component boundaries, measured against the text's own HUD or panel background, with time-of-day lighting applied to no DOM element.
9. THE Site SHALL expose as DOM content, readable by a screen reader with the canvas hidden, every island name, every island's content, every island route or external link, the Boring_Page link, and every live-region announcement.
10. THE HUD SHALL set `aria-hidden="true"` on the Gauges, the Compass, and the Approach_Toast, and SHALL announce approach and landing only through the live region (Requirement 10 criteria 6–9).
11. WHILE the light color scheme is active, THE Site SHALL draw the focus ring with at least 3:1 contrast against the colors adjacent to it. The dark-scheme ring (about 1.4:1 against the dark card) is a documented exception (Decision 17).

### Requirement 18: Performance

**User Story:** As a mobile visitor, I want smooth flight and fast loads, so that the site feels responsive on my phone.

#### Acceptance Criteria

1. WHILE the plane is flying on a Pixel 6a or iPhone 12 in current mobile Chrome or Safari, THE Renderer SHALL keep a median frame rate of at least `PERF_FPS_TARGET` fps, and a 5th-percentile frame rate of at least `PERF_P5_FRACTION` × `PERF_FPS_TARGET` fps, over a `PERF_SAMPLE_S`-second sample of continuous flight.
2. THE Renderer SHALL keep plane position, heading, speed, Altitude, and camera position in plain (non-reactive) objects that the PixiJS ticker changes directly.
3. WHEN the nearest island or the plane state changes, THE Renderer SHALL write the new value to Svelte `$state` once, in the same tick as the change.
4. WHILE the game is running, THE Renderer SHALL write the minimap plane position to Svelte `$state` no more than `MINIMAP_HZ` times per second, and SHALL write no other Svelte `$state` on ticks where none of the values in criterion 3 or criterion 8 changed.
5. WHEN any route is first loaded with an empty cache, THE Site SHALL transfer no more than `PERF_INITIAL_JS_KB_GZ` KB of gzipped JavaScript before the lazy PixiJS chunk is requested, and SHALL transfer no more than `PERF_TOTAL_TRANSFER_MB` MB in total (all resources, compressed) until the network is idle for 2 seconds.
6. WHEN the Boring_Page or a prerendered island route is loaded with an empty cache on a 4G throttling profile (mobile emulation), THE Site SHALL reach Largest Contentful Paint within `PERF_LCP_S` s, measured as the median of 5 runs.
7. THE Site SHALL not read or write `localStorage`, SHALL not read or write `sessionStorage` except for the `sveltekit:*` keys managed by SvelteKit's router, and SHALL not set cookies, on any route.
8. THE HUD SHALL update the Gauges' numbers and the Compass tape's target heading no more than `GAUGE_HZ` times per second (the browser eases the tape between updates, Requirement 24 criterion 7), and SHALL toggle a gauge segment's class only when that segment's lit state changes.
9. WHILE the game is running, THE Renderer SHALL keep island-art texture memory, computed as the sum of width × height × 4 bytes over all resident Static_Frame and Island_Sheet textures, at or below `ISLAND_TEXTURE_BUDGET_MB`.
10. THE Site SHALL include a Playwright performance test that flies the full loop of Requirement 6 criterion 9, records the peak island-art texture memory from criterion 9, fails if the peak exceeds `ISLAND_TEXTURE_BUDGET_MB`, and asserts the first-visit transfer limits of criterion 5 on `/`.

### Requirement 19: Developer tooling

**User Story:** As the site owner, I want live tuning and debug views, so that I can dial in the feel.

#### Acceptance Criteria

1. WHERE the build is a dev build, THE Tuning_Panel SHALL expose every constant marked ✓ in the Tunable Constants table as an editable control that displays the constant's current value.
2. WHERE the build is a dev build, WHEN the site owner changes a Tuning_Panel control, THE Site SHALL apply the new value to the running game by the next simulation step, without a page reload and without resetting the plane's position or heading.
3. WHERE the build is a dev build, WHEN the page is reloaded, THE Tuning_Panel SHALL show the default constant values (tuned values are not persisted).
4. WHERE the build is a production build, THE Site SHALL contain no Tweakpane code in any emitted JavaScript chunk and SHALL render no Tuning_Panel.
5. WHEN the page loads with a URL that contains the `?debug` query parameter, THE Debug_Overlay SHALL draw the world bounds, the Approach_Ellipse and Landing_Ellipse of every island (including wrapped copies inside the viewport) with approach and landing ellipses in visibly different colors, an FPS counter that updates at least once per second, and the current island-art texture memory from Requirement 18 criterion 9.
6. IF the URL does not contain the `?debug` query parameter, THEN THE Site SHALL render no Debug_Overlay elements.
7. WHERE the build is a dev build, THE Tuning_Panel SHALL include a sky-clock control with an hour scrubber over [0, `HOUR_MAX`) that sets the hour used by Requirement 23, and SHALL display `timeLabel(hour)` for the current hour.
8. (Removed by Decision 24: Island_Buttons dropped.)
9. WHERE the build is a production build, THE Site SHALL render no hour scrubber and no time label.
10. WHERE the build is a dev build, WHEN the site owner changes the Tuning_Panel control for `PANEL_MAX_W_PX`, `PANEL_SIDE_GAP_PX`, `PANEL_MAX_H_VH`, `PANEL_BOTTOM_PX`, `PANEL_MOBILE_SIDE_GAP_PX`, `PANEL_MOBILE_MAX_H_VH`, or `PANEL_MOBILE_BOTTOM_PX`, THE Info_Panel SHALL use the new value for its size and position within one rendered frame, whether open or closed, without a page reload and without changing the plane state; WHERE the build is a production build, THE Info_Panel SHALL use the default values from the Tunable Constants table.

### Requirement 20: Testing

**User Story:** As a developer, I want automated tests on game logic, so that I can change the feel safely.

#### Acceptance Criteria

1. THE Site SHALL include one colocated `<module>.test.ts` next to each logic module in `src/lib/world/` (at minimum Wrap_Math, World_Data, Flight_Model, Landing_Machine, Autopilot, Decor, Sky_Model, Residency, and the input normalization module), and `vp test` SHALL discover and run all of them in a single non-watch run.
2. WHEN `vp test` runs, THE tests SHALL exit with status 0 only if every test passes, and with a non-zero status if any test fails.
3. THE Wrap_Math tests SHALL assert `wrap`, `shortestDelta`, and `wrappedDistance` for points at both seams (x and y within 1 unit of 0 and of `WORLD`) and at all 4 corners, including `wrappedDistance` between (0, 0) and (`WORLD.w` − 1, `WORLD.h` − 1) equal to √2 within 1e-6, and SHALL assert the idempotence and round-trip properties from Requirement 3.
4. THE Wrap_Math tests SHALL assert that `insideEllipse` returns true for the center, false for a point just outside each of the 4 axis extremes, and true for an ellipse centered within `rx` or `ry` of a seam when the point is across that seam.
5. THE Landing_Machine tests SHALL assert each allowed transition from Requirement 7 criterion 1 with its trigger, SHALL assert that every other state pair is rejected, and SHALL assert that no movement input changes state while in `landing` or `landed`.
6. THE input normalization tests SHALL assert that a joystick offset below `JOYSTICK_DEAD_ZONE` yields `{ x: 0, y: 0 }`, that an offset beyond the base radius is clamped, and that diagonal keyboard input (two keys held) yields an Input_Vector of length 1 within ±0.001.
7. THE Autopilot tests SHALL assert, for a plane and target island on opposite sides of a seam on the x axis, the y axis, and both axes, that the produced direction's wrapped path length equals `wrappedDistance` within ±0.001 units.
8. THE Decor tests SHALL assert that 2 runs with the same `DECOR_SEED` produce identical placements, that no boat, sparkle, or boat-lane point lies inside any Approach_Ellipse, and that the counts equal `CLOUD_COUNT`, `BOAT_COUNT`, and `SPARKLE_COUNT`.
9. THE tests SHALL run without a browser, canvas, PixiJS, or Svelte runtime, and SHALL produce the same results on every run (no dependence on wall-clock time or unseeded randomness).
10. THE Sky_Model tests SHALL assert that `skyAt` returns each keyframe's values exactly at its hour, the linear midpoint between each pair of adjacent keyframes, equal results for hours 0 and 24, and wrapped results for hours outside [0, 24); and SHALL assert `greetingAt` and `timeLabel` on both sides of every boundary in `GREETING_HOURS` and `TIME_LABEL_HOURS`.
11. THE World_Data tests SHALL assert, for every island, that the Approach_Ellipse radii equal Land_Half_Size + `APPROACH_MARGIN` and the Landing_Ellipse radii equal Land_Half_Size − `LANDING_INSET`, and SHALL assert Requirement 1 criteria 8, 9, and 10.
12. THE Landing_Machine tests SHALL assert that `approaching → landing` happens only when the position is inside the Landing_Ellipse and the Input_Vector is zero, that a non-zero Input_Vector inside the Landing_Ellipse keeps the state `approaching` at any speed, and that after takeoff the same island cannot re-enter `approaching` until the plane has left its Approach_Ellipse.
13. THE Residency tests SHALL assert that only islands whose sprite bounding box intersects the load rectangle become resident, that at most `MAX_RESIDENT_SHEETS` sheets are resident after every call, that the least recently in-range sheet is evicted first, and that seam-crossing positions give the same result as their wrapped equivalents.
14. THE Site SHALL include an asset test that asserts, for every committed Island_Sheet, that each texture side is at most `MAX_TEXTURE_PX`, that the sheet dimensions equal the grid from Requirement 26 criterion 3, that its JSON lists exactly `ISLAND_FRAMES` frames of the island's World_Data `w` × `h`, and that the border rule of Requirement 2 criterion 9 holds.
15. THE input normalization tests SHALL assert that a Key_Takeoff is made only for a non-repeat Movement_Key keydown (Requirement 8 criteria 18 and 20), and that its heading equals the direction of the held-key Input_Vector, or the pressed key's own direction when opposite keys cancel (Requirement 8 criterion 19).

### Requirement 21: Deployment

**User Story:** As the site owner, I want automatic deploys, so that merging to main publishes the site.

#### Acceptance Criteria

1. THE Site SHALL build with `@sveltejs/adapter-cloudflare` targeting Cloudflare Workers with Static Assets, configured in `wrangler.jsonc`, with every route prerendered to static HTML.
2. IF any route cannot be prerendered during `vp build`, THEN THE build SHALL exit with a non-zero status.
3. WHEN a commit is pushed to `main`, THE CI workflow SHALL run, in this order, `voidzero-dev/setup-vp`, `vp check`, `vp test`, and `vp build`, each step starting only after the previous step exits with status zero, and then deploy the build output to production with `cloudflare/wrangler-action`.
4. WHEN a pull request targeting `main` is opened, reopened, or receives a new commit, THE CI workflow SHALL run the same steps as criterion 3, publish a preview deploy instead of a production deploy, and report the preview URL on the pull request.
5. IF any of `voidzero-dev/setup-vp`, `vp check`, `vp test`, or `vp build` exits with a non-zero status, THEN THE CI workflow SHALL skip all later steps, including deploy, mark the run as failed, and leave the currently live production and preview deploys unchanged.
6. IF the `cloudflare/wrangler-action` deploy step fails, THEN THE CI workflow SHALL mark the run as failed and the previously deployed version SHALL remain live.
7. THE CI workflow SHALL read Cloudflare credentials only from CI repository secrets, and no Cloudflare credential SHALL be committed to the repository.
8. THE Site SHALL use Cloudflare Web Analytics in cookieless mode, so that a visit sets zero cookies and the analytics script writes nothing to `localStorage` or `sessionStorage`.
9. THE Site SHALL show no cookie banner or consent prompt.
10. IF the Cloudflare Web Analytics script fails to load or is blocked, THEN THE Site SHALL render and behave the same as when the script loads, with no visible error.

### Requirement 22: Visual direction (Harbor Days)

**User Story:** As a visitor, I want a warm, consistent pixel-art HUD, so that the interface feels like part of the island world.

#### Acceptance Criteria

1. THE Theme SHALL define these palette tokens exactly once as CSS custom properties on `:root` in `src/app.css`: `--deep #4d80ad`, `--shoal #94c7e0`, `--foam #dff6f5`, `--grass #b6d53c`, `--sand #fee480`, `--clay #cb815e`, `--ink #434a5f`, `--coral #f28c60`.
2. THE Theme SHALL define the scheme tokens on `:root` with their light values: `--card #dff6f5`, `--card-ink #2f3547`, `--card-muted #5b6478`, `--chip #ffffff`, `--seg-off #c4dde3`.
3. THE Theme SHALL define the dark scheme values (`--card #2c3448`, `--card-ink #eef4f3`, `--card-muted #b3bdcc`, `--chip #39425a`, `--seg-off #46506a`) as the second argument of `light-dark()` on `:root`, with `color-scheme: light dark` on `:root`, and `:root[data-theme="light"]` and `:root[data-theme="dark"]` SHALL force the scheme by setting `color-scheme` only.
4. THE `src/lib/theme.ts` module SHALL export every palette token from criterion 1 as a number with the identical RGB value, and a test SHALL fail if any `src/app.css` palette value and its `theme.ts` number differ.
5. THE Renderer SHALL take world colors only from `src/lib/theme.ts` and the constants table, so that the color scheme changes HUD colors only and every world pixel renders the same in light and dark schemes.
6. THE HUD SHALL draw every HUD surface (Gauges, Compass, Approach_Toast, Minimap, Info_Panel, loader) with the Pixel_Frame box-shadow from `visual-design.md` on an opaque `--card` background, with `border-radius: 0` and no `backdrop-filter`.
7. THE Site SHALL provide the Pixel_Frame once, as either a `PixelFrame.svelte` wrapper or a `.px` utility class in `src/app.css`, and every HUD surface SHALL use that single definition.
8. THE HUD SHALL style every button inside a Pixel_Frame with a 3 px to 4 px solid `--ink` bottom shadow and no border.
9. THE Site SHALL set headings, labels, numbers, buttons, and toasts in Pixelify Sans (weights 500 and 700, fallback `'Courier New', monospace`) and panel body text in Lexend (weights 400 and 600, fallback `system-ui, sans-serif`).
10. THE Site SHALL self-host Pixelify Sans and Lexend through Fontsource packages, so that no font request goes to a third-party origin.
11. THE Site SHALL write all HUD and panel labels in sentence case and SHALL apply no `text-transform: uppercase` to any element.
12. THE Site SHALL use no pure black (`#000000`) or pure white (`#ffffff`) as the background color of the page, any HUD surface, or the Info_Panel (the `--chip` light value on small chips is allowed).
13. THE Site SHALL animate HUD and panel motion only with ease-out curves, spring-like cubic-béziers, or `steps()`, and SHALL use no `linear` timing function on any HUD or panel transition or animation.

### Requirement 23: Time of day

**User Story:** As a visitor, I want the world's light to follow my local time, so that the islands feel like a real place.

#### Acceptance Criteria

1. THE Sky_Model SHALL export the keyframes below as `SKY_KEYFRAMES`, each as (hour, multiply RGB, warm, vignette): 0: (118,132,204), 0, 0.42 · 4.5: (126,136,206), 0, 0.38 · 6: (255,226,226), 0.16, 0.06 · 7.5: (255,244,236), 0.08, 0 · 9: (255,255,255), 0, 0 · 15.5: (255,255,255), 0, 0 · 17: (255,232,222), 0.12, 0.06 · 18.3: (238,196,206), 0.22, 0.14 · 19.5: (214,170,206), 0.16, 0.24 · 20.5: (150,148,210), 0.06, 0.34 · 24: (118,132,204), 0, 0.42.
2. THE Sky_Model SHALL export `skyAt(hour)` that wraps `hour` into [0, `HOUR_MAX`) and returns `{ multiply, warm, vignette }` by linear interpolation between the two keyframes around that hour, returning exactly a keyframe's values at that keyframe's hour.
3. THE Renderer SHALL multiply every pixel of the world container by the current `multiply` color.
4. WHILE `warm` is greater than 0, THE Renderer SHALL draw over the world container a soft-light layer of `SKY_WARM_RGB` at alpha `warm × SKY_WARM_ALPHA_SCALE`.
5. WHILE `warm` is greater than 0, THE Renderer SHALL draw over the world container a screen-blended radial sun glow with radius `SKY_SUN_RADIUS`, going from `SKY_SUN_RGB` at alpha `warm × SKY_SUN_ALPHA_SCALE` at the center to transparent at the radius. The glow center SHALL be `SKY_SUN_CENTER` of the viewport while `sunSide` is 1, and SHALL have x equal to `1 − SKY_SUN_CENTER.x` (0.15) with the same y while `sunSide` is −1. Because `warm` is 0 at `SKY_SUN_SWITCH_HOUR`, the switch between the two centers is never visible.
6. WHILE `vignette` is greater than 0, THE Renderer SHALL draw over the world container a radial gradient that is transparent out to `SKY_VIGNETTE_INNER` and reaches `SKY_VIGNETTE_RGB` at alpha `vignette` at `SKY_VIGNETTE_OUTER`.
7. THE Renderer SHALL apply the layers of criteria 3–6 in that order and to the world container only, leaving every DOM element untinted.
8. WHILE the page is open, THE Renderer SHALL call `skyAt` at most once per `SKY_UPDATE_S` and, while Reduced_Motion is inactive, SHALL blend linearly from the previous result to the new result over `SKY_UPDATE_S`. The Renderer SHALL sample `sunSide` together with `skyAt` (at most once per `SKY_UPDATE_S`) and SHALL blend the shadow side linearly from the previous to the new value over `SKY_UPDATE_S`, so that at noon the shadow slides under the plane instead of jumping; while Reduced_Motion is active, the shadow side SHALL change in a single step.
9. WHEN the world first renders, THE Renderer SHALL apply `skyAt` for the current hour immediately, with no blend.
10. THE Site SHALL compute the hour as the visitor's local time in fractional hours; IF the URL has a `?hour=<number>` query parameter whose value is a finite number in [0, `HOUR_MAX`), THEN THE Site SHALL use that fixed value as the hour instead, and IF the value is missing, not finite, or outside that range, THEN THE Site SHALL ignore the parameter.
11. THE Sky_Model SHALL export `greetingAt(hour)` returning "Up late?" for hours below 5, "Good morning!" for [5, 12), "Good afternoon!" for [12, 18), and "Good evening!" for hours at or above 18.
12. THE Sky_Model SHALL export `timeLabel(hour)` returning "{name} · {h}:{mm} {am|pm}" in 12-hour time (hour 0 shows as 12 am, hour 12 as 12 pm, minutes floored), where {name} is "Night" below 5 or at or above 21, "Sunrise" for [5, 7.5), "Daytime" for [7.5, 16), "Golden hour" for [16, 19.5), and "Dusk" for [19.5, 21).
13. THE Sky_Model SHALL export `sunSide(hour)` that wraps `hour` into [0, `HOUR_MAX`) and returns 1 (east) below `SKY_SUN_SWITCH_HOUR` and −1 (west) otherwise.

### Requirement 24: HUD instruments

**User Story:** As a visitor, I want simple cockpit instruments, so that I can feel my speed, height, and heading at a glance.

#### Acceptance Criteria

1. THE Gauges SHALL be a Pixel_Frame `GAUGE_W_PX` wide with padding 10/12/12 px and two rows, "Airspeed" and "Altitude", each with a label in Pixelify Sans 13 px `--card-muted`, a value in Pixelify Sans 700 at 24 px, and a unit ("kt" or "ft") at 13 px `--card-muted`.
2. THE Gauges SHALL show airspeed as `round(speed × KNOTS_PER_PX_S)` knots and a bar of `GAUGE_SEGMENTS` segments, 7 px tall with 2 px gaps, with the first `round(speed / CRUISE_SPEED × GAUGE_SEGMENTS)` segments lit; lit segments numbered `GAUGE_HIGH_SEGMENT` and above SHALL be `--clay`, other lit segments `--grass`, and unlit segments `--seg-off`.
3. THE Gauges SHALL show altitude as `max(0, round(alt × FEET_PER_ALT + j))` feet, where `j = ALT_JITTER_FT × sin(t × BOB_FREQ)` while the state is `flying` and 0 otherwise, and a bar of `GAUGE_SEGMENTS` segments with the first `round(alt × GAUGE_SEGMENTS)` lit in `--shoal` and the rest `--seg-off`.
4. WHILE the Mobile_Layout is active, THE Gauges SHALL be hidden (Decision 23).
5. THE Compass SHALL be a Pixel_Frame at the top center, `min(COMPASS_MAX_W_PX px, COMPASS_W_VW vw)` wide and `COMPASS_H_PX` px tall, whose inner window is masked to fade out over the outer `COMPASS_FADE_FRACTION` on each side.
6. THE Compass SHALL draw a tape with a tick every `COMPASS_TICK_DEG` degrees spaced `COMPASS_TICK_PX` px apart, labels only at multiples of `COMPASS_LABEL_DEG` degrees, and the labels N, E, S, and W at 0°, 90°, 180°, and 270° in bold `--card-ink` at 15 px (other labels show the degree number).
7. THE Compass SHALL scroll the tape so the plane heading (degrees clockwise from north, where north is screen up) sits under a 12 × 8 px `--clay` triangle needle at the top center, easing to each new heading over `COMPASS_EASE_MS` with an ease-out curve the short way round (through 0° rather than back across the whole tape), and moving instantly under Reduced_Motion.
8. _Removed: the Compass has no heading readout (Decision 23)._
9. WHILE the state is `landed`, THE Compass SHALL fade to opacity 0, and WHILE the state is any other, it SHALL be at opacity 1.
10. WHILE the Mobile_Layout is active and the state is `approaching`, THE Approach_Toast SHALL show under the Compass the island name and the text "release to land", in Pixelify Sans inside a Pixel_Frame; WHILE the Desktop_Layout is active, THE HUD SHALL not render the Approach_Toast.

### Requirement 25: Village island art

**User Story:** As a visitor, I want every island to feel like a small living village, so that the world rewards a closer look.

#### Acceptance Criteria

1. THE Site SHALL ship every island in the Village style, whose Island_Sheet frames show tree sway, shoreline lapping, water glints, up to 20 cottages with chimney smoke, up to 9 gardens, a turning windmill, 4 villagers, a campfire with flicker and glow, 3 waving flags, 5 butterflies, leaping fish, about 70 wildflowers, and a dock with a bobbing rowboat.
2. THE Island_Sheet of every island SHALL contain exactly `ISLAND_FRAMES` frames played as a loop at `ISLAND_FPS`.
3. THE Island_Renderer SHALL draw each animated island as a PixiJS `AnimatedSprite` whose frame index is `floor(t × ISLAND_FPS) mod ISLAND_FRAMES`, where `t` is the World_Clock in seconds, so that every torus copy of an island shows the same frame.
4. WHILE an island's sheet is resident, THE Island_Renderer SHALL animate only the copies whose bounding box intersects the viewport grown by `VIEW_MARGIN` world px, and SHALL show frame 0 on every other copy.
5. WHILE Reduced_Motion is active, THE Island_Renderer SHALL show frame 0 on every island.
6. THE Island_Sheet frame 0 of every island SHALL be pixel-identical to that island's Static_Frame, so that swapping between them shows no change.
7. THE Site SHALL keep all island rendering code in `src/lib/render/islands.ts`.

### Requirement 26: Asset pipeline and texture memory

**User Story:** As a mobile visitor, I want animated islands that don't exhaust my phone's memory, so that the site stays smooth and doesn't crash.

#### Acceptance Criteria

1. THE Site SHALL store each island's assets in `static/islands/<id>/`: the Static_Frame PNG, the Island_Sheet PNG, and the sheet's PixiJS spritesheet JSON next to it.
2. THE Site SHALL ship no texture with a side longer than `MAX_TEXTURE_PX`.
3. THE Asset_Script SHALL pack each island's `ISLAND_FRAMES` frames into the grid of columns × rows (columns × rows = `ISLAND_FRAMES`) whose longer sheet side is smallest while both sides are at most `MAX_TEXTURE_PX`, giving 4 × 4 (2304 × 2304) for the 576 px islands, 2 columns × 8 rows (2240 × 3200) for Projects, and 2 columns × 8 rows (1856 × 3200) for Skills.
4. THE Asset_Script SHALL write a PixiJS spritesheet JSON next to each Island_Sheet listing `ISLAND_FRAMES` frames in play order, each frame equal to the island's World_Data `w` × `h`.
5. THE Asset_Script SHALL repack the existing Experience sheet (`static/islands/xp-village-sheet.png`, 16 frames of 576 × 576 in one 9216 px row) into `static/islands/xp/` per criteria 3 and 4.
6. THE Renderer SHALL keep every island's Static_Frame texture resident for the whole page session.
7. WHEN the plane has moved at least once this page session (Requirement 9 criterion 5) AND an island's sprite bounding box (any torus copy) intersects the camera-centered rectangle whose half-extent is `SHEET_LOAD_RANGE` × the viewport size in world px, THE Renderer SHALL request that island's Island_Sheet unless it is already resident or loading.
8. WHEN a sheet load would make more than `MAX_RESIDENT_SHEETS` sheets resident, THE Renderer SHALL destroy the resident sheet whose island was least recently inside the load rectangle, so that at most `MAX_RESIDENT_SHEETS` sheets are resident at any time.
9. WHILE an island's Island_Sheet is not resident, THE Island_Renderer SHALL show that island's Static_Frame.
10. IF an Island_Sheet fails to load, THEN THE Island_Renderer SHALL keep showing that island's Static_Frame for the rest of the session, with no fallback page and no uncaught error.
11. THE Residency module SHALL be a pure function that takes the camera position, viewport size in world px, island bounds from World_Data, and the current resident set with last-in-range times, and returns the sheets to load and to evict, with no PixiJS, DOM, or Svelte dependency.
12. THE Site SHALL keep the generator at `utils/generate_island_variants.py`, an offline Python script using numpy, scipy, and pillow listed in `utils/requirements.txt`, documented in `utils/README.md`, and taking the input path, output path, island id, dock position, lighthouse position, walking-path row, whether to draw a lighthouse, and whether the lighthouse has a beam as command-line arguments.
13. THE Site SHALL commit generated Static_Frames, Island_Sheets, and JSON files for Projects, Skills, GitHub, and LinkedIn, and THE build SHALL run no Python.
