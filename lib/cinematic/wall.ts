/**
 * The writing on the wall of the final room.
 *
 * It is ordinary HTML (`[data-wall]` > `[data-wall-column]` > `[data-wall-item]`), so it can be read,
 * selected, translated, tabbed through and typed into. While the camera stands at the wall the scroll
 * moves the column up: an item rises out of the lower edge, slows down in the middle for as long as it
 * takes to read, and leaves through the top while the next one follows. When the camera turns away the
 * whole layer is projected onto the 3D wall, so the writing stays where it was written.
 */
import type * as THREE from "three";
import { monotone } from "./camera";
import { HALL, READING } from "./layout";

export interface WallItem {
  el: HTMLElement;
  /** Scroll offsets (px from the start of the reading) between which this item is read. */
  from: number;
  to: number;
}

export interface WallTrack {
  /** Scroll distance of the whole reading, in px. */
  length: number;
  items: WallItem[];
  /** Column offset (px, translateY) at a scroll offset. */
  offsetAt: (scroll: number) => number;
}

/** The band of the screen in which text is comfortably readable (fractions of the stage height). */
const ZONE_TOP = 0.2;
const ZONE_BOTTOM = 0.8;

/** Measures the column and lays its items out along the scroll. */
export function buildWallTrack(column: HTMLElement, height: number): WallTrack {
  const els = Array.from(column.querySelectorAll<HTMLElement>("[data-wall-item]"));
  const zone = (ZONE_BOTTOM - ZONE_TOP) * height;
  const middle = ((ZONE_TOP + ZONE_BOTTOM) / 2) * height;
  const xs: number[] = [0];
  const ys: number[] = [height * 1.02];
  const items: WallItem[] = [];
  let s = 0;
  els.forEach((el, i) => {
    const top = el.offsetTop;
    const h = el.offsetHeight;
    // a short item drifts slowly across the middle; a tall one scrolls through at reading speed
    const short = h <= zone;
    const yIn = short ? middle - h / 2 - top + height * 0.035 : ZONE_TOP * height - top + height * 0.02;
    const yOut = short ? middle - h / 2 - top - height * 0.035 : ZONE_BOTTOM * height - (top + h) - height * 0.02;
    const dwell = Math.max(height * 0.62, (yIn - yOut) * 1.05 + height * (short ? 0.5 : 0.25));
    const travel = ys[ys.length - 1] - yIn;
    s += Math.max(height * 0.3, travel * 0.62);
    xs.push(s);
    ys.push(yIn);
    const from = s;
    s += dwell;
    xs.push(s);
    ys.push(yOut);
    items.push({ el, from, to: s });
    if (i === els.length - 1) s += height * 0.15; // the last lines stay on the wall
  });
  xs.push(s);
  ys.push(ys[ys.length - 1] - 1);
  // monotone() needs strictly increasing knots; the curve then eases in and out of every pause
  return { length: s, items, offsetAt: monotone(xs, ys) };
}

/** Clip coordinates (x, y, w) of a point (w = 1) or a direction (w = 0). */
type Clip = (x: number, y: number, z: number, w: number) => [number, number, number];

/**
 * CSS matrix that lays a `w × h` px layer onto a plane of the 3D world, on a stage of `width × height` px:
 * `at` is where its top left corner goes, `right` and `down` what one px along each side is worth. Null
 * when part of it is behind the lens (CSS cannot draw that).
 */
function layOn(at: ReturnType<Clip>, right: ReturnType<Clip>, down: ReturnType<Clip>, w: number, h: number, width: number, height: number): string | null {
  for (const [a, b] of [[0, 0], [w, 0], [0, h], [w, h]]) if (at[2] + right[2] * a + down[2] * b < 0.05) return null;
  const px = (c: number[]) => [((c[0] + c[2]) * width) / 2, ((c[2] - c[1]) * height) / 2, c[2]];
  const [U, V, O] = [px(right), px(down), px(at)];
  const n = (x: number) => x.toFixed(9);
  return `matrix3d(${n(U[0])},${n(U[1])},0,${n(U[2])},${n(V[0])},${n(V[1])},0,${n(V[2])},0,0,1,0,${n(O[0])},${n(O[1])},0,${n(O[2])})`;
}

const clipOf = (camera: THREE.PerspectiveCamera, viewProjection: THREE.Matrix4): Clip => {
  const e = viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).elements;
  return (x, y, z, w) => [e[0] * x + e[4] * y + e[8] * z + e[12] * w, e[1] * x + e[5] * y + e[9] * z + e[13] * w, e[3] * x + e[7] * y + e[11] * z + e[15] * w];
};

/** The matrix for the far wall: at the reading position a layer the size of the stage covers the frame exactly. */
export function wallMatrix(camera: THREE.PerspectiveCamera, viewProjection: THREE.Matrix4, width: number, height: number): string | null {
  const distance = HALL.x1 - READING.x;
  const hh = distance * Math.tan((READING.fov * Math.PI) / 360);
  const hw = hh * (width / height);
  const clip = clipOf(camera, viewProjection);
  // the plane is x = HALL.x1; right on screen is +z, down is −y
  const corner = clip(HALL.x1, READING.y + hh * (1 + 2 * READING.drop), READING.z - hw, 1);
  return layOn(corner, clip(0, 0, (2 * hw) / width, 0), clip(0, (-2 * hh) / height, 0, 0), width, height, width, height);
}

/** The matrix for a flat face anywhere: its middle, its unit vectors to the right and up, and how many px of the layer one metre of it takes. */
export function faceMatrix(
  camera: THREE.PerspectiveCamera,
  viewProjection: THREE.Matrix4,
  face: { at: THREE.Vector3; right: THREE.Vector3; up: THREE.Vector3 },
  layer: { w: number; h: number; perMetre: number },
  width: number,
  height: number
): string | null {
  const { at, right: r, up: u } = face;
  const clip = clipOf(camera, viewProjection);
  const k = 1 / layer.perMetre;
  const [a, b] = [(layer.w * k) / 2, (layer.h * k) / 2];
  const corner = clip(at.x - r.x * a + u.x * b, at.y - r.y * a + u.y * b, at.z - r.z * a + u.z * b, 1);
  return layOn(corner, clip(r.x * k, r.y * k, r.z * k, 0), clip(-u.x * k, -u.y * k, -u.z * k, 0), layer.w, layer.h, width, height);
}
