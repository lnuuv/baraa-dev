/**
 * Bakes the figure of Albaraa into public/models/albaraa.glb.
 *
 *   node scripts/bake-figure.mjs            (about half a minute)
 *   PARTS=head node scripts/bake-figure.mjs (only the head, for quick looks)
 *
 * The figure is an original sculpt written as signed distance fields (scripts/figure/head.mjs and
 * body.mjs), meshed part by part, coloured per vertex with baked ambient occlusion, simplified,
 * bound to a small skeleton with an idle clip, and written as a meshopt-compressed GLB.
 *
 * It was not made in Blender. The site only expects "a GLB with a skinned mesh and a clip", so a
 * Blender model can replace the file without code changes: see docs/CINEMATIC.md, "The figure".
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { MeshoptEncoder } from "meshoptimizer/encoder";
import { MeshoptSimplifier } from "meshoptimizer/simplifier";
import * as body from "./figure/body.mjs";
import { fracture } from "./figure/fracture.mjs";
import * as head from "./figure/head.mjs";
import { clamp, hyp, mesh, mix, noise, smooth } from "./figure/sdf.mjs";

const OUT = resolve(dirname(fileURLToPath(import.meta.url)), "../public/models/albaraa.glb");
const ONLY = process.env.PARTS;
const t0 = Date.now();
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
MeshoptSimplifier.useExperimentalFeatures = true;

/* ------------------------------------------------------------------ the head's place on the body */
const S = 0.01045; // metres per sculpting unit: the head is a touch larger than life
const HEAD = [0.004, 1.663, 0.004];
const NECK = [0, 1.54, -0.02]; // the head tilts around this point
const [ROLL, TURN, NOD] = [0.085, 0.05, -0.02]; // the easy tilt of the photo
const rot = (() => {
  const [cz, sz, cy, sy, cx, sx] = [Math.cos(ROLL), Math.sin(ROLL), Math.cos(TURN), Math.sin(TURN), Math.cos(NOD), Math.sin(NOD)];
  // R = Rz · Ry · Rx
  return [
    [cz * cy, cz * sy * sx - sz * cx, cz * sy * cx + sz * sx],
    [sz * cy, sz * sy * sx + cz * cx, sz * sy * cx - cz * sx],
    [-sy, cy * sx, cy * cx],
  ];
})();
/** World → head units. The neck bends gradually, so the collar keeps its place. */
function toHead(x, y, z) {
  const k = smooth(1.49, 1.585, y);
  const px = x - NECK[0], py = y - NECK[1], pz = z - NECK[2];
  const rx = rot[0][0] * px + rot[1][0] * py + rot[2][0] * pz;
  const ry = rot[0][1] * px + rot[1][1] * py + rot[2][1] * pz;
  const rz = rot[0][2] * px + rot[1][2] * py + rot[2][2] * pz;
  return [(mix(px, rx, k) + NECK[0] - HEAD[0]) / S, (mix(py, ry, k) + NECK[1] - HEAD[1]) / S, (mix(pz, rz, k) + NECK[2] - HEAD[2]) / S];
}
const inHead = (f) => (x, y, z) => f(...toHead(x, y, z)) * S;
const headPoint = ([x, y, z]) => {
  const p = [x * S + HEAD[0] - NECK[0], y * S + HEAD[1] - NECK[1], z * S + HEAD[2] - NECK[2]];
  return [0, 1, 2].map((i) => rot[i][0] * p[0] + rot[i][1] * p[1] + rot[i][2] * p[2] + NECK[i]);
};

const field = {
  skin: inHead(head.skin),
  hair: inHead(head.hair),
  brow: inHead(head.brow),
};
/** The bare chest under the open collar is part of the skin; nothing below it is. */
const skinCut = (x, y, z) => Math.max(field.skin(x, y, z) + 0.02 * smooth(1.52, 1.485, y) * smooth(-0.005, -0.045, z), 1.375 - y);

