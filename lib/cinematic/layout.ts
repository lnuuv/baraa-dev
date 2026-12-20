/**
 * World layout in metres. Y is up, the studio floor is y = 0, the city lies toward −Z.
 * Pure data (no three.js), so server components can read it too. See docs/CINEMATIC.md §3.
 */

/** The studio the visitor discovers they are standing in. */
export const ROOM = { x0: -4.5, x1: 4.5, y1: 3.6, z0: -4, z1: 3.5 } as const;

/** The big window in the studio's city wall. */
export const WINDOW = { x0: -3.3, x1: 3.3, y0: 0.4, y1: 3.15, glassZ: -4.2, depth: 0.4 } as const;

/** The long concrete corridor, running along +X out of the studio's right-hand side. */
export const CORRIDOR = { x0: 4.5, x1: 60, y1: 4.5, z0: -3, z1: 3, wall: 0.4 } as const;

/** Display openings in the corridor's right-hand wall, one per project world. */
export const OPENINGS = [
  { id: "marj-al-hamam", x: 18 },
  { id: "am-agency", x: 32 },
  { id: "new-business", x: 46 },
] as const;
export const OPENING = { w: 5.4, h: 3.7 } as const;

/** Each project world is a courtyard behind its opening, open to the night sky. */
export const COURT = { z0: CORRIDOR.z1 + CORRIDOR.wall, z1: 27, half: 6.8, wallH: 9 } as const;

/** The developer, standing at the far end, facing back down the corridor. */
export const FIGURE = { x: 56.5, z: 0, height: 1.78 } as const;

/** The end wall: two sliding panels carrying the name. */
export const END = { x: CORRIDOR.x1, t: 0.3 } as const;

/** The brighter hall the corridor opens into. */
export const HALL = { x0: CORRIDOR.x1 + 0.3, x1: 86, z0: -10, z1: 10, y1: 12 } as const;

/** Piers between the glass bays of the corridor's city-side wall. */
export const PIER_SPACING = 6;

/** Light zones: a light only reaches surfaces whose material shares a bit with it, so nothing leaks through walls. */
export const ZONE = {
  room: 1,
  corridor: 2,
  dairy: 4,
  agency: 8,
  site: 16,
  hall: 32,
  figure: 64,
} as const;
