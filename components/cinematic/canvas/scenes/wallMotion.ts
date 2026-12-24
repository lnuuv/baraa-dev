/**
 * How the middle of the wall flies apart.
 *
 * It is thrown out by something behind it: every piece starts away from one point in the room, the small
 * ones faster, each spinning in its own way, and then only gravity acts on it. What is not real is the
 * time. It starts slowly, while the wall bulges; it runs; and half a second into the flight it all but
 * stops. While the stones are read it creeps on by a few hundredths of a second, so the air around them
 * is never quite still. Then it runs again and everything comes down. The scroll turns the clock, so all
 * of it runs backwards as well.
 *
 * The seven stones obey the same clock on their way out, but where they hang is arranged
 * (lib/cinematic/stones.ts), and no other piece is ever between one of them and the visitor.
 *
 * Coordinates are the wall's: x away from the corridor, y up, z along the wall.
 */
import * as THREE from "three";
import { STONES, WATCH, stoneHang } from "@/lib/cinematic/stones";
import { WALL } from "@/lib/cinematic/layout";
import type { World } from "@/lib/world";
import { rng } from "../geometry";

/** Frames of the three parts: the burst, the visit to the stones, the fall. The shader draws what lies between two. */
const PARTS = { burst: 48, visit: 12, fall: 46 } as const;
export const FRAMES = PARTS.burst + PARTS.visit + PARTS.fall + 1;
/** Seconds of flight until time slows down, how far it creeps on from there, and how long the fall takes. */
export const HANG = 0.5;
const CREEP = 0.06;
const FALL = 1.9;
const G = 9.81;
/** The point the pieces fly away from. */
export const BLAST = [1.5, 1.8, 0.06] as const;

/** The frame the wall is in (a fraction). */
export const wallFrame = (w: Pick<World, "wall" | "visit" | "rubble">) => Math.max(0, w.wall * 2 - 1) * PARTS.burst + w.visit * PARTS.visit + w.rubble * PARTS.fall;

/** Seconds of flight at a frame. */
export function flightTime(frame: number) {
  const s = Math.min(1, frame / PARTS.burst);
  // it gives way slowly, then all at once
  const out = s < 0.16 ? 0.035 * (s / 0.16) ** 2 : 0.035 + 0.965 * (1 - (1 - (s - 0.16) / 0.84) ** 2.3);
  const creep = Math.min(1, Math.max(0, (frame - PARTS.burst) / PARTS.visit));
  const fall = Math.min(1, Math.max(0, (frame - PARTS.burst - PARTS.visit) / PARTS.fall));
  return HANG * out + CREEP * creep + FALL * fall ** 1.7;
}

export interface Pose {
  at: THREE.Vector3;
  turn: THREE.Quaternion;
}
/** One flying piece: where it starts (its middle), how thick it is, how large. */
export interface Flyer {
  c: readonly [x: number, y: number, z: number];
  t: number;
  r: number;
}

const UP = new THREE.Vector3(0, 1, 0);
const X = new THREE.Vector3(1, 0, 0);
const v = new THREE.Vector3();
const q = new THREE.Quaternion();

/** Turns a piece the shortest way until it lies on one of its flat sides. */
function lieDown(turn: THREE.Quaternion) {
  v.copy(X).applyQuaternion(turn);
  return new THREE.Quaternion().setFromUnitVectors(v, v.y >= 0 ? UP : UP.clone().negate()).multiply(turn);
}

/** The flight of one of the seven stones. */
function stoneFlight(piece: Flyer, index: number, r: () => number) {
  const start = new THREE.Vector3(...piece.c);
  const { at: hang, turn } = stoneHang(STONES[index]);
  const speed = hang.clone().sub(start).multiplyScalar(1 / HANG);
  speed.y += (G * HANG) / 2;
  const axis = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize();
  const roll = 0.5 + 0.5 * r();
  const drift = new THREE.Vector3(0.3 + 0.5 * r(), 0, Math.sign(hang.z || r() - 0.5) * (0.5 + 0.5 * r()));
  const floor = piece.t * 0.45;
  const lands = Math.sqrt((2 * (hang.y - floor)) / G);
  const flat = lieDown(turn);
  return (time: number, pose: Pose) => {
    if (time <= HANG) {
      const u = time / HANG;
      pose.at.copy(start).addScaledVector(speed, time);
      pose.at.y -= (G * time * time) / 2;
      pose.turn.identity().slerp(turn, u * u * (3 - 2 * u)).multiply(q.setFromAxisAngle(axis, roll * Math.sin(Math.PI * u)));
      return;
    }
    const down = Math.max(0, time - HANG - CREEP);
    const t = Math.min(down, lands);
    pose.at.copy(hang).addScaledVector(drift, t + 0.12 * (1 - Math.exp(-Math.max(0, down - lands) / 0.12)));
    pose.at.y = hang.y - (G * t * t) / 2;
    pose.turn.copy(turn).slerp(flat, (t / lands) ** 1.6);
  };
}

/** The sight lines to the stones: nothing may hang there. */
const sights = STONES.map((s) => {
  const to = stoneHang(s).at;
  const from = new THREE.Vector3(WATCH[0] - WALL.x, WATCH[1], WATCH[2]);
  const line = to.clone().sub(from);
  return { from, length: line.length(), dir: line.normalize() };
});
export function inSight(p: THREE.Vector3, r: number) {
  return sights.some(({ from, dir, length }) => {
    v.copy(p).sub(from);
    const along = v.dot(dir);
    if (along < 0.1 || along > length + 0.25 + r) return false;
    return Math.sqrt(Math.max(0, v.lengthSq() - along * along)) < (0.62 * along) / length + r + 0.03;
  });
}

