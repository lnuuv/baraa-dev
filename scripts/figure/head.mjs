/**
 * Albaraa's head, sculpted from the reference photo as a signed distance field.
 * Local units are centimetres: the origin is midway between the ears at the level of the eyes,
 * +z looks forward, +x is the viewer's right.
 *
 * What makes the likeness: a long oval face with a firm, narrow chin; short dark wavy hair with volume
 * on top, a broken hairline and a curl over the forehead; soft arched brows; narrow, smiling eyes;
 * a straight nose with a rounded tip; ears that stand out; a wide, easy smile; a long neck.
 */
import { capsule, clamp, cone, cut, ellipsoid, hyp, mix, noise, rng, smax, smin, smooth } from "./sdf.mjs";

const SEAM = -6.3;
/** How the line between the lips rises toward the corners. */
const smile = (ax) => ax * ax * 0.07 + 0.01 * ax * ax * ax;
export const EYE = { x: 3.15, y: -0.05, z: 7.0, r: 1.24 };

/** Skull, face and neck. */
export function skin(x, y, z) {
  const ax = Math.abs(x);
  // cranium and the long oval of the face
  let d = ellipsoid(x, y, z, 0, 3.3, -1.3, 7.35, 8.5, 9.2);
  d = smin(d, ellipsoid(x, y, z, 0, -3.2, 1.2, 6.35, 7.9, 7.5), 3.2);
  // jaw line down to a firm, narrow chin
  d = smin(d, cone(ax, y, z, [5.0, -4.9, -0.2], [1.5, -9.55, 5.6], 1.95, 1.7), 3.0);
  d = smin(d, ellipsoid(x, y, z, 0, -9.75, 6.55, 2.3, 1.65, 1.85), 2.4);
  // cheeks lifted by the smile, cheekbones, brow
  d = smin(d, ellipsoid(ax, y, z, 3.6, -3.1, 5.75, 2.3, 1.9, 1.85), 3.4);
  d = smin(d, ellipsoid(ax, y, z, 4.95, -1.7, 3.9, 1.5, 1.5, 2.3), 2.6);
  d = smin(d, cone(ax, y, z, [0.9, 1.7, 7.35], [4.6, 1.75, 5.7], 0.95, 0.85), 1.6);
  d = smin(d, ellipsoid(ax, y, z, 3.15, -6.1, 3.8, 2.15, 3.0, 2.6), 3.4); // the hollow under the cheek, filled
  // the mound of the mouth
  d = smin(d, ellipsoid(x, y, z, 0, -6.2, 6.25, 3.3, 2.5, 2.35), 2.4);

  // sockets
  d = cut(d, ellipsoid(ax, y, z, 3.2, 0.1, 9.35, 2.15, 1.25, 1.75), 1.5);
  // nose: a straight bridge, a rounded tip, wings, nostrils
  let nose = cone(x, y, z, [0, 1.5, 7.5], [0, -3.2, 9.55], 0.7, 0.86);
  nose = smin(nose, ellipsoid(x, y, z, 0, -3.6, 9.55, 1.02, 0.86, 0.98), 0.9);
  nose = smin(nose, ellipsoid(ax, y, z, 1.18, -3.9, 8.65, 0.72, 0.68, 0.95), 0.65);
  d = smin(d, nose, 1.05);
  d = cut(d, ellipsoid(ax, y, z, 0.6, -4.66, 9.0, 0.24, 0.2, 0.42), 0.34);

  // eyelids: a skin sheet over the eyeball, opened by an almond that the smile narrows
  const ex = ax - EYE.x, ey = y - EYE.y, ez = z - EYE.z;
  d = smin(d, hyp(ex, ey, ez) - (EYE.r + 0.2), 0.55);
  // the fold above the upper lid
  d = cut(d, foldAbove(ex, ey, ez), 0.28);
  d = cut(d, Math.max(eyeOpening(ax, y), -(z - 5.6)), 0.1);

  // philtrum, lips, and the line between them rising into a smile
  d = cut(d, capsule(x, y, z, [0, -4.95, 9.35], [0, -5.6, 9.4], 0.14), 0.55);
  const bend = smile(ax);
  const back = ax * ax * 0.19;
  d = smin(d, lipUpper(ax, y, z), 0.4);
  d = smin(d, lipLower(ax, y, z), 0.45);
  const seam = hyp(y - (SEAM + bend), (z - (9.2 - back)) * 0.42) - 0.09;
  d = cut(d, seam + 0.3 * smooth(2.45, 3.25, ax), 0.26);
  d = cut(d, ellipsoid(ax, y, z, 2.95, SEAM + 0.95, 8.5, 0.1, 0.16, 0.2), 0.7); // corners
  d = cut(d, cone(ax, y, z, [1.95, -3.7, 9.05], [3.5, -5.6, 8.42], 0.01, 0.01), 0.85); // smile folds
  d = cut(d, capsule(ax, y, z, [0, -8.15, 9.2], [0.9, -8.1, 9.0], 0.22), 1.0); // under the lower lip

  // ears that stand out a little
  d = smin(d, ear(ax, y, z), 0.7);

  // a long neck, its tendons, and the collar bones under the open collar
  let neck = cone(x, y, z, [0, -6.5, -2.6], [0, -17.5, -3.9], 5.15, 5.5);
  neck = smin(neck, cone(ax, y, z, [5.2, -5.5, -3.0], [1.4, -18.5, 1.6], 1.0, 0.9), 2.4);
  neck = smin(neck, ellipsoid(x, y, z, 0, -11.9, 1.9, 0.75, 1.15, 0.85), 1.4);
  d = smin(d, neck, 1.7);
  return smin(d, ellipsoid(x, y, z, 0, -25.5, -2.5, 15, 8.0, 7.2), 4.5);
}

