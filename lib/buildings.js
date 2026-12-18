// Builds the buildings as real modelled geometry (bevelled walls, framed arched windows,
// sills, balconies, parapets, roof clutter), the way a modeller would, then merges each
// building into three meshes: stone (textured), props (plain painted/metal) and glass.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { DEPTH, FH, hasDoor, random, windowsFor } from "./city";

const TILE = 2.4; // world size of one stone texture tile
const D = DEPTH;
const FRAME = 0.04;
export const ARCH = { w: 0.26, h: 0.44 };
export const RECT = { w: 0.34, h: 0.46 };

const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3(1, 1, 1);
const M = (x, y, z, rx = 0, ry = 0, rz = 0) => {
  _e.set(rx, ry, rz);
  _q.setFromEuler(_e);
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q, _s);
};

/** Arch (or round-topped) outline, bottom edge at y0. */
function archPath(path, w, h, y0 = 0) {
  const r = w / 2;
  path.moveTo(-r, y0);
  path.lineTo(-r, y0 + h - r);
  path.absarc(0, y0 + h - r, r, Math.PI, 0, true);
  path.lineTo(r, y0);
  path.closePath();
  return path;
}
function rectPath(path, w, h, y0 = 0) {
  path.moveTo(-w / 2, y0);
  path.lineTo(-w / 2, y0 + h);
  path.lineTo(w / 2, y0 + h);
  path.lineTo(w / 2, y0);
  path.closePath();
  return path;
}

function frameGeometry(kind, w, h, t, depth) {
  const draw = kind === "arch" ? archPath : rectPath;
  const shape = draw(new THREE.Shape(), w + 2 * t, h + 2 * t, -t);
  shape.holes.push(draw(new THREE.Path(), w, h, 0));
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 5 });
}

function glassGeometry(kind, w, h, intensity) {
  const draw = kind === "arch" ? archPath : rectPath;
  const g = new THREE.ShapeGeometry(draw(new THREE.Shape(), w, h, 0), 5);
  const p = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h);
  return tint(g, "#ffffff", intensity);
}

/** Make a geometry mergeable: non-indexed, only position/normal/uv, plus a vertex colour. */
function tint(geo, color, k = 1) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.clearGroups();
  for (const name of Object.keys(g.attributes))
    if (!["position", "normal", "uv"].includes(name)) g.deleteAttribute(name);
  const c = new THREE.Color(color).multiplyScalar(k);
  const arr = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < arr.length; i += 3) {
    arr[i] = c.r;
    arr[i + 1] = c.g;
    arr[i + 2] = c.b;
  }
  g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  return g;
}

/** Texture coordinates from position, so the blocks keep one size on every wall. */
function worldUV(g) {
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i));
    const ay = Math.abs(n.getY(i));
    const az = Math.abs(n.getZ(i));
    if (az >= ax && az >= ay) uv.setXY(i, p.getX(i) / TILE, p.getY(i) / TILE);
    else if (ax >= ay) uv.setXY(i, p.getZ(i) / TILE, p.getY(i) / TILE);
    else uv.setXY(i, p.getX(i) / TILE, p.getZ(i) / TILE);
  }
}

function merge(list, stone = false) {
  if (!list.length) return null;
  const g = mergeGeometries(list, false);
  if (stone) worldUV(g);
  g.computeBoundingSphere();
  return g;
}

