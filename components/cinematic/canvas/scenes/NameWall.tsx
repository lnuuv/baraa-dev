/* eslint-disable react-hooks/immutability -- the render loop writes three.js uniforms on purpose */
"use client";
import { useEffect, useMemo, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { cameraTrack } from "@/lib/cinematic/camera";
import { CORRIDOR, WALL, ZONE } from "@/lib/cinematic/layout";
import { TIERS, type Tier } from "@/lib/cinematic/quality";
import { FALL_HOLD } from "@/lib/cinematic/shots";
import { world } from "@/lib/world";
import { rng } from "../geometry";
import { arch } from "../materials/arch";
import type { Library } from "../materials/library";
import { FONT, letterTextures, type Line } from "../materials/signs";
import { precompile, warmUp } from "../warm";
import StoneLayer from "../StoneLayer";
import { BLAST, HANG, flightTime, inSight, wallFrame, wallMotion, type Flyer, type Pose } from "./wallMotion";

/** A point on the wall: z along it, y up. */
type P2 = [number, number];
type V3 = [number, number, number];
/** A crack along one edge of a shard: when it opens at either end, and how wide it gets (0 none, 1 the widest). */
type Crack = [number, number, number];

/** A piece of the plaster. */
interface Shard {
  poly: P2[];
  crack: Crack[];
  /** Per edge: 1 if it is a side of the body the shard belongs to. */
  out: (0 | 1)[];
  /** The body it flies with, or -1: it stays on the wall. */
  on: number;
  /** When it comes off by itself, while the wall still stands (0: it does not). */
  drop: number;
}
/** The wall as scripts/film/wall.py builds it. */
interface WallPlan {
  w: number;
  h: number;
  /** Thickness of the plaster, and of the blocks behind it. */
  skin: number;
  deep: number;
  hit: P2;
  /** What flies out of the middle: the large stones first, then every other piece. Its middle and thickness. */
  bodies: { c: P2; t: number }[];
  /** Lumps of rubble behind the plaster: z, y, radius. */
  lumps: V3[];
  /** The masonry that stays. `cut`: which edges are broken. */
  blocks: { poly: P2[]; cut: (0 | 1)[] }[];
  shards: Shard[];
}

const middle = (poly: P2[]): P2 => [poly.reduce((a, p) => a + p[0], 0) / poly.length, poly.reduce((a, p) => a + p[1], 0) / poly.length];

/** Where a shard that comes off early ends up: flat on the corridor's floor, near the wall. */
function lying(s: Shard, skin: number, r: () => number): Pose {
  const [z, y] = middle(s.poly);
  const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, (r() - 0.5) * 2.4, 0));
  turn.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, (r() < 0.5 ? 1 : -1) * Math.PI * (0.5 + 0.012 * r()))));
  return { at: new THREE.Vector3(-0.16 - r() * 0.3 - y * 0.05, skin * 0.55, z + (r() - 0.5) * 0.3), turn };
}

/** Fetches the plan and works out how everything flies. */
async function loadWall(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`wall: ${res.status}`);
  const plan = (await res.json()) as WallPlan;
  const { bodies, lumps, shards, skin } = plan;
  const reach = bodies.map(() => 0.02);
  for (const s of shards) if (s.on >= 0) for (const p of s.poly) reach[s.on] = Math.max(reach[s.on], Math.hypot(p[0] - bodies[s.on].c[0], p[1] - bodies[s.on].c[1]));
  const pieces: Flyer[] = bodies.map((b, i) => ({ c: [b.t / 2, b.c[1], b.c[0]], t: b.t, r: reach[i] }));
  const loose: Flyer[] = lumps.map(([z, y, rad]) => ({ c: [skin + 0.09, y, z], t: rad * 2, r: rad }));
  const r = rng(17);
  const early = shards.filter((s) => s.drop).map((s) => lying(s, skin, r));
  return { plan, pieces, loose, early, motion: wallMotion(pieces, loose, early) };
}
type Loaded = Awaited<ReturnType<typeof loadWall>>;

