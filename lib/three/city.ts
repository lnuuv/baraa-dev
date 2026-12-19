// One description of the Amman hillside, shared by the WebGL light-city and the flat SVG fallback.
// Pure data and layout maths, so it is safe to import on the server.

export const FH = 0.66; // height of one floor
export const DEPTH = 1.3; // depth of a house
export const RISE = 1.05; // how much each terrace climbs
export const GAP = 2.3; // distance between terraces
export const ROWS = 6;

export interface Footprint {
  w: number;
  cols: number;
  floors: number;
  door?: boolean | string;
  ground?: "shop" | "lobby";
}

export interface House extends Footprint {
  id: string;
  h: number;
  x: number;
  row: number;
  tint: number;
  lit: boolean;
  warm: number;
}

export interface Landmark extends Footprint {
  id: "marj-al-hamam" | "am-agency" | "yours";
  /** 1-based id used by the shader to light a hovered landmark. */
  index: 1 | 2 | 3;
  href: string;
  h: number;
  x: number;
  row: number;
  light: string;
  tone: "warm" | "cool";
  empty?: boolean;
}

export const heightOf = (b: Footprint) => b.floors * FH + 0.38;

/** Building types: low stone houses, one to four floors, like the hills around Amman. */
export const variants = [
  { w: 1.4, cols: 2, floors: 1 },
  { w: 1.8, cols: 3, floors: 1 },
  { w: 1.1, cols: 2, floors: 1 },
  { w: 1.2, cols: 2, floors: 2 },
  { w: 1.0, cols: 1, floors: 2, door: true },
  { w: 1.6, cols: 3, floors: 2, door: true },
  { w: 1.4, cols: 2, floors: 3 },
  { w: 1.9, cols: 3, floors: 3, door: true },
  { w: 1.1, cols: 2, floors: 2 },
  { w: 1.5, cols: 2, floors: 4 },
  { w: 1.7, cols: 3, floors: 3 },
  { w: 0.9, cols: 1, floors: 3, door: true },
  { w: 1.3, cols: 1, floors: 2, door: true },
  { w: 1.6, cols: 3, floors: 4, door: true },
].map((v, i) => ({ ...v, variant: i, h: heightOf(v) }));

// Limestone tints, used by the flat drawing
export const TINTS = ["#f6ecd6", "#ead9b8", "#e8cdb8", "#dcd2c9", "#f1e2c9"];

// x = position across the hill, row = terrace (0 is nearest)
export const landmarks: Landmark[] = (
  [
    { id: "marj-al-hamam", index: 1, href: "#marj-al-hamam", x: -3.1, row: 1, w: 1.9, cols: 3, floors: 3, ground: "shop", light: "#ffb545", tone: "warm", door: "#146b56" },
    { id: "am-agency", index: 2, href: "#am-agency", x: 2.7, row: 2, w: 1.6, cols: 3, floors: 4, ground: "lobby", light: "#8fd8ff", tone: "cool", door: "#2a3048" },
    { id: "yours", index: 3, href: "#contact", x: 1.2, row: 0, w: 1.7, cols: 3, floors: 2, empty: true, light: "#ffd98a", tone: "warm", door: "#146b56" },
  ] as Omit<Landmark, "h">[]
).map((b) => ({ ...b, h: heightOf(b) }));

/** Deterministic random numbers, so the city is the same on every visit. */
export function random(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

export const spacingOf = (b: Footprint) => Math.min(0.56, Math.max(0.36, (b.w - 0.36) / b.cols));
export const hasDoor = (b: Footprint) => Boolean(b.door) && !b.ground && b.cols % 2 === 1 && b.floors >= 2;

/** Window slots, as centre offset `dx` and bottom edge `y`, measured from the house base. */
export function windowsFor(b: Footprint) {
  const sp = spacingOf(b);
  const mid = (b.cols - 1) / 2;
  const list: { dx: number; y: number; row: number }[] = [];
  for (let r = b.ground ? 1 : 0; r < b.floors; r++)
    for (let c = 0; c < b.cols; c++) {
      if (r === 0 && hasDoor(b) && c === mid) continue;
      list.push({ dx: (c - mid) * sp, y: 0.3 + r * FH, row: r });
    }
  return list;
}

const MAX_FLOORS = [1, 2, 3, 3, 4, 4]; // low in front, taller behind, so the landmarks stay visible

export function makeHouses(): House[] {
  const rand = random(1987);
  const houses: House[] = [];
  for (let row = 0; row < ROWS; row++) {
    const pool = variants.filter((v) => v.floors <= MAX_FLOORS[row]);
    let x = -13 + rand();
    while (x < 13) {
      const v = pool[Math.floor(rand() * pool.length)];
      const cx = x + v.w / 2;
      const clash = landmarks.some(
        // keep the landmarks, and the view of them from the rows in front, clear
        (l) => Math.abs(l.x - cx) < (l.w + v.w) / 2 + 0.12 && (l.row === row || l.row - row === 1)
      );
      const tint = Math.floor(rand() * TINTS.length);
      const lit = rand() < 0.22;
      const warm = Math.floor(rand() * 3);
      if (!clash) houses.push({ ...v, id: `h${houses.length}`, x: cx, row, tint, lit, warm });
      x += v.w + 0.14;
    }
  }
  return houses;
}

export const base = (b: { x: number; row: number }): [number, number, number] => [b.x, b.row * RISE, -b.row * GAP];

/** Street lamp positions: one line along the front of every terrace. */
export function makeLamps(): [number, number, number][] {
  const rand = random(77);
  const lamps: [number, number, number][] = [];
  for (let row = 0; row < ROWS; row++)
    for (let x = -14 + rand() * 2; x < 14; x += 2.8 + rand() * 0.8) lamps.push([x, row * RISE, -row * GAP + 1.38]);
  return lamps;
}
