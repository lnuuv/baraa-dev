/* eslint-disable react-hooks/immutability -- the render loop writes three.js uniforms on purpose */
"use client";
import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { cameraTrack } from "@/lib/cinematic/camera";
import { GLASS } from "@/lib/cinematic/layout";
import { world } from "@/lib/world";
import { rng } from "../geometry";
import { ROTATE_GLSL } from "../materials/arch";
import { FONT, letterTextures, type Line } from "../materials/signs";

type P2 = [number, number];

/** Keeps the part of a convex polygon that is closer to `a` than to `b`. */
function clipBisector(poly: P2[], a: P2, b: P2): P2[] {
  const mx = (a[0] + b[0]) / 2;
  const my = (a[1] + b[1]) / 2;
  const nx = b[0] - a[0];
  const ny = b[1] - a[1];
  const side = (p: P2) => (p[0] - mx) * nx + (p[1] - my) * ny;
  const out: P2[] = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    const sp = side(p);
    const sq = side(q);
    if (sp <= 0) out.push(p);
    if (sp * sq < 0) {
      const t = sp / (sp - sq);
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  }
  return out;
}

/** Where the fracture starts: the height of his chest. */
const IMPACT: P2 = [0, 1.45];

/**
 * The pane broken into its Voronoi cells: smaller near the point of impact, larger toward the edges.
 * Every shard is a thin solid with its own centre, so the shader can move it as one piece.
 */
