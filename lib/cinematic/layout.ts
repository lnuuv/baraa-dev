/**
 * World layout in metres. Y is up, the studio floor is y = 0, the city lies toward −Z.
 * Pure data (no three.js), so server components can read it too. See docs/CINEMATIC.md §3.
 *
 *            −z   Amman            [ 1 ]        [ 2 ]        [ 3 ]
 *        ┌─ window ─┐             window       window       window        ┌──────────┐
 *        │  studio  ├──────────────────── corridor ─────────────────── ☺ ┃   room   │
 *        └── door ──┘                                                     └── door ──┘
 *            +z  ▲                                                              │
 *                └───────────── one and the same doorway ───────────────────────┘
 */

/** The studio the visitor discovers they are standing in. */
export const ROOM = { x0: -4.5, x1: 4.5, y1: 3.6, z0: -4, z1: 3.5 } as const;

/** The big window in the studio's city wall. */
export const WINDOW = { x0: -3.3, x1: 3.3, y0: 0.4, y1: 3.15, glassZ: -4.2, depth: 0.4 } as const;

/** The door in the studio's back wall: the way home at the end of the loop. */
export const BACK_DOOR = { x0: -0.75, x1: 0.75, h: 2.5 } as const;

/** The long concrete corridor, running along +X out of the studio's right-hand side. */
export const CORRIDOR = { x0: 4.5, x1: 96, y1: 4.5, z0: -3, z1: 3, wall: 0.4 } as const;

/** The three windows in the corridor's city-side (left-hand) wall, one per project. */
export const OPENINGS = [
  { id: "marj-al-hamam", x: 26 },
  { id: "am-agency", x: 50 },
  { id: "new-business", x: 74 },
] as const;
export const OPENING = { w: 6, y0: 0.35, h: 3.75 } as const;

/**
 * Stone arches divide the corridor into bays: `xs` is the middle of each, `half` and `h` the opening
 * they leave, `r` the radius of its upper corners. One stands close at each side of every window.
 */
export const ARCHES = { xs: [5.9, 11.3, 16.65, 22.35, 29.65, 34.55, 40.4, 46.35, 53.65, 58.55, 64.4, 70.35, 77.65, 84.3, 94.7], depth: 0.6, half: 2.7, h: 4.1, r: 1.1 } as const;
/** The arches that call before each window, in the order the light runs along them. */
export const CALLING = [[16.65, 22.35, 29.65], [40.4, 46.35, 53.65], [64.4, 70.35, 77.65]] as const;

/**
 * The street outside each window. Streets are authored in local coordinates that face the
 * corridor (+z runs away from it) and turned half a circle around the window's centre:
 * world = (2·x − lx, ly, −lz). `front` is where the featured building stands: just across the road.
 */
export const STREET = { z0: CORRIDOR.z1 + CORRIDOR.wall, z1: 54, half: 30, front: 18.5 } as const;

/** The developer, standing at the far end, facing back down the corridor. */
export const FIGURE = { x: 91.5, z: 0, height: 1.8 } as const;

/** The wall that ends the corridor, with his name on it (scripts/film/wall.py cuts and drops it). */
export const WALL = { x: CORRIDOR.x1 + 0.02, t: 0.24, w: 6, h: CORRIDOR.y1 } as const;

/** The final room: one tall space. The writing travels up its far wall. */
export const HALL = { x0: CORRIDOR.x1 + 0.4, x1: 118, z0: -8, z1: 8, y1: 9 } as const;

/** Where the camera stands to read the wall, its lens, and how far the horizon sits below the middle. */
export const READING = { x: 103.4, y: 2.55, z: 0, fov: 46, drop: 0.16 } as const;

/** The exit: a door in the right-hand (+z) wall of the room. */
export const EXIT_DOOR = { x0: 108.2, x1: 110.2, h: 3.1 } as const;

/**
 * What the exit door opens onto: the studio, entered through its back door. The two places are ninety
 * metres apart, so this door is a cut nobody can see: `z` is the plane in the room's doorway that is
 * the same place as the plane `studioZ` in the studio's back wall, turned half a circle.
 * lib/cinematic/doorway.ts holds the arithmetic.
 */
export const DOORWAY = { x: (EXIT_DOOR.x0 + EXIT_DOOR.x1) / 2, z: HALL.z1 + 0.42, studioZ: ROOM.z1 - 0.03 } as const;

/**
 * The garden lane behind the corridor. The film no longer walks through it (the door leads straight
 * into the studio); it is kept whole for projects to come. Set `LANE_OPEN` to build it again.
 */
export const LANE_OPEN = false as boolean;
export const LANE = { z0: CORRIDOR.z1 + CORRIDOR.wall, z1: 13, x0: -7, x1: 114, wallH: 3.4 } as const;

/** Light zones: a light only reaches surfaces whose material shares a bit with it, so nothing leaks through walls. */
export const ZONE = {
  room: 1,
  corridor: 2,
  dairy: 4,
  agency: 8,
  site: 16,
  hall: 32,
  figure: 64,
  lane: 128,
} as const;
