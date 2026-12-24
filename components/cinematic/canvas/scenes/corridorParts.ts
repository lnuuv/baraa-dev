/** The parts that give the corridor its rhythm: stone arches, a beamed ceiling, lit niches with pottery. */
import * as THREE from "three";
import { ARCHES, CORRIDOR } from "@/lib/cinematic/layout";
import { boxGeometry, cbox, merge, projectUVs, rng, type Box } from "../geometry";
import type { Kit } from "../kit";
import type { Library } from "../materials/library";
import { TILE } from "../materials/textures";

type P2 = [number, number];

/** The line of an arch's opening, from the floor on the city side over the top to the floor on the other: [z, y]. */
function opening(inset = 0, steps = 12): P2[] {
  const { half, h, r } = ARCHES;
  const [a, top] = [half - inset, h - inset];
  const pts: P2[] = [[-a, 0]];
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * (Math.PI / 2);
    pts.push([-a + r - r * Math.cos(t), top - r + r * Math.sin(t)]);
  }
  return [...pts, ...pts.slice().reverse().map(([z, y]): P2 => [-z, y])];
}

/** The arches themselves, all in one geometry. */
export function arches(x: readonly number[]) {
  const { z1, y1 } = CORRIDOR;
  const w = z1 + 0.02;
  const s = new THREE.Shape();
  const inner = opening();
  s.moveTo(-w, 0);
  s.lineTo(-w, y1 + 0.02);
  s.lineTo(w, y1 + 0.02);
  s.lineTo(w, 0);
  for (const [z, y] of inner.slice().reverse()) s.lineTo(z, y);
  s.closePath();
  const bevel = 0.035;
  const one = new THREE.ExtrudeGeometry(s, { depth: ARCHES.depth - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 1, curveSegments: 1 });
  one.translate(0, 0, -ARCHES.depth / 2 + bevel);
  one.rotateY(-Math.PI / 2); // (z of the shape now runs along the corridor, x of the shape is world z)
  const all = x.map((at) => projectUVs(one.clone().translate(at, 0, 0), TILE.limestone));
  one.dispose();
  return merge(all);
}

/** A band `width` wide along the inside of an arch, `out` metres off the stone. */
export function archBand(x: number, width: number, out: number) {
  const pts = opening(out);
  const pos: number[] = [];
  const nor: number[] = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const [a, b] = [pts[i], pts[i + 1]];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 1e-5) continue;
    // inward: to the right of the way up, over and down again
    const n: P2 = [(b[1] - a[1]) / len, -(b[0] - a[0]) / len];
    const v = (p: P2, side: number) => [x + (side * width) / 2, p[1], p[0]];
    pos.push(...v(a, -1), ...v(b, -1), ...v(b, 1), ...v(a, -1), ...v(b, 1), ...v(a, 1));
    for (let k = 0; k < 6; k++) nor.push(0, n[1], n[0]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

/** Oak beams across the ceiling of every bay, their grain running along them. */
export function beams(from: number, to: number) {
  const { y1, z0, z1 } = CORRIDOR;
  const edges = [from, ...ARCHES.xs.filter((x) => x > from && x < to), to];
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i + 1 < edges.length; i++) {
    const a = edges[i] + (i === 0 ? 0 : ARCHES.depth / 2);
    const b = edges[i + 1] - (i + 2 === edges.length ? 0 : ARCHES.depth / 2);
    const n = Math.max(1, Math.round((b - a) / 0.78));
    for (let k = 0; k < n; k++) {
      const x = a + ((k + 0.5) * (b - a)) / n;
      const g = projectUVs(boxGeometry({ min: [x - 0.085, y1 - 0.23, z0], max: [x + 0.085, y1, z1] }), TILE.oak);
      const [uv, nr, p] = [g.getAttribute("uv"), g.getAttribute("normal"), g.getAttribute("position")];
      for (let v = 0; v < uv.count; v++) if (Math.abs(nr.getX(v)) > 0.9) uv.setXY(v, (p.getY(v) + k * 0.37) / TILE.oak[0], p.getZ(v) / TILE.oak[1]);
      parts.push(g);
    }
  }
  return merge(parts);
}

/* ------------------------------------------------------------------ the niches */

/** Where the stone wall opposite a window begins and ends, measured from the window's middle. */
export const PANEL = { half: 3.35, deep: 0.33 } as const;
const NICHE = { w: 0.84, y0: 0.92, spring: 1.86, at: [-1.75, 0, 1.75] } as const;

function nicheOutline(cx: number): P2[] {
  const r = NICHE.w / 2;
  const pts: P2[] = [[cx - r, NICHE.y0]];
  for (let i = 0; i <= 14; i++) {
    const t = Math.PI - (i / 14) * Math.PI;
    pts.push([cx + r * Math.cos(t), NICHE.spring + r * Math.sin(t)]);
  }
  pts.push([cx + r, NICHE.y0]);
  return pts;
}

