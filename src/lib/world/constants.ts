// Named constants from the "Tunable Constants" table in requirements.md.
// WORLD and SPAWN live in world.ts, colors in src/lib/theme.ts, SKY_* in sky.ts.

/**
 * Tunable constants (✓ in the table). A plain mutable object: modules read `T.*` at call
 * time, so the dev Tuning_Panel can edit values live (Req 19.1, 19.2). Values are start
 * points; flight feel is tuned in Milestone 4.
 */
export const T = {
  // Camera
  ZOOM_DEFAULT: 2,

  // Flight (world px, seconds). Top speed without the clamp is ACCEL / DRAG = 450 px/s.
  CRUISE_SPEED: 340,
  ACCEL: 900,
  DRAG: 2, // 1/s, applied as v *= exp(-DRAG * dt)
  APPROACH_DRAG: 1.5, // 1/s, added to DRAG inside an Approach_Ellipse
  LOOP_TARGET_S: [15, 20] as [number, number],
  HEADING_RATE: 7, // 1/s
  BANK_FACTOR: 0.05, // per rad/s of turn rate
  BANK_MAX: 0.28,
  ALT_LAND_RATE: 5, // 1/s
  ALT_FLY_RATE: 4, // 1/s
  BOB_FREQ: 2.2, // rad/s
  BOB_AMP: 1.5, // world px
  PLANE_SCALE_MIN: 0.82,

  // Shadow and propeller
  SHADOW_ALPHA: 0.28,
  SHADOW_BASE: 3, // world px
  SHADOW_ALT: 11, // world px
  SHADOW_SCALE: 0.9,
  PROP_OFFSET_PX: 10, // world px ahead of the plane anchor
  PROP_SIZE: { w: 8, h: 1 }, // world px, across the nose
  PROP_HZ: 20,
  PROP_MIN_ALT: 0.3,

  // Landing
  APPROACH_MARGIN: 60, // world px
  LANDING_INSET: 10, // world px
  LANDING_MS: 500, // range 400–600
  TAKEOFF_MS: 250, // must stay < 300

  // Camera offset while the panel is open
  PANEL_VIEW_FRACTION: 0.62,
  PANEL_VIEW_MAX_PX: 420, // CSS px
  CAMERA_OFFSET_RATE: 5, // 1/s

  // Info_Panel layout (CSS px unless noted). Panel.svelte sets these as unitless inline
  // `--PANEL_*` properties; tuning.ts copies live edits onto the dialog (D23, Req 19.10).
  PANEL_MAX_W_PX: 860,
  PANEL_SIDE_GAP_PX: 40,
  PANEL_BOTTOM_PX: 28,
  PANEL_MAX_H_VH: 62, // svh
  PANEL_MOBILE_SIDE_GAP_PX: 24,
  PANEL_MOBILE_MAX_H_VH: 70, // svh
  PANEL_MOBILE_BOTTOM_PX: 4, // keeps the frame's ink edge on screen

  // Rendering and decor
  VIEW_MARGIN: 32, // world px around the viewport for 9-copy culling
  CLOUD_DRIFT_PX_S: [6, 14] as [number, number],
  CLOUD_PARALLAX: 1.2,
  CLOUD_ALPHA: 0.92,
  CLOUD_SHADOW_ALPHA: 0.13,
  CLOUD_SHADOW_OFFSET: { x: 100, y: 140 }, // world px
  BIRD_INTERVAL_S: [9, 17] as [number, number],
  BIRD_SPEED: 60, // world px/s
  BOAT_SPEED_PX_S: [12, 18] as [number, number],

  // Instruments
  KNOTS_PER_PX_S: 0.34,
  FEET_PER_ALT: 2000,
  ALT_JITTER_FT: 8,

  // Input and HUD
  JOYSTICK_DEAD_ZONE: 0.1,
  HINT_FADE_MS: 600, // Welcome_Banner fade time
};

// Simulation
export const SIM_HZ = 60;
export const MAX_STEPS_PER_FRAME = 5;

// Plane
export const SPAWN_HEADING = 0; // radians, north (screen up), clockwise

// Art and tiling
export const TILE = 16; // px art grid
export const SHOAL_RING_PX = 64; // world px of shallow water on every side of an island sprite

