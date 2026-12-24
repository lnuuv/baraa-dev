/**
 * Turns the keyframes in shots.ts into a continuous camera.
 *
 * - Position: centripetal Catmull-Rom through every keyframe (no loops, no overshoot through walls).
 *   Between two keyframes in the same place the camera does not move at all, whatever the lens does.
 * - Yaw, pitch, lens and lens shift: monotone cubic curves (C1, never overshoot), so the camera never
 *   swings past a framing and never rolls (its up vector is always +Y).
 * - Time: holds keep the camera still; a run of `through` shots is one move with one ease, its
 *   keyframes spaced by their `travel` and joined smoothly (monotone cubic again).
 *
 * The camera is a pure function of the film's timeline time, so scrolling back replays it exactly.
 */
import gsap from "gsap";
import * as THREE from "three";
import { pastDoor } from "./doorway";
import { SHOTS, type Shot } from "./shots";

export interface CameraSample {
  pos: THREE.Vector3;
  yaw: number;
  pitch: number;
  fov: number;
  shiftX: number;
  /** The same for the Arabic page, whose words stand on the other side. */
  shiftXArabic: number;
  /** And for upright screens. */
  shiftXUpright: number;
  shiftY: number;
  /** How much narrow screens open the lens up (0 = not at all). */
  wide: number;
}

/** Screens narrower than this get a wider lens, so the subject still fits across. */
const REF_ASPECT = 16 / 9;

/** The vertical lens angle on a screen of this shape: narrow ones keep most of the horizontal framing (fully would distort a wide shot). */
export function lensFor(fov: number, wide: number, aspect: number) {
  if (aspect >= REF_ASPECT) return fov;
  const half = Math.atan(Math.tan(THREE.MathUtils.degToRad(fov) / 2) * Math.pow(REF_ASPECT / aspect, 0.65 * wide));
  return Math.min(80, THREE.MathUtils.radToDeg(half * 2));
}

/** Fritsch–Carlson monotone cubic interpolation through (xs[i], ys[i]); xs strictly increasing. */
export function monotone(xs: number[], ys: number[]) {
  const n = xs.length;
  const d: number[] = [];
  const m: number[] = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  if (n === 1) return () => ys[0];
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) {
      m[i] = 0;
      m[i + 1] = 0;
      continue;
    }
    const a = m[i] / d[i];
    const b = m[i + 1] / d[i];
    const s = a * a + b * b;
    if (s > 9) {
      const t = 3 / Math.sqrt(s);
      m[i] = t * a * d[i];
      m[i + 1] = t * b * d[i];
    }
  }
  return (x: number) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0;
    while (i < n - 2 && x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i];
    const t = (x - xs[i]) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Yaw (from −Z, positive to the left) and pitch of a camera at `pos` aiming at `look`. */
function aim(s: Shot) {
  const dx = s.look[0] - s.pos[0];
  const dy = s.look[1] - s.pos[1];
  const dz = s.look[2] - s.pos[2];
  return { yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) };
}

interface Move {
  /** First and last keyframe index of the move (from is where the camera starts). */
  from: number;
  to: number;
  start: number;
  duration: number;
  ease: (t: number) => number;
  /** Maps the eased 0..1 progress of the move to the spline parameter k. */
  map: (u: number) => number;
}

