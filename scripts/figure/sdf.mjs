/**
 * Signed distance toolkit (after Inigo Quilez) and a sparse surface-nets mesher.
 * Points are plain numbers rather than arrays: these functions run tens of millions of times.
 */
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const hyp = (x, y, z = 0) => Math.sqrt(x * x + y * y + z * z);

/** Smooth union / intersection / subtraction with blend radius k. */
export function smin(a, b, k) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}
export const smax = (a, b, k) => -smin(-a, -b, k);
export const cut = (a, b, k) => smax(a, -b, k);

export function capsule(x, y, z, a, b, r) {
  const px = x - a[0], py = y - a[1], pz = z - a[2];
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
  const h = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz), 0, 1);
  return hyp(px - bx * h, py - by * h, pz - bz * h) - r;
}
/** Tapered capsule: radius ra at a, rb at b. */
export function cone(x, y, z, a, b, ra, rb) {
  const px = x - a[0], py = y - a[1], pz = z - a[2];
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
  const h = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz), 0, 1);
  return hyp(px - bx * h, py - by * h, pz - bz * h) - mix(ra, rb, h);
}
export function ellipsoid(x, y, z, cx, cy, cz, rx, ry, rz) {
  const px = x - cx, py = y - cy, pz = z - cz;
  const k0 = hyp(px / rx, py / ry, pz / rz);
  if (k0 < 1e-6) return -Math.min(rx, ry, rz);
  const k1 = hyp(px / (rx * rx), py / (ry * ry), pz / (rz * rz));
  return (k0 * (k0 - 1)) / k1;
}

/** Smooth interpolation of rows [t, ...values] at t (Catmull-Rom, clamped ends). */
export function loft(rows, t) {
  const n = rows.length;
  if (t <= rows[0][0]) return rows[0].slice(1);
  if (t >= rows[n - 1][0]) return rows[n - 1].slice(1);
  let i = 0;
  while (t > rows[i + 1][0]) i++;
  const a = rows[i], b = rows[i + 1], p = rows[Math.max(0, i - 1)], q = rows[Math.min(n - 1, i + 2)];
  const dt = b[0] - a[0];
  const u = (t - a[0]) / dt, u2 = u * u, u3 = u2 * u;
  const out = [];
  for (let k = 1; k < a.length; k++) {
    const ma = i > 0 ? ((b[k] - p[k]) / (b[0] - p[0])) * dt : b[k] - a[k];
    const mb = i < n - 2 ? ((q[k] - a[k]) / (q[0] - a[0])) * dt : b[k] - a[k];
    out.push((2 * u3 - 3 * u2 + 1) * a[k] + (u3 - 2 * u2 + u) * ma + (-2 * u3 + 3 * u2) * b[k] + (u3 - u2) * mb);
  }
  return out;
}
/** Radial distance to a superellipse of half axes w, d and exponent n. */
export function superellipse(x, z, w, d, n) {
  const f = Math.pow(Math.pow(Math.abs(x) / w, n) + Math.pow(Math.abs(z) / d, n), 1 / n);
  if (f < 1e-5) return -Math.min(w, d);
  return hyp(x, z) * (1 - 1 / f);
}

const h3 = (x, y, z) => {
  let n = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 2147483647 ^ 0x5bd1e995);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
};
/** Value noise in −1 … 1. */
export function noise(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  let fx = x - ix, fy = y - iy, fz = z - iz;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  fz = fz * fz * (3 - 2 * fz);
  const c = (a, b, d) => h3(ix + a, iy + b, iz + d);
  return (
    mix(
      mix(mix(c(0, 0, 0), c(1, 0, 0), fx), mix(c(0, 1, 0), c(1, 1, 0), fx), fy),
      mix(mix(c(0, 0, 1), c(1, 0, 1), fx), mix(c(0, 1, 1), c(1, 1, 1), fx), fy),
      fz
    ) * 2 - 1
  );
}
export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Gradient (unnormalised) by central differences. */
export function gradient(f, x, y, z, e) {
  return [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)];
}

/**
 * Surface nets over a box, evaluating only blocks near the surface. Vertices are then pulled exactly
 * onto it, and normals come from the field itself.
 * `slack` > 1 allows for fields that are not true distances.
 */
