import * as THREE from "three";
import { STREET } from "@/lib/cinematic/layout";
import { facade } from "../../city/Landmarks";
import { cbox, cylinderAt, merge, rng, tubeBetween, type Box } from "../../geometry";
import type { Kit } from "../../kit";
import { arch } from "../../materials/arch";
import { glowMaterial, type Library } from "../../materials/library";
import { TILE } from "../../materials/textures";

/** z of the pavement edges. Beyond the road lies the square, and at its far side the buildings. */
export const KERB = { near: 7.4, far: 14.6 } as const;

/** Half the width that stays free for the featured building, and for the way to its door. */
const PLOT = 10.4;

/**
 * Warm light that washes a wall from below and fades upwards: a lit neighbour costs no lamp this way
 * (the six lamps of a street belong to its featured building).
 */
function washTexture() {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 256;
  const x = c.getContext("2d") as CanvasRenderingContext2D;
  const g = x.createLinearGradient(0, 256, 0, 0);
  g.addColorStop(0, "rgb(255,255,255)");
  g.addColorStop(0.25, "rgb(150,150,150)");
  g.addColorStop(0.7, "rgb(58,58,58)");
  g.addColorStop(1, "rgb(34,34,34)");
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * A square in the new part of Amman outside a corridor window: pavement, a road, then a wide paved
 * court with lines of light in the ground, trees, benches and lamps, and on its far side the building
 * the window is about, between two calm, softly lit neighbours. The way from the glass to the door is
 * open, so the building is first seen small and whole, and the lens has somewhere to go.
 */
export function buildStreet(kit: Kit, lib: Library, cx: number, zone: number, seed: number, details: boolean) {
  const { z0, z1, half, front } = STREET;
  const r = rng(seed);
  const paving = lib.surface("paving", zone, { color: "#a29683", macro: 0.3, aoStrength: 1, envMapIntensity: 1.3 });
  const asphalt = lib.surface("screed", zone, { color: "#2f2d2d", normalScale: 2, macro: 0.5, macroRough: 0.35, envMapIntensity: 1.5, aoStrength: 1 });
  const kerb = lib.surface("limestone", zone, { color: "#b3a896", aoStrength: 1 });
  const x0 = cx - half;
  const x1 = cx + half;

  kit.boxes([{ min: [x0, -0.3, z0], max: [x1, 0, KERB.near - 0.18] }, { min: [x0, -0.3, KERB.far + 0.18], max: [x1, 0, z1] }], paving, TILE.paving);
  kit.boxes([{ min: [x0, -0.4, KERB.near], max: [x1, -0.13, KERB.far] }], asphalt, TILE.screed);
  kit.boxes([{ min: [x0, -0.3, KERB.near - 0.18], max: [x1, 0.015, KERB.near] }, { min: [x0, -0.3, KERB.far], max: [x1, 0.015, KERB.far + 0.18] }], kerb, TILE.limestone);
  const dashes: Box[] = [];
  for (let x = x0 + 1; x < x1; x += 5) dashes.push(cbox(x, -0.127, (KERB.near + KERB.far) / 2, 2.4, 0.01, 0.12));
  // a zebra crossing on the way to the door
  for (let z = KERB.near + 0.6; z < KERB.far - 0.4; z += 0.95) dashes.push(cbox(cx, -0.126, z, 3.4, 0.01, 0.48));
  kit.boxes(dashes, lib.plain(zone, { color: "#a8a298", roughness: 0.8, metalness: 0 }, { macro: 0.5 }));

  /* ------------------------------------------------ the square: two lines of light lead to the door */
  const lines: Box[] = [];
  for (const s of [-1, 1]) for (let z = KERB.far + 1.6; z < front - 5; z += 3) lines.push({ min: [cx + s * 5.2 - 0.03, 0.001, z], max: [cx + s * 5.2 + 0.03, 0.008, z + 2.2] });
  kit.boxes(lines, kit.own(glowMaterial("#ffc184", 1.7)));
  // bands of darker stone across the court
  const bands: Box[] = [];
  for (let z = KERB.far + 4; z < front - 3; z += 6) bands.push({ min: [cx - 16, 0.0005, z], max: [cx + 16, 0.003, z + 0.6] });
  kit.boxes(bands, lib.surface("limestone", zone, { color: "#5f574d", aoStrength: 1 }), TILE.limestone);
  // long stone benches with trees behind them, on both sides
  const benches: Box[] = [];
  const under: Box[] = [];
  for (const s of [-1, 1])
    for (const z of [21, 30]) {
      const x = cx + s * 8.2;
      benches.push(cbox(x, 0.4, z, 0.6, 0.1, 4.4), cbox(x + s * 1.2, 0.3, z, 1.3, 0.6, 4.8));
      under.push(cbox(x, 0.32, z, 0.3, 0.02, 4.2));
    }
  kit.boxes(benches, kerb, TILE.limestone);
  kit.boxes(under, kit.own(glowMaterial("#ffb978", 2.4)));
  trees(kit, lib, zone, [-1, 1].flatMap((s) => (details ? [19.8, 22.4, 28.8, 31.4] : [21, 30]).map((z): [number, number, number] => [cx + s * 9.4, z, 0.95 + r() * 0.25])), 0.6);

  /* ------------------------------------------------ the neighbours: contemporary, lit, without a word on them */
  const wash = kit.own(washTexture());
  const wall = (tint: string, light: number) => {
    const m = lib.get("limestone");
    return kit.own(
      arch(
        { map: m.map, normalMap: m.normal, roughnessMap: m.orm, roughness: 1, metalness: 0, color: tint, emissive: new THREE.Color("#ffb67a").multiplyScalar(light), emissiveMap: wash },
        { zone, macro: 0.25, aoStrength: 1 }
      )
    );
  };
  const metal = lib.plain(zone, { color: "#34302c", roughness: 0.45, metalness: 0.7 });
  const pane = lib.plain(zone, { color: "#141a24", roughness: 0.1, metalness: 0.3, envMapIntensity: 1.8 }, { macro: 0 });
  const metals: Box[] = [];
  const dark: Box[] = [];
  const warm: Box[] = [];
  const dim: Box[] = [];
  const shops: Box[] = [];
  const slabs: Box[] = [];
  const FLOOR = 3.5;
  const blocks = [
    { a: -41, b: -25.4, z: front - 3 + r(), floors: 5, tint: "#a89880", light: 0.05 },
    { a: -24.8, b: -PLOT - 0.8, z: front + 0.6, floors: 4, tint: "#cbbca3", light: 0.075 },
    { a: PLOT + 0.8, b: 24.4, z: front + 0.6, floors: 5, tint: "#b9ab97", light: 0.075 },
    { a: 25, b: 41, z: front - 2.4 - r(), floors: 4, tint: "#a19079", light: 0.05 },
  ];
  blocks.forEach((b) => {
    const h = b.floors * FLOOR + 1.1;
    const [a0, b0] = [cx + b.a, cx + b.b];
    // one box per building with its own upright UVs, so the wash runs from foot to roof
    const g = new THREE.BoxGeometry(b0 - a0, h, 12);
    g.translate((a0 + b0) / 2, h / 2, b.z + 6);
    kit.mesh(g, wall(b.tint, b.light));
    slabs.push({ min: [a0 - 0.1, h, b.z - 0.25], max: [b0 + 0.1, h + 0.22, b.z + 1] }, { min: [a0, FLOOR + 0.1, b.z - 0.9], max: [b0, FLOOR + 0.28, b.z] });
    const bays = Math.round((b0 - a0) / 3.1);
    const step = (b0 - a0) / bays;
    for (let i = 0; i < bays; i++) {
      const x = a0 + step * (i + 0.5);
      // street level: lit shop windows behind slim frames
      (r() < 0.72 ? shops : dark).push({ min: [x - step * 0.43, 0.3, b.z - 0.03], max: [x + step * 0.43, 3.05, b.z + 0.02] });
      metals.push(cbox(x - step * 0.45, 1.65, b.z - 0.05, 0.07, 2.9, 0.1), cbox(x, 1.65, b.z - 0.05, 0.05, 2.75, 0.08));
      for (let f = 1; f < b.floors; f++) {
        const y = f * FLOOR + 0.75;
        const roll = r();
        (roll < 0.3 ? warm : roll < 0.52 ? dim : dark).push({ min: [x - step * 0.34, y, b.z - 0.02], max: [x + step * 0.34, y + 2.2, b.z + 0.05] });
        metals.push(cbox(x, y + 1.1, b.z - 0.04, 0.05, 2.2, 0.06));
        if ((i + f) % 2 === 0) {
          // a balcony with a glass front
          slabs.push({ min: [x - step * 0.42, y - 0.3, b.z - 1.15], max: [x + step * 0.42, y - 0.16, b.z] });
          metals.push(cbox(x, y + 0.75, b.z - 1.13, step * 0.84, 0.04, 0.05));
        }
      }
    }
  });
  kit.boxes(slabs, lib.surface("plaster", zone, { color: "#8f8577", aoStrength: 1 }), TILE.plaster);
  kit.boxes(metals, metal);
  kit.boxes(dark, pane);
  if (warm.length) kit.boxes(warm, kit.own(glowMaterial("#ffc78c", 0.62)));
  if (dim.length) kit.boxes(dim, kit.own(glowMaterial("#e8b684", 0.2)));
  if (shops.length) kit.boxes(shops, kit.own(glowMaterial("#ffd3a0", 0.55)));

  // the city goes on behind them, drawn with its own facades
  const back = [];
  for (let x = x0 - 24; x < x1 + 24; x += 10 + r() * 4) {
    const w = 9 + r() * 5;
    const h = 20 + r() * 17;
    const z = front + 22 + r() * 14;
    const v = 0.95 + r() * 0.35;
    back.push({ box: { min: [x, 0, z], max: [x + w, h, z + 10] } as Box, lit: 0.24 + r() * 0.2, seed: r() * 900, tint: [0.5 * v, 0.46 * v, 0.4 * v] as [number, number, number] });
  }
  const skyline = facade(back);
  kit.own(skyline.geometry);
  kit.own(skyline.material as THREE.Material);
  kit.add(skyline);

  /* ------------------------------------------------ slender lamps around the square */
  const poles: THREE.BufferGeometry[] = [];
  const bulbs: Box[] = [];
  for (const lx of [cx - 12.6, cx + 12.6])
    for (const lz of [KERB.far + 1, 26, 37]) {
      poles.push(cylinderAt(lx, 0, lz, 0.05, 0.07, 6.2, 10), tubeBetween([lx, 6.15, lz], [lx + (lx > cx ? -1.1 : 1.1), 6.15, lz], 0.04, 8));
      bulbs.push(cbox(lx + (lx > cx ? -0.75 : 0.75), 6.1, lz, 0.8, 0.04, 0.16));
    }
  kit.mesh(merge(poles), metal);
  kit.boxes(bulbs, kit.own(glowMaterial("#ffd2a0", 7)));
}

/** Clipped round trees (the kind that lines Amman's courtyards), all in one draw call per material. */
export function trees(kit: Kit, lib: Library, zone: number, at: [x: number, z: number, scale: number][], base = 0) {
  const trunks: THREE.BufferGeometry[] = [];
  const crowns: THREE.BufferGeometry[] = [];
  const blobs: [number, number, number, number][] = [
    [0, 2.35, 0, 0.82],
    [0.32, 2.55, 0.18, 0.56],
    [-0.36, 2.48, -0.12, 0.58],
    [0.05, 2.78, -0.25, 0.5],
    [-0.12, 2.2, 0.38, 0.52],
  ];
  at.forEach(([x, z, s], t) => {
    trunks.push(cylinderAt(x, base, z, 0.05 * s, 0.08 * s, 2 * s, 8));
    for (const [bx, by, bz, rad] of blobs) {
      const g = new THREE.IcosahedronGeometry(rad * s, 3);
      const p = g.getAttribute("position");
      for (let i = 0; i < p.count; i++) {
        const [vx, vy, vz] = [p.getX(i), p.getY(i), p.getZ(i)];
        const n = 1 + 0.09 * Math.sin(vx * 17 + vy * 7 + t) * Math.cos(vz * 15 - vy * 5) + 0.06 * Math.sin(vy * 31 + vx * 11 + t * 2);
        p.setXYZ(i, vx * n, vy * n, vz * n);
      }
      g.computeVertexNormals();
      const c = Math.cos(t * 1.7);
      const q = Math.sin(t * 1.7);
      g.translate(x + (bx * c - bz * q) * s, base + (by - 0.5) * s, z + (bx * q + bz * c) * s);
      crowns.push(g);
    }
  });
  kit.mesh(merge(trunks), lib.plain(zone, { color: "#3a2e24", roughness: 0.9, metalness: 0 }));
  kit.mesh(merge(crowns), lib.plain(zone, { color: "#3c4a2a", roughness: 0.8, metalness: 0 }, { macro: 0.5, macroRough: 0.2, fabric: true }));
}

/**
 * The back wall of a lit room as one sees it from across a square at night: pools of light under the
 * lamps, a partition or two, shelves, pictures, the backs of desks and a plant. Greys only: the
 * material's colour is the colour of the light. `bays` is how many rooms wide the picture is.
 */
export function interiorTexture(kit: Kit, seed: number, bays: number) {
  const W = 256 * bays;
  const H = 256;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const x = c.getContext("2d") as CanvasRenderingContext2D;
  const r = rng(seed);
  const grey = (v: number, a = 1) => `rgba(${v},${v},${v},${a})`;
  for (let b = 0; b < bays; b++) {
    const x0 = b * 256;
    const base = 96 + r() * 54;
    x.fillStyle = grey(Math.round(base));
    x.fillRect(x0, 0, 256, H);
    // two lamps wash the wall from above
    for (const u of [0.27, 0.74]) {
      const g = x.createRadialGradient(x0 + 256 * u, 6, 4, x0 + 256 * u, 30, 190);
      g.addColorStop(0, grey(255, 0.95));
      g.addColorStop(0.35, grey(235, 0.45));
      g.addColorStop(1, grey(200, 0));
      x.fillStyle = g;
      x.fillRect(x0, 0, 256, H);
    }
    const kind = Math.floor(r() * 3);
    if (kind === 0) {
      // shelves
      x.fillStyle = grey(58);
      x.fillRect(x0 + 34, 74, 150, 150);
      for (let row = 0; row < 4; row++) {
        x.fillStyle = grey(120);
        x.fillRect(x0 + 38, 78 + row * 36, 142, 31);
        for (let k = 0; k < 13; k++) {
          const h = 12 + r() * 17;
          x.fillStyle = grey(Math.round(38 + r() * 190));
          if (r() < 0.8) x.fillRect(x0 + 41 + k * 10.6, 109 + row * 36 - h, 5 + r() * 5, h);
        }
      }
    } else if (kind === 1) {
      // framed pictures
      for (const [u, w, h] of [[36, 62, 80], [116, 44, 58], [176, 52, 70]]) {
        x.fillStyle = grey(34);
        x.fillRect(x0 + u, 64, w, h);
        x.fillStyle = grey(Math.round(150 + r() * 90));
        x.fillRect(x0 + u + 4, 68, w - 8, h - 8);
        x.fillStyle = grey(Math.round(70 + r() * 60));
        x.fillRect(x0 + u + 10, 82 + r() * 20, w - 24, 16);
      }
    } else {
      // an open door to a brighter room
      x.fillStyle = grey(40);
      x.fillRect(x0 + 120, 66, 82, 190);
      x.fillStyle = grey(232);
      x.fillRect(x0 + 126, 72, 70, 184);
    }
    // desks with screens, seen from behind
    x.fillStyle = grey(30);
    x.fillRect(x0 + 20, 206, 118, 7);
    x.fillRect(x0 + 26, 206, 5, 50);
    x.fillRect(x0 + 128, 206, 5, 50);
    for (const u of [40, 88]) {
      x.fillRect(x0 + u, 176, 36, 23);
      x.fillRect(x0 + u + 16, 199, 4, 8);
    }
    // a plant
    for (let k = 0; k < 16; k++) {
      x.beginPath();
      x.ellipse(x0 + 222 + (r() - 0.5) * 34, 184 + (r() - 0.5) * 48, 4, 13, (r() - 0.5) * 2.4, 0, 7);
      x.fillStyle = grey(Math.round(26 + r() * 34));
      x.fill();
    }
    x.fillStyle = grey(44);
    x.fillRect(x0 + 212, 214, 22, 42);
    // the partition to the next room, and the floor falling dark
    x.fillStyle = grey(46);
    x.fillRect(x0 + 250, 0, 6, H);
  }
  const f = x.createLinearGradient(0, 150, 0, H);
  f.addColorStop(0, "rgba(0,0,0,0)");
  f.addColorStop(1, "rgba(0,0,0,0.5)");
  x.fillStyle = f;
  x.fillRect(0, 0, W, H);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return kit.own(t);
}

/** Image textures from public/, colour-managed. */
export function imageTexture(kit: Kit, src: string) {
  const t = new THREE.TextureLoader().load(src);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return kit.own(t);
}

/** A clipped round tree in a stone planter (the kind that lines Amman's courtyards). */
export function clippedTree(kit: Kit, lib: Library, zone: number, x: number, z: number, scale = 1) {
  const planter = lib.surface("limestone", zone, { color: "#d9ccb4" });
  kit.boxes([{ min: [x - 0.6 * scale, 0, z - 0.6 * scale], max: [x + 0.6 * scale, 0.7 * scale, z + 0.6 * scale] }], planter, TILE.limestone);
  kit.mesh(
    merge([cylinderAt(x, 0.7 * scale, z, 0.06 * scale, 0.09 * scale, 1.5 * scale, 10)]),
    lib.plain(zone, { color: "#3a2e24", roughness: 0.9, metalness: 0 })
  );
  // the canopy: a few overlapping spheres, slightly irregular, dense dark leaves
  const parts: THREE.BufferGeometry[] = [];
  const blobs: [number, number, number, number][] = [
    [0, 2.35, 0, 0.82],
    [0.32, 2.55, 0.18, 0.56],
    [-0.36, 2.48, -0.12, 0.58],
    [0.05, 2.78, -0.25, 0.5],
    [-0.12, 2.2, 0.38, 0.52],
  ];
  for (const [bx, by, bz, r] of blobs) {
    const g = new THREE.IcosahedronGeometry(r * scale, 3);
    const p = g.getAttribute("position");
    for (let i = 0; i < p.count; i++) {
      const vx = p.getX(i);
      const vy = p.getY(i);
      const vz = p.getZ(i);
      const n = 1 + 0.07 * Math.sin(vx * 19 + vy * 7) * Math.cos(vz * 17 - vy * 5) + 0.05 * Math.sin(vy * 31 + vx * 11);
      p.setXYZ(i, vx * n, vy * n, vz * n);
    }
    g.computeVertexNormals();
    g.translate(x + bx * scale, by * scale, z + bz * scale);
    parts.push(g);
  }
  kit.mesh(merge(parts), lib.plain(zone, { color: "#2f3b22", roughness: 0.8, metalness: 0 }, { macro: 0.5, macroRough: 0.2, fabric: true }));
}
