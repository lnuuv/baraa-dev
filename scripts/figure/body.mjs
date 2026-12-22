/**
 * The rest of him: a slim, athletic build in a black polo with an open placket and white buttons,
 * light blue jeans, hands in the front pockets, a dark band on the wrist, plain white trainers.
 * Units are metres, feet on y = 0, facing +z; +x is the viewer's right.
 */
import { capsule, clamp, cone, cut, ellipsoid, hyp, loft, mix, noise, smax, smin, smooth, superellipse } from "./sdf.mjs";

/** Joints of the pose, per side (−1 = viewer's left, the arm that swings out further). */
export const ARM = {
  [-1]: { shoulder: [-0.166, 1.389, -0.02], elbow: [-0.296, 1.15, -0.055], wrist: [-0.204, 0.958, 0.07], hand: [-0.14, 0.88, 0.102] },
  [1]: { shoulder: [0.166, 1.393, -0.02], elbow: [0.27, 1.146, -0.05], wrist: [0.198, 0.952, 0.07], hand: [0.14, 0.876, 0.102] },
};
export const LEG = {
  [-1]: { hip: [-0.088, 0.88, -0.004], knee: [-0.1, 0.49, 0.012], ankle: [-0.106, 0.09, -0.02], turn: -0.17 },
  [1]: { hip: [0.09, 0.88, 0], knee: [0.126, 0.49, 0.05], ankle: [0.148, 0.09, 0.032], turn: 0.3 },
};
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const unit = (v) => {
  const l = hyp(...v);
  return [v[0] / l, v[1] / l, v[2] / l];
};
const lerp = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

/* ------------------------------------------------------------------ the polo */
const TORSO = [
  // y, half width, half depth, centre z, exponent
  [0.88, 0.19, 0.131, -0.002, 2.5],
  [0.96, 0.181, 0.125, 0.0, 2.5],
  [1.08, 0.161, 0.107, 0.0, 2.45],
  [1.18, 0.163, 0.107, -0.003, 2.4],
  [1.28, 0.177, 0.116, -0.003, 2.4],
  [1.35, 0.18, 0.115, -0.01, 2.4],
  [1.405, 0.158, 0.102, -0.018, 2.3],
  [1.45, 0.112, 0.084, -0.024, 2.2],
  [1.49, 0.077, 0.068, -0.024, 2.1],
  [1.56, 0.055, 0.055, -0.024, 2],
];
/** Cloth: long soft folds from the armpits and across the waist, where a relaxed shirt gathers. */
function folds(x, y, z) {
  const front = smooth(-0.02, 0.06, Math.abs(z));
  const s = Math.sign(x) || 1;
  const w = noise(x * 5, y * 4, z * 5) * 1.4;
  const waist = smooth(1.2, 1.06, y) * smooth(0.9, 0.98, y);
  let f = 0.0042 * waist * Math.sin((y * 1.25 + Math.abs(x) * 0.42) * 62 + w * 2.2) * smooth(0.02, 0.15, Math.abs(x));
  const pit = Math.exp(-(((Math.abs(x) - 0.15) / 0.07) ** 2) - ((y - 1.3) / 0.1) ** 2);
  f += 0.0045 * pit * Math.sin((Math.abs(x) * 0.9 - y) * 88 + w * 1.6 + s);
  f += 0.0028 * noise(x * 11, y * 7, z * 11) * front;
  // the shirt hangs from the chest
  f += 0.0035 * Math.sin(x * 38 + noise(x * 3, y * 6, 2) * 2) * smooth(1.12, 0.95, y);
  return f;
}
function trunk(x, y, z) {
  const [w, dp, cz, n] = loft(TORSO, y);
  let d = superellipse(x, z - cz, w, dp, n);
  // chest and shoulder blades
  d = smin(d, ellipsoid(Math.abs(x), y, z, 0.078, 1.325, 0.062, 0.085, 0.07, 0.05), 0.05);
  return d;
}
function sleeve(x, y, z, side, grow) {
  const a = ARM[side];
  const dir = unit(sub(a.elbow, a.shoulder));
  const end = lerp(a.shoulder, a.elbow, 0.71);
  const from = [a.shoulder[0] * 0.6, a.shoulder[1] + 0.036, a.shoulder[2]];
  let d = smin(cone(x, y, z, a.shoulder, lerp(a.shoulder, a.elbow, 1), 0.0595 + grow, 0.0605 + grow), cone(x, y, z, from, a.shoulder, 0.043 + grow, 0.0595 + grow), 0.04);
  const along = (x - end[0]) * dir[0] + (y - end[1]) * dir[1] + (z - end[2]) * dir[2];
  // the ribbed cuff
  if (grow === 0) {
    d -= 0.0022 * smooth(-0.024, -0.021, along);
    d += 0.0032 * Math.sin(along * 95 + noise(x * 14, y * 9, z * 14) * 2.6) * smooth(-0.03, -0.07, along);
  }
  return [d, along];
}
/** The opening at the throat: a narrow V down to the second button. */
const vee = (x, y) => (Math.abs(x) - 0.034 * smooth(1.4, 1.515, y)) * 0.9;

