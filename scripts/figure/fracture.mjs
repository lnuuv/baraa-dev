/**
 * Splits a mesh into the cells of a 3D Voronoi diagram, cutting triangles exactly along the cell walls,
 * so the figure can come apart in clean pieces. Vertices on a wall are duplicated, one per piece.
 */
import { clamp, hyp, rng } from "./sdf.mjs";

/** Surface points at least `spacing(y)` apart, at most 255 (a cell number has to fit in one byte). */
function pickSeeds(position, spacing) {
  const r = rng(77);
  const n = position.length / 3;
  const seeds = [];
  for (let tries = 0; tries < 60000 && seeds.length < 255; tries++) {
    const i = Math.floor(r() * n) * 3;
    const p = [position[i], position[i + 1], position[i + 2]];
    const s = spacing(p[1]) * (0.8 + 0.5 * r());
    if (seeds.every((q) => hyp(q[0] - p[0], q[1] - p[1], q[2] - p[2]) > s)) seeds.push(p);
  }
  return seeds;
}

/** @param mesh {position, normal, color, index} as plain arrays (3, 3 and 4 numbers per vertex) */
export function fracture(mesh, spacing) {
  const { position, normal, color, index } = mesh;
  const seeds = pickSeeds(position, spacing);
  const d2 = (p, s) => (p[0] - s[0]) ** 2 + (p[1] - s[1]) ** 2 + (p[2] - s[2]) ** 2;
  const n = position.length / 3;
  const nearest = new Uint8Array(n);
  const at = (i) => [position[i * 3], position[i * 3 + 1], position[i * 3 + 2]];
  for (let i = 0; i < n; i++) {
    const p = at(i);
    let best = 1e9;
    for (let s = 0; s < seeds.length; s++) {
      const d = d2(p, seeds[s]);
      if (d < best) {
        best = d;
        nearest[i] = s;
      }
    }
  }
  const out = { position: [], normal: [], color: [], shard: [], index: [] };
  /** Distance to the closest wall of the cell, in metres. */
  const wall = (p, cell) => {
    const c = seeds[cell], dc = d2(p, c);
    let w = 1;
    for (let s = 0; s < seeds.length; s++) {
      if (s === cell) continue;
      const gap = d2(p, seeds[s]) - dc;
      if (gap < w * 1) w = Math.min(w, gap / (2 * hyp(seeds[s][0] - c[0], seeds[s][1] - c[1], seeds[s][2] - c[2])));
    }
    return Math.max(0, w);
  };
  const emit = (v, cell) => {
    out.position.push(v[0], v[1], v[2]);
    out.normal.push(v[3], v[4], v[5]);
    out.color.push(v[6], v[7], v[8], v[9]);
    out.shard.push(cell, Math.round(clamp(wall(v, cell) / 0.02, 0, 1) * 255));
    return out.position.length / 3 - 1;
  };
  const full = (i) => [...at(i), normal[i * 3], normal[i * 3 + 1], normal[i * 3 + 2], color[i * 4], color[i * 4 + 1], color[i * 4 + 2], color[i * 4 + 3]];
  const known = new Map();
  const shared = (i, cell) => {
    const key = i * 256 + cell;
    let id = known.get(key);
    if (id === undefined) known.set(key, (id = emit(full(i), cell)));
    return id;
  };
  // neighbouring triangles meet a wall at the same points: share those too
  const cuts = new Map();
  const cut = (v, cell) => {
    const key = `${cell},${Math.round(v[0] * 1e5)},${Math.round(v[1] * 1e5)},${Math.round(v[2] * 1e5)}`;
    let id = cuts.get(key);
    if (id === undefined) cuts.set(key, (id = emit(v, cell)));
    return id;
  };
  for (let t = 0; t < index.length; t += 3) {
    const tri = [index[t], index[t + 1], index[t + 2]];
    const c0 = nearest[tri[0]];
    // cells are convex: three corners inside means the whole triangle is
    if (c0 === nearest[tri[1]] && c0 === nearest[tri[2]]) {
      out.index.push(...tri.map((i) => shared(i, c0)));
      continue;
    }
    const corners = tri.map(full);
    const mid = [0, 1, 2].map((k) => (corners[0][k] + corners[1][k] + corners[2][k]) / 3);
    const size = Math.max(...corners.map((c) => hyp(c[0] - mid[0], c[1] - mid[1], c[2] - mid[2])));
    const reach = Math.sqrt(Math.min(...seeds.map((s) => d2(mid, s)))) + 2 * size;
    const near = seeds.flatMap((s, i) => (d2(mid, s) <= reach * reach ? [i] : []));
    for (const cell of near) {
      let poly = corners;
      for (const other of near) {
        if (other === cell || poly.length < 3) continue;
        const side = (p) => d2(p, seeds[cell]) - d2(p, seeds[other]); // linear in p, negative inside
        const next = [];
        for (let i = 0; i < poly.length; i++) {
          const a = poly[i], b = poly[(i + 1) % poly.length], sa = side(a), sb = side(b);
          if (sa <= 0) next.push(a);
          if (sa * sb < 0) next.push(a.map((v, k) => v + ((b[k] - v) * sa) / (sa - sb)));
        }
        poly = next;
      }
      if (poly.length < 3) continue;
      const ids = poly.map((v) => {
        const same = corners.indexOf(v);
        return same < 0 ? cut(v, cell) : shared(tri[same], cell);
      });
      for (let i = 1; i < ids.length - 1; i++)
        if (ids[0] !== ids[i] && ids[i] !== ids[i + 1] && ids[0] !== ids[i + 1]) out.index.push(ids[0], ids[i], ids[i + 1]);
    }
  }
  return { ...out, cells: seeds.length };
}
