Update this spec. The visual direction and island art are now decided, and the changes below override anything in the current requirements, design, or tasks that conflicts with them. Follow the steering files, including the new .kiro/steering/visual-design.md, which holds the exact tokens and measurements.

Work in this order and stop for my review after each step:

Revise requirements.md: change, add, or remove requirements, using EARS acceptance criteria and keeping existing IDs where the intent survives.
Revise design.md to match.
Revise tasks.md: mark already-completed tasks that are unaffected, flag completed tasks that now need rework, and add new tasks in a sensible order.

Before step 1, list every existing requirement you plan to change or delete, with one line on why.

1. Visual direction (new, replaces any earlier styling requirements)

The look is "Harbor Days": a pixel-art HUD in chunky stepped-edge frames, using a palette sampled from the island art. On top of that come the time-of-day lighting and birds from "Golden Hour", and the compass, gauges, clouds, and boats from "Flight Deck", all redrawn in the Harbor Days frame style. Tokens, typography, and component measurements are in visual-design.md; treat them as requirements.

Every HUD surface uses the pixel frame (stepped box-shadow, no border radius). No glassmorphism, no rounded pills, no dark translucent panels.
Fonts: Pixelify Sans for headings, labels, numbers, and buttons; Lexend for body text. Self-host both with Fontsource.
Light and dark color schemes both apply to the HUD only. The world's lighting comes from time of day, not from the color scheme. 2. Camera and landing (changes)
Remove the requirement to zoom out to 1× when landing on wide islands. The world stays at 2× integer zoom at all times.
Add: when the info panel opens, the camera eases its vertical offset so the landed island stays visible above the panel. The offset is -min(0.62 × viewportHeight, 420) / 2 CSS px, eased at a rate of 5/s. It returns to 0 on takeoff.
Add the forgiving landing rule: the plane lands when input is released and either
it is inside the landing ellipse, or
its speed is below 40 world px/s and it is inside an ellipse grown by 60% of the approach margin.
Add a takeoff cooldown: after taking off from an island, that island can't trigger a landing again until the plane has left its approach ellipse.
Island sprites now include a 64 px shoal ring on every side. Each island's land half-size is therefore (spriteWidth − 128) / 2 by (spriteHeight − 128) / 2, and all ellipses use those values. Current sprite sizes:
Island Sprite size (px)
Projects 1120 × 400
Skills 928 × 400
Experience 576 × 576
GitHub 576 × 576
LinkedIn 576 × 576 3. Plane (replaces earlier plane-animation details)

The plane matches the Harbor Days prototype exactly. It's the coral variant: the recolored ship_0004.png, with light blue mapped to
#f28c60 and dark blue to
#ce6246, keeping the outline.

Bob: vertical offset sin(t × 2.2) × 1.5 × alt world px.
Scale: 0.82 + 0.18 × alt.
Banking: horizontal squash 1 − min(0.28, |turnRate| × 0.05).
Shadow:
the same sprite tinted black at 28% alpha;
offset (3 + 11 × alt) world px on both axes;
scaled ×0.9 and banked the same way.
Propeller: a 1 × 8 px line just ahead of the nose, alternating
#ffffff and
#434a5f at 20 Hz, shown only while alt > 0.3.
Heading: smoothing factor min(1, dt × 7). Altitude eases to 0 at a rate of 5/s when landing and back to 1 at 4/s when flying.
No contrail. Remove any contrail requirement. 4. Time of day (replaces any earlier tint requirement)

The world's lighting follows the visitor's local time, applied as post-processing on the world container only (never on the HUD). Interpolate linearly between these keyframes:

Hour Multiply RGB Warm Vignette
0 118, 132, 204 0 0.42
4.5 126, 136, 206 0 0.38
6 255, 226, 226 0.16 0.06
7.5 255, 244, 236 0.08 0
9 255, 255, 255 0 0
15.5 255, 255, 255 0 0
17 255, 232, 222 0.12 0.06
18.3 238, 196, 206 0.22 0.14
19.5 214, 170, 206 0.16 0.24
20.5 150, 148, 210 0.06 0.34
24 118, 132, 204 0 0.42