/* ------------------------------------------------------------------ parts */
const shade = (c, v) => c.map((k) => clamp(k * v, 0, 1));
const FINE = Number(process.env.FINE ?? 1);
const parts = [
  { name: "skin", f: skinCut, box: [[-0.14, 1.37, -0.14], [0.14, 1.81, 0.16]], h: 0.0018 * FINE, tris: 30000, error: 0.0008, rough: 0.52, slack: 1.9, color: (x, y, z) => head.skinColor(...toHead(x, y, z)), group: "head" },
  { name: "hair", f: field.hair, box: [[-0.13, 1.56, -0.15], [0.13, 1.85, 0.14]], h: 0.0021 * FINE, tris: 24000, error: 0.0012, rough: 0.6, slack: 2.2, color: (x, y, z) => shade(head.HAIR, 1 + 0.35 * noise(x * 90, y * 40, z * 90)), group: "head" },
  { name: "brow", f: field.brow, box: [[-0.075, 1.65, 0.03], [0.08, 1.72, 0.11]], h: 0.0011 * FINE, tris: 1800, error: 0.002, rough: 0.6, slack: 2.2, color: () => [0.175, 0.118, 0.088], group: "head" },
  { name: "polo", f: body.polo, box: [[-0.33, 0.9, -0.17], [0.33, 1.53, 0.17]], h: 0.0052, tris: 16000, error: 0.0016, rough: 0.88, slack: 1.9, color: (x, y, z) => shade(body.POLO, 1 + 0.1 * noise(x * 300, y * 300, z * 300)) },
  { name: "collar", f: body.collar, box: [[-0.12, 1.42, -0.13], [0.12, 1.55, 0.11]], h: 0.0022, tris: 4500, error: 0.0014, rough: 0.86, slack: 2.2, color: () => shade(body.POLO, 1.12) },
  { name: "buttons", f: body.buttons, box: [[-0.02, 1.35, 0.05], [0.035, 1.44, 0.15]], h: 0.0011, tris: 900, error: 0.003, rough: 0.3, slack: 2, color: () => [0.93, 0.92, 0.88] },
  {
    name: "arms", f: body.arms, box: [[-0.38, 0.8, -0.13], [0.38, 1.44, 0.16]], h: 0.0038, tris: 9000, error: 0.001, rough: 0.55, slack: 1.7,
    color: (x, y, z) => {
      const knuckle = smooth(0.93, 0.86, y);
      return [0.735 - 0.01 * knuckle, 0.525 - 0.035 * knuckle, 0.4 - 0.03 * knuckle].map((c) => c * (1 + 0.03 * noise(x * 40, y * 40, z * 40)));
    },
  },
  { name: "band", f: body.band, box: [[0.15, 0.93, 0.0], [0.27, 1.03, 0.11]], h: 0.0016, tris: 1500, error: 0.003, rough: 0.5, slack: 2, color: () => [0.09, 0.08, 0.08] },
  { name: "jeans", f: body.jeans, box: [[-0.22, 0.05, -0.17], [0.27, 1.02, 0.17]], h: 0.0056, tris: 13000, error: 0.0018, rough: 0.9, slack: 1.8, color: body.denim },
  { name: "shoes", f: body.shoes, box: [[-0.21, 0.01, -0.13], [0.3, 0.14, 0.25]], h: 0.0034, tris: 5000, error: 0.0016, rough: 0.55, slack: 2.2, color: () => [0.86, 0.84, 0.8] },
  { name: "soles", f: body.soles, box: [[-0.22, -0.01, -0.14], [0.31, 0.05, 0.26]], h: 0.0034, tris: 1600, error: 0.002, rough: 0.8, slack: 2.2, color: () => [0.8, 0.78, 0.74] },
].filter((p) => !ONLY || p.group === ONLY || (ONLY === "body" && !p.group));

