/**
 * The six shapes the light-particles rebuild themselves into, one per act of the film:
 *
 *   0  The hillside   — Amman at dusk, every house a cluster of window lights (hero, manifesto)
 *   1  Two windows    — the two client projects, one warm and one cool (work)
 *   2  The building   — five floors that switch on one by one (services)
 *   3  The door       — an arched door that swings open (process)
 *   4  The orbit      — a slow ring of tools and ideas (about)
 *   5  The lamp       — one window that you light by writing to me (contact)
 *
 * Every formation has exactly `count` points, so particle i simply travels from its spot in
 * one shape to its spot in the next. Points are sorted left-to-right so each particle travels
 * a short, readable path, and per-particle delays in the shader make the morph feel organic.
 *
 * Brightness lives in the 4th component; a negative value means "cool blue light".
 */
import { DEPTH, ROWS, RISE, GAP, base, landmarks, makeHouses, makeLamps, random, windowsFor, type Footprint } from "./city";

export const FORMATIONS = 6;

export interface FormationData {
  count: number;
  /** One Float32Array (count × 4: x, y, z, signed brightness) per formation. */
  positions: Float32Array[];
  /** count × 4: random, building floor (F2), door part (F3), hillside landmark (F0). */
  meta: Float32Array;
  /** count × 1: lamp part (F5). */
  lamp: Float32Array;
  /** count × 1: id of the lit house window a point belongs to (F0), 0 when it is not one. */
  win: Float32Array;
  /** Where to pin each hillside landmark's HTML sign, in world space. */
  anchors: { id: string; position: [number, number, number] }[];
}

type Rand = () => number;

interface P {
  x: number;
  y: number;
  z: number;
  w: number;
  floor?: number;
  door?: number;
  lamp?: number;
  landmark?: number;
  /** Hillside only: a stable 0–1 id shared by every light of one house window, 0 for the rest. */
  win?: number;
}

type Sampler = (r: Rand) => P;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const range = (r: Rand, a: number, b: number) => lerp(a, b, r());
const pick = <T,>(r: Rand, list: T[]) => list[Math.floor(r() * list.length)];

/** Fill exactly `count` points from weighted samplers. */
function compose(count: number, parts: [number, Sampler][], seed: number): P[] {
  const r = random(seed);
  const total = parts.reduce((s, [w]) => s + w, 0);
  const out: P[] = [];
  parts.forEach(([weight, sample], i) => {
    const n = i === parts.length - 1 ? count - out.length : Math.round((weight / total) * count);
    for (let k = 0; k < n; k++) out.push(sample(r));
  });
  // left to right, with a little vertical order, so morphs read as one flowing sheet of light
  return out.sort((a, b) => a.x + a.y * 0.02 - (b.x + b.y * 0.02));
}

/** A point on the outline of an arched window: bottom edge, two sides, half-circle top. */
function onArch(r: Rand, cx: number, y0: number, w: number, hRect: number, withBottom = true): [number, number] {
  const rad = w / 2;
  const lens = [withBottom ? w : 0, hRect, hRect, Math.PI * rad];
  const total = lens.reduce((a, b) => a + b, 0);
  let t = r() * total;
  if (t < lens[0]) return [cx - rad + t, y0];
  t -= lens[0];
  if (t < lens[1]) return [cx - rad, y0 + t];
  t -= lens[1];
  if (t < lens[2]) return [cx + rad, y0 + t];
  t -= lens[2];
  const a = Math.PI - (t / lens[3]) * Math.PI;
  return [cx + Math.cos(a) * rad, y0 + hRect + Math.sin(a) * rad];
}

/** A random point inside an arched window. */
function inArch(r: Rand, cx: number, y0: number, w: number, hRect: number): [number, number] {
  const rad = w / 2;
  for (;;) {
    const x = cx + range(r, -rad, rad);
    const y = y0 + range(r, 0, hRect + rad);
    if (y <= y0 + hRect || (x - cx) ** 2 + (y - y0 - hRect) ** 2 <= rad * rad) return [x, y];
  }
}

