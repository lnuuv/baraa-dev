/**
 * Every architectural light in the world, by slot. Levels follow the film: the corridor's torches
 * lighting one after another, the warning light that flashes before each window, streets brightening
 * as the camera turns to them, the room's wash rising up the wall. Colours are linear RGB.
 *
 * Only one street is ever in view, so the three streets and the garden lane share six slots.
 *
 * Colour temperatures: fire about 1900 K, 2700 K tungsten (1.0, 0.66, 0.4), 3000 K (1.0, 0.74, 0.5),
 * 4000 K (1.0, 0.86, 0.72).
 */
import { cameraTrack } from "@/lib/cinematic/camera";
import { CORRIDOR, EXIT_DOOR, FIGURE, HALL, OPENINGS, STREET, WALL, ZONE } from "@/lib/cinematic/layout";
import { world } from "@/lib/world";
import { setLight, setLightLevel, setTorches, setTorchLevel, type ArchLight } from "./materials/arch";

type RGB = [number, number, number];
const FIRE: RGB = [1, 0.47, 0.17];
const W2700: RGB = [1, 0.62, 0.36];
const W3000: RGB = [1, 0.72, 0.48];
const W4000: RGB = [1, 0.86, 0.72];

/** The colour of the warning light before each window: green, violet, red. */
export const CUE: readonly RGB[] = [
  [0.05, 1, 0.24],
  [0.52, 0.12, 1],
  [1, 0.05, 0.03],
];

/**
 * The torches: iron brackets in pairs, one on each wall, wherever both walls are solid. `z` is the
 * flame; the last pair stands beside the developer and burns low until the light reaches him.
 */
const TORCH_X = [8.6, 14, 19.3, 31.6, 37.5, 43.3, 55.6, 61.5, 67.3, 80.2, 88.6];
export const TORCH_Y = 2.42;
export const TORCH_OUT = 0.34;
export const TORCHES = TORCH_X.flatMap((x) => [
  { x, z: CORRIDOR.z0 + TORCH_OUT, wall: -1 as 1 | -1 },
  { x, z: CORRIDOR.z1 - TORCH_OUT, wall: 1 as 1 | -1 },
]);

export const SLOT = {
  torch: 0,
  rim: 1,
  fill: 2,
  room: 3, // 3, 4
  street: 5, // 5 … 10
  warning: 11, // the flash before a window (only one window is ever approached)
  hall: 12, // 12 … 16
  back: 17, // the light on the wall at the far end
  exit: 18,
} as const;

/** Moves a light authored in front of a featured building (facing the corridor) into the world. */
const place = (cx: number, l: ArchLight): ArchLight => ({
  ...l,
  pos: [cx - l.pos[0], l.pos[1], -(STREET.front + l.pos[2])],
  dir: l.dir ? [-l.dir[0], l.dir[1], -l.dir[2]] : undefined,
});

const [marj, agency, yours] = OPENINGS;
const D = ZONE.dairy;
const A = ZONE.agency;
const S = ZONE.site;

/**
 * Lights of each street, x from the window's centre and z from the front of the featured building
 * (negative: out on the square), then of the garden lane.
 */
