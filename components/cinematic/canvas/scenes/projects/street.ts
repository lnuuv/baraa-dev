import * as THREE from "three";
import { STREET } from "@/lib/cinematic/layout";
import { facade } from "../../city/Landmarks";
import { cbox, cylinderAt, merge, rng, tubeBetween, type Box } from "../../geometry";
import type { Kit } from "../../kit";
import { glowMaterial, type Library } from "../../materials/library";
import { TILE } from "../../materials/textures";

/** z of the pavement edges, and of the building line across the street. */
export const KERB = { near: 6, far: 10.8 } as const;
export const FRONT = 18.5;

interface Neighbour {
  x0: number;
  x1: number;
  z: number;
  floors: number;
  shop: boolean;
}

/**
 * One street of Amman outside a corridor window: pavement, a dark road, street lamps, and quiet
 * neighbours — walk-up limestone blocks with shuttered shops, a few lit windows, balconies and roof
 * tanks — with taller silhouettes behind them. The plot across the road (x ± 6.4) stays free for the
 * building the window is about; everything here is deliberately darker and simpler than that.
 */
export function buildStreet(kit: Kit, lib: Library, cx: number, zone: number, seed: number, details: boolean) {
  const { z0, z1, half } = STREET;
  const r = rng(seed);
  const paving = lib.surface("paving", zone, { color: "#8d8374", macro: 0.35, aoStrength: 1 });
  const asphalt = lib.surface("screed", zone, { color: "#2c2a2a", normalScale: 2, macro: 0.5, macroRough: 0.35, envMapIntensity: 1.5, aoStrength: 1 });
  const kerb = lib.surface("limestone", zone, { color: "#a89d8b", aoStrength: 1 });
  const x0 = cx - half;
  const x1 = cx + half;

  kit.boxes([{ min: [x0, -0.3, z0], max: [x1, 0, KERB.near - 0.18] }, { min: [x0, -0.3, KERB.far + 0.18], max: [x1, 0, z1] }], paving, TILE.paving);
  kit.boxes([{ min: [x0, -0.4, KERB.near], max: [x1, -0.13, KERB.far] }], asphalt, TILE.screed);
  kit.boxes([{ min: [x0, -0.3, KERB.near - 0.18], max: [x1, 0.015, KERB.near] }, { min: [x0, -0.3, KERB.far], max: [x1, 0.015, KERB.far + 0.18] }], kerb, TILE.limestone);
  const dashes: Box[] = [];
  for (let x = x0 + 1; x < x1; x += 4.6) dashes.push(cbox(x, -0.127, (KERB.near + KERB.far) / 2, 2, 0.01, 0.11));
  kit.boxes(dashes, lib.plain(zone, { color: "#8f8a80", roughness: 0.8, metalness: 0 }, { macro: 0.5 }));

  /* ------------------------------------------------ the neighbours */
  const jitter = () => (r() - 0.5) * 1.2;
  const blocks: Neighbour[] = [
    { x0: cx - 26, x1: cx - 16.2, z: FRONT + 0.6 + jitter(), floors: 4, shop: false },
    { x0: cx - 15.9, x1: cx - 6.7, z: FRONT + 0.8 + jitter() * 0.4, floors: 3 + Math.floor(r() * 2), shop: true },
    { x0: cx + 6.7, x1: cx + 15.6, z: FRONT + 0.8 + jitter() * 0.4, floors: 3 + Math.floor(r() * 2), shop: true },
    { x0: cx + 15.9, x1: cx + 26, z: FRONT + 0.6 + jitter(), floors: 4, shop: false },
  ];
  const stone = lib.surface("limestone", zone, { color: "#8b7f6c", macro: 0.4, aoStrength: 1 });
  const metal = lib.plain(zone, { color: "#2b2a29", roughness: 0.5, metalness: 0.6 });
  const pane = lib.plain(zone, { color: "#0a0b0e", roughness: 0.12, metalness: 0.2, envMapIntensity: 1.4 }, { macro: 0 });
  const walls: Box[] = [];
  const trims: Box[] = [];
  const metals: Box[] = [];
  const dark: Box[] = [];
  const litWarm: Box[] = [];
  const litDim: Box[] = [];
  const tanks: THREE.BufferGeometry[] = [];
  const FLOOR = 3.15;
  for (const b of blocks) {
    const h = b.floors * FLOOR + 0.9;
    walls.push({ min: [b.x0, 0, b.z], max: [b.x1, h, b.z + 11] });
    trims.push({ min: [b.x0 - 0.06, h, b.z - 0.1], max: [b.x1 + 0.06, h + 0.16, b.z + 0.35] });
    trims.push({ min: [b.x0 - 0.03, FLOOR + 0.35, b.z - 0.07], max: [b.x1 + 0.03, FLOOR + 0.5, b.z] });
    const bays = Math.floor((b.x1 - b.x0 - 1) / 2.25);
    const step = (b.x1 - b.x0) / bays;
    for (let i = 0; i < bays; i++) {
      const x = b.x0 + step * (i + 0.5);
      // street level: roller shutters, or a plain window
      if (b.shop) {
        metals.push({ min: [x - step * 0.42, 0.05, b.z - 0.03], max: [x + step * 0.42, 2.7, b.z + 0.02] });
        for (let y = 0.25; y < 2.6; y += 0.22) metals.push({ min: [x - step * 0.42, y, b.z - 0.045], max: [x + step * 0.42, y + 0.025, b.z - 0.02] });
      } else dark.push({ min: [x - 0.5, 1.0, b.z - 0.02], max: [x + 0.5, 2.3, b.z + 0.05] });
      for (let f = 1; f < b.floors; f++) {
        const y = f * FLOOR + 1.25;
        const chance = r();
        (chance < 0.1 ? litWarm : chance < 0.22 ? litDim : dark).push({ min: [x - 0.52, y, b.z - 0.02], max: [x + 0.52, y + 1.45, b.z + 0.05] });
        trims.push({ min: [x - 0.66, y - 0.1, b.z - 0.09], max: [x + 0.66, y, b.z] });
        trims.push({ min: [x - 0.62, y + 1.45, b.z - 0.05], max: [x + 0.62, y + 1.6, b.z] });
        if ((i + f) % 3 === 1) {
          // a small balcony with a rail
          trims.push({ min: [x - 0.95, y - 0.42, b.z - 0.95], max: [x + 0.95, y - 0.28, b.z] });
          metals.push({ min: [x - 0.95, y + 0.62, b.z - 0.95], max: [x + 0.95, y + 0.66, b.z - 0.91] });
          for (let k = -4; k <= 4; k++) metals.push({ min: [x + k * 0.23 - 0.01, y - 0.28, b.z - 0.94], max: [x + k * 0.23 + 0.01, y + 0.62, b.z - 0.92] });
        } else if (details && r() < 0.3) metals.push({ min: [x + 0.62, y - 0.35, b.z - 0.32], max: [x + 1.22, y + 0.05, b.z] });
      }
    }
    for (let k = 0; k < 3; k++) tanks.push(cylinderAt(b.x0 + 1.4 + r() * (b.x1 - b.x0 - 2.8), h, b.z + 1.6 + r() * 3, 0.55, 0.55, 1.3, 12));
  }
  kit.boxes(walls, stone, TILE.limestone);
  kit.boxes(trims, stone, TILE.limestone);
  kit.boxes(metals, metal);
  kit.boxes(dark, pane);
  if (litWarm.length) kit.boxes(litWarm, kit.own(glowMaterial("#ffca90", 0.45)));
  if (litDim.length) kit.boxes(litDim, kit.own(glowMaterial("#e0b080", 0.13)));
  kit.mesh(merge(tanks), lib.plain(zone, { color: "#5b5750", roughness: 0.7, metalness: 0.1 }));

  // taller silhouettes behind, drawn with the city's own facades
  const back = [];
  for (let x = x0 - 6; x < x1 + 6; x += 9 + r() * 3) {
    const w = 8 + r() * 4;
    const h = 13 + r() * 11;
    const z = 33 + r() * 9;
    const v = 0.55 + r() * 0.2;
    back.push({ box: { min: [x, 0, z], max: [x + w, h, z + 9] } as Box, lit: 0.1 + r() * 0.16, seed: r() * 900, tint: [0.5 * v, 0.46 * v, 0.4 * v] as [number, number, number] });
  }
  const skyline = facade(back);
  kit.own(skyline.geometry);
  kit.own(skyline.material as THREE.Material);
  kit.add(skyline);

  /* ------------------------------------------------ street lamps */
  const poles: THREE.BufferGeometry[] = [];
  const bulbs: Box[] = [];
  for (const lx of [cx - 9, cx + 9]) {
    poles.push(cylinderAt(lx, 0, KERB.far + 0.55, 0.05, 0.075, 5.7, 10));
    poles.push(tubeBetween([lx, 5.65, KERB.far + 0.55], [lx, 5.8, KERB.far - 0.75], 0.035, 8));
    bulbs.push(cbox(lx, 5.74, KERB.far - 0.6, 0.2, 0.05, 0.5));
  }
  kit.mesh(merge(poles), metal);
  kit.boxes(bulbs, kit.own(glowMaterial("#ffd2a0", 7)));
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

/** Image textures from public/, colour-managed. */
export function imageTexture(kit: Kit, src: string) {
  const t = new THREE.TextureLoader().load(src);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return kit.own(t);
}
