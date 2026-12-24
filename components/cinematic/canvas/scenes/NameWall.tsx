/* eslint-disable react-hooks/immutability -- the render loop writes three.js uniforms on purpose */
"use client";
import { useEffect, useMemo, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { cameraTrack } from "@/lib/cinematic/camera";
import { CORRIDOR, WALL, ZONE } from "@/lib/cinematic/layout";
import { TIERS, type Tier } from "@/lib/cinematic/quality";
import { world } from "@/lib/world";
import { rng } from "../geometry";
import { arch } from "../materials/arch";
import type { Library } from "../materials/library";
import { FONT, letterTextures, type Line } from "../materials/signs";
import { precompile, warmUp } from "../warm";

type P2 = [number, number];

/** One stone as scripts/film/wall.py cuts it: its outline on the wall, and when each of its joints cracks. */
interface Stone {
  /** 0 a piece of the wall, 1 a brick, 2 a lump of rubble. */
  kind: 0 | 1 | 2;
  poly: P2[];
  crack: P2[];
  /** Depth of its front behind the wall's face, thickness, centre. */
  x: number;
  t: number;
  c: [number, number, number];
  keep: 0 | 1;
}
interface Recording {
  w: number;
  h: number;
  t: number;
  frames: number;
  hit: P2;
  pieces: Stone[];
}

/** Reads the recording: the stones, and a texture with their position and turn for every frame of the fall. */
async function loadRecording(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`wall: ${res.status}`);
  const buffer = await res.arrayBuffer();
  const length = new DataView(buffer).getUint32(0, true);
  const data = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, length))) as Recording;
  const raw = new Int16Array(buffer, 4 + length);
  const { frames, pieces } = data;
  const texels = new Float32Array(frames * pieces.length * 2 * 4);
  for (let p = 0; p < pieces.length; p++)
    for (let f = 0; f < frames; f++) {
      const from = (p * frames + f) * 7;
      const at = (p * 2 * frames + f) * 4;
      for (let k = 0; k < 3; k++) texels[at + k] = raw[from + k] / 2000;
      for (let k = 0; k < 4; k++) texels[at + frames * 4 + k] = raw[from + 3 + k] / 32767;
    }
  const motion = new THREE.DataTexture(texels, frames, pieces.length * 2, THREE.RGBAFormat, THREE.FloatType);
  motion.needsUpdate = true;
  return { data, motion };
}

/**
 * Broken edges are never straight: every point of a joint is moved a little by the same smooth function
 * of its place, so the two stones beside it still fit, and the break is rough all the way through.
 */
function rough(u: number, v: number, w: number, W: number, H: number): P2 {
  const rim = Math.min(1, Math.min(W / 2 - Math.abs(u), v, H - v) / 0.12);
  if (rim <= 0.001) return [u, v];
  const du = 0.026 * Math.sin(v * 9.1 + w * 15 + 1.3) + 0.014 * Math.sin(v * 24 + u * 5 + w * 31) + 0.007 * Math.sin(v * 61 + w * 40);
  const dv = 0.026 * Math.sin(u * 8.3 + w * 13 + 4.1) + 0.014 * Math.sin(u * 22 - v * 6 + w * 29) + 0.007 * Math.sin(u * 57 - w * 44);
  return [u + du * rim, v + dv * rim];
}

