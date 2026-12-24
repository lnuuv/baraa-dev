// The torch's flame as one sheet for the site: the pictures scripts/film/fire.py wrote, made to loop.
//   node scripts/film/fire-strip.mjs <folder with frame_*.pgm> public/textures/fire.webp [pictures across] [down]
import { mkdirSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname } from "node:path";
import sharp from "sharp";

const [, , dir, out, across = "12", down = "5"] = process.argv;
const [cols, rows] = [+across, +down];
const [CW, CH] = [160, 222];
const files = readdirSync(dir).filter((f) => f.endsWith(".pgm")).sort();
const n = cols * rows;
const fade = files.length - n;
if (fade < 4) throw new Error(`${files.length} pictures are too few for ${n} and a crossfade`);

const read = (f) => {
  const b = readFileSync(`${dir}/${f}`);
  const nl = b.indexOf(10);
  const [, w, h] = b.subarray(0, nl).toString().split(" ").map(Number);
  // back to amounts of fire (the file holds square roots), so that mixing two pictures is mixing light
  return { w, h, v: Float32Array.from(b.subarray(nl + 1), (x) => (x / 255) ** 2) };
};
const all = files.map(read);
const { w, h } = all[0];
const cells = [];
for (let i = 0; i < n; i++) {
  // the pictures after the last one melt into the first ones: no jump when it starts again
  const k = i < fade ? (i + 1) / (fade + 1) : 1;
  const px = Buffer.alloc(w * h);
  for (let p = 0; p < px.length; p++) {
    const x = p % w;
    // nothing may touch the edge of a picture
    const edge = Math.min(1, Math.min(x, w - 1 - x) / 3) * Math.min(1, Math.floor(p / w) / 4);
    px[p] = Math.round(255 * Math.sqrt((all[i].v[p] * k + (k < 1 ? all[n + i].v[p] * (1 - k) : 0)) * edge));
  }
  cells.push({ input: await sharp(px, { raw: { width: w, height: h, channels: 1 } }).resize(CW, CH, { kernel: "cubic" }).toColourspace("b-w").png().toBuffer(), left: (i % cols) * CW, top: Math.floor(i / cols) * CH });
}
mkdirSync(dirname(out), { recursive: true });
await sharp({ create: { width: cols * CW, height: rows * CH, channels: 3, background: "#000" } }).composite(cells).webp({ quality: 82 }).toFile(out);
console.log(`${out}: ${cols * CW}×${rows * CH}, ${Math.round(statSync(out).size / 1024)} KB, ${n} pictures, ${fade} melted`);
