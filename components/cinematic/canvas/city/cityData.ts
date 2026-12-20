/**
 * The city, generated: rolling jabals (hills) and wadis (valleys), circular streets winding around
 * the hills, valley roads, and thousands of low limestone apartment blocks aligned with the slope —
 * the way Amman covers its hills. Deterministic: the same city on every visit.
 */
import { rng } from "../geometry";

/** Hills: [x, z, radius, height]. Our studio sits on the first one. */
const HILLS: [number, number, number, number][] = [
  [0, 60, 170, 74],
  [-430, -540, 270, 52],
  [390, -720, 300, 60],
  [-920, -1120, 430, 92],
  [160, -1260, 390, 70],
  [900, -1500, 500, 106],
  [-260, -2050, 620, 122],
  [1320, -880, 460, 80],
  [-1420, -620, 430, 76],
  [620, -2650, 820, 150],
  [-1700, -2300, 700, 130],
  [1900, -2100, 700, 120],
];
const VALLEY = -78;

function hash2(x: number, z: number) {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function vnoise(x: number, z: number) {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const xf = x - xi;
  const zf = z - zi;
  const u = xf * xf * (3 - 2 * xf);
  const v = zf * zf * (3 - 2 * zf);
  const a = hash2(xi, zi);
  const b = hash2(xi + 1, zi);
  const c = hash2(xi, zi + 1);
  const d = hash2(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** Ground height (metres) at a point of the city. */
export function terrainHeight(x: number, z: number) {
  let h = VALLEY;
  for (const [cx, cz, r, ht] of HILLS) {
    const d2 = ((x - cx) ** 2 + (z - cz) ** 2) / (r * r);
    h += ht * Math.exp(-d2);
  }
  h += (vnoise(x * 0.004, z * 0.004) - 0.5) * 16 + (vnoise(x * 0.015, z * 0.015) - 0.5) * 5;
  return h;
}

/** Downhill direction (normalised gradient) — buildings line up with the contour across it. */
export function slope(x: number, z: number) {
  const e = 4;
  const gx = (terrainHeight(x + e, z) - terrainHeight(x - e, z)) / (2 * e);
  const gz = (terrainHeight(x, z + e) - terrainHeight(x, z - e)) / (2 * e);
  return { gx, gz, steep: Math.hypot(gx, gz) };
}

/** Valley roads (polylines on the wadi floors), where the traffic runs. */
export const VALLEY_ROADS: [number, number][][] = [
  [[-1600, -300], [-900, -330], [-420, -300], [-120, -250], [260, -330], [700, -420], [1200, -380], [1800, -460]],
  [[-60, -240], [-20, -520], [60, -820], [-40, -1100], [20, -1600], [-120, -2300]],
  [[700, -420], [620, -900], [520, -1080], [420, -1500], [380, -2100]],
  [[-420, -300], [-640, -780], [-700, -1500], [-980, -1700], [-1500, -1550]],
];

/** Ring streets around the hills: [hill index, radius]. */
const RINGS: [number, number][] = [
  [1, 140], [1, 230], [2, 150], [2, 260], [3, 220], [3, 360], [4, 180], [4, 300], [5, 260], [7, 220], [8, 240],
];

function distToSegment(px: number, pz: number, ax: number, az: number, bx: number, bz: number) {
  const dx = bx - ax;
  const dz = bz - az;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

function nearRoad(x: number, z: number, margin: number) {
  for (const road of VALLEY_ROADS)
    for (let i = 0; i < road.length - 1; i++) if (distToSegment(x, z, road[i][0], road[i][1], road[i + 1][0], road[i + 1][1]) < margin + 6) return true;
  for (const [hi, r] of RINGS) {
    const [cx, cz] = HILLS[hi];
    if (Math.abs(Math.hypot(x - cx, z - cz) - r) < margin + 4) return true;
  }
  return false;
}

/** Plots kept clear for the three landmark buildings and the twin towers. */
export const LANDMARK_PLOTS: { x: number; z: number; r: number }[] = [
  { x: -150, z: -330, r: 26 },
  { x: 175, z: -420, r: 26 },
  { x: 30, z: -230, r: 30 },
  { x: 420, z: -1350, r: 50 },
];

export interface CityBuilding {
  x: number;
  z: number;
  y: number;
  w: number;
  d: number;
  h: number;
  rot: number;
  seed: number;
  lit: number;
  shop: number;
  tint: [number, number, number];
}

// limestone shades, the odd unpainted concrete and a rare whitewash (linear-ish albedo)
const TINTS: [number, number, number][] = [
  [0.62, 0.56, 0.46],
  [0.68, 0.62, 0.52],
  [0.58, 0.54, 0.48],
  [0.72, 0.68, 0.6],
  [0.5, 0.48, 0.45],
  [0.64, 0.58, 0.5],
  [0.42, 0.41, 0.4],
];

/** Apartment blocks over the visible wedge of the city. `density` 1 = full. */
export function makeBuildings(density: number): CityBuilding[] {
  const rand = rng(1987);
  const out: CityBuilding[] = [];
  const step = 15;
  for (let z = -48; z > -2100; z -= step * (1 + Math.max(0, -z - 300) / 1800)) {
    const span = 120 + -z * 0.95;
    const sz = step * (1 + Math.max(0, -z - 300) / 1800);
    for (let x = -span; x < span; x += sz) {
      if (rand() > density) {
        rand();
        rand();
        continue;
      }
      const px = x + (rand() - 0.5) * sz * 0.7;
      const pz = z + (rand() - 0.5) * sz * 0.7;
      // keep the near field under the studio window clear of tall blocks
      if (pz > -40 && Math.abs(px) < 30) continue;
      if (LANDMARK_PLOTS.some((p) => Math.hypot(px - p.x, pz - p.z) < p.r)) continue;
      if (nearRoad(px, pz, 4)) continue;
      const s = slope(px, pz);
      if (s.steep > 0.9) continue;
      const w = 9 + rand() * 11;
      const d = 9 + rand() * 9;
      const valley = terrainHeight(px, pz) < VALLEY + 18;
      const floors = Math.round(3 + rand() * 3 + (valley ? rand() * 4 : 0) + (rand() < 0.05 ? 4 : 0));
      // on a slope the downhill side shows extra floors: the base sinks into the hill
      const drop = Math.min(10, s.steep * Math.max(w, d));
      const ground = terrainHeight(px, pz);
      const h = floors * 3.1 + 1.1 + drop;
      const rot = Math.atan2(s.gx, s.gz) + (rand() - 0.5) * 0.25;
      const tint = TINTS[Math.floor(rand() * TINTS.length)];
      const v = 0.9 + rand() * 0.2;
      out.push({
        x: px,
        z: pz,
        y: ground - drop - 0.5,
        w,
        d,
        h,
        rot,
        seed: rand() * 1000,
        lit: 0.12 + rand() * 0.38,
        shop: valley || rand() < 0.15 ? 1 : 0,
        tint: [tint[0] * v, tint[1] * v, tint[2] * v],
      });
    }
  }
  return out;
}

/** Street lights along the ring streets and valley roads: [x, y, z, warmth]. */
export function makeStreetLights(): number[] {
  const out: number[] = [];
  const rand = rng(77);
  for (const road of VALLEY_ROADS)
    for (let i = 0; i < road.length - 1; i++) {
      const [ax, az] = road[i];
      const [bx, bz] = road[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      for (let s = 0; s < len; s += 22) {
        const t = s / len;
        const x = ax + (bx - ax) * t;
        const z = az + (bz - az) * t;
        for (const side of [-1, 1]) {
          const nx = (-(bz - az) / len) * 9 * side;
          const nz = ((bx - ax) / len) * 9 * side;
          out.push(x + nx, terrainHeight(x + nx, z + nz) + 8, z + nz, rand() < 0.65 ? 1 : 0);
        }
      }
    }
  for (const [hi, r] of RINGS) {
    const [cx, cz] = HILLS[hi];
    const n = Math.floor((2 * Math.PI * r) / 28);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rand() * 0.02;
      const x = cx + Math.cos(a) * r;
      const z = cz + Math.sin(a) * r;
      if (z > -60) continue;
      out.push(x, terrainHeight(x, z) + 7, z, rand() < 0.55 ? 1 : 0);
    }
  }
  // the dense grid of small streets: scattered lamps between the blocks
  for (let i = 0; i < 2600; i++) {
    const z = -60 - rand() ** 0.8 * 1900;
    const span = 120 + -z * 0.95;
    const x = (rand() * 2 - 1) * span;
    out.push(x, terrainHeight(x, z) + 6, z, rand() < 0.5 ? 1 : 0);
  }
  return out;
}

/** Car lights on the valley roads: [ax, ay, az, bx, by, bz, phase, speed, kind]. kind 1 = head (white), 0 = tail (red). */
export function makeTraffic(): number[] {
  const out: number[] = [];
  const rand = rng(4242);
  for (const road of VALLEY_ROADS)
    for (let i = 0; i < road.length - 1; i++) {
      const [ax, az] = road[i];
      const [bx, bz] = road[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      const cars = Math.floor(len / 60);
      for (let c = 0; c < cars; c++) {
        const dir = rand() < 0.5 ? 1 : -1;
        const lane = 2.2 * dir;
        const nx = (-(bz - az) / len) * lane;
        const nz = ((bx - ax) / len) * lane;
        const a = [ax + nx, terrainHeight(ax, az) + 1.2, az + nz];
        const b = [bx + nx, terrainHeight(bx, bz) + 1.2, bz + nz];
        const [from, to] = dir === 1 ? [a, b] : [b, a];
        out.push(...from, ...to, rand(), (8 + rand() * 6) / len, rand() < 0.5 ? 1 : 0);
      }
    }
  return out;
}

/** Glittering far suburbs on the distant hills: [x, y, z, warmth]. */
export function makeFarLights(count: number): number[] {
  const out: number[] = [];
  const rand = rng(9001);
  for (let i = 0; i < count; i++) {
    const z = -1700 - rand() ** 0.7 * 3800;
    const span = 900 + -z * 0.9;
    const x = (rand() * 2 - 1) * span;
    const y = terrainHeight(x, z) + 3 + rand() * 14;
    out.push(x, y, z, rand());
  }
  return out;
}