export function polo(x, y, z) {
  let d = trunk(x, y, z) + folds(x, y, z);
  const side = x < 0 ? -1 : 1;
  const [s, along] = sleeve(x, y, z, side, 0);
  let arm = smax(s, along, 0.006);
  // a shallow recess, so the arm comes out of the sleeve
  const [inner] = sleeve(x, y, z, side, -0.0095);
  if (along > -0.04) arm = cut(arm, Math.max(inner, -0.022 - along), 0.003);
  d = smin(d, arm, 0.034);
  // hem, slightly longer at the back
  const hem = 0.906 - 0.012 * smooth(0.05, -0.1, z) + 0.003 * Math.sin(x * 22 + 1);
  d = smax(d, hem - y, 0.005);
  // placket: a raised strip on the front, then the open V above it
  if (z > 0) {
    const strip = Math.max(Math.abs(x) - 0.0165, 1.335 - y, y - 1.5);
    d -= 0.0026 * smooth(0.0015, -0.0015, strip);
    d = cut(d, Math.max(vee(x, y), 1.405 - y, 0.01 - z), 0.004);
  }
  // the neck hole
  return cut(d, Math.max(superellipse(x, z + 0.014, 0.058, 0.058, 2), 1.44 + 0.12 * smooth(0.0, -0.04, z) - y), 0.006);
}

/** The collar: a folded band, open at the front with two points. */
export function collar(x, y, z) {
  const cz = -0.018;
  const px = x, pz = z - cz;
  const th = Math.abs(Math.atan2(px, pz)); // 0 at the front
  const rho = hyp(px / 1.0, pz / 1.02);
  const top = mix(1.492, 1.53, smooth(0.35, 2.3, th));
  // the points hang in front, the back is short
  const drop = mix(0.036, 0.034, smooth(0.6, 2.4, th)) + 0.036 * Math.exp(-(((th - 0.62) / 0.3) ** 2));
  const bottom = top - drop;
  const v = clamp((top - y) / drop, -0.2, 1.2);
  const ring = 0.0605 + 0.004 * smooth(0, 1.6, th) + v * (0.021 + 0.017 * smooth(1.4, 0.4, th)) + 0.004 * Math.sin(v * 3.1);
  const sheet = Math.abs(rho - ring) - 0.0028;
  const open = 0.36 + 0.06 * v;
  let d = smax(smax(sheet * 0.85, smax(y - top, bottom - y, 0.002), 0.003), (open - th) * rho, 0.002);
  // the stand inside it
  const stand = Math.max(Math.abs(rho - 0.0585) - 0.0026, y - top + 0.003, 1.45 - y, (0.3 - th) * rho);
  d = smin(d, stand, 0.004);
  return d - 0.0012;
}
/** z of the shirt front at a height, for things sewn onto it. */
function frontOf(f, x, y) {
  let z = 0.3;
  for (let i = 0; i < 120 && f(x, y, z) > 0.0002; i++) z -= Math.max(0.0002, f(x, y, z) * 0.6);
  return z;
}
export const BUTTONS = [1.418, 1.372].map((y, i) => [i ? 0.0 : 0.009, y, frontOf(polo, i ? 0.0 : 0.02, y) + 0.001]);
export function buttons(x, y, z) {
  let d = 1;
  for (const [bx, by, bz] of BUTTONS) {
    const r = hyp(x - bx, y - by);
    let b = Math.max(r - 0.0062, Math.abs(z - bz) - 0.0016) - 0.0006;
    b = Math.max(b, -Math.max(r - 0.0042, bz + 0.0012 - z));
    d = Math.min(d, b);
  }
  return d;
}