/** The almond between the lids, as a distance in the face plane (negative inside). */
export function eyeOpening(ax, y) {
  const tilt = 0.075;
  const u = ax - EYE.x;
  const v = y - EYE.y - u * tilt;
  const w = 1.5;
  const t = clamp(u / w, -1, 1);
  const up = 0.4 * Math.pow(1 - t * t, 0.7) + 0.02;
  const low = 0.27 * Math.pow(1 - t * t, 0.6);
  return Math.max(v - up, -v - low, Math.abs(u) - w) * 0.8;
}
const foldAbove = (ex, ey, ez) => {
  const t = clamp((ex - 0.1) / 1.9, -1, 1);
  const y = 0.98 * Math.sqrt(1 - t * t * 0.85);
  return hyp(ey - y, ez - (1.1 - ex * ex * 0.24), Math.max(0, Math.abs(ex - 0.25) - 1.25)) - 0.08;
};
function lipUpper(ax, y, z) {
  const t = clamp(ax / 2.8, 0, 1);
  const cy = SEAM + 0.3 + smile(ax) * 0.94 - 0.1 * Math.exp(-ax * ax * 7);
  const cz = 8.72 - ax * ax * 0.19;
  return hyp(y - cy, z - cz, Math.max(0, ax - 2.8)) - mix(0.46, 0.12, t * t);
}
function lipLower(ax, y, z) {
  const t = clamp(ax / 2.6, 0, 1);
  const cy = SEAM - 0.5 + smile(ax) * 1.12;
  const cz = 8.62 - ax * ax * 0.19;
  return hyp((y - cy) / 1.05, z - cz, Math.max(0, ax - 2.6)) - mix(0.6, 0.12, t * t);
}
function ear(ax, y, z) {
  // turned outward around its front edge
  const c = Math.cos(0.5), s = Math.sin(0.5);
  const px = ax - 6.75, py = y + 1.7, pz = z + 0.9;
  const u = px * c + pz * s; // thickness
  const w = -px * s + pz * c; // front to back
  const lean = w + py * 0.16;
  let d = ellipsoid(u, py, lean, 0.35, 0, -0.9, 0.62, 3.15, 1.95);
  d = smin(d, ellipsoid(u, py, lean, 0.3, -2.45, -0.3, 0.55, 0.95, 0.85), 0.6);
  // the bowl, and the groove inside the rim
  d = cut(d, ellipsoid(u, py, lean, 1.2, -0.35, -0.6, 0.72, 1.35, 0.85), 0.35);
  const rim = Math.abs(hyp(py / 2.35, (lean + 0.95) / 1.3) - 1) * 1.4 - 0.12;
  return cut(d, Math.max(rim, 0.55 - u, py < -1.4 ? 1 : -1), 0.22);
}

