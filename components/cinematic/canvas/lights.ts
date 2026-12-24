/**
 * Every architectural light in the world, by slot. Levels follow the film: the corridor's torches
 * lighting one after another, the lines of light that call before each window, streets brightening
 * as the camera turns to them, the room's wash rising up the wall. Colours are linear RGB.
 *
 * Only one street is ever in view, so the three streets and the garden lane share six slots.
 *
 * Colour temperatures: fire about 1900 K, 2700 K tungsten (1.0, 0.66, 0.4), 3000 K (1.0, 0.74, 0.5),
 * 4000 K (1.0, 0.86, 0.72).
 */
import { cameraTrack } from "@/lib/cinematic/camera";
import { CALLING, CORRIDOR, EXIT_DOOR, FIGURE, HALL, OPENINGS, STREET, WALL, ZONE } from "@/lib/cinematic/layout";
import { WATCH } from "@/lib/cinematic/stones";
import { world } from "@/lib/world";
import { setCue, setLight, setLightLevel, setTorches, setTorchLevel, type ArchLight } from "./materials/arch";

type RGB = [number, number, number];
const FIRE: RGB = [1, 0.52, 0.215];
const W2700: RGB = [1, 0.62, 0.36];
const W3000: RGB = [1, 0.72, 0.48];
const W4000: RGB = [1, 0.86, 0.72];

/** The colour that calls before each window: green, violet, red. */
export const CUE: readonly RGB[] = [
  [0.03, 0.85, 0.3],
  [0.42, 0.1, 1],
  [1, 0.045, 0.03],
];

/**
 * The torches: iron brackets, few and far apart, now on one wall and now on the other, each alone in its
 * pool of light with darkness before and behind it. Only the last place has two: they stand beside the
 * developer and burn low until the light reaches him. `z` is the flame, `place` its number in TORCH_X.
 */
const PLACES: readonly (readonly [x: number, walls: readonly (1 | -1)[]])[] = [
  [14, [1]],
  [37.5, [-1]],
  [61.5, [1]],
  [80.2, [-1]],
  [88.6, [-1, 1]],
];
const TORCH_X = PLACES.map(([x]) => x);
export const TORCH_Y = 2.36;
export const TORCH_OUT = 0.42;
export const TORCHES = PLACES.flatMap(([x, walls], place) => walls.map((wall) => ({ x, z: wall > 0 ? CORRIDOR.z1 - TORCH_OUT : CORRIDOR.z0 + TORCH_OUT, wall, place })));