/* ------------------------------------------------------------------ baked shading: how open is each point? */
const everything = (x, y, z) => {
  let d = 1;
  if (y > 1.36) d = Math.min(d, field.skin(x, y, z), y > 1.55 ? field.hair(x, y, z) : 1);
  if (y > 1.4 && y < 1.56) d = Math.min(d, body.collar(x, y, z));
  if (y < 1.54 && y > 0.9) d = Math.min(d, body.polo(x, y, z));
  if (y < 1.45 && y > 0.8) d = Math.min(d, body.arms(x, y, z));
  if (y < 1.03) d = Math.min(d, body.jeans(x, y, z));
  if (y < 0.15) d = Math.min(d, body.shoes(x, y, z), y + 0.002);
  return d;
};
function openness(x, y, z, nx, ny, nz) {
  let o = 0, w = 1;
  for (const s of [0.006, 0.014, 0.03, 0.06]) {
    o += w * Math.max(0, s - everything(x + nx * s, y + ny * s, z + nz * s)) / s;
    w *= 0.7;
  }
  return clamp(1 - o * 0.42, 0.12, 1);
}

/* ------------------------------------------------------------------ meshing, one part per worker thread */
function build(p) {
  const a = Date.now();
  const m = mesh(p.f, p.box[0], p.box[1], p.h, { slack: p.slack });
  const before = m.index.length / 3;
  // colour counts when choosing what to simplify, so lips and lashes keep their edges
  const count0 = m.position.length / 3;
  const attributes = new Float32Array(count0 * 6);
  for (let i = 0; i < count0; i++) {
    attributes.set(m.normal.subarray(i * 3, i * 3 + 3), i * 6);
    attributes.set(p.color(m.position[i * 3], m.position[i * 3 + 1], m.position[i * 3 + 2]), i * 6 + 3);
  }
  const k = p.name === "skin" ? 1.1 : 0;
  const reduce = (goal, error) =>
    before <= goal ? m.index : MeshoptSimplifier.simplifyWithAttributes(m.index, m.position, 3, attributes, 6, [0.35, 0.35, 0.35, k, k, k], null, goal * 3, error, [])[0];
  const levels = [finish(p, m, reduce(p.tris, p.error / 0.3)), finish(p, m, reduce(Math.round(p.tris * 0.36), p.error / 0.08))];
  const log = `${p.name.padEnd(8)} ${String(before).padStart(7)} → ${levels.map((l) => String(l.index.length / 3).padStart(6)).join(" /")} triangles  ${Date.now() - a} ms`;
  return { levels, log };
}
function finish(p, m, index) {
  const [remap, count] = MeshoptSimplifier.compactMesh(index);
  const position = new Float32Array(count * 3), normal = new Float32Array(count * 3), color = new Float32Array(count * 4);
  const hard = p.name === "soles" || p.name === "buttons" ? 0.5 : 1;
  remap.forEach((to, from) => {
    if (to === 0xffffffff) return;
    const v = m.position.subarray(from * 3, from * 3 + 3), n = m.normal.subarray(from * 3, from * 3 + 3);
    position.set(v, to * 3);
    normal.set(n, to * 3);
    // ambient occlusion multiplies the colour; alpha carries the roughness
    const light = mix(0.42, 1, mix(1, openness(...v, ...n), hard));
    color.set([...p.color(...v, ...n).map((k) => clamp(k * light, 0, 1)), p.rough], to * 4);
  });
  return { position, normal, color, index: new Uint32Array(index) };
}
if (!isMainThread) {
  const m = build(parts.find((p) => p.name === workerData));
  parentPort.postMessage(m);
  parentPort.close();
} else await assemble();