Apply the layers in this order:

Multiply the whole world by the multiply color.
Warm wash: if warm > 0, a soft-light layer of rgba(255,170,90, warm × 0.35).
Sun glow: if warm > 0, a screen-blended radial glow centered at (0.85 × width, −0.1 × height), with radius 1.1 × the larger viewport side, fading from rgba(255,140,40, warm × 2.2) to transparent.
Vignette: if vignette > 0, a radial gradient from transparent at 30% of the smaller side to rgba(20,16,50, vignette) at 75% of the larger side.

Implement this as a PixiJS filter or a ColorMatrix plus overlay sprites, whichever is cheaper. Update it at most once per second, interpolating smoothly.

Greeting: the welcome banner's subtitle changes by hour.
Hour Greeting
before 5 "Up late?"
5 to 12 "Good morning."
12 to 18 "Good afternoon."
18 onward "Good evening."
Every greeting is followed by "Fly around to explore".
Time label: where shown, it reads one of these names plus the time in 12-hour format.
Hour Name
before 5, or 21 onward Night
5 to 7.5 Sunrise
7.5 to 16 Daytime
16 to 19.5 Golden hour
19.5 to 21 Dusk
Testing overrides: a ?hour=18.3 query parameter overrides the clock, and the dev Tweakpane panel gets an hour scrubber. There is no time slider in production. 5. Ambient life (replaces the earlier cozy-layer list where they overlap)

Seed all placement so every visit looks identical.