export const SLOT = {
  torch: 0,
  rim: 1,
  fill: 2,
  room: 3, // 3, 4
  street: 5, // 5 … 10
  niche: 11, // the wall opposite the window that is being approached
  hall: 12, // 12 … 16
  back: 17, // the light on the wall at the far end
  exit: 18,
  stone: 19, // on the stone that is being read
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

/** A slot a street does not use. */
const UNLIT: ArchLight = { pos: [0, 0, 0], color: [0, 0, 0], intensity: 0, range: 1, zone: 0 };

/**
 * Lights of each street, x from the window's centre and z from the front of the featured building
 * (negative: out on the forecourt), then of the garden lane.
 */
const STREETS: ArchLight[][] = [
  // Al-Ban Marj Al-Hamam: warm light behind glass at the end of a dark street
  [
    { pos: [-3.4, 3.5, 5.2], color: W2700, intensity: 46, range: 9, zone: D },
    { pos: [3.4, 3.5, 5.2], color: W2700, intensity: 34, range: 8, zone: D },
    // what falls out through the glass onto the steps, and no further
    { pos: [-1.6, 3.9, -0.9], dir: [0, -1, -0.45], color: [1, 0.7, 0.42], intensity: 34, range: 8.5, outer: 62, inner: 14, zone: D },
    // one low lamp grazes the stone at the side of the door; the rest of the house stays in the night
    { pos: [-8.6, 0.25, -2.6], dir: [0.05, 1, 0.5], color: W2700, intensity: 34, range: 9, outer: 34, inner: 6, zone: D },
    UNLIT,
    UNLIT,
  ],
  // AM Agency: violet light behind glass, and hardly more than the outline of the house around it
  [
    { pos: [-3.8, 3.4, 4.6], color: [0.55, 0.32, 1], intensity: 26, range: 9, zone: A },
    { pos: [4.6, 3.4, 4.6], color: [0.8, 0.34, 1], intensity: 20, range: 8, zone: A },
    { pos: [0, 3.9, -1.2], dir: [0, -1, -0.4], color: [0.5, 0.26, 1], intensity: 34, range: 9, outer: 64, inner: 16, zone: A },
    // two edges of colour on the dark boxes above
    { pos: [-10.6, 0.3, -5], dir: [0.2, 1, 0.55], color: [0.4, 0.2, 1], intensity: 120, range: 17, outer: 26, inner: 5, zone: A },
    { pos: [10.6, 0.3, -5], dir: [-0.2, 1, 0.5], color: [1, 0.16, 0.6], intensity: 80, range: 17, outer: 26, inner: 5, zone: A },
    UNLIT,
  ],
  // the building that is not there yet: the darkest of the three. One small lamp under the banner, an
  // ember glowing somewhere deep between the columns, and the night on the edges of the rest
  [
    { pos: [4.5, 1.4, -5.4], dir: [0, 1, 1.05], color: [1, 0.72, 0.46], intensity: 60, range: 10, outer: 40, inner: 4, zone: S },
    { pos: [-1.6, 2.4, 8.2], color: [1, 0.34, 0.1], intensity: 13, range: 11, zone: S },
    { pos: [15, 15, -9], dir: [-0.75, -0.62, 0.9], color: [0.3, 0.42, 0.85], intensity: 150, range: 38, outer: 40, inner: 8, zone: S },
    UNLIT,
    UNLIT,
    UNLIT,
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
  [SLOT.stone]: { pos: [WATCH[0] + 0.3, WATCH[1] + 1.5, WATCH[2] - 1.5], dir: [1, -0.3, 0.3], color: [1, 0.86, 0.68], intensity: 11, range: 11, outer: 15, inner: 3, zone: ZONE.corridor },
};
const NICHES: ArchLight[] = OPENINGS.map((o) => ({ pos: [o.x, 3.9, 0.9], dir: [0, -0.62, 1], color: W2700, intensity: 13, range: 8, outer: 62, inner: 14, zone: ZONE.corridor }));
LIGHTS[SLOT.niche] = NICHES[0];
let shared = -1;
let bay = 0;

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
  setTorches(TORCH_X, TORCH_Y + 0.3, CORRIDOR.z1 - TORCH_OUT - 0.14, 9.5, FIRE, 13);
  for (const [slot, l] of Object.entries(LIGHTS)) setLight(Number(slot), l, 0);
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** A slow breath, for lamps that are simply alive (the hazard lamps of the building site). */
export const pulse = (offset = 0) => 0.5 - 0.5 * Math.cos((world.clock * 0.35 + offset) * Math.PI * 2);

/**
 * The call before a window: the arches towards it light one after the other and stay lit, the window's
 * own frame answers with two flashes, and everything fades together into a breath of darkness. The
 * whole corridor brightens once and the frame twice in a round: under three flashes in any second.
 * With ambient motion paused it is the scroll that makes it run.
 */
const ROUND = 2.4; // seconds
export const CALL = new Float32Array(4);
function call(level: number) {
  const t = world.paused ? (world.time * 1.3) % ROUND : world.clock % ROUND;
  const out = 1 - smooth(1.45, 2.1, t);
  for (let i = 0; i < 3; i++) CALL[i] = level * smooth(0.05 + i * 0.2, 0.2 + i * 0.2, t) * out;
  const first = smooth(0.62, 0.72, t) * (1 - 0.8 * smooth(0.78, 0.98, t));
  const second = smooth(1.08, 1.18, t);
  CALL[3] = level * Math.max(first, second) * out;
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
  // is revealed, and all of them step back a little while a window calls
  const cues = [w.cue1, w.cue2, w.cue3];
  const calling = Math.max(...cues);
  const n = TORCH_X.length;
  TORCHES.forEach((t, i) => {
    const at = (t.place / n) * 0.86;
    const lit = smooth(at, at + 0.13, w.lights);
    let burn = lit;
    if (t.x > FIGURE.x - 6) burn *= 0.1 + 0.9 * w.reveal;
    else if (t.x > FIGURE.x - 14) burn *= 0.45 + 0.55 * w.reveal;
    FLAMES[i] = burn;
    setTorchLevel(t.place, t.wall > 0, burn * flicker(i) * (1 - 0.35 * calling));
  });
  lv(SLOT.room, 1);
  lv(SLOT.room + 1, 1);

  const which = Math.max(0, cues.indexOf(calling));
  call(calling);
  setCue([...CALLING[which], OPENINGS[which].x], CUE[which] as RGB, CALL, 15);

  // the wall opposite the window ahead
  const next = Math.min(street, 2);
  if (next !== bay) {
    bay = next;
    LIGHTS[SLOT.niche] = NICHES[bay];
    setLight(SLOT.niche, NICHES[bay], 0);
  }
  const since = bounds && next > 0 ? smooth(bounds[next - 1], bounds[next - 1] + 1, w.time) : 1;
  lv(SLOT.niche, smooth(0.3, 0.8, w.lights) * since * (1 - w.reveal));
  const level = street < 3 ? [w.p1, w.p2, w.p3][street] : w.lane;
  for (let i = 0; i < 6; i++) lv(SLOT.street + i, level);

  lv(SLOT.back, w.back * (1 - 0.9 * smooth(0.55, 0.95, w.wall)));
  lv(SLOT.rim, w.reveal);
  lv(SLOT.fill, w.reveal);
  lv(SLOT.torch, w.spot);

  const seen = w.wall > 0.001 ? 1 : 0; // (as long as the wall stands nobody sees the last room)
  for (let i = 0; i < 3; i++) lv(SLOT.hall + i, seen * (0.18 + 0.82 * w.hall) * (1 - 0.42 * w.reading)); // calmer while there is something to read
  lv(SLOT.hall + 3, seen * (0.15 + 0.85 * w.hall) * (1 - 0.35 * w.reading));
  lv(SLOT.hall + 4, w.hall * (0.1 + 0.9 * w.model));
  // a soft beam from beside the visitor rests wherever the lens is looking among the stones
  const hanging = smooth(0.82, 1, w.wall) * (1 - smooth(0, 0.25, w.rubble));
  if (hanging > 0) {
    const { yaw, pitch } = cameraTrack().sample(w.time);
    const [x, y, z] = LIGHTS[SLOT.stone].pos;
    const far = 4.1;
    LIGHTS[SLOT.stone].dir = [
      WATCH[0] - Math.sin(yaw) * Math.cos(pitch) * far - x,
      WATCH[1] + Math.sin(pitch) * far - y,
      WATCH[2] - Math.cos(yaw) * Math.cos(pitch) * far - z,
    ];
    setLight(SLOT.stone, LIGHTS[SLOT.stone], hanging);
  } else lv(SLOT.stone, 0);
  lv(SLOT.exit, w.hall * (0.06 + 0.94 * w.exitLight));
}