// Decor
export const CLOUD_COUNT = 12;
export const CLOUD_BLOCK_PX = 4; // world px
export const CLOUD_WIDTH_PX = [90, 200] as const; // world px
export const BIRD_FLOCK_SIZE = [3, 5] as const;
export const BIRD_SPAWN_DIST_PX = 520; // world px
export const BIRD_LIFETIME_S = 18;
export const BIRD_FLAP_HZ = 10;
export const BOAT_COUNT = 6;
export const BOAT_WAKE_LINES = 3;
export const BOAT_KINDS = 3; // boat art variants: dinghy, sloop, square-rigger
export const SPARKLE_COUNT = 260;
export const DECOR_SEED = 20240611;

// Gauges and compass (CSS px unless noted)
export const GAUGE_SEGMENTS = 10;
export const GAUGE_HIGH_SEGMENT = 8; // segments 7–10 light --clay
export const GAUGE_HZ = 15;
export const GAUGE_W_PX = 176;
export const COMPASS_TICK_DEG = 15;
export const COMPASS_TICK_PX = 28;
export const COMPASS_LABEL_DEG = 45;
export const COMPASS_FADE_FRACTION = 0.16; // per side
export const COMPASS_MAX_W_PX = 360;
export const COMPASS_W_VW = 52;
export const COMPASS_H_PX = 44;
export const COMPASS_MOBILE_W_VW = 62;
export const COMPASS_MOBILE_H_PX = 38;
export const COMPASS_EASE_MS = 100; // tape glide between readouts, ~1.5 gauge intervals

// Joystick and layout (CSS px unless noted)
export const JOYSTICK_BASE_PX = 112;
export const JOYSTICK_KNOB_PX = 44;
export const JOYSTICK_ZONE_FRACTION = 1 / 3; // bottom of the screen
export const LAYOUT_BREAKPOINT_PX = 740;
export const EDGE_OFFSET_PX = 24;
export const EDGE_OFFSET_MOBILE_PX = 14;
export const LANDSCAPE_PHONE_MAX_H = 500;
export const MIN_TOUCH_PX = 44;
export const LOADER_MAX_PX = 64;

// Minimap (CSS px)
export const MINIMAP_SIZE = { w: 190, h: 122 };
export const MINIMAP_FRAME_W = 206;
export const MINIMAP_MOBILE_SIZE = { w: 128, h: 82 };
export const MINIMAP_ISLAND_SCALE = 0.5; // island land size on the Minimap, before the map scale
export const MINIMAP_TARGET_PX = 24;
export const MINIMAP_HZ = 15;
export const MINIMAP_MIN_HZ = 5;

// Info_Panel motion (layout sizes are in T)
export const PANEL_SLIDE_MS = 400;
export const PANEL_SLIDE_EXTRA_PX = 60;
export const PANEL_SLIDE_EASE = "cubic-bezier(.3, 1.25, .5, 1)";
export const PANEL_FADE_MS = 200;

// Welcome_Banner
// CSS px from the plane (screen center) to the bubble's bottom edge:
// half the 64 px plane (32 art px at 2×) + the 20 px tail + an 8 px gap.
export const BANNER_ABOVE_PLANE_PX = 60;
export const BANNER_RISE_PX = 16; // CSS px

// Approach_Toast: the Desktop_Layout shows it too once this long has passed since the first
// move with no landing, until the first landing.
export const TOAST_DESKTOP_DELAY_MS = 60_000;

// Island animation and texture memory
export const ISLAND_FRAMES = 16;
export const ISLAND_FPS = 6;
export const MAX_TEXTURE_PX = 4096;
export const SHEET_LOAD_RANGE = 1; // viewports
export const MAX_RESIDENT_SHEETS = 2;
export const ISLAND_TEXTURE_BUDGET_MB = 64; // MB = 2^20 bytes

// Performance budgets
export const PERF_FPS_TARGET = 60;
export const PERF_SAMPLE_S = 30;
export const PERF_P5_FRACTION = 0.9;
export const PERF_INITIAL_JS_KB_GZ = 100;
export const PERF_TOTAL_TRANSFER_MB = 1.5;
export const PERF_LCP_S = 2.5; // on 4G

// Site
// PLACEHOLDER: replace with the real origin before launch. wrangler.jsonc ("name": "fly",
// workers_dev) deploys to https://fly.<account-subdomain>.workers.dev. Used for og:url and og:image.
export const SITE_URL = "https://fly.example.workers.dev";

// Content limits
export const MAX_HIGHLIGHTS = 10; // per experience entry
export const MAX_TECH_TAGS = 8; // per project