/** Where on the head hair grows: > 0 inside the hairline (smooth, in cm). */
function hairline(x, y, z) {
  const ax = Math.abs(x);
  // front: a slightly broken M, higher at the temples
  const front = 6.55 + 0.75 * smooth(1.2, 4.6, ax) - 1.1 * smooth(4.6, 6.8, ax) + 0.35 * noise(x * 0.9, 3, 1);
  const forehead = y - front;
  // sides: down in front of the ear as a short sideburn, around it, then to the nape
  const side = y - mix(-1.6, 0.6, smooth(3.4, 5.4, z));
  const nape = y - (-7.2);
  const behind = z < -1.2 ? nape : side;
  const around = hyp((y + 1.6) / 3.7, (z + 1.6) / 2.5) - 1; // the ear stays clear
  const s = mix(Math.min(behind, ax > 5.6 && z > -4.5 ? around * 2.4 : 9), forehead, smooth(3.2, 5.8, z));
  return s;
}

/** Locks of hair: chains of tapered capsules rooted on the scalp, swept forward and to one side. */
export const LOCKS = (() => {
  const r = rng(2009);
  const out = [];
  const N = 560;
  for (let i = 0; i < N; i++) {
    const v = 1 - (2 * (i + 0.5)) / N;
    const a = i * 2.399963;
    const s = Math.sqrt(1 - v * v);
    const n = [s * Math.cos(a), v, s * Math.sin(a)];
    let p = [n[0] * 7.35, 3.3 + n[1] * 8.5, -1.3 + n[2] * 9.2];
    if (hairline(p[0], p[1], p[2]) < 0.05) continue;
    const top = smooth(4.2, 9.4, p[1]);
    const frontness = smooth(1.5, 7, p[2]);
    // on top the hair is long enough to wave; the sides are short and follow the head
    const length = mix(1.5, 4.2 + r() * 1.6, top) * (1 - 0.3 * frontness);
    const radius = mix(0.76, 1.0 + r() * 0.36, top);
    let dir = [0.42 + (r() - 0.5) * 0.8 - n[0] * 0.35 * top, mix(-0.75, 0.3 + 0.35 * frontness, top) + (r() - 0.5) * 0.3, mix(0.12, 0.42 - 0.5 * frontness, top) + (r() - 0.5) * 0.45];
    if (n[0] < -0.35 && top < 0.7) dir[0] = -0.1;
    const phase = r() * 6.28;
    const wave = mix(0.2, 0.72, top);
    const segs = 4;
    const pts = [];
    const puff = top * (1 - 0.55 * smooth(0.45, 0.85, Math.abs(n[0])));
    let lift = mix(0.2, 0.8 + r() * 0.5, puff);
    const rise = mix(0.12, 0.8 + r() * 0.7, puff);
    for (let k = 0; k <= segs; k++) {
      pts.push([p[0] + n[0] * lift, p[1] + n[1] * lift, p[2] + n[2] * lift]);
      const t = k / segs;
      const l = hyp(...dir) || 1;
      const step = length / segs;
      // S-shaped: the lock swings sideways as it goes, and falls at the end
      const swing = Math.sin(phase + t * 5.2) * wave;
      const side = [dir[2] / l, 0, -dir[0] / l];
      p = [p[0] + (dir[0] / l + side[0] * swing) * step, p[1] + (dir[1] / l) * step - t * 0.3 * top, p[2] + (dir[2] / l + side[2] * swing) * step];
      // stay on the scalp
      const q = [p[0] / 7.35, (p[1] - 3.3) / 8.5, (p[2] + 1.3) / 9.2];
      const m = hyp(...q);
      const far = 1.05 + 0.07 * top;
      if (m > far) p = [(q[0] / m) * 7.35 * far, 3.3 + (q[1] / m) * 8.5 * far, -1.3 + (q[2] / m) * 9.2 * far];
      const keep = frontness > 0.7 && t > 0.6 ? 1.02 : 1.0;
      if (m < keep) p = [(q[0] / m) * 7.35 * keep, 3.3 + (q[1] / m) * 8.5 * keep, -1.3 + (q[2] / m) * 9.2 * keep];
      lift += (Math.sin(t * Math.PI) - Math.sin(((k - 1) / segs) * Math.PI)) * rise * (k ? 1 : 0);
    }
    out.push({ pts, radius, groove: r() * 6.28 });
  }
  // the curls that fall over the forehead (viewer's left of centre), as in the photo
  const curl = (pts, radius) => out.push({ pts, radius, groove: 1 });
  curl([[-1.2, 9.3, 7.1], [-1.9, 8.4, 8.0], [-1.7, 7.3, 8.45], [-1.0, 6.3, 8.7], [-0.4, 5.9, 8.6]], 0.66);
  curl([[-2.9, 8.9, 6.3], [-3.5, 8.0, 7.0], [-3.2, 6.9, 7.6], [-2.5, 6.4, 7.95]], 0.64);
  curl([[0.6, 9.6, 6.9], [0.4, 8.8, 7.9], [1.0, 7.9, 8.25], [1.8, 7.6, 8.05]], 0.64);
  return out;
})();
// bounding spheres, to skip locks that are far away
for (const l of LOCKS) {
  const c = [0, 1, 2].map((k) => l.pts.reduce((a, p) => a + p[k], 0) / l.pts.length);
  l.c = c;
  l.R = Math.max(...l.pts.map((p) => hyp(p[0] - c[0], p[1] - c[1], p[2] - c[2]))) + l.radius;
}

