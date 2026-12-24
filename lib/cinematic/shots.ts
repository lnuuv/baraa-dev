/**
 * The film's camera keyframes, in shooting order. Pure data: the camera rig turns these into
 * splines (lib/cinematic/camera.ts) and the master timeline gives every label a place on the scroll.
 *
 * - `travel`: timeline units spent arriving at this shot from the previous one.
 * - `hold`:   units the camera rests here (text is read during holds).
 * - `through`: the camera passes through without stopping (joined into one smooth move).
 * - `shift`:  lens shift [x, y] as a fraction of the frame. x > 0 puts the subject right of centre
 *             (text on the left), used on landscape screens; Arabic mirrors it, or takes the third number;
 *             upright screens stay centred, or take the fourth. y > 0 lifts the
 *             subject up (text below), used on portrait screens. y < 0 lowers it on every screen.
 * - `wide`:   how much the lens opens up on narrow screens to keep the sides in frame (1 = default,
 *             0 = keep the lens as it is).
 * Positions are in metres (docs/CINEMATIC.md §3). `look` is the point the camera aims at.
 *
 * One rule for every zoom: the camera stands still. It walks, stops, turns on the spot, and only the
 * lens moves in and out again; then it turns back and walks on. Shots that share a position are such a
 * stop (lib/cinematic/camera.ts keeps the position perfectly constant between them).
 *
 * The path is one loop: the studio window → the corridor and its three windows → the developer → the
 * wall behind him bursts open, and the services are read on its stones → through the hole into the room → the door on its right, which opens into the studio → the
 * same window. The last frame is the first frame.
 */
import { viaDoor } from "./doorway";
import { FIGURE, HALL, OPENINGS, READING, STREET } from "./layout";
import { CLOSE, STONES, WATCH, stoneAt, stoneLabel } from "./stones";

export type V3 = readonly [number, number, number];

export interface Shot {
  label: string;
  pos: V3;
  look: V3;
  fov: number;
  travel: number;
  hold: number;
  through?: boolean;
  ease?: string;
  shift?: readonly [x: number, y: number, xArabic?: number, xUpright?: number];
  wide?: number;
}

/** World z of the featured facades, and the height they are looked at from afar. */
const FACADE_Z = -STREET.front;

/** Where the camera stands at each window, seen from the window's middle: near enough to see the roofs. */
const STAND = { y: 1.56, z: 0 } as const;
const AHEAD: V3 = [FIGURE.x, 1.45, 0];

interface Zoom {
  y: number;
  fov: number;
  /** Lens shift that makes room for the words; Arabic mirrors it unless it needs its own. */
  aside: number;
  asideArabic?: number;
  /** The same on an upright phone, where the words stand below. */
  asideUpright?: number;
  /** How far the building is lifted there to make room for them. */
  lift?: number;
}

const aside = (z: Zoom, side: 1 | -1) => [z.aside * side, z.lift ?? 0.2, -(z.asideArabic ?? z.aside) * side, z.asideUpright ?? 0] as const;

/**
 * The same visit at every window: walk up and stop, turn to the glass, zoom in on the building across
 * the road, look closer, zoom all the way out, turn back to the corridor. One position throughout.
 */
function windowShots(id: string, cx: number, side: 1 | -1, walk: number, near: Zoom, detail: Zoom): Shot[] {
  const pos: V3 = [cx, STAND.y, STAND.z];
  const wide: V3 = [cx, 3.6, FACADE_Z];
  return [
    { label: `${id}_ARRIVE`, pos, look: AHEAD, fov: 42, travel: walk, hold: 0.3 },
    { label: `${id}_TURN`, pos, look: wide, fov: 58, travel: 2, hold: 0.35, shift: [0, 0.03] },
    { label: `${id}_FOCUS`, pos, look: [cx, near.y, FACADE_Z], fov: near.fov, travel: 2.3, hold: 1.8, shift: aside(near, side) },
    { label: `${id}_DETAIL`, pos, look: [cx, detail.y, FACADE_Z], fov: detail.fov, travel: 1.5, hold: 0.5, shift: aside(detail, side) },
    { label: `${id}_RETURN`, pos, look: wide, fov: 58, travel: 2, hold: 0.25, shift: [0, 0.03] },
    { label: `${id}_RESUME`, pos, look: AHEAD, fov: 42, travel: 1.9, hold: 0.15 },
  ];
}

const [marj, agency, yours] = OPENINGS;

/** How long the wall holds after the camera has stopped before it, until its middle bursts. */
export const BURST = 3.05;