const STREETS: ArchLight[][] = [
  // Al-Ban Marj Al-Hamam: a shop full of warm light on a quiet square
  [
    { pos: [-3.6, 3.6, 3.6], color: W3000, intensity: 95, range: 13, zone: D },
    { pos: [3.6, 3.6, 3.6], color: W3000, intensity: 95, range: 13, zone: D },
    { pos: [0, 4.0, -2.4], dir: [0, -1, -0.15], color: [1, 0.76, 0.48], intensity: 130, range: 14, outer: 74, inner: 30, zone: D },
    { pos: [-8.6, 0.25, -3.4], dir: [0.14, 1, 0.62], color: W2700, intensity: 230, range: 20, outer: 46, inner: 12, zone: D },
    { pos: [8.6, 0.25, -3.4], dir: [-0.14, 1, 0.62], color: W2700, intensity: 230, range: 20, outer: 46, inner: 12, zone: D },
    { pos: [0, 9.5, -17], dir: [0, -1, 0.05], color: W2700, intensity: 520, range: 34, outer: 78, inner: 20, zone: D },
  ],
  // AM Agency: a lit studio behind glass, violet and magenta washing the dark volume above it
  [
    { pos: [-3.6, 3.5, 3.4], color: [0.94, 0.86, 1], intensity: 90, range: 13, zone: A },
    { pos: [3.8, 3.5, 3.4], color: [0.94, 0.86, 1], intensity: 90, range: 13, zone: A },
    { pos: [0, 3.9, -1.6], dir: [0, -1, -0.2], color: [0.62, 0.36, 1], intensity: 150, range: 14, outer: 74, inner: 30, zone: A },
    { pos: [-9.4, 0.3, -7], dir: [0.42, 0.75, 1], color: [0.46, 0.28, 1], intensity: 620, range: 24, outer: 42, inner: 10, zone: A },
    { pos: [9.4, 0.3, -7], dir: [-0.42, 0.75, 1], color: [1, 0.22, 0.66], intensity: 480, range: 24, outer: 42, inner: 10, zone: A },
    { pos: [0, 9.5, -17], dir: [0, -1, 0.05], color: [0.86, 0.72, 1], intensity: 420, range: 34, outer: 78, inner: 20, zone: A },
  ],
  // the construction site: warm work lights on fresh concrete, a red wash low on the scaffolding
  [
    { pos: [-0.5, 3.1, -4.6], dir: [0.8, 0.22, 1], color: [1, 0.78, 0.54], intensity: 420, range: 24, outer: 56, inner: 16, zone: S },
    { pos: [9.4, 3.4, -4.4], dir: [-0.6, 0.24, 1], color: [1, 0.74, 0.48], intensity: 420, range: 24, outer: 52, inner: 14, zone: S },
    { pos: [-5.4, 3.0, 2.0], color: [1, 0.72, 0.44], intensity: 80, range: 11, zone: S },
    { pos: [5.0, 5.2, 4.2], color: [1, 0.62, 0.32], intensity: 120, range: 14, zone: S },
    { pos: [-5.0, 0.3, -5.4], dir: [0.1, 0.9, 1], color: [1, 0.7, 0.42], intensity: 260, range: 20, outer: 58, inner: 14, zone: S },
    { pos: [0, 9.5, -17], dir: [0, -1, 0.05], color: W2700, intensity: 460, range: 34, outer: 78, inner: 20, zone: S },
  ],
];
const STREET_X = [marj.x, agency.x, yours.x];
const LANE_LIGHTS: ArchLight[] = [104, 84, 62, 40, 18, 0.4].map((x) => ({
  pos: [x, 3.5, x < 1 ? 5.4 : 5.2],
  dir: [0, -1, 0.35],
  color: W2700,
  intensity: 34,
  range: 14,
  outer: 74,
  inner: 26,
  zone: ZONE.lane,
}));
const SHARED: ArchLight[][] = [...STREETS.map((s, i) => s.map((l) => place(STREET_X[i], l))), LANE_LIGHTS];

/** Which of the shared sets is lit: 0–2 the streets, 3 the lane. Changes only while neither is in view. */
let bounds: number[] | null = null;
export function activeStreet(time = world.time) {
  if (!bounds) {
    const L = cameraTrack().labels;
    bounds = [L.MARJ_RESUME + 1.2, L.AGENCY_RESUME + 1.2, L.ROOM_READ];
  }
  return time < bounds[0] ? 0 : time < bounds[1] ? 1 : time < bounds[2] ? 2 : 3;
}

const C = ZONE.corridor | ZONE.figure;