/** The flight of any other piece. */
function flight(piece: Flyer, lump: boolean, r: () => number) {
  const start = new THREE.Vector3(...piece.c);
  const small = 1 - Math.min(1, piece.r / 0.22);
  const speed = new THREE.Vector3();
  const place = (time: number, out: THREE.Vector3) => {
    out.copy(start).addScaledVector(speed, time);
    out.y -= (G * time * time) / 2;
    return out;
  };
  const p = new THREE.Vector3();
  for (let attempt = 0; attempt < 24; attempt++) {
    // (a piece that finds no free way stays close to the wall, behind the stones)
    const near = attempt > 16;
    speed.set(...piece.c).sub(p.set(...BLAST)).normalize();
    speed.multiplyScalar(near ? 1 + r() * 1.6 : (2.6 + 9 * r() ** 1.5) * (0.6 + 0.5 * small));
    speed.x -= near ? 0 : 0.6;
    speed.y += (G * HANG) / 2 + (r() - 0.45) * 1.6;
    speed.z += (r() - 0.5) * 1.2;
    // the corridor is only so wide and high, and nothing hits the lens
    place(HANG, p);
    speed.z *= Math.min(1, 2.5 / Math.max(0.01, Math.abs(p.z)));
    if (p.y > 4) speed.y -= (p.y - 4 + 0.3 * r()) / HANG;
    if (p.y < 0.15) speed.y += (0.15 - p.y + 0.3 * r()) / HANG;
    if (p.x < -6.6) speed.x += (-6.6 - p.x + r()) / HANG;
    if (![HANG, HANG + CREEP / 2, HANG + CREEP].some((t) => inSight(place(t, p), piece.r))) break;
  }
  const axis = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize();
  const spin = (1.4 + 7 * r()) * (0.35 + small);
  const floor = lump ? piece.r * 0.6 : piece.t * 0.5;
  const lands = (speed.y + Math.sqrt(speed.y ** 2 + 2 * G * Math.max(0, start.y - floor))) / G;
  const last = new THREE.Quaternion().setFromAxisAngle(axis, spin * lands);
  const flat = lump ? last : lieDown(last);
  return (time: number, pose: Pose) => {
    if (time < lands) {
      place(time, pose.at);
      pose.turn.setFromAxisAngle(axis, spin * time);
      return;
    }
    // it skids a little and lies flat
    const since = time - lands;
    pose.at.copy(start).addScaledVector(speed, lands + 0.07 * (1 - Math.exp(-since / 0.1)));
    pose.at.y = floor;
    pose.turn.copy(last).slerp(flat, 1 - Math.exp(-since / 0.07));
  };
}

/**
 * Every pose of every piece, as a texture: a column per frame, two rows per piece (position, turn). Row
 * pair 0 is for everything that never moves; then the pieces in order; then `lying`, one pose each.
 */
export function wallMotion(pieces: Flyer[], lumps: Flyer[], lying: Pose[]) {
  const r = rng(53);
  const rows = 1 + pieces.length + lumps.length + lying.length;
  const texels = new Float32Array(FRAMES * rows * 2 * 4);
  const put = (row: number, f: number, { at, turn }: Pose) => {
    const o = (row * 2 * FRAMES + f) * 4;
    at.toArray(texels, o);
    turn.toArray(texels, o + FRAMES * 4);
  };
  const times = Array.from({ length: FRAMES }, (_, f) => flightTime(f));
  const pose: Pose = { at: new THREE.Vector3(), turn: new THREE.Quaternion() };
  for (let f = 0; f < FRAMES; f++) put(0, f, pose);
  const before = new THREE.Quaternion();
  const landing: { at: THREE.Vector3; time: number }[] = [];
  [...pieces, ...lumps].forEach((piece, i) => {
    const stone = i < STONES.length;
    const fly = stone ? stoneFlight(piece, i, r) : flight(piece, i >= pieces.length, r);
    times.forEach((time, f) => {
      fly(time, pose);
      // (the shorter way round between two frames)
      if (f && before.dot(pose.turn) < 0) pose.turn.set(-pose.turn.x, -pose.turn.y, -pose.turn.z, -pose.turn.w);
      before.copy(pose.turn);
      put(i + 1, f, pose);
    });
    if (piece.r > 0.07) {
      const f = times.findIndex((time) => (fly(time, pose), pose.at.y < 0.16));
      if (f > 0) landing.push({ at: pose.at.clone(), time: times[f] });
    }
  });
  lying.forEach((l, i) => {
    for (let f = 0; f < FRAMES; f++) put(1 + pieces.length + lumps.length + i, f, l);
  });
  const texture = new THREE.DataTexture(texels, FRAMES, rows * 2, THREE.RGBAFormat, THREE.FloatType);
  texture.needsUpdate = true;

  /** Where stone `i` is at a frame, exactly as the shader puts it. */
  const stonePose = (i: number, frame: number, out: Pose) => {
    const a = Math.min(FRAMES - 1, Math.floor(frame));
    const b = Math.min(FRAMES - 1, a + 1);
    const k = frame - a;
    const o = (i + 1) * 2 * FRAMES * 4;
    const at = (f: number, n: number, half: number) => texels[o + half * FRAMES * 4 + f * 4 + n];
    const mix = (n: number, half: number) => at(a, n, half) * (1 - k) + at(b, n, half) * k;
    out.at.set(mix(0, 0), mix(1, 0), mix(2, 0));
    out.turn.set(mix(0, 1), mix(1, 1), mix(2, 1), mix(3, 1)).normalize();
    return out;
  };
  return { texture, stonePose, landing, thickness: pieces.slice(0, STONES.length).map((p) => p.t) };
}
export type WallMotion = ReturnType<typeof wallMotion>;
