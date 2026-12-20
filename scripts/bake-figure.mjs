/**
 * Bakes the developer figure: a faceless person in a hoodie, hands in the front pocket,
 * modelled as a signed distance field and polygonised with three.js's marching cubes, then
 * welded, given analytic normals and per-part colours, quantised and written to
 * public/models/figure.bin (loaded by components/cinematic/canvas/scenes/Developer.tsx).
 *
 *   node scripts/bake-figure.mjs
 *
 * A procedural stand-in, not a sculpt: docs/CINEMATIC.md lists what a Blender model would add.
 */
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import * as THREE from "three";
import { MarchingCubes } from "three/examples/jsm/objects/MarchingCubes.js";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const RES = Number(process.env.RES ?? 136);
// sampling box (metres): the figure faces +Z, feet at y = 0
const HX = 0.98;
const HZ = 0.98;
const CY = 0.93;
const HY = 0.98;

/* ---------------------------------------------------------------- SDF toolkit (after Inigo Quilez) */
const len = (x, y, z) => Math.sqrt(x * x + y * y + z * z);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
function smin(a, b, k) {
  const h = clamp(0.5 + (0.5 * (b - a)) / k, 0, 1);
  return b + (a - b) * h - k * h * (1 - h);
}
function capsule(p, a, b, r) {
  const pax = p[0] - a[0], pay = p[1] - a[1], paz = p[2] - a[2];
  const bax = b[0] - a[0], bay = b[1] - a[1], baz = b[2] - a[2];
  const h = clamp((pax * bax + pay * bay + paz * baz) / (bax * bax + bay * bay + baz * baz), 0, 1);
  return len(pax - bax * h, pay - bay * h, paz - baz * h) - r;
}
/** Round cone between a (radius r1) and b (radius r2). */
function roundCone(p, a, b, r1, r2) {
  const bax = b[0] - a[0], bay = b[1] - a[1], baz = b[2] - a[2];
  const l2 = bax * bax + bay * bay + baz * baz;
  const rr = r1 - r2;
  const a2 = l2 - rr * rr;
  const il2 = 1 / l2;
  const pax = p[0] - a[0], pay = p[1] - a[1], paz = p[2] - a[2];
  const y = pax * bax + pay * bay + paz * baz;
  const z = y - l2;
  const qx = pax * l2 - bax * y, qy = pay * l2 - bay * y, qz = paz * l2 - baz * y;
  const x2 = qx * qx + qy * qy + qz * qz;
  const y2 = y * y * l2;
  const z2 = z * z * l2;
  const k = Math.sign(rr) * rr * rr * x2;
  if (Math.sign(z) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
  if (Math.sign(y) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
  return (Math.sqrt(x2 * a2 * il2) + y * rr) * il2 - r1;
}
function ellipsoid(p, c, r) {
  const x = p[0] - c[0], y = p[1] - c[1], z = p[2] - c[2];
  const k0 = len(x / r[0], y / r[1], z / r[2]);
  const k1 = len(x / (r[0] * r[0]), y / (r[1] * r[1]), z / (r[2] * r[2]));
  return (k0 * (k0 - 1)) / k1;
}
function roundBox(p, c, b, r, rotY = 0) {
  let x = p[0] - c[0];
  const y = p[1] - c[1];
  let z = p[2] - c[2];
  if (rotY) {
    const cs = Math.cos(rotY), sn = Math.sin(rotY);
    [x, z] = [cs * x - sn * z, sn * x + cs * z];
  }
  const qx = Math.abs(x) - b[0] + r, qy = Math.abs(y) - b[1] + r, qz = Math.abs(z) - b[2] + r;
  return len(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, Math.max(qy, qz)), 0) - r;
}

/* ---------------------------------------------------------------- the figure */
// weight on the right leg: left knee a touch forward, hips a touch tilted
function shoes(p) {
  const l = roundBox(p, [-0.108, 0.048, 0.04], [0.05, 0.048, 0.135], 0.04, 0.14);
  const r = roundBox(p, [0.112, 0.048, 0.035], [0.05, 0.048, 0.135], 0.04, -0.1);
  return Math.min(l, r);
}
function legs(p) {
  const shinL = roundCone(p, [-0.105, 0.1, 0.0], [-0.104, 0.5, 0.035], 0.058, 0.07);
  const thighL = roundCone(p, [-0.104, 0.5, 0.035], [-0.098, 0.9, 0.0], 0.07, 0.1);
  const shinR = roundCone(p, [0.108, 0.1, -0.005], [0.106, 0.5, 0.0], 0.058, 0.07);
  const thighR = roundCone(p, [0.106, 0.5, 0.0], [0.1, 0.91, -0.005], 0.07, 0.1);
  const pelvis = ellipsoid(p, [0, 0.935, -0.005], [0.19, 0.12, 0.125]);
  let d = smin(shinL, thighL, 0.03);
  d = smin(d, smin(shinR, thighR, 0.03), 0.01);
  return smin(d, pelvis, 0.06);
}
function hoodie(p) {
  // body: a soft box, a little fuller at the chest, falling loose over the hips
  const body = roundBox(p, [0, 1.17, -0.005], [0.17, 0.225, 0.105], 0.085);
  const chest = ellipsoid(p, [0, 1.29, 0.0], [0.19, 0.14, 0.125]);
  const shoulders = capsule(p, [-0.165, 1.37, -0.01], [0.165, 1.37, -0.01], 0.075);
  let d = smin(body, chest, 0.05);
  d = smin(d, shoulders, 0.05);
  // kangaroo pocket with the hands in it
  d = smin(d, ellipsoid(p, [0, 1.035, 0.098], [0.15, 0.075, 0.052]), 0.035);
  // sleeves: upper arm to elbow, forearm down into the pocket
  for (const s of [-1, 1]) {
    const upper = roundCone(p, [s * 0.2, 1.36, -0.008], [s * 0.238, 1.1, -0.004], 0.064, 0.056);
    const fore = roundCone(p, [s * 0.238, 1.1, -0.004], [s * 0.1, 1.035, 0.1], 0.056, 0.046);
    d = smin(d, smin(upper, fore, 0.025), 0.03);
  }
  // neck and hood: a shell open at the front, resting on the shoulders
  const neck = capsule(p, [0, 1.4, -0.012], [0, 1.52, 0.0], 0.058);
  const outer = ellipsoid(p, [0, 1.642, -0.024], [0.128, 0.153, 0.141]);
  const inner = ellipsoid(p, [0, 1.637, -0.002], [0.104, 0.131, 0.121]);
  const opening = ellipsoid(p, [0, 1.625, 0.128], [0.084, 0.118, 0.095]);
  const hood = Math.max(Math.max(outer, -inner), -opening);
  d = smin(d, neck, 0.04);
  d = smin(d, hood, 0.05);
  return d;
}
function head(p) {
  return ellipsoid(p, [0, 1.632, 0.01], [0.083, 0.106, 0.097]);
}

const parts = [
  { sdf: shoes, color: [0.62, 0.6, 0.56] },
  { sdf: legs, color: [0.035, 0.037, 0.045] },
  { sdf: hoodie, color: [0.075, 0.07, 0.064] },
  { sdf: head, color: [0.006, 0.006, 0.006] },
];
function sdf(p) {
  let d = smin(shoes(p), legs(p), 0.012);
  d = smin(d, hoodie(p), 0.02);
  d = Math.min(d, head(p));
  return d;
}
function partColor(p) {
  let best = parts[0];
  let bd = Infinity;
  for (const part of parts) {
    const d = Math.abs(part.sdf(p));
    if (d < bd) {
      bd = d;
      best = part;
    }
  }
  return best.color;
}

/* ---------------------------------------------------------------- polygonise */
const t0 = Date.now();
const mc = new MarchingCubes(RES, new THREE.MeshBasicMaterial(), false, false, 400000);
mc.isolation = 0;
const half = RES / 2;
const p = [0, 0, 0];
for (let iz = 0; iz < RES; iz++)
  for (let iy = 0; iy < RES; iy++)
    for (let ix = 0; ix < RES; ix++) {
      p[0] = ((ix - half) / half) * HX;
      p[1] = CY + ((iy - half) / half) * HY;
      p[2] = ((iz - half) / half) * HZ;
      mc.field[ix + iy * RES + iz * RES * RES] = -sdf(p);
    }
mc.update();
const count = mc.count;
const raw = new THREE.BufferGeometry();
const pos = new Float32Array(count * 3);
for (let i = 0; i < count; i++) {
  pos[i * 3] = mc.positionArray[i * 3] * HX;
  pos[i * 3 + 1] = CY + mc.positionArray[i * 3 + 1] * HY;
  pos[i * 3 + 2] = mc.positionArray[i * 3 + 2] * HZ;
}
raw.setAttribute("position", new THREE.BufferAttribute(pos, 3));
const geo = mergeVertices(raw, 1e-5);
const vp = geo.getAttribute("position");
const n = vp.count;

// analytic normals and part colours at every welded vertex
const normals = new Int8Array(n * 4);
const colors = new Uint8Array(n * 4);
const e = 0.002;
for (let i = 0; i < n; i++) {
  const x = vp.getX(i), y = vp.getY(i), z = vp.getZ(i);
  const gx = sdf([x + e, y, z]) - sdf([x - e, y, z]);
  const gy = sdf([x, y + e, z]) - sdf([x, y - e, z]);
  const gz = sdf([x, y, z + e]) - sdf([x, y, z - e]);
  const l = len(gx, gy, gz) || 1;
  normals.set([Math.round((gx / l) * 127), Math.round((gy / l) * 127), Math.round((gz / l) * 127), 0], i * 4);
  const c = partColor([x, y, z]);
  // linear colour stored as sRGB bytes, decoded in the shader by three (vertex colours are linear: store linear)
  colors.set([Math.round(Math.sqrt(c[0]) * 255), Math.round(Math.sqrt(c[1]) * 255), Math.round(Math.sqrt(c[2]) * 255), 255], i * 4);
}
geo.computeBoundingBox();
const { min, max } = geo.boundingBox;
const qpos = new Uint16Array(n * 3);
for (let i = 0; i < n; i++) {
  qpos[i * 3] = Math.round(((vp.getX(i) - min.x) / (max.x - min.x)) * 65535);
  qpos[i * 3 + 1] = Math.round(((vp.getY(i) - min.y) / (max.y - min.y)) * 65535);
  qpos[i * 3 + 2] = Math.round(((vp.getZ(i) - min.z) / (max.z - min.z)) * 65535);
}
const index = geo.getIndex().array;
const wide = n > 65535;
const idx = wide ? Uint32Array.from(index) : Uint16Array.from(index);

// file: "FIG1", vertex count, index count, wide flag, bounds (6 × f32), then the arrays (4-byte aligned)
const header = new ArrayBuffer(4 + 4 * 3 + 4 * 6);
const hv = new DataView(header);
"FIG1".split("").forEach((ch, i) => hv.setUint8(i, ch.charCodeAt(0)));
hv.setUint32(4, n, true);
hv.setUint32(8, idx.length, true);
hv.setUint32(12, wide ? 1 : 0, true);
[min.x, min.y, min.z, max.x, max.y, max.z].forEach((v, i) => hv.setFloat32(16 + i * 4, v, true));
const padTo4 = (u8) => (u8.byteLength % 4 ? new Uint8Array([...u8, ...new Uint8Array(4 - (u8.byteLength % 4))]) : u8);
const chunks = [new Uint8Array(header), padTo4(new Uint8Array(qpos.buffer)), new Uint8Array(normals.buffer), colors, padTo4(new Uint8Array(idx.buffer))];
const total = chunks.reduce((s, c) => s + c.byteLength, 0);
const out = new Uint8Array(total);
let o = 0;
for (const c of chunks) {
  out.set(c, o);
  o += c.byteLength;
}
const file = resolve(dirname(fileURLToPath(import.meta.url)), "../public/models/figure.bin");
mkdirSync(dirname(file), { recursive: true });
writeFileSync(file, out);
console.log(`figure: ${n} vertices, ${idx.length / 3} triangles, ${(total / 1024).toFixed(0)} KB, ${Date.now() - t0} ms`);
console.log(`bounds: ${[min.x, min.y, min.z].map((v) => v.toFixed(3))} → ${[max.x, max.y, max.z].map((v) => v.toFixed(3))}`);
