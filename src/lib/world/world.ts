// World_Data: the single source of truth for world size, spawn, and islands (Req 1).

import { SHOAL_RING_PX } from "./constants";

export type Vec = { x: number; y: number };

export type Island = {
  id: string; // assets live in static/islands/<id>/
  name: string;
  x: number; // center, world px
  y: number;
  w: number; // sprite size including the Shoal_Ring = frame0.png size, world px
  h: number;
  secret?: boolean; // missing means false (Req 1.6)
} & ({ route: `/${string}`; link?: never } | { link: `https://${string}`; route?: never });

export const WORLD = { w: 2800, h: 1800 } as const;
export const SPAWN = { x: 1400, y: 900 } as const;

export const islands = [
  { id: "xp", name: "Experience", x: 2200, y: 600, w: 576, h: 576, route: "/experience" },
  { id: "skills", name: "Skills", x: 1400, y: 1700, w: 928, h: 400, route: "/skills" },
  { id: "projects", name: "Projects", x: 600, y: 500, w: 1120, h: 400, route: "/projects" },
  {
    id: "github",
    name: "GitHub",
    x: 2400,
    y: 1400,
    w: 576,
    h: 576,
    link: "https://github.com/carlosfsan82",
  },
  {
    id: "linkedin",
    name: "LinkedIn",
    x: 500,
    y: 1450,
    w: 576,
    h: 576,
    link: "https://www.linkedin.com/in/carlos-santiago-alvarez-a182ab223/",
  },
] as const satisfies readonly Island[];

export type ContentIslandId = Extract<(typeof islands)[number], { route: string }>["id"];

export const islandById = (id: string): Island | undefined => islands.find((i) => i.id === id);

// Land_Half_Size: half the sprite size minus the Shoal_Ring on each side.
export const landHalf = (i: Island): Vec => ({
  x: (i.w - 2 * SHOAL_RING_PX) / 2,
  y: (i.h - 2 * SHOAL_RING_PX) / 2,
});

export const assetUrl = (i: Island, file: "frame0.png" | "sheet.json"): string =>
  `/islands/${i.id}/${file}`;