export const LIGHTS: Record<number, ArchLight> = {
  [SLOT.torch]: { pos: [FIGURE.x - 5.5, 3.2, -1.3], dir: [1, -0.3, 0.2], color: [1, 0.93, 0.84], intensity: 0, range: 16, outer: 8.5, inner: 2.5, zone: C },
  [SLOT.rim]: { pos: [FIGURE.x + 1.9, 2.5, -1.4], dir: [-1, -0.35, 0.7], color: [1, 0.82, 0.62], intensity: 30, range: 6, outer: 60, inner: 20, zone: ZONE.figure },
  [SLOT.fill]: { pos: [FIGURE.x - 3.4, 1.75, -1.6], dir: [1, -0.08, 0.47], color: [1, 0.9, 0.82], intensity: 9, range: 8, outer: 50, inner: 16, zone: ZONE.figure },
  // the studio: a pendant over the desk and a floor uplighter in the far corner
  [SLOT.room]: { pos: [-1.95, 2.32, -3.35], dir: [0, -1, 0.08], color: W2700, intensity: 7, range: 6.5, outer: 62, inner: 22, zone: ZONE.room },
  [SLOT.room + 1]: { pos: [3.7, 1.78, 2.95], dir: [-0.15, 1, -0.2], color: W2700, intensity: 9, range: 6, outer: 78, inner: 35, zone: ZONE.room },
  // the final room: three uplights in the trough under the wall, a soft fill, a spot on the plinth
  [SLOT.hall]: { pos: [HALL.x1 - 1.5, 0.12, -4.4], dir: [0.5, 1, 0], color: W2700, intensity: 135, range: 17, outer: 66, inner: 8, zone: ZONE.hall },
  [SLOT.hall + 1]: { pos: [HALL.x1 - 1.5, 0.12, 0], dir: [0.5, 1, 0], color: W2700, intensity: 135, range: 17, outer: 66, inner: 8, zone: ZONE.hall },
  [SLOT.hall + 2]: { pos: [HALL.x1 - 1.5, 0.12, 4.4], dir: [0.5, 1, 0], color: W2700, intensity: 135, range: 17, outer: 66, inner: 8, zone: ZONE.hall },
  [SLOT.hall + 3]: { pos: [104, 8.2, 0], color: W4000, intensity: 88, range: 20, zone: ZONE.hall },
  [SLOT.hall + 4]: { pos: [111, 7.6, -5.1], dir: [0.18, -1, -0.02], color: W4000, intensity: 170, range: 11, outer: 17, inner: 8, zone: ZONE.hall },
  // two floor lamps would do it in the real place: here one soft source low before the wall
  [SLOT.back]: { pos: [WALL.x - 2.3, 0.35, 0], dir: [1, 0.72, 0], color: [1, 0.7, 0.42], intensity: 150, range: 9, outer: 74, inner: 16, zone: ZONE.corridor },
  [SLOT.exit]: { pos: [(EXIT_DOOR.x0 + EXIT_DOOR.x1) / 2, 6.6, 5.1], dir: [0, -1, 0.42], color: W3000, intensity: 190, range: 11, outer: 27, inner: 10, zone: ZONE.hall },
};
const WARNINGS: ArchLight[] = OPENINGS.map((o, i) => ({ pos: [o.x, 2.7, -1.5], color: CUE[i] as RGB, intensity: i === 0 ? 150 : 260, range: 15, zone: ZONE.corridor }));
LIGHTS[SLOT.warning] = WARNINGS[0];
let shared = -1;
let warned = 0;

function writeShared(index: number) {
  shared = index;
  SHARED[index].forEach((l, i) => {
    LIGHTS[SLOT.street + i] = l;
    setLight(SLOT.street + i, l, 0);
  });
}

