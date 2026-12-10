// Harbor Days palette as numbers for PixiJS. Mirrors the tokens in src/app.css (Req 22.4).
// World colors come only from here and the constants table (Req 22.5).

export const PALETTE = {
  deep: 0x4d80ad,
  shoal: 0x94c7e0,
  foam: 0xdff6f5,
  grass: 0xb6d53c,
  sand: 0xfee480,
  clay: 0xcb815e,
  coral: 0xf28c60,
  ink: 0x434a5f,
} as const;

export const OCEAN_DEEP = PALETTE.deep;

export const SHADOW_TINT = 0x000000;
export const PROP_COLORS = [0xffffff, PALETTE.ink] as const;
// Two flat cloud shades: a white top and a cool grey underside. The world's time-of-day
// tint multiplies them, so clouds turn warm at golden hour and lavender at dusk.
export const CLOUD_COLOR = 0xf6f6f6;
export const CLOUD_SHADE_COLOR = 0xe4ecf2;
export const CLOUD_SHADOW_COLOR = 0x0d2a44;
export const SPARKLE_COLOR = PALETTE.foam;
export const BOAT_HULL_COLOR = PALETTE.clay;
export const BOAT_WAKE_COLOR = PALETTE.foam;
export const BOAT_TRIM_COLOR = PALETTE.ink; // masts and yards
export const BOAT_CABIN_COLOR = PALETTE.foam;
export const BIRD_COLOR = 0x3b4560;
export const BOAT_SAIL_COLORS = [0xffffff, 0xe87a5d, 0xffd25c] as const;
export const APPROACH_HIGHLIGHT = { width: 1, color: PALETTE.shoal } as const; // Landing_Ellipse stroke
export const DEBUG_COLORS = {
  bounds: PALETTE.foam,
  approach: PALETTE.sand,
  landing: PALETTE.coral,
} as const;