export function buildHouse(b, seed = 1) {
  const modern = b.style === "modern";
  const kind = modern ? "rect" : "arch";
  const gs = modern ? RECT : ARCH;
  const { w, h } = b;
  const rand = random(seed * 7919 + b.floors * 31 + b.cols * 5 + Math.round(w * 10));
  const stone = [];
  const props = [];
  const glass = [];

  const box = (list, bw, bh, bd, x, y, z, color, round = 0, rot = [0, 0, 0]) => {
    const geo = round ? new RoundedBoxGeometry(bw, bh, bd, 1, round) : new THREE.BoxGeometry(bw, bh, bd);
    geo.applyMatrix4(M(x, y, z, ...rot));
    list.push(tint(geo, color));
  };
  const cyl = (list, r, ch, x, y, z, color, rot = [0, 0, 0], seg = 8) => {
    const geo = new THREE.CylinderGeometry(r, r, ch, seg);
    geo.applyMatrix4(M(x, y, z, ...rot));
    list.push(tint(geo, color));
  };
  const frame = (list, fw, fh, x, y, color, thick = FRAME, depth = 0.05, fkind = kind) => {
    const geo = frameGeometry(fkind, fw, fh, thick, depth);
    geo.applyMatrix4(M(x, y, D / 2 - 0.005));
    list.push(tint(geo, color));
  };

  // --- walls, plinth, floor lines ------------------------------------------------------
  box(stone, w, h, D, 0, h / 2, 0, "#ffffff", modern ? 0.015 : 0.04);
  box(stone, w + 0.05, 0.14, D + 0.05, 0, 0.07, 0, "#cdbfa8"); // plinth
  for (let r = 1; r < b.floors; r++) {
    const y = r * FH + 0.2;
    if (modern) box(stone, w + 0.1, 0.05, D + 0.1, 0, y, 0, "#e9eef7");
    else box(stone, w + 0.035, 0.035, D + 0.035, 0, y, 0, "#f4ecdc");
  }

  // --- roof edge -----------------------------------------------------------------------
  if (modern) {
    box(stone, w + 0.2, 0.07, D + 0.2, 0, h + 0.035, 0, "#f1f4fa");
  } else {
    const pc = "#f1e8d6";
    box(stone, w + 0.02, 0.16, 0.09, 0, h + 0.08, D / 2 - 0.045, pc);
    box(stone, w + 0.02, 0.16, 0.09, 0, h + 0.08, -D / 2 + 0.045, pc);
    box(stone, 0.09, 0.16, D - 0.1, -w / 2 + 0.045, h + 0.08, 0, pc);
    box(stone, 0.09, 0.16, D - 0.1, w / 2 - 0.045, h + 0.08, 0, pc);
    // coping stones on top of the parapet
    box(stone, w + 0.1, 0.035, 0.15, 0, h + 0.175, D / 2 - 0.05, "#ffffff");
    box(stone, w + 0.1, 0.035, 0.15, 0, h + 0.175, -D / 2 + 0.05, "#ffffff");
    box(stone, 0.15, 0.035, D + 0.1, -w / 2 + 0.05, h + 0.175, 0, "#ffffff");
    box(stone, 0.15, 0.035, D + 0.1, w / 2 - 0.05, h + 0.175, 0, "#ffffff");
  }

  // --- windows -------------------------------------------------------------------------
  const wins = windowsFor(b);
  const frameColor = modern ? "#2a3048" : "#fbf5e8";
  const frameList = modern ? props : stone;
  for (const win of wins) {
    frame(frameList, gs.w, gs.h, win.dx, win.y, frameColor, modern ? 0.03 : FRAME, modern ? 0.04 : 0.05);
    if (!modern) box(stone, gs.w + 0.13, 0.035, 0.1, win.dx, win.y - 0.045, D / 2 + 0.035, "#f4ecdc"); // sill
    const dim = rand() < 0.28;
    const intensity = b.empty || b.ground ? 0.85 + rand() * 0.15 : dim ? 0.12 : 0.5 + rand() * 0.5;
    const gg = glassGeometry(kind, gs.w, gs.h, intensity);
    gg.applyMatrix4(M(win.dx, win.y, D / 2 + 0.004));
    glass.push(gg);
  }

  // --- door ----------------------------------------------------------------------------
  if (hasDoor(b)) {
    frame(stone, 0.3, 0.56, 0, 0.14, "#fbf5e8", 0.045, 0.06, "arch");
    box(props, 0.3, 0.46, 0.03, 0, 0.14 + 0.23, D / 2 + 0.012, rand() < 0.5 ? "#2f6b57" : "#5a3a28");
    cyl(props, 0.012, 0.012, 0.09, 0.36, D / 2 + 0.04, "#d9b45a", [Math.PI / 2, 0, 0], 6); // handle
    box(stone, 0.5, 0.07, 0.2, 0, 0.035, D / 2 + 0.1, "#e9dfc9"); // step
  }

  // --- balcony -------------------------------------------------------------------------
  if (b.balcony && b.floors >= 2) {
    const y = 0.3 + FH - 0.085;
    const bw = Math.min(w - 0.2, 1.3);
    box(stone, bw, 0.06, 0.27, 0, y, D / 2 + 0.135, "#f1e8d6");
    box(props, bw, 0.03, 0.03, 0, y + 0.26, D / 2 + 0.25, "#26242f"); // top rail
    box(props, bw, 0.02, 0.02, 0, y + 0.05, D / 2 + 0.25, "#26242f"); // bottom rail
    const n = Math.floor(bw / 0.085);
    for (let i = 0; i <= n; i++) box(props, 0.014, 0.22, 0.014, -bw / 2 + (i * bw) / n, y + 0.16, D / 2 + 0.25, "#26242f");
  }

  // --- shutters (narrow houses only, so they never collide) -----------------------------
  if (b.shutters && b.cols === 1) {
    const col = rand() < 0.5 ? "#5d7a62" : "#7a5238";
    for (const win of wins.filter((v) => v.row >= 1))
      for (const s of [-1, 1]) box(props, 0.085, gs.h + 0.04, 0.025, win.dx + s * (gs.w / 2 + FRAME + 0.055), win.y + gs.h / 2, D / 2 + 0.02, col);
  }

  // --- ground floor of the two landmarks ----------------------------------------------
  if (b.ground === "shop") {
    const gw = w * 0.5;
    const gx = -w * 0.18;
    frame(stone, gw, 0.38, gx, 0.17, "#fbf5e8", 0.04, 0.05, "rect");
    const g = glassGeometry("rect", gw, 0.38, 1);
    g.applyMatrix4(M(gx, 0.17, D / 2 + 0.004));
    glass.push(g);
    frame(stone, 0.3, 0.56, w * 0.3, 0.14, "#fbf5e8", 0.045, 0.06, "arch");
    box(props, 0.3, 0.46, 0.03, w * 0.3, 0.37, D / 2 + 0.012, b.door);
    // striped awning over the shop front
    const n = 8;
    const aw = w * 0.92;
    for (let i = 0; i < n; i++)
      box(props, aw / n, 0.014, 0.32, -aw / 2 + ((i + 0.5) * aw) / n, 0.62, D / 2 + 0.15, i % 2 ? "#f2e8d0" : "#146b56", 0, [0.32, 0, 0]);
    box(props, aw, 0.05, 0.015, 0, 0.5, D / 2 + 0.3, "#146b56");
    box(props, w * 0.9, 0.2, 0.03, 0, 0.8, D / 2 + 0.015, "#0f3b31"); // sign backing
  }
  if (b.ground === "lobby") {
    const lw = w * 0.82;
    frame(props, lw, 0.46, 0, 0.12, "#2a3048", 0.035, 0.05, "rect");
    const g = glassGeometry("rect", lw, 0.46, 1);
    g.applyMatrix4(M(0, 0.12, D / 2 + 0.004));
    glass.push(g);
    for (const s of [-1, 1]) box(props, 0.05, h - 0.2, 0.1, s * (w / 2 - 0.02), (h - 0.2) / 2 + 0.1, D / 2 + 0.03, "#2a3048"); // fins
  }

  // --- roof clutter --------------------------------------------------------------------
  const roofY = modern ? h + 0.07 : h;
  const extras = b.roof || [];
  extras.forEach((kindName, i) => {
    const x = extras.length === 1 ? (rand() - 0.5) * w * 0.35 : (i === 0 ? -1 : 1) * w * 0.22;
    const z = -0.1 + (rand() - 0.5) * 0.2;
    if (kindName === "tank") {
      const col = rand() < 0.5 ? "#262a35" : "#dfe3ec";
      for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(props, 0.025, 0.14, 0.025, x + lx * 0.1, roofY + 0.07, z + lz * 0.1, "#8d8a96");
      box(props, 0.27, 0.02, 0.27, x, roofY + 0.15, z, "#6f6c7a");
      cyl(props, 0.13, 0.34, x, roofY + 0.33, z, col, [0, 0, 0], 12);
      cyl(props, 0.135, 0.02, x, roofY + 0.51, z, col, [0, 0, 0], 12);
    } else if (kindName === "solar") {
      box(props, 0.4, 0.014, 0.3, x, roofY + 0.2, z, "#27386b", 0, [-0.55, 0, 0]);
      box(props, 0.43, 0.02, 0.02, x, roofY + 0.31, z - 0.12, "#e9ecf2", 0, [-0.55, 0, 0]);
      cyl(props, 0.065, 0.34, x, roofY + 0.4, z - 0.1, "#e6e9f0", [0, 0, Math.PI / 2], 10);
      for (const lx of [-0.14, 0.14]) box(props, 0.02, 0.2, 0.02, x + lx, roofY + 0.1, z + 0.05, "#8d8a96");
    } else if (kindName === "rebar") {
      for (let k = 0; k < 8; k++) {
        const rh = 0.3 + rand() * 0.3;
        cyl(props, 0.011, rh, x + ((k % 4) - 1.5) * 0.12, roofY + rh / 2, z + (k < 4 ? -0.1 : 0.1), "#8a5538", [0, 0, (rand() - 0.5) * 0.1], 5);
      }
      for (const lx of [-0.19, 0.19]) box(props, 0.08, 0.34, 0.08, x + lx, roofY + 0.17, z, "#b9ae9d");
    } else if (kindName === "stairs") {
      box(stone, 0.42, 0.32, 0.4, x, roofY + 0.16, z, "#f1e8d6", 0.015);
      box(stone, 0.48, 0.035, 0.46, x, roofY + 0.34, z, "#ffffff");
      box(props, 0.14, 0.22, 0.02, x, roofY + 0.11, z + 0.205, "#2a2630");
    } else if (kindName === "dish") {
      cyl(props, 0.008, 0.2, x, roofY + 0.1, z, "#8d8a96", [0, 0, 0], 5);
      const dish = new THREE.SphereGeometry(0.09, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2.3);
      dish.applyMatrix4(M(x, roofY + 0.22, z, 1.0, 0, 0));
      dish.scale(1, 1, 1);
      props.push(tint(dish, "#eceef3"));
    }
  });
  if (modern) {
    cyl(props, 0.012, 0.55, w * 0.3, roofY + 0.28, -0.2, "#aab0c4", [0, 0, 0], 5);
    box(props, 0.34, 0.16, 0.26, -w * 0.2, roofY + 0.08, -0.1, "#b7bccb"); // plant room
  }

  return { stone: merge(stone, true), props: merge(props), glass: merge(glass) };
}