Clouds: 12, built from 4 px blocks, 90 to 200 world px wide.
Drift 6 to 14 px/s and draw in a layer with 1.2× parallax, at 92% alpha.
Shadows: the same shape in
#0d2a44 at 13% alpha, offset (+50, +70).
Birds: every 9 to 17 s, a flock of 3 to 5 enters from a random direction about 520 px from the camera.
Each bird moves at 60 px/s and lives for 18 s.
2-frame wing flap at about 10 Hz, color
#3b4560, drawn in the cloud layer.
Boats: 4 small sailboats with a white sail or a colored sail (
#e87a5d,
#ffd25c) and a 3-line wake, moving 12 to 18 px/s along lanes that never cross an island.
Derive the lanes from world.ts rather than hard-coding them; the prototype used horizontal y = 280 and vertical x = 200.
Water: 260 seeded foam sparkles, each with its own phase, kept out of island ellipses.
Remove wind streaks, contrails, the whale, lanterns, and the logbook if any earlier spec version included them. 6. HUD instruments (new)

Exact layout and sizes are in visual-design.md.

Gauges frame (top-left). It has two gauges.
Airspeed: knots = speed × 0.32, shown as a number plus a 10-segment bar. Segments 7 to 10 turn clay when lit. A Boost chip lights while speed exceeds the cruise cap (that is, while boosting).
Altitude: feet = alt × 1200, plus ±8 ft of jitter in sync with the bob while flying, shown as a number plus a 10-segment shoal bar.
Update the numbers at most at 15 Hz. Toggle a segment's class only when its lit state changes.
Compass tape (top-center).
Ticks every 15°, 28 px apart; numeric labels at multiples of 45°; bold cardinal letters.
A clay needle at the center, with a heading readout like 090° below the frame.
It scrolls with the plane's heading, where 0° is north (up), and fades out while landed.
Approach toast: sits under the compass and reads "<Island name> release to land".
Instruments are aria-hidden; the live region still announces approaching and landing. 7. Layout (replaces earlier HUD layout)
Desktop:
Position Element
Top-left Gauges
Top-center Compass, with the heading readout below it
Top-right Island buttons (Projects, Skills, Experience), shown at 900 px wide and up
Bottom-left WASD keycap hint, which fades after the first move
Bottom-right Framed minimap with "Tap to fly there" and a "Classic view" link
Bottom-center Info panel, sliding up
About 26% from the top Welcome banner, until the first move
Up to 700 px wide:
Gauges shrink to numbers only in one row, with no bars and no boost chip.
The compass moves just under the gauges at 62vw wide, and the heading readout is hidden.
The minimap shrinks to 128 × 82 px.
The panel becomes a bottom sheet up to 70vh tall.
Honor safe-area insets everywhere. 8. Island art: "Village" style (new)

Every island uses the Village style: the original island with life added.

Tree sway, shoreline lapping, and water glints.
Up to 20 cottages converted from clay tiles, with chimney smoke, and up to 9 vegetable gardens.
A turning windmill, 4 villagers walking the island's path, a campfire with flicker and glow, 3 waving flags, 5 butterflies, fish leaping from channels, about 70 wildflowers, and a dock with a bobbing rowboat.
Every loop is 16 frames at 8 fps.

The Experience island is done: static/islands/xp-3-village-sheet.png holds 16 frames of 576 × 576 in one horizontal row. The other four islands still need to be generated (see section 9).

Requirements:

Islands are PixiJS AnimatedSprites driven by the shared world clock, so every copy of an island in the torus 3×3 rendering shows the same frame.
Only islands that intersect the viewport (plus a margin) animate; the rest show frame 0.
prefers-reduced-motion: every island stays on frame 0. 9. Asset pipeline and texture memory (new, important)
Texture size limit. The delivered sheet is 9216 px wide, which is over the 4096 px maximum texture size of many mobile GPUs. The asset script must repack every island animation into a grid of at most 4096 px per side:
4 × 4 for 576 px islands (2304 × 2304);
2 columns × 8 rows for Projects (2240 × 3200) and Skills (1856 × 3200).
It writes a PixiJS spritesheet JSON next to each sheet.
Memory budget. Uncompressed, all five animated sheets would take about 115 MB of GPU memory, which is too much for phones.
Keep a static frame-0 texture for every island resident at all times.
Load an island's animated sheet only when it comes within one viewport of the camera.
Keep at most 2 animated sheets resident and destroy the least recently used.
Target island-art texture memory: 64 MB or less on mobile.
Add a performance test that flies the full loop and records peak texture memory.
Generator. utils/generate_island_variants.py is the offline Python tool that produced the Experience island. It needs numpy, scipy, and pillow; add a requirements.txt and a README.
Parameterize its hard-coded input and output paths and its island id as command-line arguments.
Make the dock position, lighthouse position, and walking-path row configurable per island.
Run it for Projects, Skills, GitHub, and LinkedIn. It works best on round islands, so the two wide word islands will need their dock and path settings tuned by hand.
Commit the generated sheets. The build does not run Python.
Long-term follow-up: split each island into a static base plus small animated overlay sprites placed from data (smoke, windmill, villagers, boat, flags), so memory is a few MB per island. Add this as a deferred task with a written design, not as part of the first release. 10. Accessibility additions
Time-of-day lighting never applies to DOM text. HUD contrast stays WCAG AA in both color schemes at every hour.
With reduced motion:
ambient birds, boats, and cloud drift stop and remain visible, with no movement;
time-of-day lighting still applies, but statically.
Gauges and compass are decorative (aria-hidden). The plane's state changes are announced through the existing live region. 11. Steering updates

Propose edits to product.md and structure.md so they reflect the decisions above. In structure.md, add:

utils/ and static/islands/<id>/ (the sheet, its JSON, and the static frame);
src/lib/world/sky.ts, holding the time-of-day keyframes and a pure skyAt(hour) function with unit tests;
HUD components Gauges.svelte, Compass.svelte, ApproachToast.svelte, WelcomeBanner.svelte, Minimap.svelte, and Panel.svelte;
src/lib/world/renderer/ambient.ts, covering clouds, birds, boats, and sparkles;
src/lib/world/renderer/islands.ts, covering animated sprites and sheet residency. 12. Task ordering guidance

Fit new work in after the flight model and landing tasks, in roughly this order:

Asset repacking and spritesheet JSON.
Static island frames rendered with the new ellipse sizes.
The landing changes from section 2.
Visual-design tokens and the pixel-frame component.
The HUD layout and the new instruments.
Time of day.
Ambient life.
Animated islands with viewport gating and sheet residency.
Generating the four remaining Village islands.
The memory and performance test.
Accessibility pass.

Each task must leave the site deployable.
