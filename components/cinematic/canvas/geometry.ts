/**
 * Geometry helpers for the architecture.
 *
 * Walls, floors and slabs are authored as axis-aligned boxes in world coordinates (metres), merged
 * per material into one draw call, with UVs projected from world space — so a concrete panel seam
 * on one wall lines up with the next, and every texture has the same real-world scale everywhere.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type Vec3 = [number, number, number];
export interface Box {
  min: Vec3;
  max: Vec3;
}

/** Projects UVs from world position by face direction, in tiles of `tile` metres. */
export function projectUVs(g: THREE.BufferGeometry, tile: [number, number] = [1, 1], offset: [number, number] = [0, 0]) {
  const pos = g.getAttribute("position");
  const nor = g.getAttribute("normal");
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ax = Math.abs(nor.getX(i));
    const ay = Math.abs(nor.getY(i));
    const az = Math.abs(nor.getZ(i));
    let u: number;
    let v: number;
    if (ay >= ax && ay >= az) {
      u = x;
      v = z;
    } else if (ax >= az) {
      u = nor.getX(i) > 0 ? -z : z;
      v = y;
    } else {
      u = nor.getZ(i) > 0 ? x : -x;
      v = y;
    }
    uv[i * 2] = (u + offset[0]) / tile[0];
    uv[i * 2 + 1] = (v + offset[1]) / tile[1];
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return g;
}

/** One box in world space (non-indexed faces keep hard normals). */
export function boxGeometry({ min, max }: Box) {
  const w = max[0] - min[0];
  const h = max[1] - min[1];
  const d = max[2] - min[2];
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate((min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2);
  return g;
}

/** Many boxes merged into one geometry with world-projected UVs. */
export function boxesGeometry(boxes: Box[], tile: [number, number] = [1, 1]) {
  const parts = boxes.map((b) => projectUVs(boxGeometry(b), tile));
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  if (!merged) throw new Error("boxesGeometry: could not merge");
  merged.computeBoundingSphere();
  return merged;
}

/** Shorthand: a box from centre and size. */
export const cbox = (cx: number, cy: number, cz: number, sx: number, sy: number, sz: number): Box => ({
  min: [cx - sx / 2, cy - sy / 2, cz - sz / 2],
  max: [cx + sx / 2, cy + sy / 2, cz + sz / 2],
});

/** Merges arbitrary geometries already placed in world space (keeps their UVs). */
export function merge(geometries: THREE.BufferGeometry[]) {
  const prepared = geometries.map((g) => (g.index ? g.toNonIndexed() : g));
  prepared.forEach((g) => {
    if (!g.getAttribute("uv")) g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(g.getAttribute("position").count * 2), 2));
    for (const name of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(name)) g.deleteAttribute(name);
  });
  const merged = mergeGeometries(prepared, false);
  if (!merged) throw new Error("merge: could not merge");
  merged.computeBoundingSphere();
  return merged;
}

/** A cylinder standing on (x, y0, z), placed in world space. */
export function cylinderAt(x: number, y0: number, z: number, rTop: number, rBottom: number, h: number, seg = 16) {
  const g = new THREE.CylinderGeometry(rTop, rBottom, h, seg);
  g.translate(x, y0 + h / 2, z);
  return g;
}

/** A thin tube between two points (scaffolding, rebar). */
export function tubeBetween(a: Vec3, b: Vec3, r: number, seg = 8) {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const len = va.distanceTo(vb);
  const g = new THREE.CylinderGeometry(r, r, len, seg, 1, false);
  const mid = va.clone().add(vb).multiplyScalar(0.5);
  const dir = vb.clone().sub(va).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  g.applyQuaternion(q);
  g.translate(mid.x, mid.y, mid.z);
  return g;
}

/** Deterministic random numbers, so the world is the same on every visit. */
export function rng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