/** All stones in one mesh, in the wall's own coordinates (x away from the corridor, y up, z along it). */
function wallGeometry({ w: W, h: H, pieces }: Recording) {
  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const stone: number[] = [];
  const centre: number[] = [];
  const joint: number[] = [];
  const tint: number[] = [];
  const r = rng(31);
  const n = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  type V = [number, number, number];
  pieces.forEach((s, i) => {
    // concrete and mortar inside; bricks a little warmer
    const tone = 0.8 + r() * 0.4;
    const inner = s.kind === 1 ? [0.36 * tone, 0.23 * tone, 0.165 * tone] : [0.31 * tone, 0.27 * tone, 0.225 * tone];
    const face = (pts: [V, V, V], joints: [P2, P2, P2] | null, flat?: V) => {
      e1.set(...pts[1]).sub(n.set(...pts[0]));
      e2.set(...pts[2]).sub(n);
      n.crossVectors(e1, e2).normalize();
      if (flat) n.set(...flat);
      pts.forEach((p, k) => {
        position.push(...p);
        normal.push(n.x, n.y, n.z);
        uv.push(p[2] / 2, p[1] / 2);
        stone.push(i);
        centre.push(...s.c);
        joint.push(...(joints ? joints[k] : ([-1, 9] as P2)));
        tint.push(inner[0], inner[1], inner[2], s.keep);
      });
    };
    if (s.kind === 2) {
      // a lump: a bent, dented ball
      const rad = Math.max(...s.poly.map((p) => Math.hypot(p[0] - s.c[2], p[1] - s.c[1])));
      const g = new THREE.IcosahedronGeometry(rad * 0.95, 2);
      const p = g.attributes.position;
      const ph = r() * 9;
      const bend = (x: number, y: number, z: number) => 0.82 + 0.2 * Math.sin((x * 1.3 + y) * (2.4 / rad) + ph) * Math.cos((z - y * 0.7) * (2.1 / rad) + ph * 2);
      const put = (k: number): V => {
        const [x, y, z] = [p.getX(k), p.getY(k), p.getZ(k)];
        const q = bend(x, y, z);
        return [s.c[0] + x * q * Math.min(1, s.t / rad), s.c[1] + y * q * 0.85, s.c[2] + z * q];
      };
      for (let k = 0; k < p.count; k += 3) face([put(k), put(k + 1), put(k + 2)], null);
      g.dispose();
      return;
    }
    const wall = s.kind === 0;
    const x0 = s.x;
    const x1 = s.x + s.t;
    const depths = wall ? [x0, x0 + s.t * 0.3, x0 + s.t * 0.68, x1] : [x0, x1];
    const c: P2 = [s.c[2], s.c[1]];
    const at = (p: P2, x: number): V => {
      const [u, v] = wall ? rough(p[0], p[1], x, W, H) : p;
      return [x, v, u];
    };
    for (let k = 0; k < s.poly.length; k++) {
      const p = s.poly[k];
      const q = s.poly[(k + 1) % s.poly.length];
      const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const parts = wall ? Math.max(1, Math.round(len / 0.075)) : 1;
      const reach = Math.abs((q[0] - p[0]) * (c[1] - p[1]) - (q[1] - p[1]) * (c[0] - p[0])) / (len || 1);
      const when = s.crack[k];
      for (let m = 0; m < parts; m++) {
        const mix = (f: number): P2 => [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
        const f0 = m / parts;
        const f1 = (m + 1) / parts;
        const a = mix(f0);
        const b = mix(f1);
        const t0 = when[0] + (when[1] - when[0]) * f0;
        const t1 = when[0] + (when[1] - when[0]) * f1;
        // the face toward the corridor (−x), the back, and the broken side between them
        face([[x0, c[1], c[0]], at(a, x0), at(b, x0)], wall ? [[reach, (t0 + t1) / 2], [0, t0], [0, t1]] : null, [-1, 0, 0]);
        face([[x1, c[1], c[0]], at(b, x1), at(a, x1)], null, [1, 0, 0]);
        for (let d = 0; d < depths.length - 1; d++) {
          const [da, db] = [depths[d], depths[d + 1]];
          face([at(a, da), at(a, db), at(b, db)], null);
          face([at(a, da), at(b, db), at(b, da)], null);
        }
      }
    }
  });
  const g = new THREE.BufferGeometry();
  const set = (name: string, a: number[], k: number) => g.setAttribute(name, new THREE.Float32BufferAttribute(a, k));
  set("position", position, 3);
  set("normal", normal, 3);
  set("uv", uv, 2);
  set("aStone", stone, 1);
  set("aCentre", centre, 3);
  set("aJoint", joint, 2);
  set("aTint", tint, 4);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(2.5, H / 2, 0), 7);
  return g;
}

/* ------------------------------------------------------------------ dust and grit */

