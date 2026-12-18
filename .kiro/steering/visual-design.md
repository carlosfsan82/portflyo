---
inclusion: always
---

# Visual design

The direction is "Harbor Days": a pixel-art HUD in chunky stepped frames, using a palette sampled from the island art. The values below are requirements, not suggestions. Define them once, as CSS custom properties in `src/app.css`, and mirror them as numbers in `src/lib/theme.ts` for PixiJS.

## Palette

| Token | Value | Use |
|---|---|---|
| `--deep` | `#4d80ad` | Ocean, minimap water |
| `--shoal` | `#94c7e0` | Altitude bar, shallow water |
| `--foam` | `#dff6f5` | Foam, button faces |
| `--grass` | `#b6d53c` | Panel header bar, airspeed bar |
| `--sand` | `#fee480` | Primary buttons, active state, minimap current island |
| `--clay` | `#cb815e` | Compass needle, high-speed segments |
| `--coral` | `#f28c60` | Plane, minimap plane |
| `--ink` | `#434a5f` | Frame edges, outlines, text shadows |

These tokens change with the color scheme (HUD only; the world never changes with it):

| Token | Light | Dark |
|---|---|---|
| `--card` | `#dff6f5` | `#2c3448` |
| `--card-ink` | `#2f3547` | `#eef4f3` |
| `--card-muted` | `#5b6478` | `#b3bdcc` |
| `--chip` | `#ffffff` | `#39425a` |
| `--seg-off` | `#c4dde3` | `#46506a` |

Define each token once on `:root` as `light-dark(<light>, <dark>)`, with `color-scheme: light dark` on `:root`. `:root[data-theme="light"]` and `:root[data-theme="dark"]` force the scheme by setting only `color-scheme`. No pure black or pure white in large areas.

## Typography

- **Pixelify Sans** (500, 700): headings, labels, numbers, buttons, toasts. Fallback: `'Courier New', monospace`.
- **Lexend** (400, 600): body text in panels. Fallback: `system-ui, sans-serif`.
- Self-host both with Fontsource. Sentence case everywhere; no all-caps labels.

## The pixel frame

Every HUD surface uses the same frame, and nothing has a border radius:

```css
.px {
  background: var(--card); color: var(--card-ink);
  box-shadow:
    0 -4px 0 0 var(--ink), 0 4px 0 0 var(--ink), -4px 0 0 0 var(--ink), 4px 0 0 0 var(--ink),
    0 8px 0 0 rgba(30,50,80,.28), 4px 8px 0 0 rgba(30,50,80,.28);
}
```

Make it a `PixelFrame.svelte` wrapper or a utility class. Buttons inside frames use a 3 to 4 px solid `--ink` bottom shadow instead of borders.

## Components

All measurements are CSS px at desktop sizes; mobile rules apply at 740 px wide and below. Offsets from screen edges are 24 px on desktop and 14 px on mobile, plus safe-area insets.

**Info panel**
- Bottom-center. Width is the smaller of 860 and the viewport width minus 40. Maximum height 62vh. Sits 28 px from the bottom.
- Opens with `transform: translateY(calc(100% + 60px))` changing to `none` over `.4s cubic-bezier(.3,1.25,.5,1)`.
- Header bar on `--grass` with `--ink` text: the title in Pixelify Sans 700 at 28 px, and a Take off button on `--foam` with a 3 px ink bottom shadow.
- Body in Lexend at 15 px with 1.6 line height. Sections are separated by 2 px dashed lines in ink at 30%.
- Tags are chips on `--chip` with a 2 px ink bottom shadow at 45%.
- The call-to-action button uses `--sand` with a 4 px ink bottom shadow and Pixelify Sans at 18 px.
- Mobile: width is the viewport minus 24, docked to the bottom, maximum height 70vh.

**Gauges**
- Top-left, 176 px wide, padding 10/12/12. Two rows: Airspeed and Altitude.
- Label: Pixelify Sans 13 px in `--card-muted`. Value: Pixelify Sans 700 at 24 px, with the unit at 13 px muted.
- Bar: 10 segments, 7 px tall with 2 px gaps.
  - Unlit segments are `--seg-off`.
  - Airspeed segments light `--grass`, except segments 7 to 10, which light `--clay`.
  - Altitude segments light `--shoal`.
- Mobile: hidden.

**Compass**
- Top-center. Width is the smaller of 360 px and 52vw; height 44 px.
- Inner window masked to fade out at both ends (the outer 16% on each side).
- Tape: a 15° tick every 28 px. Labels appear only at multiples of 45°. N, E, S and W are bold, in `--card-ink`, at 15 px.
- Needle: a 12 × 8 px `--clay` triangle at the top center.
- Fades to 0 while landed.
- Mobile: top-center at 62vw wide, 38 px tall.

**Welcome banner**
- A pixel-frame speech bubble just above the plane, with a stepped 20 px tail (five 4 px steps, 40 px wide) pointing down at it. It keeps the frame's ink edges but has no drop shadow. Maximum width is the smaller of 360 px and the viewport minus 28.
- First line: the greeting by hour and the first name, "Good morning! Captain Carlos here.", in Pixelify Sans 700 at 22 px.
- Then the controls line: W A S D keycaps on `--chip` with "or arrows to fly" on desktop, "Drag to fly" on touch.
- Last line: "In a hurry? Boring view" at 14 px in `--card-muted`, linking to `/boring`.
- Pops in from the tail, then fades out and rises 16 px after the first move. There is no separate corner hint.

**Minimap**
- Bottom-left, 190 × 122 px inside a 206 px frame, covering the whole world.
- Shows islands like a radr, very minimal design, follows the pixel frame rules.
- Plane is a `--coral` triangle at the center, with a 2 px `--ink` outline.
- Water is `--deep`, land is `--grass`, and the plane's current island is `--sand`.
- Islands are drawn at half their land size.
- Footer row: only a "Boring view" text button linking to `/boring`, centered under the map.
- Mobile: 128 × 82 px.

**Joystick (touch)**
- 112 px base: `rgba(223,246,245,.25)` with a 4 px ink ring.
- 44 px `--sand` knob with an ink ring and a 4 px drop.
- The touch zone is the whole bottom third of the viewport except the minimap and the open panel.

**Focus**
- One ring for every interactive element, drawn by a single `:focus-visible` rule from three tokens in `src/app.css`: `--focus-ring-color` (`--ink` in light, `--foam` in dark), `--focus-ring-width` (`3px`), `--focus-ring-offset` (`2px`). No component writes its own focus style.
- The ring must reach 3:1 against what it sits on. A surface where the default fails sets only the tokens for its subtree: the panel header sets `--ink` (on `--grass`); the minimap sets `--foam` (on `--deep`) and a negative offset so the map's clip doesn't cut the ring.

## World rendering

- 2× integer zoom always; nearest-neighbor scaling; never mix pixel densities.
- The plane is `static/plane.png`, the coral variant (`#f28c60` and `#ce6246` replacing the light and dark blues).
- Time-of-day lighting applies to the world container only, never to DOM.
- Clouds, birds and boats follow the ambient-life requirements in the spec. No contrails, wind streaks or extra particles.

## Motion

- Springs and ease-out curves only; never linear motion in the UI.
- Under `prefers-reduced-motion`:
  - panels fade over 0.2 s instead of sliding;
  - island animations stay on frame 0;
  - ambient drift stops.