/** Light falling from the top of a niche. */
function fallTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d") as CanvasRenderingContext2D;
  x.fillStyle = "#000";
  x.fillRect(0, 0, 128, 128);
  const g = x.createRadialGradient(64, -6, 4, 64, 8, 124);
  g.addColorStop(0, "rgb(255,255,255)");
  g.addColorStop(0.25, "rgb(150,150,150)");
  g.addColorStop(0.65, "rgb(46,46,46)");
  g.addColorStop(1, "rgb(8,8,8)");
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Shapes of jars, bowls and bottles turned on a wheel: [radius, height] from the foot up. */
const POTS: P2[][] = [
  [[0, 0], [0.09, 0], [0.1, 0.015], [0.17, 0.12], [0.205, 0.25], [0.19, 0.36], [0.12, 0.45], [0.075, 0.49], [0.07, 0.54], [0.1, 0.575], [0.095, 0.585], [0.055, 0.54], [0.05, 0.47], [0, 0.45]],
  [[0, 0], [0.1, 0], [0.12, 0.02], [0.2, 0.09], [0.25, 0.19], [0.255, 0.215], [0.24, 0.22], [0.19, 0.11], [0.1, 0.05], [0, 0.045]],
  [[0, 0], [0.075, 0], [0.085, 0.02], [0.13, 0.13], [0.14, 0.23], [0.105, 0.33], [0.045, 0.41], [0.036, 0.56], [0.06, 0.6], [0.054, 0.606], [0.03, 0.57], [0, 0.55]],
  [[0, 0], [0.12, 0], [0.13, 0.02], [0.18, 0.1], [0.19, 0.24], [0.165, 0.34], [0.135, 0.38], [0.14, 0.41], [0.128, 0.415], [0.12, 0.38], [0, 0.35]],
];

/**
 * The wall opposite a window: limestone with three arched niches, a lamp hidden at the top of each, and
 * in each a piece or two of pottery.
 */
export function nicheWall(kit: Kit, lib: Library, zone: number, x: number, seed: number) {
  const { z1, y1 } = CORRIDOR;
  const { half, deep } = PANEL;
  const r = rng(seed);
  const front = new THREE.Shape([[x - half, 0], [x + half, 0], [x + half, y1], [x - half, y1]].map(([a, b]) => new THREE.Vector2(a, b)));
  const inside: THREE.BufferGeometry[] = [];
  const back: THREE.BufferGeometry[] = [];
  for (const dx of NICHE.at) {
    const line = nicheOutline(x + dx);
    front.holes.push(new THREE.Path(line.map(([a, b]) => new THREE.Vector2(a, b))));
    const pos: number[] = [];
    const nor: number[] = [];
    for (let i = 0; i < line.length; i++) {
      const [a, b] = [line[i], line[(i + 1) % line.length]];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const n: P2 = [(b[1] - a[1]) / len, -(b[0] - a[0]) / len];
      const [f, k] = [z1, z1 + deep];
      pos.push(a[0], a[1], f, b[0], b[1], k, b[0], b[1], f, a[0], a[1], f, a[0], a[1], k, b[0], b[1], k);
      for (let v = 0; v < 6; v++) nor.push(n[0], n[1], 0);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    inside.push(projectUVs(g, TILE.limestone));
    const b = new THREE.ShapeGeometry(new THREE.Shape(line.map(([p, q]) => new THREE.Vector2(p, q))));
    b.scale(1, 1, -1);
    const uv = b.getAttribute("uv");
    const p = b.getAttribute("position");
    for (let v = 0; v < uv.count; v++) uv.setXY(v, (p.getX(v) - x - dx) / NICHE.w + 0.5, (p.getY(v) - NICHE.y0) / (NICHE.spring + NICHE.w / 2 - NICHE.y0));
    b.translate(0, 0, z1 + deep - 0.004);
    back.push(b);
  }
  const face = new THREE.ShapeGeometry(front, 1);
  // (a shape looks along +z; this wall looks the other way)
  const index = face.getIndex() as THREE.BufferAttribute;
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i);
    index.setX(i, index.getX(i + 1));
    index.setX(i + 1, a);
  }
  const n = face.getAttribute("normal");
  for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 0, -1);
  face.translate(0, 0, z1);
  const stone = lib.surface("limestone", zone, { color: "#c8c1b6", normalScale: 0.45, aoRadius: 0.9, aoStrength: 0.45, macro: 0.25, side: THREE.DoubleSide });
  kit.mesh(merge([projectUVs(face, TILE.limestone), ...inside]), stone);
  const fall = kit.own(fallTexture());
  const wash = kit.own(new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffb56b").multiplyScalar(1.15), map: fall, side: THREE.DoubleSide, fog: false }));
  kit.mesh(merge(back), wash, { receive: false });
  // a sill under each, and the lamp behind its crown
  const sills: Box[] = NICHE.at.map((dx) => cbox(x + dx, NICHE.y0 - 0.03, z1 + 0.1, NICHE.w + 0.16, 0.07, 0.3));
  kit.boxes(sills, lib.surface("limestone", zone, { color: "#f0e2c8" }), TILE.limestone);

  const clay: THREE.BufferGeometry[] = [];
  const pale: THREE.BufferGeometry[] = [];
  NICHE.at.forEach((dx, i) => {
    const pick = (i + seed) % POTS.length;
    const put = (k: number, at: number, scale: number, list: THREE.BufferGeometry[]) => {
      const g = new THREE.LatheGeometry(POTS[k].map(([a, b]) => new THREE.Vector2(a, b)), 26);
      g.scale(scale, scale, scale);
      g.translate(x + dx + at, NICHE.y0 + 0.005, z1 + 0.16);
      list.push(g);
    };
    if (pick === 1) put(1, 0, 1.15, clay);
    else {
      put(pick, i % 2 ? -0.08 : 0.07, 1.12 + r() * 0.12, (i + seed) % 2 ? pale : clay);
      if (i !== 1) put(1, i % 2 ? 0.22 : -0.24, 0.45, pale);
    }
  });
  if (clay.length) kit.mesh(merge(clay), lib.plain(zone, { color: "#a65a34", roughness: 0.72, metalness: 0 }, { macro: 0.6, macroRough: 0.2 }));
  if (pale.length) kit.mesh(merge(pale), lib.plain(zone, { color: "#cdb48c", roughness: 0.62, metalness: 0 }, { macro: 0.5, macroRough: 0.2 }));
}