/** How long the camera waits for the last pieces to come to rest. */
export const FALL_HOLD = 0.9;

/**
 * The visit to the stones. The camera has not moved since the wall cracked and does not move now: the
 * lens goes in on one stone, opens a little on the way to the next, and goes in again.
 */
const stoneShots: Shot[] = STONES.flatMap((s, i) => {
  const look = stoneAt(s);
  const before = i ? stoneAt(STONES[i - 1]) : look;
  const visit: Shot = { label: stoneLabel(s.id), pos: WATCH, look, fov: CLOSE.fov, travel: i ? 0.95 : 2.3, hold: i ? 1.35 : 1.2, wide: CLOSE.wide };
  if (!i) return [visit];
  const between = look.map((v, k) => (v + before[k]) / 2) as unknown as V3;
  return [{ label: `BEFORE_${stoneLabel(s.id)}`, pos: WATCH, look: between, fov: 21, travel: 0.95, hold: 0, through: true, wide: 0.9 }, visit];
});

/** Nominal length of the reading hold. On screen its length follows the height of the text (film.ts). */
export const READ_UNITS = 6;

/** Where the camera first stops in the corridor, and where it stops in front of him. */
const FIRST: V3 = [8.6, 1.62, 0];
const MEET: V3 = [86.4, 1.56, 0.3];
/** The first and last frame of the film. */
const CITY = { pos: [0, 1.62, -3.9] as V3, look: [8, -16, -300] as V3, fov: 36, shift: [0, 0.06] as const };

export const SHOTS: readonly Shot[] = [
  // 01 · the city: at the glass, nothing but Amman at night
  { label: "CITY", ...CITY, travel: 0, hold: 1.0 },
  // 02 · moving back reveals the frame, the mullions and the glass
  { label: "WINDOW_REVEAL", pos: [0.05, 1.6, -1.7], look: [6, -9, -300], fov: 40, travel: 1.9, hold: 0.2, shift: [0, 0.05] },
  // 03 · the room around the visitor
  { label: "ROOM_REVEAL", pos: [-0.35, 1.64, 2.3], look: [0.6, 0.9, -30], fov: 46, travel: 1.9, hold: 1.0, shift: [0, 0.05] },
  // 04 · the camera turns toward the corridor; its torches light one after another
  { label: "CORRIDOR_TURN", pos: [2.4, 1.63, 0.6], look: [60, 1.5, 0], fov: 42, travel: 2, hold: 0, through: true },
  { label: "CORRIDOR_ENTER", pos: FIRST, look: AHEAD, fov: 40, travel: 2.2, hold: 0.4 },
  // 05 · standing still, a long lens finds somebody at the far end: a silhouette, nothing more yet
  { label: "CHARACTER_GLIMPSE", pos: FIRST, look: AHEAD, fov: 4.8, travel: 2.6, hold: 0.8, shift: [0, 0.04], wide: 0.55 },
  { label: "CORRIDOR_WALK", pos: FIRST, look: AHEAD, fov: 40, travel: 2.3, hold: 0.25 },
  // 06–08 · the three windows
  ...windowShots("MARJ", marj.x, 1, 4.4, { y: 4.0, fov: 39, aside: 0.2 }, { y: 3.5, fov: 27.5, aside: 0.17 }),
  ...windowShots("AGENCY", agency.x, -1, 5.6, { y: 5.6, fov: 44, aside: 0.18, lift: 0.14 }, { y: 3.6, fov: 28, aside: 0.18 }),
  // (the banner hangs on the left half of the building and has to fit beside the words, whole, in both languages)
  ...windowShots("YOURS", yours.x, 1, 5.6, { y: 5.2, fov: 47, aside: 0.3, asideArabic: 0.05, asideUpright: 0.13 }, { y: 4.8, fov: 42, aside: 0.345, asideArabic: 0.02, asideUpright: 0.17 }),
  // 09 · the light finally reaches him; the lens goes in on his face, and out again
  { label: "CHARACTER_REVEAL", pos: MEET, look: [FIGURE.x, 1.1, 0], fov: 32, travel: 3.6, hold: 0.8, shift: [0.11, 0.12], wide: 1 },
  { label: "CHARACTER_PORTRAIT", pos: MEET, look: [FIGURE.x, 1.6, 0], fov: 11, travel: 2.2, hold: 1.1, shift: [0.16, 0.14], wide: 0.35 },
  // 10 · from his feet upwards he runs away like sand
  { label: "CHARACTER_SAND", pos: MEET, look: [FIGURE.x, 1.0, 0], fov: 30, travel: 1.9, hold: 4.2, wide: 1 },
  // 11 · the wall behind him cracks, once, and again, and bursts open towards the visitor
  { label: "WALL_BREAK", pos: WATCH, look: [HALL.x0, 2.0, 0], fov: 38, travel: 1.7, hold: 5.6, wide: 0.7 },
  // 12 · the pieces hang in the air; his services are written on seven of them
  ...stoneShots,
  // … and when they have been read everything comes down, and the hole is the way in
  { label: "STONES_FALL", pos: WATCH, look: [HALL.x0, 1.95, 0], fov: 42, travel: 2.1, hold: FALL_HOLD, wide: 0.7 },
  { label: "ROOM_ENTER", pos: [97.8, 1.85, 0], look: [HALL.x1, 2.5, 0], fov: 46, travel: 3.4, hold: 0, through: true, shift: [0, -READING.drop / 2], wide: 0.3 },
  // 13 · the room. The camera stands still and square to the wall; the writing moves
  { label: "ROOM_READ", pos: [READING.x, READING.y, READING.z], look: [HALL.x1, READING.y, READING.z], fov: READING.fov, travel: 1.7, hold: READ_UNITS, shift: [0, -READING.drop], wide: 0 },
  // 14 · on the right, a door. It opens, and behind it is the room the film began in
  { label: "DOOR_TURN", pos: [104.6, 1.95, 0.9], look: [109.2, 1.75, 8], fov: 46, travel: 1.9, hold: 0.8, shift: [0.1, 0.12], wide: 0.6 },
  { label: "DOOR_FACE", pos: viaDoor([0, 1.64, 8.6]), look: viaDoor([0, 1.55, -4]), fov: 42, travel: 2.2, hold: 1.3, wide: 0.6 },
  { label: "STUDIO_CROSS", pos: viaDoor([0, 1.63, 1.4]), look: viaDoor([1.2, 0.2, -60]), fov: 46, travel: 3, hold: 0, through: true, wide: 0.8 },
  { label: "STUDIO_WINDOW", pos: viaDoor(CITY.pos), look: viaDoor(CITY.look), fov: 52, travel: 2.2, hold: 0.15, shift: [0, 0.05] },
  { label: "HOME", pos: viaDoor(CITY.pos), look: viaDoor(CITY.look), fov: CITY.fov, travel: 1.7, hold: 0.9, shift: CITY.shift },
];