/**
 * Broken edges are never straight: every point of an edge is moved a little by the same smooth function
 * of its place, so the two pieces beside it still fit, and the break is rough all the way through.
 */
function rough(u: number, v: number, w: number, W: number, H: number): P2 {
  const rim = Math.min(1, Math.min(W / 2 - Math.abs(u), v, H - v) / 0.12);
  if (rim <= 0.001) return [u, v];
  const du = 0.02 * Math.sin(v * 9.1 + w * 15 + 1.3) + 0.012 * Math.sin(v * 24 + u * 5 + w * 31) + 0.008 * Math.sin(v * 61 + w * 60);
  const dv = 0.02 * Math.sin(u * 8.3 + w * 13 + 4.1) + 0.012 * Math.sin(u * 22 - v * 6 + w * 29) + 0.008 * Math.sin(u * 57 - w * 64);
  return [u + du * rim, v + dv * rim];
}

/** The plaster and the masonry behind it in one mesh, in the wall's own coordinates (x away from the corridor, y up, z along it). */
function wallGeometry({ plan: { w: W, h: H, skin, deep, bodies, lumps, blocks, shards } }: Loaded) {
  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const stone: number[] = [];
  const centre: number[] = [];
  const joint: number[] = [];
  const tint: number[] = [];
  const drop: number[] = [];
  const r = rng(31);
  const n = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  /** The piece the next faces belong to: its row in the motion texture, its middle, and when it drops off. */
  let now: { row: number; c: V3; drop: number };
  /**
   * `joints` for each corner: distance to the crack along this edge, when it opens there, how wide.
   * A negative distance is not plaster but what is behind it: -1 - (distance to the mortar joint).
   */
  const face = (pts: [V3, V3, V3], color: V3, joints?: [V3, V3, V3], flat?: V3) => {
    if (flat) n.set(...flat);
    else {
      e1.set(...pts[1]).sub(n.set(...pts[0]));
      e2.set(...pts[2]).sub(n);
      n.crossVectors(e1, e2).normalize();
    }
    pts.forEach((p, k) => {
      position.push(...p);
      normal.push(n.x, n.y, n.z);
      uv.push(p[2] / 2, p[1] / 2);
      stone.push(now.row);
      centre.push(...now.c);
      joint.push(...(joints ? joints[k] : ([-10, 9, 0] as V3)));
      tint.push(...color);
      drop.push(now.drop);
    });
  };
  const mortar = (reach: number): [V3, V3, V3] => [[-1 - reach, 9, 0], [-1, 9, 0], [-1, 9, 0]];

  /** What one layer of a slab is made of, from depth x0 to x1. */
  interface Layer {
    x0: number;
    x1: number;
    color: V3;
  }
  interface Slab {
    layers: Layer[];
    /** Is this edge broken (rough), and does it have a side that somebody can see? */
    torn: (k: number) => boolean;
    side: (k: number) => boolean;
    front?: (k: number, f0: number, f1: number, reach: number) => [V3, V3, V3];
    back?: boolean;
  }
  /** A flat piece with uneven edges. */
  const slab = (poly: P2[], { layers, torn, side, front, back }: Slab) => {
    const c = middle(poly);
    const last = layers[layers.length - 1];
    poly.forEach((p, k) => {
      const q = poly[(k + 1) % poly.length];
      const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const parts = torn(k) ? Math.max(1, Math.round(len / 0.05)) : 1;
      const reach = Math.abs((q[0] - p[0]) * (c[1] - p[1]) - (q[1] - p[1]) * (c[0] - p[0])) / (len || 1);
      const at = (f: number, x: number): V3 => {
        const m: P2 = [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
        // (the corners belong to both edges, so they move only where both are broken)
        const free = torn(k) && (f > 0 || torn((k + poly.length - 1) % poly.length)) && (f < 1 || torn((k + 1) % poly.length));
        const [u, v] = free ? rough(m[0], m[1], x, W, H) : m;
        return [x, v, u];
      };
      for (let m = 0; m < parts; m++) {
        const [f0, f1] = [m / parts, (m + 1) / parts];
        const { x0, color } = layers[0];
        if (front) face([[x0, c[1], c[0]], at(f0, x0), at(f1, x0)], color, front(k, f0, f1, reach), [-1, 0, 0]);
        if (back) face([[last.x1, c[1], c[0]], at(f1, last.x1), at(f0, last.x1)], last.color, undefined, [1, 0, 0]);
        if (!side(k)) continue;
        for (const l of layers) {
          face([at(f0, l.x0), at(f0, l.x1), at(f1, l.x1)], l.color);
          face([at(f0, l.x0), at(f1, l.x1), at(f1, l.x0)], l.color);
        }
      }
    });
  };
  const always = () => true;
  const grey = (): V3 => {
    const tone = 0.78 + r() * 0.36;
    const warm = r() * 0.05;
    return [(0.3 + warm) * tone, (0.28 + warm * 0.5) * tone, 0.25 * tone];
  };

  /* the masonry that stays: grey blocks, no two quite alike */
  now = { row: 0, c: [0, 0, 0], drop: 0 };
  for (const b of blocks) {
    slab(b.poly, { layers: [{ x0: skin, x1: skin + deep, color: grey() }], torn: (k) => b.cut[k] === 1, side: always, front: (_, __, ___, reach) => mortar(reach) });
  }

  /* the plaster, and with what flies the masonry that hangs on to it */
  const cores = bodies.map(grey);
  let fallen = 0;
  for (const s of shards) {
    const tone = 0.9 + r() * 0.2;
    const coat: V3 = [0.5 * tone, 0.43 * tone, 0.35 * tone];
    const b = s.on < 0 ? null : bodies[s.on];
    const home: typeof now = b ? { row: 1 + s.on, c: [b.t / 2, b.c[1], b.c[0]], drop: 0 } : { row: 0, c: [0, 0, 0], drop: 0 };
    const front: Slab["front"] = (k, f0, f1, reach) => {
      const [t0, t1, w] = s.crack[k];
      const width = s.out[k] ? -w : w;
      const t = (f: number) => t0 + (t1 - t0) * f;
      return [[reach, (t(f0) + t(f1)) / 2, width], [0, t(f0), width], [0, t(f1), width]];
    };
    const plaster: Layer = { x0: 0, x1: skin, color: coat };
    if (s.drop) {
      const [z, y] = middle(s.poly);
      now = { row: 1 + bodies.length + lumps.length + fallen++, c: [skin / 2, y, z], drop: s.drop };
      slab(s.poly, { layers: [plaster], torn: always, side: always, front, back: true });
      now = home;
      // what it leaves behind on a piece that flies later
      if (b) slab(s.poly, { layers: [{ x0: skin, x1: Math.max(b.t, skin + 0.03), color: cores[s.on] }], torn: always, side: always, front: (_, __, ___, reach) => mortar(reach + 0.05), back: true });
      continue;
    }
    now = home;
    if (!b) {
      slab(s.poly, { layers: [plaster], torn: always, side: always, front });
      continue;
    }
    const layers: Layer[] = [plaster];
    if (b.t > skin + 0.004) {
      const half = b.t > 0.06 ? (skin + b.t) / 2 : b.t;
      layers.push({ x0: skin, x1: half, color: cores[s.on] });
      if (half < b.t) layers.push({ x0: half, x1: b.t, color: cores[s.on] });
    }
    slab(s.poly, { layers, torn: always, side: (k) => s.out[k] === 1, front, back: true });
  }

  /* the lumps: bent, dented balls */
  lumps.forEach(([z, y, rad], i) => {
    now = { row: 1 + bodies.length + i, c: [skin + 0.09, y, z], drop: 0 };
    const color = grey();
    const g = new THREE.IcosahedronGeometry(rad * 0.95, rad > 0.05 ? 2 : 1);
    const p = g.attributes.position;
    const ph = r() * 9;
    const put = (k: number): V3 => {
      const [px, py, pz] = [p.getX(k), p.getY(k), p.getZ(k)];
      const q = 0.82 + 0.2 * Math.sin((px * 1.3 + py) * (2.4 / rad) + ph) * Math.cos((pz - py * 0.7) * (2.1 / rad) + ph * 2);
      return [now.c[0] + px * q * 0.8, now.c[1] + py * q * 0.85, now.c[2] + pz * q];
    };
    for (let k = 0; k < p.count; k += 3) face([put(k), put(k + 1), put(k + 2)], color);
    g.dispose();
  });

  const g = new THREE.BufferGeometry();
  const set = (name: string, a: number[], k: number) => g.setAttribute(name, new THREE.Float32BufferAttribute(a, k));
  set("position", position, 3);
  set("normal", normal, 3);
  set("uv", uv, 2);
  set("aStone", stone, 1);
  set("aCentre", centre, 3);
  set("aJoint", joint, 3);
  set("aTint", tint, 3);
  set("aDrop", drop, 1);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(-2.5, H / 2, 0), 8);
  return g;
}

