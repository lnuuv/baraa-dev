/**
 * The corridor's torches: iron brackets on both walls, each with a wooden shaft, a wrapped head and a
 * living flame. Their light is in lights.ts (one lamp per torch, flickering with the same numbers).
 */
import * as THREE from "three";
import { CORRIDOR, ZONE } from "@/lib/cinematic/layout";
import { world } from "@/lib/world";
import { boxGeometry, cbox, cylinderAt, merge, tubeBetween, type Vec3 } from "./geometry";
import type { Kit } from "./kit";
import { FLAMES, flicker, TORCHES, TORCH_Y } from "./lights";
import type { Library } from "./materials/library";

const VERT = /* glsl */ `
attribute vec3 aAt;
attribute float aSeed;
attribute float aBurn;
attribute float aHalo;
varying vec2 vUv;
varying float vSeed;
varying float vBurn;
varying float vHalo;
void main() {
  vUv = uv;
  vSeed = aSeed;
  vBurn = aBurn;
  vHalo = aHalo;
  vec3 foot = ( modelMatrix * vec4( aAt, 1.0 ) ).xyz;
  // the flame stands upright and turns to the viewer; its halo simply faces them
  vec3 side = normalize( vec3( viewMatrix[ 0 ][ 0 ], 0.0, viewMatrix[ 2 ][ 0 ] ) );
  vec3 up = vec3( 0.0, 1.0, 0.0 );
  vec2 size = aHalo > 0.5 ? vec2( 2.1 ) : vec2( 0.36, 0.66 ) * ( 0.55 + 0.45 * min( aBurn, 1.0 ) );
  vec3 p = foot + side * ( uv.x - 0.5 ) * size.x + up * ( aHalo > 0.5 ? ( uv.y - 0.44 ) : uv.y ) * size.y;
  gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 );
  if ( aBurn < 0.004 ) gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );
}
`;
const FRAG = /* glsl */ `
uniform float uTime;
varying vec2 vUv;
varying float vSeed;
varying float vBurn;
varying float vHalo;
float h( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
float n( vec2 p ) { vec2 i = floor( p ); vec2 f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h( i ), h( i + vec2( 1, 0 ) ), f.x ), mix( h( i + vec2( 0, 1 ) ), h( i + vec2( 1, 1 ) ), f.x ), f.y ); }
void main() {
  vec3 color;
  if ( vHalo > 0.5 ) {
    float d = length( vUv - 0.5 ) * 2.0;
    float glow = pow( clamp( 1.0 - d, 0.0, 1.0 ), 2.6 );
    color = vec3( 1.0, 0.42, 0.13 ) * glow * 0.15 * vBurn;
  } else {
    float y = vUv.y;
    float t = uTime + vSeed * 17.0;
    // tongues of fire: the noise climbs, and pushes the flame about more the higher it gets
    float sway = ( n( vec2( vSeed * 9.0, t * 1.7 ) - y * 1.2 ) - 0.5 ) * 0.5 * y;
    float lick = n( vec2( vUv.x * 5.0 + vSeed * 31.0, y * 3.4 - t * 2.9 ) ) * 0.65 + n( vec2( vUv.x * 11.0 - vSeed * 7.0, y * 7.0 - t * 4.7 ) ) * 0.35;
    float x = ( vUv.x - 0.5 + sway ) * 2.0;
    // a drop: round at the foot, drawn out to a tip
    float wide = 0.74 * pow( clamp( y * 5.5, 0.0, 1.0 ), 0.5 ) * pow( clamp( 1.0 - y, 0.0, 1.0 ), 0.72 );
    float body = 1.0 - abs( x ) / max( wide, 0.001 ) - ( lick - 0.35 ) * ( 0.35 + 1.35 * y );
    float flame = smoothstep( 0.0, 0.34, body );
    float core = smoothstep( 0.3, 0.95, body ) * ( 1.0 - 0.6 * y );
    color = mix( vec3( 1.0, 0.2, 0.025 ), vec3( 1.0, 0.56, 0.15 ), smoothstep( 0.0, 0.6, body ) );
    color = mix( color, vec3( 1.0, 0.86, 0.52 ), core );
    color *= flame * ( 1.6 + 5.0 * core ) * vBurn;
  }
  gl_FragColor = vec4( color, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** Adds the torches to a kit; returns what has to run every frame. */
export function addTorches(kit: Kit, lib: Library) {
  const C = ZONE.corridor | ZONE.figure;
  const iron = lib.plain(C, { color: "#1b1816", roughness: 0.58, metalness: 0.8 });
  const wood = lib.plain(C, { color: "#4a2f1c", roughness: 0.85, metalness: 0 });
  const cloth = lib.plain(C, { color: "#1d130c", roughness: 1, metalness: 0 });

  const metal: THREE.BufferGeometry[] = [];
  const shafts: THREE.BufferGeometry[] = [];
  const heads: THREE.BufferGeometry[] = [];
  for (const { x, z, wall } of TORCHES) {
    const face = wall > 0 ? CORRIDOR.z1 : CORRIDOR.z0;
    /** A point `out` metres from the wall. */
    const at = (out: number, y: number, dx = 0): Vec3 => [x + dx, y, face - wall * out];
    const top = Math.abs(face - z);
    // the shaft leans out of the wall; a ring and a stirrup hold it
    const lean = (y: number) => top - (TORCH_Y - y) * 0.3;
    shafts.push(tubeBetween(at(lean(1.6), 1.6), at(lean(2.24), 2.24), 0.021, 8));
    heads.push(tubeBetween(at(lean(2.2), 2.2), at(top, TORCH_Y), 0.047, 10));
    metal.push(boxGeometry(cbox(x, 1.9, face - wall * 0.009, 0.1, 0.5, 0.018)));
    for (const y of [1.76, 2.08]) metal.push(tubeBetween(at(0.0, y), at(lean(y) + 0.026, y), 0.011, 6));
    metal.push(tubeBetween(at(lean(2.07), 2.07), at(lean(2.12), 2.12), 0.036, 12), tubeBetween(at(lean(1.74), 1.74), at(lean(1.79), 1.79), 0.032, 12));
    // the basket around the head
    metal.push(cylinderAt(x, 2.185, z + wall * (top - lean(2.2)), 0.062, 0.05, 0.022, 14));
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const [dx, dz] = [Math.cos(a), Math.sin(a)];
      metal.push(tubeBetween([x + dx * 0.054, 2.19, z + wall * (top - lean(2.2)) + dz * 0.054], [x + dx * 0.082, TORCH_Y + 0.02, z + dz * 0.082], 0.006, 5));
    }
  }
  kit.mesh(merge(metal), iron);
  kit.mesh(merge(shafts), wood);
  kit.mesh(merge(heads), cloth);

  // flames and halos: two quads per torch, one draw call
  const g = kit.own(new THREE.InstancedBufferGeometry());
  const quad = [0, 0, 1, 0, 1, 1, 0, 1];
  g.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(24), 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([...quad, ...quad], 2));
  g.setAttribute("aHalo", new THREE.Float32BufferAttribute([1, 1, 1, 1, 0, 0, 0, 0], 1));
  g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  g.setAttribute("aAt", new THREE.InstancedBufferAttribute(new Float32Array(TORCHES.flatMap((t) => [t.x, TORCH_Y - 0.05, t.z])), 3));
  g.setAttribute("aSeed", new THREE.InstancedBufferAttribute(Float32Array.from(TORCHES, (_, i) => (i * 0.618) % 1), 1));
  const burn = new THREE.InstancedBufferAttribute(new Float32Array(TORCHES.length), 1);
  burn.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute("aBurn", burn);
  g.instanceCount = TORCHES.length;
  const fire = kit.own(
    new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: { uTime: { value: 0 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const flames = new THREE.Mesh(g, fire);
  flames.frustumCulled = false;
  flames.renderOrder = 3;
  kit.add(flames);

  return () => {
    fire.uniforms.uTime.value = world.clock;
    for (let i = 0; i < FLAMES.length; i++) burn.array[i] = FLAMES[i] * flicker(i);
    burn.needsUpdate = true;
  };
}
