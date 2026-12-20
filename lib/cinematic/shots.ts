/**
 * The film's camera keyframes, in shooting order. Pure data: the camera rig turns these into
 * splines (lib/cinematic/camera.ts) and the master timeline gives every label a place on the scroll.
 *
 * - `travel`: timeline units spent arriving at this shot from the previous one.
 * - `hold`:   units the camera rests here (text is read during holds).
 * - `through`: the camera passes through without stopping (joined into one smooth move).
 * - `shift`:  lens shift [x, y] as a fraction of the frame. x > 0 puts the subject right of centre
 *             (text on the left; mirrored for Arabic), used on landscape screens. y > 0 lifts the
 *             subject up (text below), used on portrait screens.
 * Positions are in metres (docs/CINEMATIC.md §3). `look` is the point the camera aims at.
 */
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
}

export const SHOTS: readonly Shot[] = [
  // 01 · the city: at the glass, nothing but Amman at night
  { label: "CITY", pos: [0, 1.62, -3.9], look: [8, -16, -300], fov: 36, travel: 0, hold: 1.0, shift: [0, 0.06] },
  // 02 · moving back reveals the frame, the mullions and the glass
  { label: "WINDOW_REVEAL", pos: [0.05, 1.6, -1.7], look: [6, -9, -300], fov: 40, travel: 1.6, hold: 0.2, shift: [0, 0.05] },
  // 03 · the room around the visitor
  { label: "ROOM_REVEAL", pos: [-0.35, 1.64, 2.3], look: [0.6, 0.9, -30], fov: 46, travel: 1.5, hold: 0.9, shift: [0, 0.05] },
  // 04 · the camera turns toward the corridor; its lights come on one by one
  { label: "CORRIDOR_TURN", pos: [2.4, 1.63, 0.6], look: [60, 1.5, 0], fov: 42, travel: 1.4, hold: 0, through: true },
  { label: "CORRIDOR_ENTER", pos: [7.5, 1.62, 0.05], look: [60, 1.45, -0.05], fov: 38, travel: 1.4, hold: 0.3 },
  // 05 · a long lens on the developer at the far end; the name lights behind him
  { label: "CHARACTER_REVEAL", pos: [10.5, 1.6, 0], look: [56.5, 1.55, 0], fov: 7.2, travel: 1.4, hold: 0.4, shift: [0, 0.04] },
  { label: "CHARACTER_SPOTLIGHT", pos: [12, 1.6, 0], look: [56.5, 1.5, 0], fov: 7.6, travel: 1.6, hold: 0.2, shift: [0, 0.04] },
  // 06 · the first display window: Al-Ban Marj Al-Hamam
  { label: "AL_BAN_APPROACH", pos: [17.2, 1.62, -1.3], look: [18, 1.45, 14], fov: 44, travel: 2.0, hold: 1.0, shift: [0.2, 0.17] },
  { label: "AL_BAN_EXPLORATION", pos: [17.4, 1.7, 7.2], look: [18.6, 2.2, 22], fov: 46, travel: 1.4, hold: 0, through: true, shift: [0.16, 0.17] },
  { label: "AL_BAN_DETAIL", pos: [20.2, 1.75, 9.0], look: [17.2, 2.0, 21], fov: 44, travel: 1.1, hold: 0.2, shift: [0.16, 0.17] },
  { label: "AL_BAN_RETURN", pos: [19.4, 1.65, 1.6], look: [17, 1.9, 20], fov: 44, travel: 1.2, hold: 0, through: true, shift: [0.1, 0.1] },
  { label: "AL_BAN_RESUME", pos: [24.5, 1.62, -0.2], look: [60, 1.45, 0.3], fov: 40, travel: 1.2, hold: 0, through: true },
  // 07 · the second window: AM Agency
  { label: "AGENCY_APPROACH", pos: [31, 1.62, -1.3], look: [32, 1.6, 14], fov: 44, travel: 1.5, hold: 1.0, shift: [-0.2, 0.17] },
  { label: "AGENCY_EXPLORATION", pos: [31.6, 1.8, 7.6], look: [32.8, 3, 22], fov: 46, travel: 1.4, hold: 0, through: true, shift: [-0.16, 0.17] },
  { label: "AGENCY_DETAIL", pos: [29.6, 1.75, 9.4], look: [33.6, 2.6, 21], fov: 44, travel: 1.1, hold: 0.2, shift: [-0.16, 0.17] },
  { label: "AGENCY_RETURN", pos: [30.6, 1.65, 1.6], look: [33, 2, 20], fov: 44, travel: 1.2, hold: 0, through: true, shift: [-0.1, 0.1] },
  { label: "AGENCY_RESUME", pos: [38, 1.62, -0.2], look: [60, 1.45, 0.3], fov: 40, travel: 1.2, hold: 0, through: true },
  // 08 · the unbuilt project: observed from the corridor, never entered
  { label: "NEW_BUSINESS_REVEAL", pos: [45.2, 1.6, -0.9], look: [46.4, 1.8, 14], fov: 42, travel: 1.5, hold: 1.6, shift: [0.12, 0.2] },
  // 09 · past the developer, the end wall opens into a brighter hall
  { label: "CORRIDOR_EXIT", pos: [51, 1.62, 1.0], look: [60, 1.5, 0.6], fov: 40, travel: 1.3, hold: 0, through: true },
  { label: "CORRIDOR_OPEN", pos: [58.6, 1.66, 1.7], look: [72, 2.4, 0.3], fov: 44, travel: 1.8, hold: 0, through: true },
  { label: "CINEMATIC_END", pos: [67.5, 1.9, 0.6], look: [82, 5.5, 0], fov: 50, travel: 1.5, hold: 0.6 },
];

/** Total length of the film in timeline units (drives the height of the scroll container). */
export const FILM_UNITS = SHOTS.reduce((sum, s) => sum + s.travel + s.hold, 0);

/** Short beats for the progress readout, each starting at a label. */
export const BEATS = [
  { id: "city", from: "CITY" },
  { id: "studio", from: "WINDOW_REVEAL" },
  { id: "corridor", from: "CORRIDOR_TURN" },
  { id: "developer", from: "CHARACTER_REVEAL" },
  { id: "marj", from: "AL_BAN_APPROACH" },
  { id: "agency", from: "AGENCY_APPROACH" },
  { id: "yours", from: "NEW_BUSINESS_REVEAL" },
  { id: "exit", from: "CORRIDOR_EXIT" },
] as const;

export type BeatId = (typeof BEATS)[number]["id"];

/** In-film anchors: where a link to #id lands (a label plus units into its hold). */
export const ANCHORS: Record<string, { label: string; offset: number }> = {
  top: { label: "CITY", offset: 0 },
  film: { label: "CITY", offset: 0 },
  studio: { label: "ROOM_REVEAL", offset: 0.45 },
  developer: { label: "CHARACTER_REVEAL", offset: 0.3 },
  work: { label: "AL_BAN_APPROACH", offset: 0.55 },
  "marj-al-hamam": { label: "AL_BAN_APPROACH", offset: 0.55 },
  "am-agency": { label: "AGENCY_APPROACH", offset: 0.55 },
  "new-business": { label: "NEW_BUSINESS_REVEAL", offset: 0.9 },
};

/** Which anchor brings each beat's overlay on screen (keyboard focus uses it). */
export const BEAT_ANCHOR: Record<string, string> = {
  city: "top",
  studio: "studio",
  developer: "developer",
  marj: "marj-al-hamam",
  agency: "am-agency",
  yours: "new-business",
};