const onSphere = (r: Rand, radius: number): [number, number, number] => {
  const u = r() * 2 - 1;
  const a = r() * Math.PI * 2;
  const s = Math.sqrt(1 - u * u);
  return [Math.cos(a) * s * radius, u * radius, Math.sin(a) * s * radius];
};

const dust = (spread: [number, number, number], lo = 0.03, hi = 0.12, zShift = 0): Sampler => (r) => ({
  x: range(r, -spread[0], spread[0]),
  y: range(r, -spread[1], spread[1]),
  z: range(r, -spread[2], spread[2] * 0.4) + zShift,
  w: range(r, lo, hi),
});

/* ------------------------------------------------------------------ 0 · hillside */

const S = 0.6; // hillside units → world units
const toWorld = (x: number, y: number, z: number): [number, number, number] => [x * S, y * S - 2.05, z * S + 0.4];

function hillside(count: number) {
  const houses = makeHouses();
  type Win = { x: number; y: number; z: number };
  const lit: Win[] = [];
  const dark: Win[] = [];
  const facades: { x0: number; x1: number; y0: number; y1: number; z: number }[] = [];
  const windowsOf = (b: Footprint & { x: number; row: number }) => {
    const [bx, by, bz] = base(b);
    return windowsFor(b).map((w) => ({ x: bx + w.dx, y: by + w.y, z: bz + DEPTH / 2 + 0.01 }));
  };
  for (const h of houses) {
    const [bx, by, bz] = base(h);
    (h.lit ? lit : dark).push(...windowsOf(h));
    facades.push({ x0: bx - h.w / 2, x1: bx + h.w / 2, y0: by, y1: by + h.h, z: bz + DEPTH / 2 });
  }
  const marj = landmarks[0];
  const am = landmarks[1];
  const plot = landmarks[2];
  const marjWins = windowsOf(marj);
  const amWins = windowsOf(am);
  const lamps = makeLamps();

  const window = (list: Win[], lo: number, hi: number, extra: Partial<P> = {}, alive = false): Sampler => (r) => {
    const i = Math.floor(r() * list.length);
    const w = list[i];
    const [x, y, z] = toWorld(w.x + range(r, -0.12, 0.12), w.y + range(r, 0, 0.36), w.z);
    // golden-ratio hashing: neighbouring windows get unrelated ids, the same window always the same one
    const win = alive ? 0.02 + 0.98 * (((i + 1) * 0.6180339887) % 1) : 0;
    return { x, y, z, w: range(r, lo, hi), win, ...extra };
  };

  const outline = (r: Rand, f: (typeof facades)[number], lo: number, hi: number, extra: Partial<P> = {}): P => {
    const wdt = f.x1 - f.x0;
    const hgt = f.y1 - f.y0;
    const t = r() * (wdt + hgt * 2);
    let x: number;
    let y: number;
    if (t < wdt) [x, y] = [f.x0 + t, f.y1];
    else if (t < wdt + hgt) [x, y] = [f.x0, f.y0 + (t - wdt)];
    else [x, y] = [f.x1, f.y0 + (t - wdt - hgt)];
    const [wx, wy, wz] = toWorld(x, y, f.z);
    return { x: wx, y: wy, z: wz, w: range(r, lo, hi), ...extra };
  };

  const landmarkFacade = (b: (typeof landmarks)[number]) => {
    const [bx, by, bz] = base(b);
    return { x0: bx - b.w / 2, x1: bx + b.w / 2, y0: by, y1: by + b.h, z: bz + DEPTH / 2 };
  };
  const marjFacade = landmarkFacade(marj);
  const amFacade = landmarkFacade(am);

  // The empty plot: scaffolding drawn in light, waiting for your business.
  const [px, py, pz] = base(plot);
  const hw = plot.w / 2;
  const zf = pz + DEPTH / 2 + 0.1;
  const scaffold: [number, number, number, number][] = [];
  for (const sx of [-hw, 0, hw]) scaffold.push([px + sx, py, px + sx, py + plot.h]);
  for (let f = 0; f <= plot.floors; f++) scaffold.push([px - hw, py + f * 0.66, px + hw, py + f * 0.66]);
  for (let f = 0; f < plot.floors; f++) {
    scaffold.push([px - hw, py + f * 0.66, px, py + (f + 1) * 0.66]);
    scaffold.push([px + hw, py + f * 0.66, px, py + (f + 1) * 0.66]);
  }

  const parts: [number, Sampler][] = [
    [20, window(lit, 0.75, 1.05, {}, true)],
    [15, window(dark, 0.1, 0.2)],
    [20, (r) => outline(r, pick(r, facades), 0.06, 0.12)],
    [
      9,
      (r) => {
        if (r() < 0.55) {
          const [lx, ly, lz] = pick(r, lamps);
          const [x, y, z] = toWorld(lx + range(r, -0.05, 0.05), ly + 0.74 + range(r, -0.05, 0.05), lz);
          return { x, y, z, w: range(r, 0.6, 0.95) };
        }
        const row = Math.floor(r() * ROWS);
        const [x, y, z] = toWorld(range(r, -14, 14), row * RISE, -row * GAP + 1.15);
        return { x, y, z, w: range(r, 0.04, 0.08) };
      },
    ],
    [7, window(marjWins, 1.0, 1.3, { landmark: 1 })],
    [3, (r) => outline(r, marjFacade, 0.25, 0.4, { landmark: 1 })],
    [7, window(amWins, -1.3, -1.0, { landmark: 2 })],
    [3, (r) => ({ ...outline(r, amFacade, 0.25, 0.4), w: -range(r, 0.25, 0.4), landmark: 2 })],
    [
      5,
      (r) => {
        const [x0, y0, x1, y1] = pick(r, scaffold);
        const t = r();
        const [x, y, z] = toWorld(lerp(x0, x1, t), lerp(y0, y1, t), zf);
        // dashed: skip every other stretch by dimming it
        const dash = Math.floor(t * 9) % 2 === 0 ? 1 : 0.35;
        return { x, y, z, w: 0.42 * dash, landmark: 3 };
      },
    ],
    [
      11,
      (r) => {
        const bright = r() < 0.08;
        return { x: range(r, -11, 11), y: range(r, 1.6, 6.5), z: range(r, -12, -7), w: bright ? range(r, 0.45, 0.7) : range(r, 0.03, 0.2) };
      },
    ],
  ];

  const anchors = landmarks.map((b) => {
    const [bx, by, bz] = base(b);
    return { id: b.id, position: toWorld(bx, by + b.h + 0.3, bz + DEPTH / 2) };
  });

  return { points: compose(count, parts, 11), anchors };
}