const DUST_VERT = /* glsl */ `
attribute vec3 aAt;
attribute vec4 aSeed;
uniform float uWall;
uniform float uRubble;
uniform float uTime;
varying vec2 vUv;
varying float vAlpha;
varying float vSeed;
varying float vLow;
void main() {
  // each cloud is thrown up when the stones near it land, swells, drifts on and settles
  float s = ( uWall - aSeed.x ) * 3.4 + uRubble * 1.7;
  float born = smoothstep( 0.0, 0.16, s );
  float size = aSeed.y * ( 0.45 + 1.25 * ( 1.0 - exp( -2.2 * max( s, 0.0 ) ) ) );
  vec3 p = aAt + vec3( 0.75, 0.28, ( aSeed.z - 0.5 ) * 1.3 ) * ( 1.0 - exp( -1.6 * max( s, 0.0 ) ) ) + vec3( sin( uTime * 0.2 + aSeed.w * 6.0 ), 0.3 * sin( uTime * 0.27 + aSeed.z * 6.0 ), cos( uTime * 0.17 + aSeed.w * 9.0 ) ) * 0.07;
  vec4 mv = viewMatrix * modelMatrix * vec4( p, 1.0 );
  float near = smoothstep( 0.5, 1.9, - mv.z );
  vAlpha = born * ( 1.0 - smoothstep( 0.9, 2.3, s ) ) * near * step( 0.0001, uWall );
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
float h( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5 ); }
float n( vec2 p ) { vec2 i = floor( p ); vec2 f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h( i ), h( i + vec2( 1, 0 ) ), f.x ), mix( h( i + vec2( 0, 1 ) ), h( i + vec2( 1, 1 ) ), f.x ), f.y ); }
void main() {
  vec2 q = ( vUv - 0.5 ) * 2.0;
  float body = n( vUv * 3.0 + vSeed ) * 0.6 + n( vUv * 7.0 + vSeed * 1.7 ) * 0.3 + n( vUv * 15.0 - vSeed ) * 0.1;
  float shape = smoothstep( 1.0, 0.1, length( q ) + ( 0.5 - body ) * 0.9 );
  float alpha = shape * vAlpha * 0.3;
  gl_FragColor = vec4( vec3( 0.42, 0.33, 0.25 ) * uLight * ( 0.55 + 0.5 * body + 0.25 * vLow ), alpha );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** Clouds of plaster dust where the stones come down: few, soft, gone soon after. */
function buildDust(count: number) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const r = rng(66);
  const at: number[] = [];
  const seed: number[] = [];
  for (let i = 0; i < count; i++) {
    const x = i % 5 === 0 ? 0.1 : 0.2 + Math.pow(r(), 0.8) * 3.4;
    at.push(x, i % 5 === 0 ? 0.6 + r() * 2.6 : 0.1 + r() * 0.55, (r() - 0.5) * 5.6);
    // the farther a stone falls, the later it lands
    seed.push(i % 5 === 0 ? 0.5 + r() * 0.08 : 0.6 + x * 0.045 + r() * 0.12, 1.0 + r() * 1.5, r(), r());
  }
  g.setAttribute("aAt", new THREE.InstancedBufferAttribute(new Float32Array(at), 3));
  g.setAttribute("aSeed", new THREE.InstancedBufferAttribute(new Float32Array(seed), 4));
  g.instanceCount = count;
  const m = new THREE.ShaderMaterial({
    vertexShader: DUST_VERT,
    fragmentShader: DUST_FRAG,
    uniforms: { uWall: { value: 0 }, uRubble: { value: 0 }, uTime: { value: 0 }, uLight: { value: 1 } },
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
uniform float uWall;
uniform float uScale;
varying float vTone;
void main() {
  // plaster crumbs shaken out of a joint as it opens (first half), and thrown about by the fall
  float s = ( uWall - aSeed.w ) * 7.6;
  vec3 v = vec3( aSeed.w > 0.5 ? 0.6 + 2.2 * aSeed.x : - 0.25 - 0.5 * aSeed.x, 0.5 * aSeed.y, ( aSeed.z - 0.5 ) * 0.9 );
  float falls = ( v.y + sqrt( v.y * v.y + 19.62 * position.y ) ) / 9.81;
  float t = clamp( s, 0.0, falls );
  vec3 p = position + v * t;
  p.y = max( position.y + v.y * t - 4.905 * t * t, 0.006 );
  p.xz += v.xz * 0.12 * smoothstep( 0.0, 0.4, s - falls );
  vec4 mv = modelViewMatrix * vec4( p, 1.0 );
  gl_Position = projectionMatrix * mv;
  gl_PointSize = max( mix( 0.006, 0.026, aSeed.y * aSeed.y * aSeed.y ) * uScale / - mv.z, 1.0 );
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

function buildGrit({ pieces }: Recording, count: number) {
  const r = rng(91);
  const joints = pieces.flatMap((s) => (s.kind === 0 ? s.poly.map((p, i) => ({ p, q: s.poly[(i + 1) % s.poly.length], t: s.crack[i] })) : [])).filter((j) => j.t[0] < 1);
  const early = joints.filter((j) => j.t[0] < 0.49);
  const at: number[] = [];
  const seed: number[] = [];
  for (let i = 0; i < count; i++) {
    const first = i < count * 0.4;
    const pool = first ? early : joints;
    const j = pool[Math.floor(r() * pool.length)];
    const f = r();
    at.push(first ? -0.01 : r() * 0.2, Math.max(0.05, j.p[1] + (j.q[1] - j.p[1]) * f), j.p[0] + (j.q[0] - j.p[0]) * f);
    seed.push(r(), r(), r(), first ? j.t[0] + (j.t[1] - j.t[0]) * f + r() * 0.04 : 0.505 + r() * 0.12);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute("aSeed", new THREE.Float32BufferAttribute(seed, 4));
  const m = new THREE.ShaderMaterial({ vertexShader: GRIT_VERT, fragmentShader: GRIT_FRAG, uniforms: { uWall: { value: 0 }, uScale: { value: 900 }, uLight: { value: 1 } } });
  const p = new THREE.Points(g, m);
  p.frustumCulled = false;
  return p;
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
 * The wall at the end of the corridor, with his name set into the plaster. When he has gone it cracks:
 * one joint after another as the visitor scrolls, each from the same weak point to an edge. Then it
 * goes over backwards into the room, stone by stone, the way Blender's solver recorded it. Under the
 * dust the pieces crumble; a few bricks and stones stay on the floor.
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
    loadRecording("/models/wall.bin")
      .then(async ({ data, motion }) => {
        if (!live) return motion.dispose();
        const next = (made = build(data, motion, lib, names, dust));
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
  return built ? <primitive object={built.root} /> : null;
}

function build(data: Recording, motion: THREE.DataTexture, lib: Library, names: { mask: THREE.Texture; glow: THREE.Texture }, clouds: number) {
  const root = new THREE.Group();
  root.name = "name-wall";
  root.position.set(WALL.x, 0, 0);
  const uniforms = {
    uWall: { value: 0 },
    uRubble: { value: 0 },
    uName: { value: 0 },
    uFrames: { value: data.frames },
    uMotion: { value: motion },
    uMask: { value: names.mask },
    uGlow: { value: names.glow },
    uWallSize: { value: new THREE.Vector2(data.w, CORRIDOR.y1) },
  };
  const maps = lib.get("plaster");
  const material = arch(
    { map: maps.map, roughnessMap: maps.orm, normalMap: maps.normal, metalness: 0, roughness: 1, color: "#c9ae8d" },
    { zone: ZONE.corridor | ZONE.hall, macro: 0.3, aoRadius: 0.6, aoStrength: 0.7, wall: uniforms }
  );
  const mesh = new THREE.Mesh(wallGeometry(data), material);
  mesh.receiveShadow = true;
  const dust = buildDust(clouds);
  const grit = buildGrit(data, clouds * 14);
  root.add(mesh, grit, dust);
  return {
    root,
    update(pixels: number, fov: number) {
      const { wall, rubble } = world;
      uniforms.uWall.value = wall;
      uniforms.uRubble.value = rubble;
      uniforms.uName.value = 0.05 + 0.95 * world.name;
      const light = 0.12 + 0.35 * world.back * (1 - 0.6 * wall) + 0.75 * world.hall;
      const d = dust.material.uniforms;
      d.uWall.value = wall;
      d.uRubble.value = rubble;
      d.uTime.value = world.clock;
      d.uLight.value = light;
      dust.visible = wall > 0.49 && rubble < 0.999;
      const s = grit.material.uniforms;
      s.uWall.value = wall;
      s.uLight.value = light;
      s.uScale.value = pixels / (2 * Math.tan(THREE.MathUtils.degToRad(fov) / 2));
      grit.visible = wall > 0.02;
    },
    dispose() {
      mesh.geometry.dispose();
      material.dispose();
      motion.dispose();
      for (const o of [dust, grit]) {
        o.geometry.dispose();
        o.material.dispose();
      }
    },
  };
}
