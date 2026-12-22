/**
 * Every architectural light in the world, by slot. Levels follow the film: corridor lights switching
 * on one by one, each window calling with a slow pulse of its own colour, streets brightening as the
 * camera turns to them, the room's wash rising up the wall. Colours are linear RGB.
 *
 * Only one street is ever in view, so the three streets and the garden lane share six slots.
 *
 * Colour temperatures: 2700 K tungsten (1.0, 0.66, 0.4), 3000 K (1.0, 0.74, 0.5), 4000 K (1.0, 0.86, 0.72).
 */
import { cameraTrack } from "@/lib/cinematic/camera";
import { CORRIDOR, EXIT_DOOR, FIGURE, GLASS, HALL, OPENINGS, ZONE } from "@/lib/cinematic/layout";
import { world } from "@/lib/world";
import { MAX_LIGHTS, setLight, setLightLevel, THROUGH_WINDOW, type ArchLight } from "./materials/arch";

type RGB = [number, number, number];
const W2700: RGB = [1, 0.62, 0.36];
const W3000: RGB = [1, 0.72, 0.48];
const W4000: RGB = [1, 0.86, 0.72];

/** Each window's colour: gold for the dairy, violet-magenta for the agency, red for the site. */
export const CUE: readonly RGB[] = [
  [1, 0.66, 0.2],
  [0.68, 0.2, 1],
  [1, 0.13, 0.07],
];

export const SLOT = {
  torch: 0,
  rim: 1,
  fill: 2,
  corridor: 3, // 3 … 20
  room: 21, // 21, 22
  street: 23, // 23 … 28
  windows: 29, // 29 … 31: light falling in through each window onto the corridor floor
  hall: 32, // 32 … 36
  back: 37, // the glow behind the glass wall
  exit: 38,
} as const;

export const CORRIDOR_LIGHT_X = Array.from({ length: 18 }, (_, i) => CORRIDOR.x0 + 2.6 + i * 5.1);

/** Moves a light authored in a street's local coordinates (facing the corridor) into the world. */
const place = (cx: number, l: ArchLight): ArchLight => ({
  ...l,
  pos: [cx - l.pos[0], l.pos[1], -l.pos[2]],
  dir: l.dir ? [-l.dir[0], l.dir[1], -l.dir[2]] : undefined,
});

const [marj, agency, yours] = OPENINGS;
const D = ZONE.dairy;
const A = ZONE.agency;
const S = ZONE.site;

/** Lights of each street (x is relative to the window's centre), then of the garden lane. */
const STREETS: ArchLight[][] = [
  // Al-Ban Marj Al-Hamam: a shop full of warm light on a dark street
  [
    { pos: [-2.4, 3.3, 22], color: W3000, intensity: 44, range: 10, zone: D },
    { pos: [2.4, 3.3, 22], color: W3000, intensity: 44, range: 10, zone: D },
    { pos: [0, 3.25, 17.6], dir: [0, -1, -0.2], color: [1, 0.74, 0.42], intensity: 42, range: 9, outer: 66, inner: 26, zone: D },
    { pos: [-3.9, 0.2, 17.4], dir: [0, 1, 0.12], color: W2700, intensity: 30, range: 10, outer: 40, inner: 12, zone: D },
    { pos: [3.9, 0.2, 17.4], dir: [0, 1, 0.12], color: W2700, intensity: 30, range: 10, outer: 40, inner: 12, zone: D },
    { pos: [-8.6, 5.4, 10.4], dir: [0.1, -1, 0.15], color: W2700, intensity: 60, range: 13, outer: 66, inner: 24, zone: D },
  ],
  // AM Agency: violet and magenta against black cladding
  [
    { pos: [0, 3.05, 17.4], dir: [0, -1, 0.1], color: [0.62, 0.36, 1], intensity: 58, range: 9, outer: 66, inner: 24, zone: A },
    { pos: [-5, 5.2, 9.6], dir: [0.4, -0.12, 1], color: [0.56, 0.44, 1], intensity: 150, range: 17, outer: 40, inner: 12, zone: A },
    { pos: [5.0, 0.15, 15.0], dir: [-0.25, 1, 0.25], color: [1, 0.22, 0.72], intensity: 60, range: 11, outer: 42, inner: 12, zone: A },
    { pos: [0, 2.95, 22], dir: [0, -1, 0.05], color: [0.86, 0.78, 1], intensity: 46, range: 9, outer: 72, inner: 30, zone: A },
    { pos: [4.4, 5.0, 9.8], dir: [-0.25, 0.1, 1], color: [1, 0.3, 0.8], intensity: 80, range: 16, outer: 34, inner: 10, zone: A },
    { pos: [-9.4, 5.4, 10.4], dir: [0.1, -1, 0.15], color: [1, 0.8, 0.62], intensity: 34, range: 13, outer: 66, inner: 24, zone: A },
  ],
  // the construction site: hard, warm work lights and a red wash on the scaffolding
  [
    { pos: [-4.4, 2.6, 12.2], dir: [0.5, 0.05, 1], color: [1, 0.72, 0.44], intensity: 120, range: 18, outer: 44, inner: 14, zone: S },
    { pos: [4.6, 3.2, 12.4], dir: [-0.55, 0.05, 1], color: [1, 0.68, 0.4], intensity: 110, range: 18, outer: 42, inner: 12, zone: S },
    { pos: [0, 5.6, 16.5], color: [1, 0.62, 0.34], intensity: 34, range: 9, zone: S },
    { pos: [0, 2.7, 17.5], color: [1, 0.6, 0.32], intensity: 26, range: 9, zone: S },
    { pos: [-1, 0.3, 10.6], dir: [0.05, 0.75, 1], color: [1, 0.14, 0.08], intensity: 90, range: 14, outer: 50, inner: 14, zone: S },
    { pos: [8.8, 5.4, 10.4], dir: [-0.1, -1, 0.15], color: W2700, intensity: 46, range: 13, outer: 66, inner: 24, zone: S },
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
    bounds = [L.MARJ_RESUME + 0.25, L.AGENCY_RESUME + 0.25, L.ROOM_READ];
  }
  return time < bounds[0] ? 0 : time < bounds[1] ? 1 : time < bounds[2] ? 2 : 3;
}