/** Writes every light once. */
export function initLights() {
  writeShared(0);
  setTorches(TORCH_X, TORCH_Y + 0.2, CORRIDOR.z1 - TORCH_OUT - 0.12, 8.2, FIRE, 13.5);
  for (const [slot, l] of Object.entries(LIGHTS)) setLight(Number(slot), l, 0);
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** A slow breath, for lamps that are simply alive (the hazard lamps of the building site). */
export const pulse = (offset = 0) => 0.5 - 0.5 * Math.cos((world.clock * 0.35 + offset) * Math.PI * 2);

/**
 * The warning light: two short flashes, a pause, like the beacon on a service car. Two flashes in
 * any one second at most (the accepted limit is three). With ambient motion paused it is the scroll
 * that makes it flash.
 */
export function flash() {
  const p = ((world.paused ? world.time * 1.15 : world.clock) % 1.35) / 1.35;
  const blink = (at: number) => smooth(at, at + 0.03, p) * (1 - smooth(at + 0.12, at + 0.2, p));
  return Math.max(blink(0.02), blink(0.32));
}

/** How a torch burns right now: about ±10 %, never regular, never fast. */
export const flicker = (i: number) => {
  const t = world.clock;
  return 0.9 + 0.055 * Math.sin(t * 5.3 + i * 2.4) + 0.045 * Math.sin(t * 8.9 + i * 5.1) * Math.sin(t * 1.7 + i) + 0.04 * Math.sin(t * 2.1 + i * 1.3);
};
/** 0 … 1 per torch, for the flames that belong to the lights. */
export const FLAMES = new Float32Array(TORCHES.length);

/** Levels from the film state. Call every frame (cheap: colour writes only). */
export function updateLights() {
  const w = world;
  const lv = (slot: number, level: number) => setLightLevel(slot, LIGHTS[slot], level);
  const street = activeStreet();
  if (street !== shared) writeShared(street);

  // the torches light from the studio end to the far end; those near the developer burn low until he
  // is revealed, and all of them step back a little while a warning light is on
  const cues = [w.cue1, w.cue2, w.cue3];
  const calling = Math.max(...cues);
  const n = TORCH_X.length;
  TORCHES.forEach((t, i) => {
    const at = (Math.floor(i / 2) / n) * 0.86;
    const lit = smooth(at, at + 0.13, w.lights);
    let burn = lit;
    if (t.x > FIGURE.x - 6) burn *= 0.1 + 0.9 * w.reveal;
    else if (t.x > FIGURE.x - 14) burn *= 0.45 + 0.55 * w.reveal;
    FLAMES[i] = burn;
    setTorchLevel(i >> 1, t.wall > 0, burn * flicker(i) * (1 - 0.4 * calling));
  });
  lv(SLOT.room, 1);
  lv(SLOT.room + 1, 1);

  const which = cues.indexOf(calling);
  if (calling > 0 && which !== warned) {
    warned = which;
    LIGHTS[SLOT.warning] = WARNINGS[which];
    setLight(SLOT.warning, WARNINGS[which], 0);
  }
  lv(SLOT.warning, calling * flash());
  const level = street < 3 ? [w.p1, w.p2, w.p3][street] : w.lane;
  for (let i = 0; i < 6; i++) lv(SLOT.street + i, level);

  lv(SLOT.back, w.back * (1 - 0.75 * smooth(0.55, 0.9, w.wall)));
  lv(SLOT.rim, w.reveal);
  lv(SLOT.fill, w.reveal);
  lv(SLOT.torch, w.spot);

  const seen = w.wall > 0.001 ? 1 : 0; // (as long as the wall stands nobody sees the last room)
  for (let i = 0; i < 3; i++) lv(SLOT.hall + i, seen * (0.18 + 0.82 * w.hall) * (1 - 0.42 * w.reading)); // calmer while there is something to read
  lv(SLOT.hall + 3, seen * (0.15 + 0.85 * w.hall) * (1 - 0.35 * w.reading));
  lv(SLOT.hall + 4, w.hall * (0.1 + 0.9 * w.model));
  lv(SLOT.exit, w.hall * (0.06 + 0.94 * w.exitLight));
}