/* ------------------------------------------------------------------ 1 · two windows */

function twoWindows(count: number) {
  const W = 2.3;
  const H = 2.2;
  const Y0 = -1.75;
  const side = (r: Rand) => (r() < 0.5 ? -1 : 1);
  const sign = (s: number) => (s < 0 ? 1 : -1); // left window warm, right window cool
  const cx = (s: number) => s * 2.3;
  const parts: [number, Sampler][] = [
    [
      22,
      (r) => {
        const s = side(r);
        const outer = r() < 0.3;
        const [x, y] = onArch(r, cx(s), Y0 - (outer ? 0.12 : 0), W + (outer ? 0.24 : 0), H + (outer ? 0.12 : 0));
        return { x: x + range(r, -0.015, 0.015), y, z: range(r, -0.02, 0.02), w: sign(s) * (outer ? range(r, 0.35, 0.5) : range(r, 0.85, 1.05)) };
      },
    ],
    [
      9,
      (r) => {
        const s = side(r);
        const c = cx(s);
        const t = r();
        let x: number;
        let y: number;
        if (t < 0.5) [x, y] = [c, Y0 + range(r, 0, H + W / 2)];
        else if (t < 0.78) [x, y] = [c + range(r, -W / 2, W / 2), Y0 + H * 0.5];
        else [x, y] = [c + range(r, -W / 2, W / 2), Y0 + H];
        return { x, y, z: 0.01, w: sign(s) * range(r, 0.55, 0.8) };
      },
    ],
    [
      36,
      (r) => {
        const s = side(r);
        const [x, y] = inArch(r, cx(s), Y0, W, H);
        const lift = 1 - (y - Y0) / (H + W / 2);
        return { x, y, z: range(r, -0.08, 0.04), w: sign(s) * (0.16 + 0.34 * lift * r() + 0.08) };
      },
    ],
    [
      8,
      (r) => {
        const s = side(r);
        const a = r() * Math.PI;
        const d = Math.sqrt(r());
        return { x: cx(s) + Math.cos(a) * d * 1.7, y: Y0 - 0.05, z: Math.sin(a) * d * 2.6, w: sign(s) * 0.18 * (1 - d) + 0.0001 * sign(s) };
      },
    ],
    [25, dust([9, 5, 6])],
  ];
  return compose(count, parts, 23);
}