function shardGeometry(count: number) {
  const { w, h, t } = GLASS;
  const r = rng(404);
  const seeds: P2[] = [];
  for (let i = 0; i < count; i++) {
    // rings of seeds, denser at the centre, like a real impact pattern
    const k = Math.pow((i + 0.5) / count, 0.72);
    const a = i * 2.39996 + (r() - 0.5) * 0.9;
    const rad = k * 4.1;
    const p: P2 = [IMPACT[0] + Math.cos(a) * rad + (r() - 0.5) * 0.12, IMPACT[1] + Math.sin(a) * rad + (r() - 0.5) * 0.12];
    if (Math.abs(p[0]) < w / 2 && p[1] > 0 && p[1] < h) seeds.push(p);
  }
  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const centre: number[] = [];
  const random: number[] = [];
  const edge: number[] = [];
  for (const s of seeds) {
    let poly: P2[] = [[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]];
    for (const o of seeds) if (o !== s && Math.hypot(o[0] - s[0], o[1] - s[1]) < 3) poly = clipBisector(poly, s, o);
    if (poly.length < 3) continue;
    const c: P2 = [poly.reduce((a, p) => a + p[0], 0) / poly.length, poly.reduce((a, p) => a + p[1], 0) / poly.length];
    const rnd = [r(), r(), r(), r()];
    // pane coordinates (u along +z, v up) → world
    const put = (p: P2, x: number, n: [number, number, number], e: number) => {
      position.push(GLASS.x + x, p[1], p[0]);
      normal.push(...n);
      uv.push(p[0] / w + 0.5, p[1] / h);
      centre.push(GLASS.x, c[1], c[0]);
      random.push(...rnd);
      edge.push(e);
    };
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i];
      const q = poly[(i + 1) % poly.length];
      // front (faces the corridor, −x), back, and the cut side
      put(c, -t / 2, [-1, 0, 0], 1);
      put(p, -t / 2, [-1, 0, 0], 0);
      put(q, -t / 2, [-1, 0, 0], 0);
      put(c, t / 2, [1, 0, 0], 1);
      put(q, t / 2, [1, 0, 0], 0);
      put(p, t / 2, [1, 0, 0], 0);
      const len = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      const n: [number, number, number] = [0, -(q[0] - p[0]) / len, (q[1] - p[1]) / len];
      put(p, -t / 2, n, -1);
      put(p, t / 2, n, -1);
      put(q, t / 2, n, -1);
      put(p, -t / 2, n, -1);
      put(q, t / 2, n, -1);
      put(q, -t / 2, n, -1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("aCentre", new THREE.Float32BufferAttribute(centre, 3));
  g.setAttribute("aRandom", new THREE.Float32BufferAttribute(random, 4));
  g.setAttribute("aEdge", new THREE.Float32BufferAttribute(edge, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(GLASS.x + 2, h / 2, 0), 9);
  return g;
}

const VERT = /* glsl */ `
attribute vec3 aCentre;
attribute vec4 aRandom;
attribute float aEdge;
uniform float uGlass;
varying vec2 vUv;
varying float vEdge;
varying float vGone;
varying float vCrack;
varying vec3 vN;
varying vec3 vView;
varying vec3 vWorld;
${ROTATE_GLSL}
void main() {
  vec2 fromHit = aCentre.zy - vec2( ${IMPACT[0].toFixed(2)}, ${IMPACT[1].toFixed(2)} );
  float dist = length( fromHit ) / 4.2;
  // the crack runs outwards first, then the pieces let go in the same order
  vCrack = smoothstep( dist * 0.2, dist * 0.2 + 0.1, uGlass );
  float open = smoothstep( 0.2 + dist * 0.26 + aRandom.w * 0.08, 0.74 + dist * 0.2 + aRandom.w * 0.06, uGlass );
  vec3 axis = normalize( aRandom.xyz - 0.5 );
  vec3 local = ( position - aCentre ) * mix( 1.0, 0.986, vCrack );
  float turn = open * ( 0.9 + aRandom.x * 2.1 );
  local = rotateAxis( local, axis, turn ) * ( 1.0 - smoothstep( 0.72, 1.0, open ) );
  vec3 n = rotateAxis( normal, axis, turn );
  vec2 dir = normalize( fromHit + vec2( 1e-3 ) );
  // they part like a curtain: sideways and up, drifting into the room ahead of the camera
  vec3 drift = vec3( 0.6 + 2.2 * aRandom.y, dir.y * ( 0.8 + 1.2 * aRandom.z ) + 0.35, dir.x * ( 1.5 + 1.7 * aRandom.w ) );
  vec3 p = aCentre + local + drift * open * ( 0.35 + 0.65 * open );
  vUv = uv;
  vEdge = aEdge;
  vGone = open;
  vec4 mv = viewMatrix * vec4( p, 1.0 );
  vN = n;
  vWorld = p;
  vView = normalize( cameraPosition - p );
  gl_Position = projectionMatrix * mv;
}
`;

const FRAG = /* glsl */ `
uniform float uBack;
uniform float uName;
uniform sampler2D uMask;
uniform sampler2D uGlow;
varying vec2 vUv;
varying float vEdge;
varying float vGone;
varying float vCrack;
varying vec3 vN;
varying vec3 vView;
varying vec3 vWorld;
void main() {
  vec3 n = normalize( vN );
  vec3 v = normalize( vView );
  float facing = abs( dot( n, v ) );
  float fres = pow( 1.0 - facing, 3.0 );
  // frosted glass with a light behind it: brightest low in the middle, falling off to the sides
  vec2 q = ( vUv - vec2( 0.5, 0.34 ) ) * vec2( 1.0, 0.86 );
  float glow = 0.1 + 0.95 * exp( - dot( q, q ) * 9.0 );
  glow *= 0.86 + 0.14 * smoothstep( 0.0, 0.05, vUv.y );
  vec3 light = vec3( 1.0, 0.74, 0.5 ) * glow * uBack * mix( 0.95, 0.4, vGone );
  // two lamps in the corridor glint off a shard as it turns
  float g1 = pow( max( dot( reflect( - v, n ), normalize( vec3( -0.75, 0.55, 0.35 ) ) ), 0.0 ), 60.0 );
  float g2 = pow( max( dot( reflect( - v, n ), normalize( vec3( -0.5, 0.35, -0.8 ) ) ), 0.0 ), 42.0 );
  vec3 col = light + vec3( 1.0, 0.86, 0.7 ) * ( g1 * 2.6 + g2 * 1.4 ) * vCrack + vec3( 0.55, 0.62, 0.8 ) * fres * 0.35;
  // fracture lines: the cut edges catch the light
  float w = fwidth( vEdge ) * 1.6;
  float line = vEdge < -0.5 ? 1.0 : ( 1.0 - smoothstep( 0.0, max( w, 0.012 ), vEdge ) );
  col += vec3( 1.0, 0.88, 0.74 ) * line * vCrack * ( 0.35 + 1.1 * uBack );
  // the name, lit inside the glass
  float letters = texture2D( uMask, vUv ).a;
  float halo = texture2D( uGlow, vUv ).a;
  float on = 0.05 + uName;
  col = mix( col, vec3( 1.0, 0.8, 0.56 ) * ( 0.25 * uBack + 2.4 * on ), letters * step( -0.5, vEdge ) );
  col += vec3( 1.0, 0.62, 0.34 ) * halo * uName * 0.7;
  float alpha = mix( 0.97, 0.3 + 0.7 * max( fres, line ), smoothstep( 0.0, 0.5, vGone ) );
  gl_FragColor = vec4( col, alpha );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** His name across the pane, above his head: the page's language large, the other small. */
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
  // canvas y runs down: 0.36 of the pane's height from the top is 2.9 m above the floor
  return arabic
    ? [line("البراء عمّار", true, 0.2, 0.33, "0px"), line("ALBARAA AMMAR", false, 0.055, 0.44, "22px")]
    : [line("ALBARAA AMMAR", false, 0.158, 0.32, "8px"), line("البراء عمّار", true, 0.065, 0.435, "0px")];
}

/**
 * The wall of frosted glass at the end of the corridor, glowing from the room behind it. It keeps the
 * developer a silhouette for most of the walk; when he has gone it cracks from where he stood, opens
 * and becomes the way into the room. Everything is a function of the scroll, so it closes again too.
 */
export default function GlassWall({ arabic, shards }: { arabic: boolean; shards: number }) {
  const mesh = useMemo(() => {
    const tex = letterTextures(nameLines(arabic), 2048, 1536, 0.03);
    const m = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: { uGlass: { value: 0 }, uBack: { value: 0 }, uName: { value: 0 }, uMask: { value: tex.mask }, uGlow: { value: tex.glow } },
      transparent: true,
      side: THREE.DoubleSide,
    });
    const o = new THREE.Mesh(shardGeometry(shards), m);
    o.renderOrder = 3;
    return o;
  }, [arabic, shards]);
  useEffect(
    () => () => {
      const m = mesh.material as THREE.ShaderMaterial;
      (m.uniforms.uMask.value as THREE.Texture).dispose();
      (m.uniforms.uGlow.value as THREE.Texture).dispose();
      m.dispose();
      mesh.geometry.dispose();
    },
    [mesh]
  );
  const L = cameraTrack().labels;
  useFrame(() => {
    const u = (mesh.material as THREE.ShaderMaterial).uniforms;
    mesh.visible = world.glass < 0.999 && world.time < L.ROOM_READ;
    u.uGlass.value = world.glass;
    u.uBack.value = world.back;
    u.uName.value = world.name;
  });
  return <primitive object={mesh} />;
}
