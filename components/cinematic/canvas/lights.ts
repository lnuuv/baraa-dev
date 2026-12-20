/**
 * Every architectural light in the world, by slot. Static positions; levels follow the film
 * (corridor lights switching on one by one, project worlds brightening as the camera arrives,
 * the hall flooding light through the opening doors). Colours are linear RGB.
 *
 * Colour temperatures: 2700 K tungsten (1.0, 0.66, 0.4), 3000 K (1.0, 0.74, 0.5), 4000 K (1.0, 0.86, 0.72).
 */
import { CORRIDOR, FIGURE, OPENINGS, ZONE } from "@/lib/cinematic/layout";
import { world } from "@/lib/world";
import { MAX_LIGHTS, setLight, setLightLevel, type ArchLight } from "./materials/arch";

const W2700: [number, number, number] = [1, 0.62, 0.36];
const W3000: [number, number, number] = [1, 0.72, 0.48];
const W4000: [number, number, number] = [1, 0.86, 0.72];

export const SLOT = {
  torch: 0,
  rim: 1,
  fill: 2,
  corridor: 3, // 3 … 13
  room: 14, // 14, 15
  dairy: 16, // 16 … 21
  agency: 22, // 22 … 27
  site: 28, // 28 … 31
  hall: 32, // 32 … 35
  spill: 36,
  windows: 37, // 37 … 39: each display opening spills its world's light onto the corridor floor
} as const;

export const CORRIDOR_LIGHT_X = Array.from({ length: 11 }, (_, i) => CORRIDOR.x0 + 2.5 + i * 5);

const [dairyX, agencyX, siteX] = OPENINGS.map((o) => o.x);
const C = ZONE.corridor | ZONE.figure;

export const LIGHTS: Record<number, ArchLight> = {
  [SLOT.torch]: { pos: [FIGURE.x - 5.5, 3.2, -1.3], dir: [1, -0.3, 0.2], color: [1, 0.93, 0.84], intensity: 0, range: 16, outer: 7.5, inner: 3, zone: ZONE.figure | ZONE.corridor },
  [SLOT.rim]: { pos: [FIGURE.x + 2.2, 2.3, 0.4], dir: [-1, -0.15, -0.1], color: W3000, intensity: 14, range: 6, outer: 60, inner: 20, zone: ZONE.figure },
  [SLOT.fill]: { pos: [FIGURE.x - 7, 4.3, 0.5], dir: [1, -0.45, -0.05], color: W4000, intensity: 5, range: 13, outer: 22, inner: 8, zone: ZONE.figure | ZONE.corridor },
  // the studio: a pendant over the desk and a floor uplighter in the far corner
  [SLOT.room]: { pos: [-1.95, 2.32, -3.35], dir: [0, -1, 0.08], color: W2700, intensity: 7, range: 6.5, outer: 62, inner: 22, zone: ZONE.room },
  [SLOT.room + 1]: { pos: [3.7, 1.78, 2.95], dir: [-0.15, 1, -0.2], color: W2700, intensity: 9, range: 6, outer: 78, inner: 35, zone: ZONE.room },

  // Al-Ban Marj Al-Hamam: warm, fresh, clean — a lit shop in a stone courtyard
  [SLOT.dairy]: { pos: [dairyX - 2.5, 3.4, 18.5], color: W3000, intensity: 26, range: 10, zone: ZONE.dairy },
  [SLOT.dairy + 1]: { pos: [dairyX + 2.5, 3.4, 18.5], color: W3000, intensity: 26, range: 10, zone: ZONE.dairy },
  [SLOT.dairy + 2]: { pos: [dairyX - 2.6, 3.28, 14.8], dir: [0, -1, -0.25], color: W3000, intensity: 18, range: 8, outer: 55, inner: 22, zone: ZONE.dairy },
  [SLOT.dairy + 3]: { pos: [dairyX + 2.6, 3.28, 14.8], dir: [0, -1, -0.25], color: W3000, intensity: 18, range: 8, outer: 55, inner: 22, zone: ZONE.dairy },
  [SLOT.dairy + 4]: { pos: [dairyX - 4.3, 0.15, 9.4], dir: [-0.15, 1, 0.2], color: W2700, intensity: 16, range: 8, outer: 32, inner: 12, zone: ZONE.dairy },
  [SLOT.dairy + 5]: { pos: [dairyX + 5.0, 0.15, 19.6], dir: [0.1, 1, 0.2], color: W2700, intensity: 16, range: 8, outer: 32, inner: 12, zone: ZONE.dairy },

  // AM Agency: cool, saturated accents — violet and magenta against black cladding
  [SLOT.agency]: { pos: [agencyX, 3.05, 14.2], dir: [0, -1, 0.15], color: [0.62, 0.42, 1], intensity: 40, range: 9, outer: 62, inner: 24, zone: ZONE.agency },
  [SLOT.agency + 1]: { pos: [agencyX - 4, 4.6, 8.5], dir: [0.35, -0.4, 1], color: [0.62, 0.74, 1], intensity: 44, range: 13, outer: 38, inner: 14, zone: ZONE.agency },
  [SLOT.agency + 2]: { pos: [agencyX + 4.6, 0.12, 13.2], dir: [-0.25, 1, 0.25], color: [1, 0.3, 0.78], intensity: 22, range: 9, outer: 34, inner: 12, zone: ZONE.agency },
  [SLOT.agency + 3]: { pos: [agencyX - 3.6, 0.1, 9.2], dir: [0.1, 1, 0.3], color: [0.5, 0.62, 1], intensity: 12, range: 8, outer: 45, inner: 18, zone: ZONE.agency },
  [SLOT.agency + 4]: { pos: [agencyX + 5.8, 8.2, 8], dir: [-0.45, -1, 0.6], color: W4000, intensity: 46, range: 16, outer: 34, inner: 12, zone: ZONE.agency },
  [SLOT.agency + 5]: { pos: [agencyX, 2.95, 18.5], dir: [0, -1, 0.05], color: [0.86, 0.8, 1], intensity: 34, range: 8, outer: 70, inner: 30, zone: ZONE.agency },

  // the construction site: hard, warm work lights
  [SLOT.site]: { pos: [siteX - 4, 2.6, 8], dir: [0.6, -0.25, 1], color: [1, 0.7, 0.4], intensity: 70, range: 18, outer: 34, inner: 12, zone: ZONE.site },
  [SLOT.site + 1]: { pos: [siteX + 4.5, 3.2, 9], dir: [-0.7, -0.3, 1], color: [1, 0.66, 0.36], intensity: 55, range: 18, outer: 30, inner: 10, zone: ZONE.site },
  [SLOT.site + 2]: { pos: [siteX, 3.4, 14], color: [1, 0.6, 0.3], intensity: 16, range: 9, zone: ZONE.site },
  [SLOT.site + 3]: { pos: [siteX, 4.1, CORRIDOR.z1 - 0.6], dir: [0, -1, 0.3], color: W2700, intensity: 14, range: 7, outer: 55, inner: 25, zone: ZONE.corridor | ZONE.site },

  // the bright hall beyond the end wall
  [SLOT.hall]: { pos: [66, 10, -4], color: W4000, intensity: 0, range: 26, zone: ZONE.hall },
  [SLOT.hall + 1]: { pos: [66, 10, 4], color: W4000, intensity: 0, range: 26, zone: ZONE.hall },
  [SLOT.hall + 2]: { pos: [78, 10, -4], color: W4000, intensity: 0, range: 26, zone: ZONE.hall },
  [SLOT.hall + 3]: { pos: [78, 10, 4], color: W4000, intensity: 0, range: 26, zone: ZONE.hall },
  [SLOT.spill]: { pos: [CORRIDOR.x1 + 1.5, 2.6, 0], dir: [-1, -0.15, 0], color: W4000, intensity: 0, range: 22, outer: 50, inner: 25, zone: ZONE.corridor | ZONE.figure | ZONE.hall },
};