/* ------------------------------------------------------------------ 2 · building */

function building(count: number) {
  const FL = 5;
  const FHb = 0.92;
  const W = 2.8;
  const D = 1.6;
  const Y0 = -2.9;
  const xs = [-1.5, -0.5, 0.5, 1.5].map((v) => v * 0.62);
  const parts: [number, Sampler][] = [
    [
      30,
      (r) => {
        const f = Math.floor(r() * FL);
        const y = Y0 + f * FHb;
        const t = r();
        if (t < 0.45) return { x: range(r, -W / 2, W / 2), y, z: r() < 0.5 ? D / 2 : -D / 2, w: range(r, 0.3, 0.45), floor: f };
        if (t < 0.7) return { x: r() < 0.5 ? -W / 2 : W / 2, y, z: range(r, -D / 2, D / 2), w: range(r, 0.25, 0.4), floor: f };
        return { x: r() < 0.5 ? -W / 2 : W / 2, y: y + range(r, 0, FHb), z: r() < 0.5 ? D / 2 : -D / 2, w: range(r, 0.3, 0.45), floor: f };
      },
    ],
    [
      36,
      (r) => {
        const f = Math.floor(r() * FL);
        return { x: pick(r, xs) + range(r, -0.2, 0.2), y: Y0 + f * FHb + range(r, 0.22, 0.72), z: D / 2 + 0.01, w: range(r, 0.85, 1.1), floor: f };
      },
    ],
    [
      10,
      (r) => {
        const f = Math.floor(r() * FL);
        return { x: (r() < 0.5 ? -1 : 1) * (W / 2 + 0.01), y: Y0 + f * FHb + range(r, 0.25, 0.7), z: (r() < 0.5 ? -0.4 : 0.4) + range(r, -0.15, 0.15), w: range(r, 0.5, 0.7), floor: f };
      },
    ],
    [
      5,
      (r) => {
        const top = Y0 + FL * FHb;
        // a water tank and a solar heater: what you actually see on Amman roofs
        if (r() < 0.55) return { x: -0.7 + range(r, -0.2, 0.2), y: top + range(r, 0, 0.35), z: range(r, -0.2, 0.2), w: range(r, 0.3, 0.5), floor: 4 };
        const t = r();
        return { x: 0.5 + t * 0.7, y: top + t * 0.35, z: range(r, -0.35, 0.35), w: range(r, 0.3, 0.45), floor: 4 };
      },
    ],
    [19, (r) => ({ ...dust([8, 5, 5])(r), floor: -1 })],
  ];
  return compose(count, parts, 37);
}

/* ------------------------------------------------------------------ 3 · door */