/* ------------------------------------------------------------------ arms and hands */
export function arms(x, y, z) {
  const side = x < 0 ? -1 : 1;
  const a = ARM[side];
  // biceps, forearm (thicker below the elbow, slim at the wrist)
  let d = cone(x, y, z, a.shoulder, a.elbow, 0.045, 0.0385);
  const mid = lerp(a.shoulder, a.elbow, 0.55);
  d = smin(d, ellipsoid(x, y, z, mid[0], mid[1], mid[2] + 0.004, 0.039, 0.085, 0.041), 0.03);
  const fore = lerp(a.elbow, a.wrist, 0.28);
  d = smin(d, cone(x, y, z, a.elbow, fore, 0.0355, 0.0388), 0.035);
  d = smin(d, cone(x, y, z, fore, a.wrist, 0.0388, 0.0262), 0.02);
  // the elbow
  d = smin(d, ellipsoid(x, y, z, a.elbow[0] + side * 0.004, a.elbow[1] - 0.002, a.elbow[2] - 0.012, 0.02, 0.026, 0.022), 0.03);
  // the back of the hand going into the pocket, knuckles, and the thumb resting outside
  const hand = cone(x, y, z, a.wrist, a.hand, 0.0255, 0.033);
  d = smin(d, hand, 0.018);
  const h = a.hand;
  d = smin(d, ellipsoid(x, y, z, h[0], h[1] + 0.004, h[2], 0.041, 0.043, 0.0215), 0.018);
  const thumb0 = [h[0] - side * 0.012, h[1] + 0.03, h[2] + 0.018];
  const thumb1 = [h[0] - side * 0.042, h[1] + 0.006, h[2] + 0.03];
  const thumb2 = [h[0] - side * 0.052, h[1] - 0.024, h[2] + 0.026];
  d = smin(d, capsule(x, y, z, thumb0, thumb1, 0.0125), 0.012);
  d = smin(d, cone(x, y, z, thumb1, thumb2, 0.0118, 0.0092), 0.006);
  for (let k = 0; k < 4; k++) {
    const kx = h[0] + side * (0.026 - k * 0.017), ky = h[1] - 0.012 - Math.abs(k - 1.5) * 0.004;
    d = smin(d, cone(x, y, z, [kx, ky, h[2] + 0.012], [kx - side * 0.004, ky - 0.04, h[2] + 0.004], 0.0108, 0.0094), 0.007);
  }
  return d;
}
/** A dark woven band on the wrist at the viewer's right. */
export function band(x, y, z) {
  const a = ARM[1];
  const dir = unit(sub(a.wrist, a.elbow));
  const c = lerp(a.elbow, a.wrist, 0.93);
  const p = [x - c[0], y - c[1], z - c[2]];
  const along = p[0] * dir[0] + p[1] * dir[1] + p[2] * dir[2];
  const r = hyp(p[0] - along * dir[0], p[1] - along * dir[1], p[2] - along * dir[2]);
  const bead = 0.0012 * Math.sin(Math.atan2(p[2] - along * dir[2], p[0] - along * dir[0]) * 22);
  return hyp(r - 0.0305, Math.max(0, Math.abs(along) - 0.0045)) - 0.0042 - bead;
}

/* ------------------------------------------------------------------ jeans */
const HIPS = [
  [0.78, 0.15, 0.1, -0.004, 2.4],
  [0.84, 0.17, 0.116, -0.006, 2.4],
  [0.9, 0.168, 0.114, -0.004, 2.4],
  [0.96, 0.155, 0.102, 0.002, 2.4],
  [1.02, 0.148, 0.096, 0.002, 2.4],
];
function leg(x, y, z, side) {
  const l = LEG[side];
  const shin = lerp(l.knee, l.ankle, 0.3);
  let d = cone(x, y, z, l.hip, l.knee, 0.092, 0.066);
  d = smin(d, cone(x, y, z, l.knee, shin, 0.066, 0.0655), 0.02);
  d = smin(d, cone(x, y, z, shin, [l.ankle[0], 0.07, l.ankle[2] + 0.004], 0.0655, 0.061), 0.02);
  const n = noise(x * 9, y * 7, z * 9);
  // creases behind the knee and across the thigh, stacked cloth over the shoe
  const knee = Math.exp(-(((y - l.knee[1]) / 0.07) ** 2));
  d += 0.0034 * knee * smooth(0.035, -0.045, z - l.knee[2]) * Math.sin((y + (x - l.knee[0]) * 0.5) * 105 + n * 2.4 + side);
  d += 0.0022 * knee * n;
  const stack = smooth(0.26, 0.1, y);
  d += 0.0046 * stack * Math.sin(y * 92 + (x - l.ankle[0]) * 34 * side + (z - l.ankle[2]) * 18 + n * 3.0);
  d += 0.0038 * smooth(0.6, 0.8, y) * Math.sin((y * 0.9 - side * x * 1.1) * 60 + n * 2.2);
  return d;
}
export function jeans(x, y, z) {
  const [w, dp, cz, n] = loft(HIPS, y);
  let d = superellipse(x, z - cz, w, dp, n);
  d = smax(d, 0.8 - y, 0.05);
  d = smin(d, smin(leg(x, y, z, -1), leg(x, y, z, 1), 0.012), 0.045);
  // the seat, and the hands filling the front pockets
  d = smin(d, ellipsoid(Math.abs(x), y, z, 0.066, 0.87, -0.044, 0.085, 0.105, 0.05), 0.07);
  for (const s of [-1, 1]) {
    const h = ARM[s].hand;
    d = smin(d, cone(x, y, z, [h[0] - s * 0.008, h[1] - 0.03, h[2] - 0.018], [h[0] - s * 0.004, h[1] - 0.24, 0.03], 0.042, 0.05), 0.045);
    // the pocket's mouth: the cloth stands away from the hand
    const mouth = y - (h[1] - 0.018 + (x - h[0]) * s * 0.34);
    if (Math.abs(x - h[0]) < 0.075 && z > 0.03) {
      const pocket = ellipsoid(x, y, z, h[0], h[1] + 0.012, h[2] + 0.004, 0.05, 0.055, 0.0275);
      d = cut(d, Math.max(pocket, -mouth), 0.006);
    }
  }
  d = cut(d, Math.max(hyp(x, z) - 0.2, y - 5, 1.0 - y), 0.004); // the waist, hidden by the polo
  return smax(d, 0.058 - y, 0.006);
}

