// One description of the hillside, shared by the 3D scene and the flat SVG drawing.
// Pure data and layout maths, so it is safe to import on the server.

export const FH = 0.66; // height of one floor
export const DEPTH = 1.3; // depth of a house
export const RISE = 1.05; // how much each terrace climbs
export const GAP = 2.3; // distance between terraces
export const ROWS = 6;

export const heightOf = (b) => b.floors * FH + 0.38;

/**
 * Building types. Each is modelled once in 3D and instanced, so the hillside stays light.
 * Roof extras are things you really see on Amman roofs: tanks, solar heaters, dishes,
 * stair towers and the rebar left sticking up for a floor that has not been built yet.
 */
export const variants = [
  { w: 1.4, cols: 2, floors: 1, roof: ["tank"] },
  { w: 1.8, cols: 3, floors: 1, roof: ["solar", "dish"] },
  { w: 1.1, cols: 2, floors: 1, roof: ["rebar"] },
  { w: 1.2, cols: 2, floors: 2, roof: ["tank"] },
  { w: 1.0, cols: 1, floors: 2, door: true, shutters: true, roof: ["solar"] },
  { w: 1.6, cols: 3, floors: 2, door: true, roof: ["tank", "dish"] },
  { w: 1.4, cols: 2, floors: 3, balcony: true, roof: ["rebar"] },
  { w: 1.9, cols: 3, floors: 3, door: true, balcony: true, roof: ["stairs", "tank"] },
  { w: 1.1, cols: 2, floors: 2, roof: ["solar", "dish"] },
  { w: 1.5, cols: 2, floors: 4, balcony: true, roof: ["stairs"] },
  { w: 1.7, cols: 3, floors: 3, roof: ["rebar", "tank"] },
  { w: 0.9, cols: 1, floors: 3, door: true, roof: ["dish"] },
  { w: 1.3, cols: 1, floors: 2, door: true, shutters: true, roof: ["tank"] },
  { w: 1.6, cols: 3, floors: 4, door: true, balcony: true, roof: ["tank", "stairs"] },
].map((v, i) => ({ ...v, variant: i, h: heightOf(v) }));

// Limestone tints (multiplied over the stone texture)
export const TINTS = ["#f6ecd6", "#ead9b8", "#e8cdb8", "#dcd2c9", "#f1e2c9"];

// x = position across the hill, row = terrace (0 is nearest)
export const landmarks = [
  { id: "marj-al-hamam", label: "Marj Al-Hamam", note: "Project 1", href: "#marj-al-hamam", x: -3.1, row: 1, w: 1.9, cols: 3, floors: 3, ground: "shop", light: "#ffb545", door: "#146b56" },
  { id: "am-agency", label: "AM Agency", note: "Project 2", href: "#am-agency", x: 2.7, row: 2, w: 1.6, cols: 3, floors: 4, ground: "lobby", style: "modern", light: "#8fd8ff", door: "#2a3048" },
  { id: "yours", label: "Your business", note: "Empty plot", href: "#contact", x: 1.2, row: 0, w: 1.7, cols: 3, floors: 2, empty: true, light: "#ffd98a", door: "#146b56" },
].map((b) => ({ ...b, h: heightOf(b) }));

export function random(seed) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

export const spacingOf = (b) => Math.min(0.56, Math.max(0.36, (b.w - 0.36) / b.cols));
export const hasDoor = (b) => Boolean(b.door) && !b.ground && b.cols % 2 === 1 && b.floors >= 2;

/** Window slots, as centre offset `dx` and bottom edge `y`, measured from the house base. */
export function windowsFor(b) {
  const sp = spacingOf(b);
  const mid = (b.cols - 1) / 2;
  const list = [];
  for (let r = b.ground ? 1 : 0; r < b.floors; r++)
    for (let c = 0; c < b.cols; c++) {
      if (r === 0 && hasDoor(b) && c === mid) continue;
      list.push({ dx: (c - mid) * sp, y: 0.3 + r * FH, row: r });
    }
  return list;
}

const MAX_FLOORS = [1, 2, 3, 3, 4, 4]; // low in front, taller behind, so the landmarks stay visible

export function makeHouses() {
  const rand = random(1987);
  const houses = [];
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

export const base = (b) => [b.x, b.row * RISE, -b.row * GAP];

/** Street lamp positions: one line along the front of every terrace. */
export function makeLamps() {
  const rand = random(77);
  const lamps = [];
  for (let row = 0; row < ROWS; row++)
    for (let x = -14 + rand() * 2; x < 14; x += 2.8 + rand() * 0.8)
      lamps.push([x, row * RISE, -row * GAP + 1.38]);
  return lamps;
}
