/**
 * The film's camera keyframes, in shooting order. Pure data: the camera rig turns these into
 * splines (lib/cinematic/camera.ts) and the master timeline gives every label a place on the scroll.
 *
 * - `travel`: timeline units spent arriving at this shot from the previous one.
 * - `hold`:   units the camera rests here (text is read during holds).
 * - `through`: the camera passes through without stopping (joined into one smooth move).
 * - `shift`:  lens shift [x, y] as a fraction of the frame. x > 0 puts the subject right of centre
 *             (text on the left; mirrored for Arabic), used on landscape screens. y > 0 lifts the
 *             subject up (text below), used on portrait screens. y < 0 lowers it on every screen.
 * - `wide`:   how much the lens opens up on narrow screens to keep the sides in frame (1 = default,
 *             0 = keep the lens as it is).
 * Positions are in metres (docs/CINEMATIC.md §3). `look` is the point the camera aims at.
 *
 * The path is one clockwise loop: the studio window → the corridor and its three windows → the
 * developer → the room → the door on its right → the garden lane → the studio's back door → the
 * same window. The last frame is the first frame.
 */
import { FIGURE, HALL, OPENINGS, READING } from "./layout";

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
  shift?: readonly [number, number];
  wide?: number;
}

/** Distance from the corridor to the featured facades (world z of the shopfronts). */
const FACADE_Z = -18.5;

/**
 * The same move at every window: arrive at the turning point, turn to the glass, zoom in on the
 * building across the street, drift along it, zoom out, turn back to the corridor.
 */
function windowShots(id: string, cx: number, side: 1 | -1, focusY: number, detail: V3, aside = 0.15, detailFov = 24): Shot[] {
  return [
    { label: `${id}_TURN`, pos: [cx - 1.9, 1.62, 0.7], look: [cx + 0.1, 1.95, FACADE_Z], fov: 50, travel: 1.7, hold: 0.25, shift: [0, 0.05] },
    { label: `${id}_FOCUS`, pos: [cx - 0.9, 1.72, -1.7], look: [cx - 0.2, focusY, FACADE_Z], fov: 33, travel: 1.5, hold: 1.5, shift: [0.17 * side, 0.2] },
    { label: `${id}_DETAIL`, pos: [cx + 0.9, 1.74, -1.9], look: detail, fov: detailFov, travel: 1.3, hold: 0.35, shift: [aside * side, 0.2] },
    { label: `${id}_RETURN`, pos: [cx + 1.5, 1.64, 0.2], look: [cx + 1.6, 1.9, FACADE_Z], fov: 47, travel: 1.2, hold: 0, through: true, shift: [0.03 * side, 0.06] },
    { label: `${id}_RESUME`, pos: [cx + 6.2, 1.62, 0.1], look: [FIGURE.x, 1.45, 0], fov: 40, travel: 1.3, hold: 0, through: true },
  ];
}

const [marj, agency, yours] = OPENINGS;

/** Nominal length of the reading hold. On screen its length follows the height of the text (film.ts). */
export const READ_UNITS = 6;