const C = ZONE.corridor | ZONE.figure;

export const LIGHTS: Record<number, ArchLight> = {
  [SLOT.torch]: { pos: [FIGURE.x - 5.5, 3.2, -1.3], dir: [1, -0.3, 0.2], color: [1, 0.93, 0.84], intensity: 0, range: 16, outer: 8.5, inner: 2.5, zone: C },
  [SLOT.rim]: { pos: [FIGURE.x + 1.9, 2.5, -1.4], dir: [-1, -0.35, 0.7], color: [1, 0.82, 0.62], intensity: 30, range: 6, outer: 60, inner: 20, zone: ZONE.figure },
  [SLOT.fill]: { pos: [FIGURE.x - 3.2, 1.2, -1.9], dir: [1, 0.05, 0.6], color: [0.66, 0.72, 1], intensity: 7, range: 8, outer: 50, inner: 16, zone: ZONE.figure },
  // the studio: a pendant over the desk and a floor uplighter in the far corner
  [SLOT.room]: { pos: [-1.95, 2.32, -3.35], dir: [0, -1, 0.08], color: W2700, intensity: 7, range: 6.5, outer: 62, inner: 22, zone: ZONE.room },
  [SLOT.room + 1]: { pos: [3.7, 1.78, 2.95], dir: [-0.15, 1, -0.2], color: W2700, intensity: 9, range: 6, outer: 78, inner: 35, zone: ZONE.room },
  // the final room: three uplights in the trough under the wall, a soft fill, a spot on the plinth
  [SLOT.hall]: { pos: [HALL.x1 - 1.5, 0.12, -4.4], dir: [0.5, 1, 0], color: W2700, intensity: 135, range: 17, outer: 66, inner: 8, zone: ZONE.hall },
  [SLOT.hall + 1]: { pos: [HALL.x1 - 1.5, 0.12, 0], dir: [0.5, 1, 0], color: W2700, intensity: 135, range: 17, outer: 66, inner: 8, zone: ZONE.hall },
  [SLOT.hall + 2]: { pos: [HALL.x1 - 1.5, 0.12, 4.4], dir: [0.5, 1, 0], color: W2700, intensity: 135, range: 17, outer: 66, inner: 8, zone: ZONE.hall },
  [SLOT.hall + 3]: { pos: [104, 8.2, 0], color: W4000, intensity: 88, range: 20, zone: ZONE.hall },
  [SLOT.hall + 4]: { pos: [111, 7.6, -5.1], dir: [0.18, -1, -0.02], color: W4000, intensity: 170, range: 11, outer: 17, inner: 8, zone: ZONE.hall },
  [SLOT.back]: { pos: [GLASS.x + 1.6, 3.1, 0], dir: [-1, -0.3, 0], color: [1, 0.84, 0.66], intensity: 150, range: 24, outer: 62, inner: 20, zone: C },
  [SLOT.exit]: { pos: [(EXIT_DOOR.x0 + EXIT_DOOR.x1) / 2, 6.6, 5.1], dir: [0, -1, 0.42], color: W3000, intensity: 190, range: 11, outer: 27, inner: 10, zone: ZONE.hall },
};
OPENINGS.forEach((o, i) => {
  LIGHTS[SLOT.windows + i] = { pos: [o.x, 6.0, -8.6], dir: [0, -0.5, 1], color: CUE[i] as RGB, intensity: 520, range: 19, outer: 52, inner: 26, zone: ZONE.corridor | THROUGH_WINDOW };
});
CORRIDOR_LIGHT_X.forEach((x, i) => {
  LIGHTS[SLOT.corridor + i] = { pos: [x, CORRIDOR.y1 - 0.12, CORRIDOR.z1 - 1.1], dir: [0, -1, 0.42], color: W2700, intensity: 15, range: 9.5, outer: 56, inner: 24, zone: C };
});

