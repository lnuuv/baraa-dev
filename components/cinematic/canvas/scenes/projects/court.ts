import * as THREE from "three";
import { COURT } from "@/lib/cinematic/layout";
import { cylinderAt, merge } from "../../geometry";
import type { Kit } from "../../kit";
import type { Library } from "../../materials/library";
import { TILE } from "../../materials/textures";

/** The open-air courtyard behind a display opening: a floor and tall limestone walls, open to the sky. */
export function courtShell(kit: Kit, lib: Library, cx: number, zone: number, floor: THREE.Material, floorTile: [number, number]) {
  const { z0, z1, half, wallH } = COURT;
  kit.boxes([{ min: [cx - half, -0.1, z0], max: [cx + half, 0, z1] }], floor, floorTile);
  const stone = lib.surface("limestone", zone, { color: "#e3d6c0", aoRadius: 1.1, aoStrength: 0.5, macro: 0.28 });
  kit.boxes(
    [
      { min: [cx - half - 0.3, 0, z0], max: [cx - half, wallH, z1 + 0.3] },
      { min: [cx + half, 0, z0], max: [cx + half + 0.3, wallH, z1 + 0.3] },
      { min: [cx - half - 0.3, 0, z1], max: [cx + half + 0.3, wallH, z1 + 0.3] },
      // the corridor's outer wall, seen from the courtyard, up to the roof parapet
      { min: [cx - half, 4.5, z0 - 0.4], max: [cx + half, 5.3, z0] },
    ],
    stone,
    TILE.limestone
  );
  // a coping stone along the wall tops
  kit.boxes(
    [
      { min: [cx - half - 0.36, wallH, z0], max: [cx - half + 0.06, wallH + 0.12, z1 + 0.36] },
      { min: [cx + half - 0.06, wallH, z0], max: [cx + half + 0.36, wallH + 0.12, z1 + 0.36] },
      { min: [cx - half - 0.36, wallH, z1 - 0.06], max: [cx + half + 0.36, wallH + 0.12, z1 + 0.36] },
    ],
    lib.surface("limestone", zone, { color: "#cbbca4" }),
    TILE.limestone
  );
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