export function buildCameraTrack(shots: readonly Shot[] = SHOTS) {
  const n = shots.length;
  const curve = new THREE.CatmullRomCurve3(
    shots.map((s) => new THREE.Vector3(...s.pos)),
    false,
    "centripetal"
  );

  // a stop: consecutive keyframes in one place (the spline would drift between them)
  const still = shots.map((s, j) => j < n - 1 && s.pos.every((v, a) => Math.abs(v - shots[j + 1].pos[a]) < 1e-6));

  // angles, unwrapped so yaw never jumps by a full turn
  const yaws: number[] = [];
  const pitches: number[] = [];
  shots.forEach((s, i) => {
    const a = aim(s);
    yaws.push(i === 0 ? a.yaw : yaws[i - 1] + wrap(a.yaw - yaws[i - 1]));
    pitches.push(a.pitch);
  });
  const ks = shots.map((_, i) => i);
  const yawAt = monotone(ks, yaws);
  const pitchAt = monotone(ks, pitches);
  // the lens is interpolated in log space, so a long lens opens as evenly as a wide one
  const fovAt = monotone(ks, shots.map((s) => Math.log(s.fov)));
  const shiftXAt = monotone(ks, shots.map((s) => s.shift?.[0] ?? 0));
  const shiftXArabicAt = monotone(ks, shots.map((s) => s.shift?.[2] ?? -(s.shift?.[0] ?? 0)));
  const shiftXUprightAt = monotone(ks, shots.map((s) => s.shift?.[3] ?? 0));
  const shiftYAt = monotone(ks, shots.map((s) => s.shift?.[1] ?? 0));
  const wideAt = monotone(ks, shots.map((s) => s.wide ?? 1));

  // timing: holds, and moves that run from one stop to the next through any `through` shots
  const labels: Record<string, number> = {};
  const moves: Move[] = [];
  const holds: { k: number; start: number; end: number }[] = [];
  let t = 0;
  labels[shots[0].label] = 0;
  holds.push({ k: 0, start: 0, end: shots[0].hold });
  t += shots[0].hold;
  let i = 1;
  while (i < n) {
    const from = i - 1;
    let to = i;
    while (to < n - 1 && shots[to].through) to++;
    // knots: cumulative travel time of each keyframe within this move
    const times = [0];
    for (let j = from + 1; j <= to; j++) times.push(times[times.length - 1] + shots[j].travel);
    const duration = times[times.length - 1];
    const kOfTime = monotone(times, times.map((_, j) => from + j));
    const ease = gsap.parseEase(shots[to].ease ?? "sine.inOut") as (v: number) => number;
    const move: Move = { from, to, start: t, duration, ease, map: (u) => kOfTime(u * duration) };
    moves.push(move);
    // label each keyframe at the time the camera passes it (invert the ease numerically)
    for (let j = from + 1; j <= to; j++) {
      const target = times[j - from] / duration;
      let lo = 0;
      let hi = 1;
      for (let it = 0; it < 32; it++) {
        const mid = (lo + hi) / 2;
        if (ease(mid) < target) lo = mid;
        else hi = mid;
      }
      labels[shots[j].label] = t + ((lo + hi) / 2) * duration;
    }
    t += duration;
    holds.push({ k: to, start: t, end: t + shots[to].hold });
    t += shots[to].hold;
    i = to + 1;
  }
  const duration = t;

  /** Spline parameter (keyframe index, fractional) at a timeline time. */
  const kAt = (time: number) => {
    for (const h of holds) if (time >= h.start && time <= h.end) return h.k;
    for (const m of moves) {
      if (time >= m.start && time <= m.start + m.duration) return m.map(m.ease((time - m.start) / m.duration));
    }
    return time <= 0 ? 0 : n - 1;
  };

  const out: CameraSample = { pos: new THREE.Vector3(), yaw: 0, pitch: 0, fov: shots[0].fov, shiftX: 0, shiftXArabic: 0, shiftXUpright: 0, shiftY: 0, wide: 1 };
  /** The camera at a timeline time. Reuses one object: read it, do not keep it. */
  const sample = (time: number): CameraSample => {
    const k = THREE.MathUtils.clamp(kAt(time), 0, n - 1);
    const i = Math.min(n - 1, Math.floor(k));
    if (k === i || still[i]) out.pos.set(...(shots[i].pos as [number, number, number]));
    else curve.getPoint(k / (n - 1), out.pos);
    out.yaw = yawAt(k);
    out.pitch = pitchAt(k);
    out.fov = Math.exp(fovAt(k));
    out.shiftX = shiftXAt(k);
    out.shiftXArabic = shiftXArabicAt(k);
    out.shiftXUpright = shiftXUprightAt(k);
    out.shiftY = shiftYAt(k);
    out.wide = wideAt(k);
    return out;
  };

  // the moment the camera steps through the exit door into the studio
  if ("DOOR_FACE" in labels) {
    let lo = labels.DOOR_FACE;
    let hi = duration;
    for (let it = 0; it < 40; it++) {
      const mid = (lo + hi) / 2;
      if (pastDoor(sample(mid).pos.z)) hi = mid;
      else lo = mid;
    }
    labels.DOORWAY = hi;
  }

  return { duration, labels, sample, kAt, curve };
}

export type CameraTrack = ReturnType<typeof buildCameraTrack>;

let shared: CameraTrack | null = null;
/** One track for the whole page (the DOM timeline and the WebGL camera must agree). */
export const cameraTrack = () => (shared ??= buildCameraTrack());
