---
inclusion: always
---

# Product

A personal portfolio website disguised as a cozy 2D pixel-art flying game. Visitors pilot a small plane over a wrapping (torus) ocean and land on islands that represent portfolio sections: Projects, Skills, Experience, GitHub, LinkedIn.

## Principles (apply to every decision)

1. **Cozy over clever.** Soft easing, the Harbor Days palette sampled from the island art (see `visual-design.md`), gentle ambient motion. No fail states, no timers, no pressure.
2. **Content is never trapped in the game.** Every piece of content exists as prerendered, accessible HTML. `/boring` and the minimap's island buttons reach everything without flying.
3. **Same experience on desktop and mobile.** Keyboard (WASD/arrows) on desktop and a floating touch joystick on touch devices drive the same flight model; the two never mix.
4. **The world is data.** `src/lib/world/world.ts` is the single source of truth for world size, island positions, and routes. Renderer, minimap, landing detection, and pages all read from it.
5. **Tunable by default.** Speeds, margins, timings, and colors are named constants, never magic numbers.
6. **Light follows the clock.** The world's lighting follows the visitor's local time. The HUD follows the light or dark color scheme. Neither affects the other.

## Tone of copy

Warm, brief, a little playful. Use aviation/island metaphors lightly ("Landed on Projects", "Take off"), never at the cost of clarity.