const WINDOW_TINT: [number, number, number][] = [
  [1, 0.8, 0.58],
  [0.74, 0.56, 1],
  [1, 0.68, 0.42],
];
OPENINGS.forEach((o, i) => {
  LIGHTS[SLOT.windows + i] = { pos: [o.x, 3.3, CORRIDOR.z1 + 1.4], dir: [0, -0.75, -1], color: WINDOW_TINT[i], intensity: 22, range: 9, outer: 58, inner: 22, zone: ZONE.corridor };
});

CORRIDOR_LIGHT_X.forEach((x, i) => {
  LIGHTS[SLOT.corridor + i] = { pos: [x, CORRIDOR.y1 - 0.12, CORRIDOR.z1 - 1.1], dir: [0, -1, 0.42], color: W2700, intensity: 16, range: 9.5, outer: 56, inner: 24, zone: C };
});

/** Current level (0..1) of every slot, for the visible fixtures that belong to the lights. */
export const LEVELS = new Float32Array(MAX_LIGHTS);

/** Writes every light once. */
export function initLights() {
  for (const [slot, l] of Object.entries(LIGHTS)) setLight(Number(slot), l, 0);
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Levels from the film state. Call every frame (cheap: colour writes only). */
export function updateLights() {
  const w = world;
  const lv = (slot: number, level: number, light: ArchLight = LIGHTS[slot]) => {
    LEVELS[slot] = level;
    setLightLevel(slot, light, level);
  };
  // the corridor switches on from the studio end to the far end
  CORRIDOR_LIGHT_X.forEach((_, i) => {
    const at = (i / CORRIDOR_LIGHT_X.length) * 0.85;
    const near = i >= CORRIDOR_LIGHT_X.length - 3 ? 1 - 0.8 * w.focus : 1;
    lv(SLOT.corridor + i, (0.04 + 0.96 * smooth(at, at + 0.15, w.lights)) * near);
  });
  lv(SLOT.room, 1);
  lv(SLOT.room + 1, 1);
  lv(SLOT.rim, 0.3 + 0.7 * w.name);
  lv(SLOT.fill, (0.35 + 0.65 * w.lights) * (1 - 0.6 * w.focus));
  lv(SLOT.torch, w.spot);
  for (let i = 0; i < 6; i++) lv(SLOT.dairy + i, w.p1);
  for (let i = 0; i < 6; i++) lv(SLOT.agency + i, w.p2);
  for (let i = 0; i < 3; i++) lv(SLOT.site + i, w.p3);
  lv(SLOT.windows, 0.25 + 0.75 * w.p1);
  lv(SLOT.windows + 1, 0.25 + 0.75 * w.p2);
  lv(SLOT.windows + 2, 0.2 + 0.6 * w.p3);
  lv(SLOT.site + 3, 0.3 + 0.7 * w.lights);
  for (let i = 0; i < 4; i++) lv(SLOT.hall + i, 0.15 + 0.85 * w.hall, HALL_LIGHT[i]);
  lv(SLOT.spill, w.doors * (0.4 + 0.6 * w.hall), SPILL_LIGHT);
}

const HALL_LIGHT = [0, 1, 2, 3].map((i) => ({ ...LIGHTS[SLOT.hall + i], intensity: 160 }));
const SPILL_LIGHT = { ...LIGHTS[SLOT.spill], intensity: 120 };