function door(count: number) {
  const W = 3.0;
  const HL = 3.0;
  const Y0 = -2.55;
  const spring = Y0 + HL;
  const leafSampler = (leaf: -1 | 1): Sampler => (r) => {
    const x0 = leaf < 0 ? -W / 2 : 0;
    const x1 = leaf < 0 ? 0 : W / 2;
    const t = r();
    let x: number;
    let y: number;
    let w: number;
    if (t < 0.45) {
      // the leaf's edge
      const e = r() * (2 * (x1 - x0) + 2 * HL);
      if (e < x1 - x0) [x, y] = [x0 + e, Y0];
      else if (e < 2 * (x1 - x0)) [x, y] = [x0 + (e - (x1 - x0)), Y0 + HL];
      else if (e < 2 * (x1 - x0) + HL) [x, y] = [x0, Y0 + (e - 2 * (x1 - x0))];
      else [x, y] = [x1, Y0 + (e - 2 * (x1 - x0) - HL)];
      w = range(r, 0.6, 0.85);
    } else if (t < 0.8) {
      // two inset panels per leaf
      const top = r() < 0.5;
      const py0 = Y0 + (top ? HL * 0.52 : HL * 0.1);
      const ph = HL * 0.36;
      const px0 = x0 + 0.25;
      const pw = x1 - x0 - 0.5;
      const e = r() * (2 * pw + 2 * ph);
      if (e < pw) [x, y] = [px0 + e, py0];
      else if (e < 2 * pw) [x, y] = [px0 + (e - pw), py0 + ph];
      else if (e < 2 * pw + ph) [x, y] = [px0, py0 + (e - 2 * pw)];
      else [x, y] = [px0 + pw, py0 + (e - 2 * pw - ph)];
      w = range(r, 0.35, 0.5);
    } else {
      [x, y] = [range(r, x0, x1), range(r, Y0, Y0 + HL)];
      w = range(r, 0.05, 0.12);
    }
    return { x, y, z: 0.03, w, door: leaf };
  };
  const parts: [number, Sampler][] = [
    [
      16,
      (r) => {
        const outer = r() < 0.45;
        const [x, y] = onArch(r, 0, Y0, W + (outer ? 0.5 : 0), HL, false);
        return { x, y, z: 0, w: outer ? range(r, 0.45, 0.6) : range(r, 0.8, 1.0) };
      },
    ],
    [13, leafSampler(-1)],
    [13, leafSampler(1)],
    [
      7,
      (r) => {
        // fanlight above the leaves: rays from the springline centre
        if (r() < 0.5) {
          const a = (Math.floor(r() * 5) + 1) * (Math.PI / 6);
          const d = r() * (W / 2);
          return { x: Math.cos(a) * d, y: spring + Math.sin(a) * d, z: 0.01, w: range(r, 0.45, 0.6) };
        }
        return { x: range(r, -W / 2, W / 2), y: spring, z: 0.01, w: range(r, 0.5, 0.65) };
      },
    ],
    [
      22,
      (r) => {
        const [x, y] = inArch(r, 0, Y0, W * 0.96, HL);
        return { x, y, z: -range(r, 0.15, 2.4), w: range(r, 0.55, 1.1), door: 2 };
      },
    ],
    [
      8,
      (r) => {
        const z = range(r, 0.3, 5.5);
        const dash = Math.floor(z * 2.2) % 2 === 0 ? 1 : 0.25;
        return { x: (r() < 0.5 ? -1 : 1) * (0.55 + z * 0.08) + range(r, -0.03, 0.03), y: Y0, z, w: 0.3 * dash };
      },
    ],
    [
      8,
      (r) => {
        const a = r() * Math.PI;
        const d = Math.sqrt(r());
        return { x: Math.cos(a) * d * 2.2, y: Y0 + 0.01, z: Math.sin(a) * d * 3.4, w: 0.35 * (1 - d) + 0.05, door: 3 };
      },
    ],
    [13, dust([8, 5, 5])],
  ];
  return compose(count, parts, 41);
}

/* ------------------------------------------------------------------ 4 · orbit */