async function assemble() {
// the slow parts first, a few at a time
const queue = [...parts].sort((a, b) => b.tris - a.tris);
const built = {};
await Promise.all(
  Array.from({ length: Math.max(1, Math.min(3, availableParallelism() - 1)) }, async () => {
    for (let p = queue.shift(); p; p = queue.shift()) {
      const name = p.name;
      built[name] = await new Promise((done, fail) => {
        const w = new Worker(fileURLToPath(import.meta.url), { workerData: name });
        w.once("message", done);
        w.once("error", fail);
      });
      console.log(built[name].log);
    }
  })
);
const target = process.env.OUT ?? OUT;
write(built, 0, target);
write(built, 1, target.replace(/\.glb$/, "-lite.glb")); // for phones and weak graphics
}

function write(built, level, path) {
let out = { position: [], normal: [], color: [], index: [] };
const add = (m) => {
  const base = out.position.length / 3;
  for (const k of ["position", "normal", "color"]) for (const v of m[k]) out[k].push(v);
  for (const i of m.index) out.index.push(base + i);
};
for (const p of parts) add(built[p.name].levels[level]);

/* ------------------------------------------------------------------ eyes: caps of rings around the gaze, so the iris stays round */
if (!ONLY || ONLY === "head") {
  for (const side of [-1, 1]) {
    const E = head.EYE;
    const c = [side * E.x, E.y, E.z];
    // both look at the visitor, a little closer than infinity
    const gaze = [-side * 0.045 - TURN * 0.7, 0.015, 1];
    const gl = hyp(...gaze);
    const g = gaze.map((v) => v / gl);
    const ux = [g[2], 0, -g[0]], ul = hyp(...ux);
    const u = ux.map((v) => v / ul);
    const v = [g[1] * u[2] - g[2] * u[1], g[2] * u[0] - g[0] * u[2], g[0] * u[1] - g[1] * u[0]];
    const rings = [0, 0.1, 0.2, 0.215, 0.33, 0.44, 0.475, 0.5, 0.62, 0.8, 1.0, 1.25, 1.5];
    const SEG = 40;
    const m = { position: [], normal: [], color: [], index: [] };
    rings.forEach((a, k) => {
      for (let s = 0; s <= SEG; s++) {
        const t = (s / SEG) * Math.PI * 2;
        const bulge = a < 0.5 ? 1 + 0.025 * (1 - (a / 0.5) ** 2) : 1; // the cornea
        const n = [0, 1, 2].map((i) => g[i] * Math.cos(a) + (u[i] * Math.cos(t) + v[i] * Math.sin(t)) * Math.sin(a));
        const p = headPoint(c.map((q, i) => q + n[i] * E.r * bulge));
        m.position.push(...p);
        m.normal.push(...[0, 1, 2].map((i) => rot[i][0] * n[0] + rot[i][1] * n[1] + rot[i][2] * n[2]));
        const dark = [0.03, 0.02, 0.018], brown = [0.24, 0.13, 0.075], ringC = [0.075, 0.045, 0.035], white = [0.7, 0.665, 0.63];
        let col = k <= 2 ? dark : k === 3 || k === 4 ? shade(brown, 1.1 + 0.25 * Math.sin(t * 9)) : k === 5 ? shade(brown, 0.75) : k === 6 ? ringC : white;
        // the upper lid shades the eye
        const up = n[1];
        col = shade(col, (1 - 0.62 * smooth(0.05, 0.42, up)) * (k > 7 ? 1 - 0.25 * smooth(0.7, 1.3, a) : 1));
        m.color.push(...col, 0.09);
      }
    });
    for (let k = 0; k < rings.length - 1; k++)
      for (let s = 0; s < SEG; s++) {
        const a = k * (SEG + 1) + s, b = a + SEG + 1;
        m.index.push(a, b, a + 1, a + 1, b, b + 1);
      }
    add(m);
  }
}

/* ------------------------------------------------------------------ the pieces he comes apart into: small in the face, larger below */
out = fracture(out, (y) => mix(0.118, 0.056, smooth(1.2, 1.6, y)) * (level ? 1.3 : 1));

/* ------------------------------------------------------------------ skeleton and idle clip */
const JOINTS = [
  { name: "hips", at: [0, 0.96, 0], parent: -1 },
  { name: "spine", at: [0, 1.1, 0], parent: 0 },
  { name: "chest", at: [0, 1.28, -0.01], parent: 1 },
  { name: "neck", at: [0, 1.5, -0.022], parent: 2 },
  { name: "head", at: [0, 1.6, -0.012], parent: 3 },
];
const count = out.position.length / 3;
const joints = new Uint8Array(count * 4), weights = new Uint8Array(count * 4);
for (let i = 0; i < count; i++) {
  const x = out.position[i * 3], y = out.position[i * 3 + 1], z = out.position[i * 3 + 2];
  // arms belong to the chest down to the hands, which rest in the pockets
  const armness = smooth(0.17, 0.215, Math.abs(x)) * smooth(0.9, 1.02, y);
  const steps = [smooth(0.93, 1.1, y), smooth(1.1, 1.26, y), smooth(1.475, 1.545, y), smooth(1.545, 1.62, y)];
  steps[0] = Math.max(steps[0], armness * smooth(0.9, 1.1, y));
  let w = [1 - steps[0], steps[0] * (1 - steps[1]), steps[1] * (1 - steps[2]), steps[2] * (1 - steps[3]), steps[3]];
  const top = w.map((v, j) => [v, j]).sort((a, b) => b[0] - a[0]).slice(0, 4);
  const sum = top.reduce((a, b) => a + b[0], 0);
  let left = 255;
  top.forEach(([v, j], k) => {
    const q = k === 3 ? left : Math.min(left, Math.round((v / sum) * 255));
    left -= q;
    joints[i * 4 + k] = q ? j : 0;
    weights[i * 4 + k] = q;
  });
  weights[i * 4] += left;
}
// eight seconds of standing still: breath, a slow shift of weight, the head following a little later
const T = 8, K = 32;
const times = Float32Array.from({ length: K + 1 }, (_, i) => (i / K) * T);
const w1 = (t, n, ph = 0) => Math.sin(((t / T) * n + ph) * Math.PI * 2);
const quat = (rx, ry, rz) => {
  const [cx, sx, cy, sy, cz, sz] = [Math.cos(rx / 2), Math.sin(rx / 2), Math.cos(ry / 2), Math.sin(ry / 2), Math.cos(rz / 2), Math.sin(rz / 2)];
  return [sx * cy * cz - cx * sy * sz, cx * sy * cz + sx * cy * sz, cx * cy * sz - sx * sy * cz, cx * cy * cz + sx * sy * sz];
};
const clip = [
  { joint: 1, path: "rotation", at: (t) => quat(0.004 * w1(t, 2), 0.006 * w1(t, 1, 0.1), 0.007 * w1(t, 1)) },
  { joint: 2, path: "rotation", at: (t) => quat(-0.011 * w1(t, 2, 0.05), 0.004 * w1(t, 1, 0.2), -0.005 * w1(t, 1, 0.08)) },
  { joint: 2, path: "scale", at: (t) => [1 + 0.006 * w1(t, 2), 1 + 0.003 * w1(t, 2), 1 + 0.014 * w1(t, 2)] },
  { joint: 3, path: "rotation", at: (t) => quat(0.006 * w1(t, 2, -0.1), 0.01 * w1(t, 1, 0.32), 0.004 * w1(t, 1, 0.3)) },
  { joint: 4, path: "rotation", at: (t) => quat(0.012 * w1(t, 1, 0.42) + 0.004 * w1(t, 2, -0.15), 0.028 * w1(t, 1, 0.38), 0.01 * w1(t, 1, 0.5)) },
];

/* ------------------------------------------------------------------ GLB */
const position = new Float32Array(out.position);
const normal = new Int8Array(count * 4), color = new Uint8Array(count * 4), shard = new Uint8Array(count * 4);
for (let i = 0; i < count; i++) {
  for (let k = 0; k < 3; k++) {
    normal[i * 4 + k] = Math.round(clamp(out.normal[i * 3 + k], -1, 1) * 127);
    color[i * 4 + k] = Math.round((out.color[i * 4 + k] <= 0.04045 ? out.color[i * 4 + k] / 12.92 : ((out.color[i * 4 + k] + 0.055) / 1.055) ** 2.4) ** 0.5 * 255); // square-root encoding: read back squared
  }
  color[i * 4 + 3] = Math.round(out.color[i * 4 + 3] * 255);
  shard[i * 4] = out.shard[i * 2];
  shard[i * 4 + 1] = out.shard[i * 2 + 1];
}
// cache order, then one vertex order shared by every stream
let index = new Uint32Array(out.index);
const [order, unique] = MeshoptEncoder.reorderMesh(index, true, true);
const permute = (src, n) => {
  const dst = new src.constructor(unique * n);
  for (let i = 0; i < count; i++) if (order[i] !== 0xffffffff) for (let k = 0; k < n; k++) dst[order[i] * n + k] = src[i * n + k];
  return dst;
};
const streams = { position: permute(position, 3), normal: permute(normal, 4), color: permute(color, 4), joints: permute(joints, 4), weights: permute(weights, 4), shard: permute(shard, 4) };

const chunks = [];
let offset = 0, rawOffset = 0;
const bufferViews = [], accessors = [];
const push = (bytes) => {
  const at = offset;
  chunks.push(Buffer.from(bytes));
  offset += bytes.byteLength;
  const pad = (4 - (offset % 4)) % 4;
  if (pad) chunks.push(Buffer.alloc(pad));
  offset += pad;
  return at;
};
const bytesOf = (a) => new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
function compressed(array, n, mode, filter, extra, target) {
  const stride = mode === "ATTRIBUTES" ? array.byteLength / n : 4;
  const source = filter === "EXPONENTIAL" ? MeshoptEncoder.encodeFilterExp(array, n, stride, 14, "SharedComponent") : filter === "OCTAHEDRAL" ? MeshoptEncoder.encodeFilterOct(new Float32Array(Array.from(array, (v) => v / 127)), n, 4, 8) : bytesOf(array);
  const data = MeshoptEncoder.encodeGltfBuffer(source, n, stride, mode);
  const at = push(data);
  bufferViews.push({
    buffer: 1, byteOffset: rawOffset, byteLength: stride * n, ...(mode === "ATTRIBUTES" ? { byteStride: stride } : {}), ...(target ? { target } : {}),
    extensions: { EXT_meshopt_compression: { buffer: 0, byteOffset: at, byteLength: data.byteLength, byteStride: stride, mode, ...(filter ? { filter } : {}), count: n } },
  });
  rawOffset += Math.ceil((stride * n) / 4) * 4;
  accessors.push({ bufferView: bufferViews.length - 1, count: n, ...extra });
  return accessors.length - 1;
}
function plain(array, n, extra) {
  bufferViews.push({ buffer: 0, byteOffset: push(bytesOf(array)), byteLength: array.byteLength });
  accessors.push({ bufferView: bufferViews.length - 1, count: n, ...extra });
  return accessors.length - 1;
}
const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
for (let i = 0; i < streams.position.length; i++) {
  lo[i % 3] = Math.min(lo[i % 3], streams.position[i]);
  hi[i % 3] = Math.max(hi[i % 3], streams.position[i]);
}
const attributes = {
  POSITION: compressed(streams.position, unique, "ATTRIBUTES", "EXPONENTIAL", { componentType: 5126, type: "VEC3", min: lo, max: hi }, 34962),
  NORMAL: compressed(streams.normal, unique, "ATTRIBUTES", "OCTAHEDRAL", { componentType: 5120, normalized: true, type: "VEC3" }, 34962),
  COLOR_0: compressed(streams.color, unique, "ATTRIBUTES", null, { componentType: 5121, normalized: true, type: "VEC4" }, 34962),
  JOINTS_0: compressed(streams.joints, unique, "ATTRIBUTES", null, { componentType: 5121, type: "VEC4" }, 34962),
  WEIGHTS_0: compressed(streams.weights, unique, "ATTRIBUTES", null, { componentType: 5121, normalized: true, type: "VEC4" }, 34962),
  // which piece the vertex belongs to, and how far it is from the edge of it (255 = 2 cm or more)
  _SHARD: compressed(streams.shard, unique, "ATTRIBUTES", null, { componentType: 5121, type: "VEC4" }, 34962),
};
const indices = compressed(index, index.length, "TRIANGLES", null, { componentType: 5125, type: "SCALAR" }, 34963);
const ibm = new Float32Array(JOINTS.length * 16);
JOINTS.forEach((j, i) => ibm.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -j.at[0], -j.at[1], -j.at[2], 1], i * 16));
const inverse = plain(ibm, JOINTS.length, { componentType: 5126, type: "MAT4" });
const input = plain(times, times.length, { componentType: 5126, type: "SCALAR", min: [0], max: [T] });
const samplers = [], channels = [];
for (const c of clip) {
  const rows = Array.from(times, c.at);
  const accessor = plain(new Float32Array(rows.flat()), rows.length, { componentType: 5126, type: c.path === "rotation" ? "VEC4" : "VEC3" });
  channels.push({ sampler: samplers.length, target: { node: c.joint, path: c.path } });
  samplers.push({ input, output: accessor, interpolation: "LINEAR" });
}
const nodes = JOINTS.map((j, i) => {
  const p = j.parent < 0 ? [0, 0, 0] : JOINTS[j.parent].at;
  const kids = JOINTS.flatMap((k, n) => (k.parent === i ? [n] : []));
  return { name: j.name, translation: j.at.map((v, k) => v - p[k]), ...(kids.length ? { children: kids } : {}) };
});
nodes.push({ name: "albaraa", mesh: 0, skin: 0 });
const json = {
  asset: { version: "2.0", generator: "scripts/bake-figure.mjs (procedural sculpt, not Blender)" },
  extensionsUsed: ["EXT_meshopt_compression", "KHR_mesh_quantization"],
  extensionsRequired: ["EXT_meshopt_compression", "KHR_mesh_quantization"],
  scene: 0,
  scenes: [{ nodes: [0, JOINTS.length] }],
  nodes,
  materials: [{ name: "figure", pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 1 }, extras: { baked: true, note: "COLOR_0.rgb is square-root encoded, COLOR_0.a is roughness" } }],
  meshes: [{ name: "albaraa", primitives: [{ attributes, indices, material: 0 }] }],
  skins: [{ joints: JOINTS.map((_, i) => i), inverseBindMatrices: inverse, skeleton: 0 }],
  animations: [{ name: "idle", samplers, channels }],
  buffers: [{ byteLength: offset }, { byteLength: rawOffset, extensions: { EXT_meshopt_compression: { fallback: true } } }],
  bufferViews,
  accessors,
};
let text = Buffer.from(JSON.stringify(json));
text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 0x20)]);
const bin = Buffer.concat(chunks);
const header = Buffer.alloc(12);
header.write("glTF", 0);
header.writeUInt32LE(2, 4);
header.writeUInt32LE(12 + 8 + text.length + 8 + bin.length, 8);
const chunk = (type, data) => {
  const h = Buffer.alloc(8);
  h.writeUInt32LE(data.length, 0);
  h.write(type, 4, "latin1");
  return Buffer.concat([h, data]);
};
mkdirSync(dirname(path), { recursive: true });
writeFileSync(path, Buffer.concat([header, chunk("JSON", text), chunk("BIN\0", bin)]));
console.log(`${path}: ${index.length / 3} triangles, ${unique} vertices, ${out.cells} pieces, ${Math.round((28 + text.length + bin.length) / 1024)} KB, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}