export function hair(x, y, z) {
  // a thin cap keeps the scalp covered between the locks
  let d = ellipsoid(x, y, z, 0, 3.3, -1.3, 7.75, 8.95, 9.6);
  d = smax(d, -hairline(x, y, z) * 0.8, 0.5);
  if (d > 6) return d - 3.2;
  for (const l of LOCKS) {
    const far = hyp(x - l.c[0], y - l.c[1], z - l.c[2]) - l.R;
    if (far > Math.min(d, 1.2) + 0.7) continue;
    const n = l.pts.length - 1;
    let best = 1e9;
    for (let k = 0; k < n; k++) {
      const a = l.pts[k], b = l.pts[k + 1];
      const t0 = k / n, t1 = (k + 1) / n;
      const ra = l.radius * (1 - 0.62 * t0 * t0), rb = l.radius * (1 - 0.62 * t1 * t1);
      best = Math.min(best, cone(x, y, z, a, b, ra, rb));
    }
    // strands: fine grooves running along the lock
    if (best < 0.8) {
      const a = l.pts[0], b = l.pts[n];
      const g = Math.sin((x - a[0]) * 5.2 + l.groove + (z - a[2]) * 3.9 * Math.sign(b[0] - a[0] || 1) + y * 1.2);
      best += 0.07 * g;
    }
    d = smin(d, best, 0.34);
  }
  return d;
}