export const SHOTS: readonly Shot[] = [
  // 01 · the city: at the glass, nothing but Amman at night
  { label: "CITY", pos: [0, 1.62, -3.9], look: [8, -16, -300], fov: 36, travel: 0, hold: 1.0, shift: [0, 0.06] },
  // 02 · moving back reveals the frame, the mullions and the glass
  { label: "WINDOW_REVEAL", pos: [0.05, 1.6, -1.7], look: [6, -9, -300], fov: 40, travel: 1.6, hold: 0.2, shift: [0, 0.05] },
  // 03 · the room around the visitor
  { label: "ROOM_REVEAL", pos: [-0.35, 1.64, 2.3], look: [0.6, 0.9, -30], fov: 46, travel: 1.5, hold: 0.9, shift: [0, 0.05] },
  // 04 · the camera turns toward the corridor; its lights come on one by one
  { label: "CORRIDOR_TURN", pos: [2.4, 1.63, 0.6], look: [60, 1.5, 0], fov: 42, travel: 1.4, hold: 0, through: true },
  { label: "CORRIDOR_ENTER", pos: [7.5, 1.62, 0.05], look: [FIGURE.x, 1.45, 0], fov: 38, travel: 1.4, hold: 0.25 },
  // 05 · a long lens finds somebody standing at the far end: a silhouette, nothing more yet
  { label: "CHARACTER_GLIMPSE", pos: [12.5, 1.62, 0], look: [FIGURE.x, 1.5, 0], fov: 4.6, travel: 1.7, hold: 0.45, shift: [0, 0.04], wide: 0.55 },
  { label: "CORRIDOR_WALK", pos: [17.5, 1.62, 0.05], look: [FIGURE.x, 1.45, 0], fov: 40, travel: 1.3, hold: 0, through: true },
  // 06–08 · the three windows
  ...windowShots("MARJ", marj.x, 1, 2.35, [marj.x + 0.6, 2.0, FACADE_Z]),
  ...windowShots("AGENCY", agency.x, -1, 3.0, [agency.x - 0.6, 3.1, FACADE_Z]),
  // (the banner on the scaffolding has to fit beside the words, whole)
  ...windowShots("YOURS", yours.x, 1, 3.0, [yours.x, 3.4, FACADE_Z], 0.23, 31),
  // 09 · the light finally reaches him
  { label: "CHARACTER_REVEAL", pos: [86.3, 1.5, 0.55], look: [FIGURE.x, 1.2, 0], fov: 34, travel: 1.5, hold: 0.4, shift: [0.11, 0.12], wide: 1 },
  { label: "CHARACTER_PORTRAIT", pos: [88.7, 1.62, 0.4], look: [FIGURE.x, 1.52, 0], fov: 21, travel: 1.3, hold: 0.6, shift: [0.16, 0.14], wide: 0.35 },
  // 10 · he turns to glass and drifts apart; behind him the glass wall opens
  { label: "CHARACTER_SHATTER", pos: [87.7, 1.6, 0.15], look: [FIGURE.x + 1, 1.5, 0], fov: 36, travel: 1.7, hold: 0.1, wide: 1 },
  { label: "GLASS_BREAK", pos: [89.6, 1.62, 0], look: [HALL.x1, 2.1, 0], fov: 42, travel: 1.5, hold: 0.25, wide: 0.7 },
  { label: "ROOM_ENTER", pos: [97.6, 1.85, 0], look: [HALL.x1, 2.5, 0], fov: 46, travel: 1.6, hold: 0, through: true, shift: [0, -READING.drop / 2], wide: 0.3 },
  // 11 · the room. The camera stands still and square to the wall; the writing moves
  { label: "ROOM_READ", pos: [READING.x, READING.y, READING.z], look: [HALL.x1, READING.y, READING.z], fov: READING.fov, travel: 1.3, hold: READ_UNITS, shift: [0, -READING.drop], wide: 0 },
  // 12 · on the right, a door
  { label: "DOOR_TURN", pos: [104.6, 1.95, 0.9], look: [109.2, 1.75, 8], fov: 46, travel: 1.5, hold: 0.7, shift: [0.1, 0.12], wide: 0.6 },
  { label: "DOOR_PASS", pos: [109.1, 1.66, 7.2], look: [109, 1.7, 20], fov: 52, travel: 1.3, hold: 0, through: true, wide: 0.6 },
  // 13 · outside, back along the wall of the corridor just walked
  { label: "LANE_ENTER", pos: [106.6, 1.66, 9.9], look: [60, 1.9, 8.4], fov: 52, travel: 1.1, hold: 0, through: true },
  { label: "LANE_WALK", pos: [58, 1.7, 8.3], look: [-7, 1.9, 8.0], fov: 46, travel: 2.9, hold: 0, through: true },
  { label: "LANE_END", pos: [9, 1.66, 8.1], look: [-7, 1.7, 7.6], fov: 48, travel: 2.8, hold: 0, through: true },
  // 14 · in through the studio's back door, to the window, to the first frame
  { label: "STUDIO_BACK", pos: [0.5, 1.64, 6.4], look: [0, 1.5, -10], fov: 50, travel: 1.0, hold: 0, through: true },
  { label: "STUDIO_CROSS", pos: [0, 1.63, 1.2], look: [4, -3, -300], fov: 46, travel: 1.0, hold: 0, through: true },
  { label: "HOME", pos: [0, 1.62, -3.9], look: [8, -16, -300], fov: 36, travel: 1.5, hold: 0.9, shift: [0, 0.06] },
];

/** Total length of the film in timeline units (drives the height of the scroll container). */
export const FILM_UNITS = SHOTS.reduce((sum, s) => sum + s.travel + s.hold, 0);

/** Short beats for the progress readout, each starting at a label. */
export const BEATS = [
  { id: "city", from: "CITY" },
  { id: "studio", from: "WINDOW_REVEAL" },
  { id: "corridor", from: "CORRIDOR_TURN" },
  { id: "marj", from: "MARJ_TURN" },
  { id: "agency", from: "AGENCY_TURN" },
  { id: "yours", from: "YOURS_TURN" },
  { id: "developer", from: "CHARACTER_REVEAL" },
  { id: "room", from: "ROOM_ENTER" },
  { id: "door", from: "DOOR_TURN" },
] as const;

export type BeatId = (typeof BEATS)[number]["id"];

/** In-film anchors: where a link to #id lands (a label plus units into its hold). */
export const ANCHORS: Record<string, { label: string; offset: number }> = {
  top: { label: "CITY", offset: 0 },
  film: { label: "CITY", offset: 0 },
  studio: { label: "ROOM_REVEAL", offset: 0.45 },
  work: { label: "MARJ_FOCUS", offset: 0.6 },
  "marj-al-hamam": { label: "MARJ_FOCUS", offset: 0.6 },
  "am-agency": { label: "AGENCY_FOCUS", offset: 0.6 },
  "new-business": { label: "YOURS_FOCUS", offset: 0.8 },
  developer: { label: "CHARACTER_PORTRAIT", offset: 0.25 },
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