/* ------------------------------------------------------------------ trainers */
function footSpace(x, z, side) {
  const l = LEG[side];
  const c = Math.cos(l.turn), s = Math.sin(l.turn);
  const px = x - l.ankle[0], pz = z - l.ankle[2];
  return [(px * c - pz * s) * side, px * s + pz * c]; // u: toward the outer edge, w: toward the toe
}
function outline(u, w, grow) {
  // heel, ball and toe circles joined into a footprint
  let d = cone(u, 0, w, [0.002, 0, -0.052], [0.004, 0, 0.11], 0.036 + grow, 0.049 + grow);
  return smin(d, cone(u, 0, w, [0.004, 0, 0.11], [-0.006, 0, 0.158], 0.049 + grow, 0.038 + grow), 0.02);
}
const sideOf = (x) => (x < 0.02 ? -1 : 1);
export function shoes(x, y, z) {
  const [u, w] = footSpace(x, z, sideOf(x));
  let d = cone(u, y, w, [0, 0.082, -0.03], [0, 0.052, 0.1], 0.042, 0.034);
  d = smin(d, ellipsoid(u, y, w, 0.0, 0.034, 0.128, 0.046, 0.034, 0.066), 0.025);
  d = smin(d, ellipsoid(u, y, w, 0, 0.055, -0.048, 0.036, 0.055, 0.04), 0.02);
  d = Math.max(d, outline(u, w, -0.0015));
  // toe cap seam and laces
  d -= 0.0016 * smooth(0.003, 0.0, Math.abs(w - 0.122 + u * u * 8)) * smooth(0.02, 0.04, y);
  for (let k = 0; k < 5; k++) d = smin(d, capsule(u, y, w, [-0.021, 0.093 - k * 0.0068, 0.028 + k * 0.0165], [0.021, 0.093 - k * 0.0068, 0.028 + k * 0.0165], 0.0036), 0.003);
  return smax(d, 0.02 - y, 0.002);
}
export function soles(x, y, z) {
  const [u, w] = footSpace(x, z, sideOf(x));
  const lift = 0.007 * smooth(0.13, 0.2, w);
  const d = outline(u, w, 0.0025);
  const ridge = 0.0009 * Math.sin(y * 900) * smooth(0.02, 0.012, y);
  return smax(d + ridge, Math.abs(y - 0.0155 - lift) - 0.0155, 0.007);
}

/* ------------------------------------------------------------------ colours (sRGB 0…1) */
export const POLO = [0.115, 0.118, 0.13];
export function denim(x, y, z) {
  const base = [0.5, 0.6, 0.72];
  const side = x < 0.02 ? -1 : 1;
  const l = LEG[side];
  // worn paler down the front of the thigh
  const cx = y > l.knee[1] ? mix(l.knee[0], l.hip[0], clamp((y - l.knee[1]) / 0.39, 0, 1)) : mix(l.ankle[0], l.knee[0], clamp((y - 0.09) / 0.4, 0, 1));
  const front = smooth(0.0, 0.07, z) * Math.exp(-(((x - cx) / 0.05) ** 2)) * smooth(0.2, 0.42, y) * smooth(0.88, 0.7, y);
  let v = 1 + 0.2 * front + 0.05 * noise(x * 60, y * 22, z * 60) + 0.04 * noise(x * 240, y * 240, z * 240);
  return base.map((c) => clamp(c * v, 0, 1));
}