function orbit(count: number) {
  const tilt = (x: number, y: number, z: number, a: number, b: number): [number, number, number] => {
    // rotate around X by a, then around Z by b
    const y1 = y * Math.cos(a) - z * Math.sin(a);
    const z1 = y * Math.sin(a) + z * Math.cos(a);
    return [x * Math.cos(b) - y1 * Math.sin(b), x * Math.sin(b) + y1 * Math.cos(b), z1];
  };
  const ring = (R: number, thick: number, a: number, b: number, lo: number, hi: number, coolShare: number): Sampler => (r) => {
    const t = r() * Math.PI * 2;
    const rr = R + range(r, -thick, thick);
    const [x, y, z] = tilt(Math.cos(t) * rr, range(r, -thick, thick) * 0.6, Math.sin(t) * rr, a, b);
    const w = range(r, lo, hi);
    return { x, y, z, w: r() < coolShare ? -w : w };
  };
  const parts: [number, Sampler][] = [
    [38, ring(2.9, 0.14, 1.2, 0.28, 0.35, 0.8, 0.35)],
    [14, ring(3.8, 0.05, 1.45, -0.5, 0.15, 0.3, 0.6)],
    [
      26,
      (r) => {
        const inner = r() < 0.3;
        const [x, y, z] = onSphere(r, inner ? range(r, 0.2, 0.9) : range(r, 0.95, 1.05));
        return { x, y, z, w: inner ? range(r, 0.2, 0.4) : range(r, 0.55, 0.85) };
      },
    ],
    [
      22,
      (r) => {
        const [x, y, z] = onSphere(r, range(r, 1.6, 6));
        return { x, y, z, w: range(r, 0.04, 0.22) * (r() < 0.3 ? -1 : 1) };
      },
    ],
  ];
  return compose(count, parts, 53);
}

/* ------------------------------------------------------------------ 5 · lamp */

function lamp(count: number) {
  const W = 2.2;
  const H = 1.8;
  const Y0 = -1.6;
  const CY = Y0 + (H + W / 2) / 2;
  const parts: [number, Sampler][] = [
    [
      18,
      (r) => {
        const t = r();
        let x: number;
        let y: number;
        if (t < 0.7) [x, y] = onArch(r, 0, Y0, W, H);
        else if (t < 0.85) [x, y] = [0, Y0 + range(r, 0, H + W / 2)];
        else [x, y] = [range(r, -W / 2, W / 2), Y0 + H * 0.5];
        return { x, y, z: 0.01, w: range(r, 0.7, 0.9), lamp: 0 };
      },
    ],
    [
      42,
      (r) => {
        const [x, y] = inArch(r, 0, Y0, W * 0.94, H);
        return { x, y, z: range(r, -0.06, 0.04), w: range(r, 0.6, 1.15), lamp: 1 };
      },
    ],
    [
      25,
      (r) => {
        const [x, y, z] = onSphere(r, range(r, 1.6, 4.6));
        return { x, y: y * 0.85 + CY, z: z * 0.6, w: range(r, 0.12, 0.38), lamp: 2 };
      },
    ],
    [
      15,
      (r) => {
        if (r() < 0.4) return { x: range(r, -W / 2 - 0.3, W / 2 + 0.3), y: Y0 - 0.08, z: range(r, -0.1, 0.25), w: range(r, 0.3, 0.45), lamp: 0 };
        return { ...dust([8, 5, 5], 0.03, 0.09)(r), lamp: 0 };
      },
    ],
  ];
  return { points: compose(count, parts, 67), center: CY };
}

/* ------------------------------------------------------------------ assemble */

export const LAMP_CENTER_Y = -1.6 + (1.8 + 2.2 / 2) / 2;

export function buildFormations(count: number): FormationData {
  const hill = hillside(count);
  const sets: P[][] = [hill.points, twoWindows(count), building(count), door(count), orbit(count), lamp(count).points];
  const positions = sets.map((set) => {
    const a = new Float32Array(count * 4);
    set.forEach((p, i) => {
      a[i * 4] = p.x;
      a[i * 4 + 1] = p.y;
      a[i * 4 + 2] = p.z;
      a[i * 4 + 3] = p.w;
    });
    return a;
  });
  const r = random(97);
  const meta = new Float32Array(count * 4);
  const lampAttr = new Float32Array(count);
  const winAttr = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    meta[i * 4] = r();
    meta[i * 4 + 1] = sets[2][i].floor ?? -1;
    meta[i * 4 + 2] = sets[3][i].door ?? 0;
    meta[i * 4 + 3] = sets[0][i].landmark ?? 0;
    lampAttr[i] = sets[5][i].lamp ?? 0;
    winAttr[i] = sets[0][i].win ?? 0;
  }
  return { count, positions, meta, lamp: lampAttr, win: winAttr, anchors: hill.anchors };
}