/* ------------------------------------------------------------------ dust and grit */

/** Both obey the clock of the flying pieces (`uFlight`, in seconds), so they hang still with them, too. */
const DUST_VERT = /* glsl */ `
attribute vec3 aAt;
attribute vec4 aSeed;
uniform float uFlight;
uniform float uTime;
varying vec2 vUv;
varying float vAlpha;
varying float vSeed;
varying float vLow;
varying float vLit;
void main() {
  // each cloud is thrown up when a piece breaks out or lands, swells, drifts on and settles
  float s = ( uFlight - aSeed.x ) * 1.9;
  float born = smoothstep( 0.0, 0.2, s );
  float size = aSeed.y * ( 0.45 + 1.25 * ( 1.0 - exp( -2.2 * max( s, 0.0 ) ) ) );
  vec3 p = aAt + vec3( - 0.7, 0.22, ( aSeed.z - 0.5 ) * 1.3 ) * ( 1.0 - exp( -1.6 * max( s, 0.0 ) ) ) + vec3( sin( uTime * 0.2 + aSeed.w * 6.0 ), 0.3 * sin( uTime * 0.27 + aSeed.z * 6.0 ), cos( uTime * 0.17 + aSeed.w * 9.0 ) ) * 0.07;
  // the light of the room behind comes through the hole and catches what hangs in it
  vLit = 0.6 + 2.6 * smoothstep( - 1.7, 0.2, p.x ) * smoothstep( 2.2, 0.6, length( p.zy - vec2( 0.0, 1.9 ) ) );
  vec4 mv = viewMatrix * modelMatrix * vec4( p, 1.0 );
  float near = smoothstep( 0.8, 2.6, - mv.z );
  vAlpha = born * ( 1.0 - smoothstep( 1.0, 2.6, s ) ) * near;
  float a = aSeed.w * 6.283 + uTime * 0.03 * ( aSeed.z - 0.5 );
  vec2 q = mat2( cos( a ), - sin( a ), sin( a ), cos( a ) ) * position.xy;
  vLow = position.y;
  mv.xy += q * size;
  vUv = position.xy + 0.5;
  vSeed = aSeed.w * 40.0;
  gl_Position = projectionMatrix * mv;
  if ( vAlpha < 0.002 ) gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );
}
`;
const DUST_FRAG = /* glsl */ `
uniform float uLight;
varying vec2 vUv;
varying float vAlpha;
varying float vSeed;
varying float vLow;
varying float vLit;
float h( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5 ); }
float n( vec2 p ) { vec2 i = floor( p ); vec2 f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h( i ), h( i + vec2( 1, 0 ) ), f.x ), mix( h( i + vec2( 0, 1 ) ), h( i + vec2( 1, 1 ) ), f.x ), f.y ); }
void main() {
  vec2 q = ( vUv - 0.5 ) * 2.0;
  float body = n( vUv * 3.0 + vSeed ) * 0.6 + n( vUv * 7.0 + vSeed * 1.7 ) * 0.3 + n( vUv * 15.0 - vSeed ) * 0.1;
  float shape = smoothstep( 1.0, 0.1, length( q ) + ( 0.5 - body ) * 0.9 );
  float alpha = shape * vAlpha * 0.26;
  gl_FragColor = vec4( vec3( 0.46, 0.38, 0.3 ) * uLight * vLit * ( 0.55 + 0.5 * body + 0.25 * vLow ), alpha );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** Clouds of plaster dust: out of the break itself, and later where the larger pieces come down. Few, soft, gone soon after. */
function buildDust({ motion: { landing } }: Loaded, count: number) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const r = rng(66);
  const at: number[] = [];
  const seed: number[] = [];
  for (let i = 0; i < count; i++) {
    const l = landing.length && i % 2 ? landing[Math.floor(r() * landing.length)] : null;
    if (l) at.push(l.at.x + 0.3, 0.1 + r() * 0.3, l.at.z);
    else {
      const a = r() * Math.PI * 2;
      const d = 0.5 + r() * 0.9;
      at.push(0.05 - r() * 0.35, 1.9 + Math.sin(a) * d * 0.9, Math.cos(a) * d * 1.15);
    }
    seed.push(l ? l.time : 0.004 + r() * 0.05, 0.7 + r() * 1.1, r(), r());
  }
  g.setAttribute("aAt", new THREE.InstancedBufferAttribute(new Float32Array(at), 3));
  g.setAttribute("aSeed", new THREE.InstancedBufferAttribute(new Float32Array(seed), 4));
  g.instanceCount = count;
  const m = new THREE.ShaderMaterial({
    vertexShader: DUST_VERT,
    fragmentShader: DUST_FRAG,
    uniforms: { uFlight: { value: 0 }, uTime: { value: 0 }, uLight: { value: 1 } },
    transparent: true,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  return mesh;
}

const GRIT_VERT = /* glsl */ `
attribute vec4 aSeed;
attribute vec3 aSpeed;
uniform float uWall;
uniform float uFlight;
uniform float uScale;
varying float vTone;
void main() {
  // plaster crumbs shaken out of a joint as it opens (aSeed.w below 1), or thrown out by the burst (from 1 on)
  float s = aSeed.w < 1.0 ? ( uWall - aSeed.w ) * 7.6 : uFlight - ( aSeed.w - 1.0 );
  float falls = ( aSpeed.y + sqrt( aSpeed.y * aSpeed.y + 19.62 * position.y ) ) / 9.81;
  float t = clamp( s, 0.0, falls );
  vec3 p = position + aSpeed * t;
  p.y = max( position.y + aSpeed.y * t - 4.905 * t * t, 0.006 );
  p.xz += aSpeed.xz * 0.1 * smoothstep( 0.0, 0.4, s - falls );
  vec4 mv = modelViewMatrix * vec4( p, 1.0 );
  gl_Position = projectionMatrix * mv;
  gl_PointSize = max( mix( 0.006, 0.024, aSeed.y * aSeed.y * aSeed.y ) * uScale / - mv.z, 1.0 );
  if ( s <= 0.0 ) gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );
  vTone = 0.55 + 0.6 * aSeed.z;
}
`;
const GRIT_FRAG = /* glsl */ `
uniform float uLight;
varying float vTone;
void main() {
  vec2 q = gl_PointCoord - 0.5;
  if ( max( abs( q.x * 1.1 + q.y * 0.3 ), abs( q.y - q.x * 0.2 ) ) > 0.4 ) discard;
  gl_FragColor = vec4( vec3( 0.34, 0.28, 0.22 ) * vTone * uLight * ( 1.1 - q.y ), 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

function buildGrit({ plan: { shards } }: Loaded, count: number) {
  const r = rng(91);
  const joints = shards.flatMap((s) => s.poly.map((p, i) => ({ p, q: s.poly[(i + 1) % s.poly.length], crack: s.crack[i], out: s.out[i] })));
  const early = joints.filter((j) => j.crack[2] > 0.35 && j.crack[1] < 0.49);
  const torn = joints.filter((j) => j.out);
  const at: number[] = [];
  const seed: number[] = [];
  const speed: number[] = [];
  const v = new THREE.Vector3();
  const p = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const burst = i > count * 0.4;
    const pool = burst ? torn : early;
    const j = pool[Math.floor(r() * pool.length)];
    const f = r();
    const from: V3 = [burst ? r() * 0.12 : -0.01, Math.max(0.05, j.p[1] + (j.q[1] - j.p[1]) * f), j.p[0] + (j.q[0] - j.p[0]) * f];
    if (burst) {
      // (nothing hangs before the stones that are read, or too near to the lens)
      let tries = 0;
      do {
        v.set(...from).sub(p.set(...BLAST)).normalize().multiplyScalar(1.5 + 9 * r() * r());
        v.y += 2.2 + (r() - 0.5) * 2;
        v.z += (r() - 0.5) * 1.6;
        p.set(...from).addScaledVector(v, HANG);
        p.y -= 4.905 * HANG * HANG;
      } while (tries++ < 6 && (p.x < -5.6 || inSight(p, 0.05)));
    } else v.set(-0.25 - 0.5 * r(), 0.5 * r(), (r() - 0.5) * 0.9);
    at.push(...from);
    speed.push(v.x, v.y, v.z);
    seed.push(r(), r(), r(), burst ? 1 + r() * 0.02 : j.crack[0] + (j.crack[1] - j.crack[0]) * f + r() * 0.04);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute("aSeed", new THREE.Float32BufferAttribute(seed, 4));
  g.setAttribute("aSpeed", new THREE.Float32BufferAttribute(speed, 3));
  const m = new THREE.ShaderMaterial({
    vertexShader: GRIT_VERT,
    fragmentShader: GRIT_FRAG,
    uniforms: { uWall: { value: 0 }, uFlight: { value: 0 }, uScale: { value: 900 }, uLight: { value: 1 } },
  });
  const points = new THREE.Points(g, m);
  points.frustumCulled = false;
  return points;
}

/** His name on the wall, above his head: the page's language large, the other small. */
function nameLines(arabic: boolean): Line[] {
  const line = (text: string, ar: boolean, size: number, y: number, tracking: string): Line => ({
    text,
    font: ar ? FONT.kufi : FONT.display,
    size,
    y,
    weight: ar ? 600 : 700,
    tracking: ar ? "0px" : tracking,
    stretch: (ar ? "normal" : "condensed") as CanvasFontStretch,
    dir: ar ? "rtl" : "ltr",
  });
  // canvas y runs down: 0.36 of the wall's height from the top is 2.9 m above the floor
  return arabic
    ? [line("البراء عمّار", true, 0.2, 0.33, "0px"), line("ALBARAA AMMAR", false, 0.055, 0.44, "22px")]
    : [line("ALBARAA AMMAR", false, 0.158, 0.32, "8px"), line("البراء عمّار", true, 0.065, 0.435, "0px")];
}

/**
 * The wall at the end of the corridor, with his name set into the plaster. When he has gone it cracks as
 * the visitor scrolls: one long crack, a second, a third, each from the same weak point to an edge, and
 * here and there the plaster drops off the blocks behind it. Then its middle bursts open towards the
 * visitor, and the pieces stop in the air: seven large stones with the services on them (StoneLayer.tsx)
 * among chips and lumps of every size. When they have been read everything comes down, and the way into
 * the room leads through the hole. The rest of the wall stands, ragged, with half of his name.
 */
export default function NameWall({ lib, arabic, tier }: { lib: Library; arabic: boolean; tier: Tier }) {
  const { gl, scene, camera } = useThree();
  const [built, setBuilt] = useState<ReturnType<typeof build> | null>(null);
  const names = useMemo(() => letterTextures(nameLines(arabic), 2048, 1536, 0.03), [arabic]);
  useEffect(
    () => () => {
      names.mask.dispose();
      names.glow.dispose();
    },
    [names]
  );
  const { dust, bloom } = TIERS[tier];

  useEffect(() => {
    let live = true;
    let made: ReturnType<typeof build> | null = null;
    loadWall("/models/wall.json")
      .then(async (loaded) => {
        if (!live) return loaded.motion.texture.dispose();
        const next = (made = build(loaded, lib, names, dust));
        await precompile(gl, next.root, camera, scene, bloom);
        if (live) setBuilt(next);
      })
      .catch((e: unknown) => console.warn("The wall could not be loaded.", e));
    return () => {
      live = false;
      made?.dispose();
    };
  }, [lib, names, dust, bloom, gl, camera, scene]);
  useEffect(() => {
    if (built) void warmUp(built.root);
  }, [built]);

  const L = cameraTrack().labels;
  useFrame(({ size, camera: cam }) => {
    if (!built) return;
    built.root.visible = world.time < L.DOOR_TURN;
    if (built.root.visible) built.update(size.height * gl.getPixelRatio(), (cam as THREE.PerspectiveCamera).fov);
  });
  return (
    <>
      {built && <primitive object={built.root} />}
      <StoneLayer motion={built?.motion ?? null} />
    </>
  );
}

function build(loaded: Loaded, lib: Library, names: { mask: THREE.Texture; glow: THREE.Texture }, clouds: number) {
  const { plan, motion } = loaded;
  const L = cameraTrack().labels;
  const settled = L.STONES_FALL + FALL_HOLD;
  const root = new THREE.Group();
  root.name = "name-wall";
  root.position.set(WALL.x, 0, 0);
  const uniforms = {
    uWall: { value: 0 },
    uFrame: { value: 0 },
    uName: { value: 0 },
    uHit: { value: new THREE.Vector2(...plan.hit) },
    uMotion: { value: motion.texture },
    uMask: { value: names.mask },
    uGlow: { value: names.glow },
    uWallSize: { value: new THREE.Vector2(plan.w, CORRIDOR.y1) },
  };
  const maps = lib.get("plaster");
  const material = arch(
    { map: maps.map, roughnessMap: maps.orm, normalMap: maps.normal, metalness: 0, roughness: 1, color: "#c9ae8d" },
    { zone: ZONE.corridor | ZONE.hall, macro: 0.3, aoRadius: 0.6, aoStrength: 0.7, wall: uniforms }
  );
  const mesh = new THREE.Mesh(wallGeometry(loaded), material);
  mesh.receiveShadow = true;
  const dust = buildDust(loaded, clouds);
  const grit = buildGrit(loaded, clouds * 14);
  root.add(mesh, grit, dust);
  return {
    root,
    motion,
    update(pixels: number, fov: number) {
      const { wall } = world;
      const frame = wallFrame(world);
      const flight = flightTime(frame);
      uniforms.uWall.value = wall;
      uniforms.uFrame.value = frame;
      uniforms.uName.value = 0.05 + 0.95 * world.name;
      const light = 0.12 + 0.35 * world.back * (1 - 0.6 * wall) + 0.5 * world.hall;
      const d = dust.material.uniforms;
      // (when everything lies still the dust goes on settling, while the visitor walks through)
      d.uFlight.value = flight + Math.max(0, world.time - settled) * 0.6;
      d.uTime.value = world.clock;
      d.uLight.value = light;
      dust.visible = flight > 0 && world.time < L.ROOM_READ;
      const s = grit.material.uniforms;
      s.uWall.value = wall;
      s.uFlight.value = flight;
      s.uLight.value = light;
      s.uScale.value = pixels / (2 * Math.tan(THREE.MathUtils.degToRad(fov) / 2));
      grit.visible = wall > 0.02;
    },
    dispose() {
      mesh.geometry.dispose();
      material.dispose();
      motion.texture.dispose();
      for (const o of [dust, grit]) {
        o.geometry.dispose();
        o.material.dispose();
      }
    },
  };
}