export function mesh(f, min, max, h, { slack = 1.5, normalEps = h * 0.6 } = {}) {
  const B = 8;
  const n = [0, 1, 2].map((k) => Math.ceil((max[k] - min[k]) / h / B) * B);
  const sx = n[0] + 1, sy = n[1] + 1, sz = n[2] + 1;
  const field = new Float32Array(sx * sy * sz).fill(NaN);
  const at = (i, j, k) => i + sx * (j + sy * k);
  const reach = B * h * 0.5 * Math.sqrt(3) * slack;
  const blocks = [];
  for (let bk = 0; bk < n[2]; bk += B)
    for (let bj = 0; bj < n[1]; bj += B)
      for (let bi = 0; bi < n[0]; bi += B) {
        const d = f(min[0] + (bi + B / 2) * h, min[1] + (bj + B / 2) * h, min[2] + (bk + B / 2) * h);
        if (Math.abs(d) > reach) continue;
        blocks.push([bi, bj, bk]);
        for (let k = bk; k <= bk + B; k++)
          for (let j = bj; j <= bj + B; j++)
            for (let i = bi; i <= bi + B; i++) {
              const o = at(i, j, k);
              if (Number.isNaN(field[o])) field[o] = f(min[0] + i * h, min[1] + j * h, min[2] + k * h);
            }
      }
  const cell = new Int32Array(sx * sy * sz).fill(-1);
  const position = [];
  const corner = new Float32Array(8);
  for (const [bi, bj, bk] of blocks)
    for (let k = bk; k < bk + B; k++)
      for (let j = bj; j < bj + B; j++)
        for (let i = bi; i < bi + B; i++) {
          let mask = 0;
          for (let c = 0; c < 8; c++) {
            corner[c] = field[at(i + (c & 1), j + ((c >> 1) & 1), k + ((c >> 2) & 1))];
            if (corner[c] < 0) mask |= 1 << c;
          }
          if (mask === 0 || mask === 255) continue;
          let x = 0, y = 0, z = 0, m = 0;
          for (let a = 0; a < 8; a++)
            for (const bit of [1, 2, 4]) {
              const b = a | bit;
              if (b === a || corner[a] < 0 === corner[b] < 0) continue;
              const t = corner[a] / (corner[a] - corner[b]);
              x += (a & 1) + (bit === 1 ? t : 0);
              y += ((a >> 1) & 1) + (bit === 2 ? t : 0);
              z += ((a >> 2) & 1) + (bit === 4 ? t : 0);
              m++;
            }
          cell[at(i, j, k)] = position.length / 3;
          position.push(min[0] + (i + x / m) * h, min[1] + (j + y / m) * h, min[2] + (k + z / m) * h);
        }
  const index = [];
  const quad = (a, b, c, d, flip) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) index.push(a, c, b, a, d, c);
    else index.push(a, b, c, a, c, d);
  };
  for (const [bi, bj, bk] of blocks)
    for (let k = bk; k < bk + B; k++)
      for (let j = bj; j < bj + B; j++)
        for (let i = bi; i < bi + B; i++) {
          const s = field[at(i, j, k)] < 0;
          if (j > 0 && k > 0 && s !== field[at(i + 1, j, k)] < 0) quad(cell[at(i, j - 1, k - 1)], cell[at(i, j, k - 1)], cell[at(i, j, k)], cell[at(i, j - 1, k)], !s);
          if (i > 0 && k > 0 && s !== field[at(i, j + 1, k)] < 0) quad(cell[at(i - 1, j, k - 1)], cell[at(i - 1, j, k)], cell[at(i, j, k)], cell[at(i, j, k - 1)], !s);
          if (i > 0 && j > 0 && s !== field[at(i, j, k + 1)] < 0) quad(cell[at(i - 1, j - 1, k)], cell[at(i, j - 1, k)], cell[at(i, j, k)], cell[at(i - 1, j, k)], !s);
        }
  const count = position.length / 3;
  const normal = new Float32Array(count * 3);
  for (let v = 0; v < count; v++) {
    let x = position[v * 3], y = position[v * 3 + 1], z = position[v * 3 + 2];
    const [ox, oy, oz] = [x, y, z];
    for (let it = 0; it < 3; it++) {
      const g = gradient(f, x, y, z, h * 0.3);
      const l = hyp(...g) / (h * 0.6) || 1; // slope of the field
      const d = clamp(f(x, y, z) / Math.max(l, 0.35), -h * 0.5, h * 0.5);
      const s = d / (l * h * 0.6);
      x -= g[0] * s;
      y -= g[1] * s;
      z -= g[2] * s;
    }
    if (hyp(x - ox, y - oy, z - oz) < h) {
      position[v * 3] = x;
      position[v * 3 + 1] = y;
      position[v * 3 + 2] = z;
    }
    const g = gradient(f, position[v * 3], position[v * 3 + 1], position[v * 3 + 2], normalEps);
    const l = hyp(...g) || 1;
    normal.set([g[0] / l, g[1] / l, g[2] / l], v * 3);
  }
  return { position: new Float32Array(position), normal, index: new Uint32Array(index) };
}
