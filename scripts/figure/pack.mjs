// the flat arrays Blender wrote (build.py) -> a GLB with a skeleton, an idle clip and meshopt compression
//   node scripts/figure/pack.mjs full|lite out.glb
import { readFileSync, writeFileSync } from "node:fs";
import { MeshoptEncoder } from "meshoptimizer/encoder";
import sharp from "sharp"; // comes with Next
await MeshoptEncoder.ready;
const S = `${process.env.FIGURE_WORK}/`;
const [, , LV, OUT] = process.argv;
const meta = JSON.parse(readFileSync(S + `out_${LV}.json`)), raw = readFileSync(S + `out_${LV}.bin`), n = meta.count;
let o = 0;
const rd = (T, k) => { const a = new T(raw.buffer.slice(raw.byteOffset + o, raw.byteOffset + o + k * T.BYTES_PER_ELEMENT)); o += a.byteLength; return a; };
const pos = rd(Float32Array, n * 3), nor = rd(Float32Array, n * 3), uv = rd(Float32Array, n * 2), col = rd(Float32Array, n * 4), jo = rd(Uint8Array, n * 4), we = rd(Uint8Array, n * 4);
let index = new Uint32Array(rd(Uint32Array, meta.tris * 3));
const uv16 = new Uint16Array(n * 2), c8 = new Uint8Array(n * 4), n4 = new Float32Array(n * 4);
for (let i = 0; i < n; i++) {
  for (let k = 0; k < 2; k++) uv16[i * 2 + k] = Math.round(Math.min(1, Math.max(0, uv[i * 2 + k])) * 65535);
  for (let k = 0; k < 4; k++) c8[i * 4 + k] = Math.round(Math.min(1, Math.max(0, col[i * 4 + k])) * 255);
  for (let k = 0; k < 3; k++) n4[i * 4 + k] = nor[i * 3 + k];
}
const [order, unique] = MeshoptEncoder.reorderMesh(index, true, true);
const permute = (src, c) => { const d = new src.constructor(unique * c); for (let i = 0; i < n; i++) if (order[i] !== 0xffffffff) for (let k = 0; k < c; k++) d[order[i] * c + k] = src[i * c + k]; return d; };
const st = { pos: permute(pos, 3), nor: permute(n4, 4), uv: permute(uv16, 2), col: permute(c8, 4), jo: permute(jo, 4), we: permute(we, 4) };
const chunks = []; let off = 0, rawOff = 0; const bufferViews = [], accessors = [];
const push = (b) => { const at = off; chunks.push(Buffer.from(b)); off += b.byteLength; const p = (4 - (off % 4)) % 4; if (p) chunks.push(Buffer.alloc(p)); off += p; return at; };
const bytes = (a) => new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
function comp(a, c, mode, filter, extra) {
  const stride = mode === "ATTRIBUTES" ? (filter === "OCTAHEDRAL" ? 4 : a.byteLength / c) : 4;
  const src = filter === "EXPONENTIAL" ? MeshoptEncoder.encodeFilterExp(a, c, stride, 15, "SharedComponent") : filter === "OCTAHEDRAL" ? MeshoptEncoder.encodeFilterOct(a, c, 4, 8) : bytes(a);
  const data = MeshoptEncoder.encodeGltfBuffer(src, c, stride, mode), at = push(data);
  bufferViews.push({ buffer: 1, byteOffset: rawOff, byteLength: stride * c, ...(mode === "ATTRIBUTES" ? { byteStride: stride } : {}), extensions: { EXT_meshopt_compression: { buffer: 0, byteOffset: at, byteLength: data.byteLength, byteStride: stride, mode, ...(filter ? { filter } : {}), count: c } } });
  rawOff += Math.ceil((stride * c) / 4) * 4;
  accessors.push({ bufferView: bufferViews.length - 1, count: c, ...extra }); return accessors.length - 1;
}
const plain = (a, c, extra) => { bufferViews.push({ buffer: 0, byteOffset: push(bytes(a)), byteLength: a.byteLength }); accessors.push({ bufferView: bufferViews.length - 1, count: c, ...extra }); return accessors.length - 1; };
const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
st.pos.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v); });
const attributes = {
  POSITION: comp(st.pos, unique, "ATTRIBUTES", "EXPONENTIAL", { componentType: 5126, type: "VEC3", min: lo, max: hi }),
  NORMAL: comp(st.nor, unique, "ATTRIBUTES", "OCTAHEDRAL", { componentType: 5120, normalized: true, type: "VEC3" }),
  TEXCOORD_0: comp(st.uv, unique, "ATTRIBUTES", null, { componentType: 5123, normalized: true, type: "VEC2" }),
  COLOR_0: comp(st.col, unique, "ATTRIBUTES", null, { componentType: 5121, normalized: true, type: "VEC4" }),
  JOINTS_0: comp(st.jo, unique, "ATTRIBUTES", null, { componentType: 5121, type: "VEC4" }),
  WEIGHTS_0: comp(st.we, unique, "ATTRIBUTES", null, { componentType: 5121, normalized: true, type: "VEC4" }),
};
const indices = comp(index, index.length, "TRIANGLES", null, { componentType: 5125, type: "SCALAR" });
// skeleton
const J = meta.names, at = meta.at, par = meta.parent;
const nodes = J.map((name, i) => ({ name, translation: par[i] < 0 ? at[i] : at[i].map((v, k) => v - at[par[i]][k]), children: J.map((_, k) => k).filter((k) => par[k] === i) }));
nodes.forEach((q) => { if (!q.children.length) delete q.children; });
const ib = new Float32Array(J.length * 16); J.forEach((_, i) => { ib.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -at[i][0], -at[i][1], -at[i][2], 1], i * 16); });
// eight seconds of standing: breath, a slow sway, the head a little later
const T = 8, K = 32, times = Float32Array.from({ length: K + 1 }, (_, i) => (i / K) * T), w = (t, f, p = 0) => Math.sin(((t / T) * f + p) * Math.PI * 2);
const quat = (x, y, z) => { const [a, b, c, d, e, f] = [Math.cos(x / 2), Math.sin(x / 2), Math.cos(y / 2), Math.sin(y / 2), Math.cos(z / 2), Math.sin(z / 2)]; return [b * c * e - a * d * f, a * d * e + b * c * f, a * c * f - b * d * e, a * c * e + b * d * f]; };
const id = (s) => J.indexOf(s);
const clip = [
  [id("spine"), "rotation", (t) => quat(0.003 * w(t, 2), 0.005 * w(t, 1, 0.1), 0.006 * w(t, 1))],
  [id("chest"), "rotation", (t) => quat(-0.01 * w(t, 2, 0.05), 0.003 * w(t, 1, 0.2), -0.004 * w(t, 1, 0.08))],
  [id("chest"), "scale", (t) => [1 + 0.005 * w(t, 2), 1 + 0.002 * w(t, 2), 1 + 0.012 * w(t, 2)]],
  [id("neck"), "rotation", (t) => quat(0.006 * w(t, 2, -0.1), 0.01 * w(t, 1, 0.32), 0.004 * w(t, 1, 0.3) + 0.02)],
  [id("head"), "rotation", (t) => quat(0.012 * w(t, 1, 0.42) + 0.004 * w(t, 2, -0.15), 0.026 * w(t, 1, 0.38), 0.01 * w(t, 1, 0.5) + 0.035)],
];
const timeA = plain(times, K + 1, { componentType: 5126, type: "SCALAR", min: [0], max: [T] });
const samplers = [], channels = [];
for (const [j, path, f] of clip) { const c = path === "rotation" ? 4 : 3, v = new Float32Array((K + 1) * c); times.forEach((t, i) => v.set(f(t), i * c)); samplers.push({ input: timeA, output: plain(v, K + 1, { componentType: 5126, type: c === 4 ? "VEC4" : "VEC3" }), interpolation: "LINEAR" }); channels.push({ sampler: samplers.length - 1, target: { node: j, path } }); }
const inv = plain(ib, J.length, { componentType: 5126, type: "MAT4" });
// one sheet: skin on the left, cloth on the right. A figure of plain colours (blocks.py) brings its own, small and exact.
const Z = LV === "full" ? 1024 : 768;
const painted = async () => {
  const [a, b] = await Promise.all(["skin.png", "cloth.png"].map((f) => sharp(S + f).resize(Z, Z, { kernel: "lanczos3" }).removeAlpha().raw().toBuffer()));
  const sheet = Buffer.alloc(Z * 2 * Z * 3); for (let y = 0; y < Z; y++) { a.copy(sheet, y * Z * 6, y * Z * 3, (y + 1) * Z * 3); b.copy(sheet, y * Z * 6 + Z * 3, y * Z * 3, (y + 1) * Z * 3); }
  return sharp(sheet, { raw: { width: Z * 2, height: Z, channels: 3 } }).webp({ quality: 88, smartSubsample: true }).toBuffer();
};
const plainSheet = () => sharp(readFileSync(S + meta.sheet.file), { raw: { width: meta.sheet.width, height: meta.sheet.height, channels: 3 } }).webp({ lossless: true }).toBuffer();
const img = await (meta.sheet ? plainSheet() : painted());
bufferViews.push({ buffer: 0, byteOffset: push(img), byteLength: img.byteLength });
const json = {
  asset: { version: "2.0", generator: meta.sheet ? "albaraa: built from blocks in Blender 5.3" : "albaraa: built in Blender 5.3 on the CC0 human base mesh" },
  extensionsUsed: ["EXT_meshopt_compression", "EXT_texture_webp"], extensionsRequired: ["EXT_meshopt_compression", "EXT_texture_webp"],
  scene: 0, scenes: [{ nodes: [J.length] }],
  nodes: [...nodes, { name: "albaraa", children: [0, J.length + 1] }, { name: "figure", mesh: 0, skin: 0 }],
  meshes: [{ name: "figure", primitives: [{ attributes, indices, material: 0 }] }],
  materials: [{ name: "figure", doubleSided: true, extras: { baked: true }, pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 1, baseColorTexture: { index: 0 } } }],
  textures: [{ sampler: 0, extensions: { EXT_texture_webp: { source: 0 } } }], images: [{ mimeType: "image/webp", bufferView: bufferViews.length - 1 }], samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 33071, wrapT: 33071 }],
  skins: [{ joints: J.map((_, i) => i), inverseBindMatrices: inv, skeleton: 0 }],
  animations: [{ name: "idle", samplers, channels }], accessors, bufferViews,
  buffers: [{ byteLength: off }, { byteLength: rawOff, extensions: { EXT_meshopt_compression: { fallback: true } } }],
};
const js = Buffer.from(JSON.stringify(json)), jp = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 32)]), bin = Buffer.concat(chunks), head = Buffer.alloc(20), bh = Buffer.alloc(8);
head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + jp.length + bin.length, 8); head.writeUInt32LE(jp.length, 12); head.writeUInt32LE(0x4e4f534a, 16); bh.writeUInt32LE(bin.length, 0); bh.writeUInt32LE(0x004e4942, 4);
writeFileSync(OUT, Buffer.concat([head, jp, bh, bin])); console.log(OUT, unique, "vertices", index.length / 3, "triangles", ((28 + jp.length + bin.length) / 1024).toFixed(0), "KB, texture", (img.length / 1024).toFixed(0), "KB");