/** Total length of the film in timeline units (drives the height of the scroll container). */
export const FILM_UNITS = SHOTS.reduce((sum, s) => sum + s.travel + s.hold, 0);

/** Short beats for the progress readout, each starting at a label. */
export const BEATS = [
  { id: "city", from: "CITY" },
  { id: "studio", from: "WINDOW_REVEAL" },
  { id: "corridor", from: "CORRIDOR_TURN" },
  { id: "marj", from: "MARJ_ARRIVE" },
  { id: "agency", from: "AGENCY_ARRIVE" },
  { id: "yours", from: "YOURS_ARRIVE" },
  { id: "developer", from: "CHARACTER_REVEAL" },
  { id: "services", from: stoneLabel(STONES[0].id) },
  { id: "room", from: "ROOM_ENTER" },
  { id: "door", from: "DOOR_TURN" },
] as const;

export type BeatId = (typeof BEATS)[number]["id"];

/** In-film anchors: where a link to #id lands (a label plus units into its hold). */
export const ANCHORS: Record<string, { label: string; offset: number }> = {
  top: { label: "CITY", offset: 0 },
  film: { label: "CITY", offset: 0 },
  studio: { label: "ROOM_REVEAL", offset: 0.45 },
  work: { label: "MARJ_FOCUS", offset: 0.7 },
  "marj-al-hamam": { label: "MARJ_FOCUS", offset: 0.7 },
  "am-agency": { label: "AGENCY_FOCUS", offset: 0.7 },
  "new-business": { label: "YOURS_FOCUS", offset: 0.8 },
  developer: { label: "CHARACTER_PORTRAIT", offset: 0.4 },
  services: { label: stoneLabel("services"), offset: 0.3 },
  design: { label: stoneLabel("design"), offset: 0.3 },
  door: { label: "DOOR_TURN", offset: 0.35 },
};

/** Which anchor brings each beat's overlay on screen (keyboard focus uses it). */
export const BEAT_ANCHOR: Record<string, string> = {
  city: "top",
  studio: "studio",
  marj: "marj-al-hamam",
  agency: "am-agency",
  yours: "new-business",
  developer: "developer",
  door: "door",
};