/** Brows: short strokes along an arch, thick at the inner end, thinning outwards. */
const BROW = [[1.3, 1.62, 0.24], [2.05, 1.92, 0.4], [3.1, 2.26, 0.42], [4.1, 2.34, 0.34], [4.95, 1.98, 0.22], [5.4, 1.6, 0.14]];
const browZ = BROW.map(([x, y]) => {
  let z = 12;
  for (let i = 0; i < 60 && skin(x, y, z) > 0.01; i++) z -= Math.max(0.01, skin(x, y, z) * 0.7);
  return z;
});
export function brow(x, y, z) {
  const ax = Math.abs(x);
  let d = 1e9;
  for (let i = 0; i < BROW.length - 1; i++) {
    const [x0, y0, r0] = BROW[i], [x1, y1, r1] = BROW[i + 1];
    d = Math.min(d, cone(ax, y, z, [x0, y0, browZ[i] - r0 * 0.4], [x1, y1, browZ[i + 1] - r1 * 0.4], r0, r1));
  }
  // hair direction: up and outwards
  return Math.max(d + 0.05 * Math.sin((ax * 1.6 - y * 2.1) * 5.0), skin(x, y, z) - 0.15);
}

/* ------------------------------------------------------------------ colour (linear-ish sRGB 0…1) */
const tone = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const SKIN = [0.735, 0.525, 0.4];
const ROSE = [0.74, 0.425, 0.335];
const LIP = [0.635, 0.36, 0.305];
const LASH = [0.12, 0.075, 0.06];

export function skinColor(x, y, z) {
  const ax = Math.abs(x);
  let c = tone(SKIN, [0.77, 0.57, 0.44], smooth(3, 7, y) * smooth(4, 8, z) * 0.7);
  c = tone(c, ROSE, 0.38 * Math.exp(-(((ax - 4.0) / 2.0) ** 2) - ((y + 3.2) / 1.7) ** 2) * smooth(3, 6, z)); // cheeks
  c = tone(c, ROSE, 0.35 * Math.exp(-((x / 1.3) ** 2) - ((y + 3.8) / 1.0) ** 2) * smooth(8.8, 10, z)); // tip of the nose
  c = tone(c, ROSE, 0.45 * smooth(6.8, 8.2, ax)); // ears
  c = tone(c, [0.5, 0.37, 0.3], 0.3 * smooth(-5.2, -8.0, y) * smooth(-13, -11, y) * smooth(1, 5, z)); // a light shadow of beard
  c = tone(c, [0.52, 0.36, 0.29], 0.22 * Math.exp(-(((y + 5.4) / 0.7) ** 2) - (ax / 2.4) ** 2) * smooth(8, 9, z)); // upper lip
  // around the eyes, then the dark line of the lashes
  c = tone(c, [0.52, 0.34, 0.27], 0.4 * Math.exp(-(((ax - 3.1) / 2.0) ** 2) - ((y - 0.1) / 1.15) ** 2) * smooth(5.5, 7, z));
  if (z > 5.4) {
    const o = eyeOpening(ax, y);
    const upper = y > EYE.y + (ax - EYE.x) * 0.075 ? 1 : 0.35;
    c = tone(c, LASH, clamp(1 - Math.abs(o - 0.02) / (0.17 + 0.05 * upper), 0, 1) * upper * smooth(1.75, 1.45, Math.abs(ax - EYE.x)));
  }
  // lips
  if (z > 6.6) {
    const v = y - SEAM - smile(ax);
    const span = Math.pow(clamp(1 - (ax / 2.95) ** 2, 0, 1), 0.7);
    const upper = 0.62 * span + 0.1 * Math.exp(-(((ax - 0.45) / 0.35) ** 2)) - 0.04;
    const edge = v > 0 ? v - upper : -v - 1.0 * span;
    c = tone(c, LIP, 0.8 * smooth(0.12, -0.1, edge));
    const seam = Math.abs(y - (SEAM + smile(ax)));
    c = tone(c, [0.3, 0.12, 0.1], 0.7 * smooth(0.14, 0.03, seam) * smooth(3.05, 2.4, ax));
  }
  return c;
}
export const HAIR = [0.115, 0.082, 0.064];
