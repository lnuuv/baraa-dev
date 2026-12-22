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

/**
 * CSS matrix that lays a `width × height` px layer on the far wall, so that at the reading position it
 * covers the frame exactly. Null when the wall is behind the camera.
 */
export function wallMatrix(camera: THREE.PerspectiveCamera, viewProjection: THREE.Matrix4, width: number, height: number): string | null {
  const distance = HALL.x1 - READING.x;
  const hh = distance * Math.tan((READING.fov * Math.PI) / 360);
  const hw = hh * (width / height);
  const e = viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).elements;
  // the plane is x = HALL.x1; right on screen is +z, down is −y
  const clip = (x: number, y: number, z: number, w: number) => [
    e[0] * x + e[4] * y + e[8] * z + e[12] * w,
    e[1] * x + e[5] * y + e[9] * z + e[13] * w,
    e[3] * x + e[7] * y + e[11] * z + e[15] * w,
  ];
  const u = clip(0, 0, (2 * hw) / width, 0);
  const v = clip(0, (-2 * hh) / height, 0, 0);
  const o = clip(HALL.x1, READING.y + hh * (1 + 2 * READING.drop), READING.z - hw, 1);
  // any corner behind the lens cannot be drawn by CSS
  for (const [a, b] of [[0, 0], [width, 0], [0, height], [width, height]]) if (o[2] + u[2] * a + v[2] * b < 0.05) return null;
  const px = (c: number[]) => [((c[0] + c[2]) * width) / 2, ((c[2] - c[1]) * height) / 2, c[2]];
  const [U, V, O] = [px(u), px(v), px(o)];
  const n = (x: number) => x.toFixed(9);
  return `matrix3d(${n(U[0])},${n(U[1])},0,${n(U[2])},${n(V[0])},${n(V[1])},0,${n(V[2])},0,0,1,0,${n(O[0])},${n(O[1])},0,${n(O[2])})`;
}