/** Current level (0..1) of every slot, for the visible fixtures that belong to the lights. */
export const LEVELS = new Float32Array(MAX_LIGHTS);
let shared = -1;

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
  for (const [slot, l] of Object.entries(LIGHTS)) setLight(Number(slot), l, 0);
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** The slow breath of a calling window: 0.35 Hz, never fully dark. Far below anything that flickers. */
export const pulse = (offset = 0) => 0.5 - 0.5 * Math.cos((world.clock * 0.35 + offset) * Math.PI * 2);

/** Levels from the film state. Call every frame (cheap: colour writes only). */
export function updateLights() {
  const w = world;
  const lv = (slot: number, level: number) => {
    LEVELS[slot] = level;
    setLightLevel(slot, LIGHTS[slot], level);
  };
  const street = activeStreet();
  if (street !== shared) writeShared(street);

  // the corridor switches on from the studio end to the far end; it stays dim near the developer
  // until he is revealed, and steps back while a window is calling
  const n = CORRIDOR_LIGHT_X.length;
  CORRIDOR_LIGHT_X.forEach((x, i) => {
    const at = (i / n) * 0.85;
    let level = 0.02 + 0.98 * smooth(at, at + 0.15, w.lights);
    if (x > FIGURE.x - 9) level *= 0.05 + 0.2 * w.reveal;
    else if (x > FIGURE.x - 16) level *= 0.4;
    OPENINGS.forEach((o, k) => {
      const near = 1 - smooth(3.5, 8.5, Math.abs(x - o.x));
      level *= 1 - near * (0.55 + 0.25 * [w.cue1, w.cue2, w.cue3][k]);
    });
    lv(SLOT.corridor + i, level);
  });
  lv(SLOT.room, 1);
  lv(SLOT.room + 1, 1);

  [w.p1, w.p2, w.p3].forEach((p, i) => {
    const cue = [w.cue1, w.cue2, w.cue3][i];
    lv(SLOT.windows + i, w.lights * (0.1 + 0.12 * p + cue * (0.34 + 0.44 * pulse(i * 0.2))));
  });
  const level = street < 3 ? [w.p1, w.p2, w.p3][street] : w.lane;
  for (let i = 0; i < 6; i++) lv(SLOT.street + i, level);

  lv(SLOT.back, w.back * (1 - 0.6 * smooth(0.5, 1, w.glass)));
  lv(SLOT.rim, w.reveal);
  lv(SLOT.fill, w.reveal);
  lv(SLOT.torch, w.spot);

  for (let i = 0; i < 3; i++) lv(SLOT.hall + i, (0.18 + 0.82 * w.hall) * (1 - 0.42 * w.reading)); // calmer while there is something to read
  lv(SLOT.hall + 3, (0.15 + 0.85 * w.hall) * (1 - 0.35 * w.reading));
  lv(SLOT.hall + 4, w.hall * (0.1 + 0.9 * w.model));
  lv(SLOT.exit, w.hall * (0.06 + 0.94 * w.exitLight));
}
