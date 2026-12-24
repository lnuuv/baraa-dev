/**
 * Architectural materials: three's physical materials, extended with
 *
 * 1. "Architectural lights" — spot and point lights in world space, evaluated with three's own
 *    physical BRDF (so concrete, screed, wood and fabric respond correctly, highlights included) and
 *    range-culled per fragment. Every surface belongs to a zone and is handed the lights of that zone
 *    only: light never leaks through a wall, and a fragment never asks about a lamp in another room.
 *    The corridor's torches stand in a row, so a fragment looks at the two places next to it.
 *    The glowing lines that call before a window light the corridor as lines, not as a lamp.
 * 2. Analytic corner ambient occlusion from the interior volumes (room, corridor, courtyards, hall):
 *    soft darkening where floors meet walls and walls meet ceilings — the contact shadows that make
 *    a real-time interior read as a photograph.
 * 3. World-space macro variation of colour and roughness, so a tiling texture never repeats visibly.
 *
 * All patched materials share one GLSL program (customProgramCacheKey); the figure, which runs away
 * like sand, and the wall, which cracks and falls, are the two exceptions.
 */
import * as THREE from "three";
import { ARCHES, CORRIDOR, FIGURE, OPENING, ZONE } from "@/lib/cinematic/layout";
import { rng } from "../geometry";

/** How many lights there are in all, and how many one surface can be lit by at a time (torches aside). */
export const LIGHT_SLOTS = 20;
const MAX_LIGHTS = 8;
export const TORCH_PAIRS = 5;
export const MAX_AO = 8;
const glf = (n: number) => n.toFixed(4);

const v4 = (x = 0, y = 0, z = 0, w = 0) => new THREE.Vector4(x, y, z, w);

/** The lights as the shader reads them, one list for every combination of zones in use. Written by packLights(). */
const lists = new Map<number, ReturnType<typeof lightList>>();
const lightList = () => ({
  uALPos: { value: Array.from({ length: MAX_LIGHTS }, () => v4(0, -999, 0, 0)) },
  uALDir: { value: Array.from({ length: MAX_LIGHTS }, () => v4(0, -1, 0, -2)) },
  uALCol: { value: Array.from({ length: MAX_LIGHTS }, () => v4(0, 0, 0, 1)) },
});
function listFor(zone: number) {
  const list = lists.get(zone) ?? lightList();
  lists.set(zone, list);
  return list;
}

/** Random values on a small lattice that repeats: smooth noise is one lookup in it instead of eight hashes. */
const LATTICE = 32;
function lattice() {
  const random = rng(7);
  const t = new THREE.Data3DTexture(Uint8Array.from({ length: LATTICE ** 3 }, () => random() * 256), LATTICE, LATTICE, LATTICE);
  t.format = THREE.RedFormat;
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}

/** Uniforms shared by every architectural material. */
export const archUniforms = {
  uLattice: { value: lattice() },
  /** Per place: x, and how bright the torch on the left and the one on the right wall burn (0 … 1; 0: there is none). */
  uTorches: { value: Array.from({ length: TORCH_PAIRS }, () => v4()) },
  /** Height of the flames, their distance from the middle of the corridor, their range. */
  uTorchAt: { value: new THREE.Vector3(0, 0, 1) },
  uFire: { value: new THREE.Vector3() },
  /** The lines that call before a window: x and brightness of three arches, then of the window's frame. */
  uCue: { value: Array.from({ length: 4 }, () => v4()) },
  uCueColor: { value: new THREE.Vector3() },
  uCueOn: { value: false },
  uAOMin: { value: Array.from({ length: MAX_AO }, () => new THREE.Vector3(1e5, 1e5, 1e5)) },
  uAOMax: { value: Array.from({ length: MAX_AO }, () => new THREE.Vector3(-1e5, -1e5, -1e5)) },
  uAOCount: { value: 0 },
  uTime: { value: 0 },
  /** World-space point the pointer torch is aimed at, and its strength (figure detail reveal). */
  uTorch: { value: v4(0, -99, 0, 0) },
};

export interface ArchOptions {
  /** Light zones this surface receives (bit mask, see ZONE in lib/cinematic/layout.ts). */
  zone: number;
  /** Strength of the world-space colour variation (0 = none). */
  macro?: number;
  /** Strength of the world-space roughness variation. */
  macroRough?: number;
  /** Corner occlusion: radius in metres and the darkest value. */
  aoRadius?: number;
  aoStrength?: number;
  /** Fabric: adds a woven micro-normal that the torch reveals (the developer's clothes). */
  fabric?: boolean;
  /** The figure: runs away like sand (see `SAND`). `baked` = vertex colours as the figure's build writes them. */
  figure?: { baked: boolean };
  /** The wall at the end of the corridor: cracks and falls (see `WALL`). */
  wall?: Record<string, THREE.IUniform>;
}

const VERT_HEAD = /* glsl */ `
varying vec3 vArchPos;
varying vec3 vArchN;
`;

const VERT_BODY = /* glsl */ `
{
  vec4 archWP = vec4( transformed, 1.0 );
  vec3 archN = objectNormal;
  #ifdef USE_INSTANCING
    archWP = instanceMatrix * archWP;
    archN = mat3( instanceMatrix ) * archN;
  #endif
  archWP = modelMatrix * archWP;
  vArchPos = archWP.xyz;
  vArchN = normalize( mat3( modelMatrix ) * archN );
}
`;

const FRAG_HEAD = /* glsl */ `
#define AL_MAX ${MAX_LIGHTS}
#define AO_MAX ${MAX_AO}
#define TORCH_PAIRS ${TORCH_PAIRS}
varying vec3 vArchPos;
varying vec3 vArchN;
uniform vec4 uALPos[ AL_MAX ];
uniform vec4 uALDir[ AL_MAX ];
uniform vec4 uALCol[ AL_MAX ];
uniform vec4 uTorches[ TORCH_PAIRS ];
uniform vec3 uTorchAt;
uniform vec3 uFire;
uniform bool uTorchlit;
uniform vec4 uCue[ 4 ];
uniform vec3 uCueColor;
uniform bool uCueOn;
uniform highp sampler3D uLattice;
uniform vec3 uAOMin[ AO_MAX ];
uniform vec3 uAOMax[ AO_MAX ];
uniform int uAOCount;
uniform float uMacro;
uniform float uMacroRough;
uniform float uAORadius;
uniform float uAOStrength;
uniform float uTime;
uniform vec4 uTorch;

float archNoise( vec3 x ) {
  vec3 i = floor( x );
  vec3 f = fract( x );
  f = f * f * ( 3.0 - 2.0 * f );
  return textureLod( uLattice, ( i + f + 0.5 ) / ${glf(LATTICE)}, 0.0 ).r;
}
float archMacro( vec3 p ) {
  return archNoise( p * 0.21 ) * 0.6 + archNoise( p * 0.77 + 7.1 ) * 0.4;
}
float archAOTerm( float d ) {
  return mix( uAOStrength, 1.0, smoothstep( 0.0, uAORadius, max( d, 0.0 ) ) );
}
float archAO( vec3 p, vec3 n ) {
  float ao = 1.0;
  for ( int b = 0; b < AO_MAX; b ++ ) {
    if ( b >= uAOCount ) break;
    vec3 mn = uAOMin[ b ];
    vec3 mx = uAOMax[ b ];
    if ( any( lessThan( p, mn - 0.08 ) ) || any( greaterThan( p, mx + 0.08 ) ) ) continue;
    vec3 a = p - mn;
    vec3 c = mx - p;
    if ( abs( n.x ) < 0.7 ) ao *= archAOTerm( a.x ) * archAOTerm( c.x );
    if ( abs( n.y ) < 0.7 ) ao *= archAOTerm( a.y ) * archAOTerm( c.y );
    if ( abs( n.z ) < 0.7 ) ao *= archAOTerm( a.z ) * archAOTerm( c.z );
  }
  return ao;
}
// light of a thin glowing line on a surface facing n; a and b are its ends seen from there (after Karis 2013)
float archLine( vec3 a, vec3 b, vec3 n ) {
  float la = inversesqrt( dot( a, a ) + 0.02 );
  float lb = inversesqrt( dot( b, b ) + 0.02 );
  float k = la * lb;
  return k / ( 0.5 + 0.5 * dot( a, b ) * k + 0.04 * k ) * max( 0.5 * ( dot( n, a ) * la + dot( n, b ) * lb ), 0.0 );
}
#ifdef ARCH_SELF
// these lights cast no shadow, but one that stands behind him must not reach through his head onto his nose
float archSelf( vec3 toLight ) {
  return 1.0 - smoothstep( 0.0, 0.3, toLight.x ) * ( 1.0 - smoothstep( ${glf(FIGURE.x - 0.09)}, ${glf(FIGURE.x - 0.01)}, vArchPos.x ) );
}
#endif
`;

// colour variation after the albedo map is applied
const FRAG_MAP = /* glsl */ `
#include <map_fragment>
float archM = archMacro( vArchPos );
diffuseColor.rgb *= 1.0 + ( archM - 0.5 ) * uMacro;
`;

const FRAG_ROUGH = /* glsl */ `
#include <roughnessmap_fragment>
roughnessFactor = clamp( roughnessFactor + ( archM - 0.5 ) * uMacroRough, 0.04, 1.0 );
`;

// woven micro-normal for fabric; strongest where the torch falls, so details appear under the light
const FRAG_FABRIC = /* glsl */ `
#include <normal_fragment_maps>
#ifdef ARCH_FABRIC
{
  float reveal = uTorch.w * ( 1.0 - smoothstep( 0.12, 0.55, distance( vArchPos, uTorch.xyz ) ) );
  vec3 q = vArchPos * 210.0;
  float wx = sin( q.x + q.z ) * sin( q.y * 1.07 );
  float wy = sin( q.y + 1.3 ) * sin( ( q.x - q.z ) * 0.93 );
  float folds = archNoise( vArchPos * vec3( 9.0, 3.5, 9.0 ) ) - 0.5;
  vec2 bump = vec2( wx * 0.05 + folds * 0.35, wy * 0.05 + folds * 0.2 ) * mix( 0.35, 1.0, reveal );
  #ifdef ARCH_BAKED
    bump *= smoothstep( 0.7, 0.85, vColor.a ); // cloth only: skin and hair stay smooth
  #endif
  vec3 upV = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz );
  vec3 tanV = normalize( cross( upV, normal ) + vec3( 1e-4 ) );
  vec3 bitV = cross( normal, tanV );
  normal = normalize( normal + tanV * bump.x + bitV * bump.y );
}
#endif
`;

const FRAG_LIGHTS = /* glsl */ `
#ifdef ARCH_SELF
  radiance *= archSelf( inverseTransformDirection( reflect( - geometryViewDir, geometryNormal ), viewMatrix ) );
#endif
vec3 surfN = inverseTransformDirection( geometryNormal, viewMatrix );
{
  for ( int i = 0; i < AL_MAX; i ++ ) {
    vec4 lc = uALCol[ i ];
    if ( lc.r + lc.g + lc.b <= 0.0 ) continue; // (a break here makes Direct3D take a minute to compile)
    vec4 lp = uALPos[ i ];
    vec3 toL = lp.xyz - vArchPos;
    float d2 = dot( toL, toL );
    if ( d2 > lp.w * lp.w ) continue;
    float d = sqrt( d2 );
    vec3 lw = toL / max( d, 1e-4 );
    if ( dot( lw, surfN ) <= 0.0 ) continue; // it shines on the other side
    vec4 ld = uALDir[ i ];
    float cone = 1.0;
    if ( ld.w > -1.5 ) cone = smoothstep( ld.w, lc.w, dot( - lw, ld.xyz ) );
    if ( cone <= 0.0 ) continue;
    float win = saturate( 1.0 - pow2( pow2( d / lp.w ) ) );
    float att = win * win / max( d2, 0.09 );
#ifdef ARCH_SELF
    att *= archSelf( lw );
#endif
    IncidentLight archLight;
    archLight.direction = normalize( ( viewMatrix * vec4( lw, 0.0 ) ).xyz );
    archLight.color = lc.rgb * ( att * cone );
    archLight.visible = true;
    RE_Direct( archLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
  }
}
if ( uTorchlit ) {
  int first = 0; // the first place this point is in reach of; there are never more than two
  for ( int i = 0; i < TORCH_PAIRS; i ++ ) first += int( step( uTorches[ i ].x + uTorchAt.z, vArchPos.x ) );
  for ( int k = 0; k < 4; k ++ ) {
    int pair = first + k / 2;
    if ( pair >= TORCH_PAIRS ) continue;
    vec4 torch = uTorches[ pair ];
    bool left = k % 2 == 0;
    float burn = left ? torch.y : torch.z;
    if ( burn <= 0.0 ) continue;
    vec3 toL = vec3( torch.x, uTorchAt.x, left ? - uTorchAt.y : uTorchAt.y ) - vArchPos;
    float d2 = dot( toL, toL );
    if ( d2 > uTorchAt.z * uTorchAt.z ) continue;
    float d = sqrt( d2 );
    vec3 lw = toL / max( d, 1e-4 );
    if ( dot( lw, surfN ) <= 0.0 ) continue;
    float win = saturate( 1.0 - pow2( pow2( d / uTorchAt.z ) ) );
    float att = burn * win * win / ( d2 + 0.16 ); // (a flame is not a point: no white spot behind it)
#ifdef ARCH_SELF
    att *= 0.4 * archSelf( lw ); // (in bare firelight his skin would turn red)
#endif
    IncidentLight archLight;
    archLight.direction = normalize( ( viewMatrix * vec4( lw, 0.0 ) ).xyz );
    archLight.color = uFire * att;
    archLight.visible = true;
    RE_Direct( archLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
  }
}
if ( uTorchlit && uCueOn ) {
  float lines = 0.0;
  for ( int i = 0; i < 3; i ++ ) {
    float dx = uCue[ i ].x - vArchPos.x;
    float near = saturate( 1.0 - dx * dx / 90.0 );
    vec3 a = vec3( dx, - vArchPos.y, ${glf(-ARCHES.half + 0.05)} - vArchPos.z );
    vec3 b = vec3( dx, ${glf(ARCHES.h - 0.4)} - vArchPos.y, a.z );
    vec3 c = vec3( dx, ${glf(ARCHES.h - 0.05)} - vArchPos.y, ${glf(-ARCHES.half + 0.6)} - vArchPos.z );
    vec3 d = vec3( dx, c.y, ${glf(ARCHES.half - 0.6)} - vArchPos.z );
    vec3 e = vec3( dx, b.y, ${glf(ARCHES.half - 0.05)} - vArchPos.z );
    vec3 g = vec3( dx, a.y, e.z );
    lines += uCue[ i ].y * near * near * ( archLine( a, b, surfN ) + archLine( c, d, surfN ) + archLine( e, g, surfN ) );
  }
  {
    float dx = uCue[ 3 ].x - vArchPos.x;
    float near = saturate( 1.0 - dx * dx / 120.0 );
    vec3 a = vec3( dx - ${glf(OPENING.w / 2 + 0.06)}, ${glf(OPENING.y0)} - vArchPos.y, ${glf(CORRIDOR.z0 + 0.06)} - vArchPos.z );
    vec3 b = vec3( a.x, ${glf(OPENING.h + 0.06)} - vArchPos.y, a.z );
    vec3 c = vec3( dx + ${glf(OPENING.w / 2 + 0.06)}, b.y, a.z );
    vec3 d = vec3( c.x, a.y, a.z );
    lines += uCue[ 3 ].y * near * near * ( archLine( a, b, surfN ) + archLine( b, c, surfN ) + archLine( c, d, surfN ) );
  }
  reflectedLight.directDiffuse += lines * uCueColor * BRDF_Lambert( material.diffuseColor );
}
#include <lights_fragment_end>
`;

const FRAG_AO = /* glsl */ `
#include <aomap_fragment>
{
  float archOcc = archAO( vArchPos, normalize( vArchN ) );
  reflectedLight.indirectDiffuse *= archOcc;
  reflectedLight.indirectSpecular *= mix( 1.0, archOcc, 0.7 );
  reflectedLight.directDiffuse *= mix( 1.0, archOcc, 0.45 );
}
`;

/* ------------------------------------------------------------------ the figure that runs away like sand */

/**
 * The front climbs from the floor to above his head as `uSand` goes 0 → 1. What it has passed is gone;
 * just above it the surface has already turned to dry sand. The front is not a line: it follows
 * `sandLump`, so it eats its way up unevenly, and its very edge is grain by grain. The falling grains
 * (scenes/SandFall.tsx) use the same function, so each leaves exactly when its place on him goes.
 */
export const SAND = { low: -0.22, high: 2.12, uneven: 0.3 } as const;
export const sandUniforms = { uSand: { value: 0 } };
export const SAND_GLSL = /* glsl */ `
float sandHash( vec3 p ) {
  p = fract( p * vec3( 0.1031, 0.1030, 0.0973 ) );
  p += dot( p, p.yzx + 33.33 );
  return fract( ( p.x + p.y ) * p.z );
}
float sandNoise( vec3 x ) {
  vec3 i = floor( x );
  vec3 f = fract( x );
  f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( mix( sandHash( i ), sandHash( i + vec3( 1, 0, 0 ) ), f.x ), mix( sandHash( i + vec3( 0, 1, 0 ) ), sandHash( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
              mix( mix( sandHash( i + vec3( 0, 0, 1 ) ), sandHash( i + vec3( 1, 0, 1 ) ), f.x ), mix( sandHash( i + vec3( 0, 1, 1 ) ), sandHash( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z );
}
// how far above the front a point of him is, in metres (his own coordinates: feet at 0)
float sandLump( vec3 p ) { return sandNoise( p * vec3( 7.0, 5.0, 7.0 ) + 11.0 ) * 0.62 + sandNoise( p * 23.0 + 5.0 ) * 0.38 - 0.5; }
float sandFront( float t ) { return mix( ${glf(SAND.low)}, ${glf(SAND.high)}, t ); }
float sandAbove( vec3 p, float t ) { return p.y - sandFront( t ) + sandLump( p ) * ${glf(SAND.uneven)}; }
`;

const SAND_VERT_HEAD = /* glsl */ `
varying vec3 vBody;
`;
const SAND_VERT = /* glsl */ `
#include <begin_vertex>
vBody = position;
`;
const SAND_FRAG_HEAD = /* glsl */ `
varying vec3 vBody;
uniform float uSand;
${SAND_GLSL}
`;
/** `sandy` 0 … 1: how much of the surface has turned; past the front there is nothing. */
const SAND_CUT = /* glsl */ `
float sandy = 0.0;
float grainy = 0.5;
if ( uSand > 0.0 ) {
  float above = sandAbove( vBody, uSand );
  grainy = sandHash( floor( vBody * 380.0 ) + 7.0 );
  if ( above < ( grainy - 0.35 ) * 0.11 ) discard;
  sandy = 1.0 - smoothstep( 0.02, 0.3, above + ( grainy - 0.5 ) * 0.1 );
}
`;
const BAKED_COLOR = /* glsl */ `
diffuseColor.rgb *= vColor.rgb * vColor.rgb;
diffuseColor.a = 1.0;
`;
/** The left half of the figure's picture is skin, the right half cloth: only cloth has a sheen. */
const BAKED_SKIN = /* glsl */ `
#include <lights_physical_fragment>
#ifdef USE_SHEEN
  material.sheenColor *= step( 0.5, vMapUv.x );
#endif
`;
const SAND_COLOR = /* glsl */ `
${SAND_CUT}
diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.36, 0.25, 0.145 ) * ( 0.55 + 0.75 * grainy ), sandy );
`;
const SAND_ROUGH = /* glsl */ `
roughnessFactor = mix( roughnessFactor, 1.0, sandy );
`;

/** The figure's shadow: it runs away with him. */
export function sandDepth() {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, sandUniforms);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>\n${SAND_VERT_HEAD}`).replace("#include <begin_vertex>", SAND_VERT);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\n${SAND_FRAG_HEAD}`).replace("#include <map_fragment>", `#include <map_fragment>\n${SAND_CUT}`);
  };
  m.customProgramCacheKey = () => "arch-sand-depth-1";
  return m;
}

/* ------------------------------------------------------------------ the wall that cracks and bursts */

/**
 * Every piece carries its number and its centre. The plaster's corners also know how far they are from
 * the crack along their edge, when it opens there and how wide it gets. `uWall` 0 to 0.5 opens the cracks
 * one after another; then `uFrame` runs through the flight of the pieces (scenes/wallMotion.ts), a texture
 * with one row pair per piece and one column per frame. Pieces with `aDrop` come off by themselves, before.
 */
export const WALL_MOTION_GLSL = /* glsl */ `
vec3 turnBy( vec3 v, vec4 q ) { return v + 2.0 * cross( q.xyz, cross( q.xyz, v ) + q.w * v ); }
`;
const WALL_VERT_HEAD = /* glsl */ `
attribute float aStone;
attribute vec3 aCentre;
attribute vec3 aJoint;
attribute vec3 aTint;
attribute float aDrop;
uniform float uWall;
uniform float uFrame;
uniform vec2 uHit;
uniform highp sampler2D uMotion;
varying vec3 vJoint;
varying vec3 vTint;
varying vec3 vRest;
varying float vInlay;
${WALL_MOTION_GLSL}
vec3 stoneAt;
vec4 stoneTurn;
void stoneNow() {
  int a = int( floor( uFrame ) );
  int b = min( a + 1, textureSize( uMotion, 0 ).x - 1 );
  int row = int( aStone + 0.5 ) * 2;
  float k = fract( uFrame );
  stoneAt = mix( texelFetch( uMotion, ivec2( a, row ), 0 ).xyz, texelFetch( uMotion, ivec2( b, row ), 0 ).xyz, k );
  stoneTurn = normalize( mix( texelFetch( uMotion, ivec2( a, row + 1 ), 0 ), texelFetch( uMotion, ivec2( b, row + 1 ), 0 ), k ) );
  // each blow from behind drives the middle of the wall out a little more, before it bursts
  vec2 off = aCentre.zy - uHit;
  float blows = 0.35 * smoothstep( 0.03, 0.05, uWall ) + 0.3 * smoothstep( 0.17, 0.19, uWall ) + 0.35 * smoothstep( 0.31, 0.33, uWall );
  float bulge = - 0.03 * blows * exp( - dot( off, off ) * 0.75 ) * ( 1.0 - smoothstep( 0.5, 0.56, uWall ) );
  if ( aDrop > 0.0 ) {
    // plaster that comes off: it slides down the wall, tips over, and lies where the texture says
    float t = max( uWall - aDrop, 0.0 ) * 7.5;
    float y = max( aCentre.y - 4.905 * t * t, stoneAt.y );
    float down = clamp( ( aCentre.y - y ) / max( aCentre.y - stoneAt.y, 0.01 ), 0.0, 1.0 );
    stoneTurn = normalize( mix( vec4( 0.0, 0.0, 0.0, 1.0 ), stoneTurn, smoothstep( 0.15, 1.0, down ) ) );
    stoneAt = vec3( mix( aCentre.x + bulge, stoneAt.x, sqrt( down ) ), y, mix( aCentre.z, stoneAt.z, down ) );
  } else {
    stoneAt.x += bulge;
  }
}
`;
const WALL_NORMAL = /* glsl */ `
#include <beginnormal_vertex>
stoneNow();
// while the wall is whole everything counts as its face, so a pixel that falls between two pieces does not show
objectNormal = uWall > 0.0 ? turnBy( objectNormal, stoneTurn ) : vec3( - 1.0, 0.0, 0.0 );
`;
const WALL_POSITION = /* glsl */ `
#include <begin_vertex>
if ( uWall > 0.0 ) transformed = turnBy( position - aCentre, stoneTurn ) + stoneAt;
// the name's inlay falls out of the stones that will be written on (rows 1 to 7)
vInlay = 1.0 - step( 0.5, aStone ) * step( aStone, 7.5 ) * smoothstep( 0.52, 0.7, uWall );
vJoint = aJoint;
vTint = aTint;
vRest = position;
`;
const WALL_FRAG_HEAD = /* glsl */ `
uniform float uWall;
uniform float uName;
uniform sampler2D uMask;
uniform sampler2D uGlow;
uniform vec2 uWallSize;
varying vec3 vJoint;
varying vec3 vTint;
varying vec3 vRest;
varying float vInlay;
`;
const WALL_COLOR = /* glsl */ `
float chipN = 0.5;
float fineN = 0.5;
if ( uWall > 0.0 || vJoint.x < 0.0 ) { // (nothing of this shows while the wall is whole)
  chipN = archNoise( vRest * 34.0 );
  fineN = archNoise( vRest * 140.0 );
}
float letters = 0.0;
if ( vJoint.x >= 0.0 ) {
  vec2 face = vec2( vRest.z / uWallSize.x + 0.5, vRest.y / uWallSize.y );
  letters = texture2D( uMask, face ).a * vInlay;
  // a crack: a black gap of uneven width, its lip chipped down to the coarse coat under the paint
  // (a negative width: the edge of a piece that flies, where nothing is left to be a gap once it has gone)
  float since = uWall - vJoint.y;
  float wide = abs( vJoint.z ) * ( 0.4 + 0.6 * vInlay );
  float open = smoothstep( 0.0, 0.02, since ) * step( 0.001, wide );
  float gap = open * wide * ( 0.003 + 0.0065 * smoothstep( 0.0, 0.2, since ) ) * ( 0.25 + 1.5 * chipN * chipN );
  gap *= 1.0 - step( vJoint.z, - 0.001 ) * smoothstep( 0.5, 0.52, uWall );
  float w = fwidth( vJoint.x );
  float line = open * step( 0.00001, gap ) * min( 1.0, gap / max( w, 0.0001 ) + 0.25 ) * ( 1.0 - smoothstep( gap, gap + max( w, 0.0008 ), vJoint.x ) );
  float lip = open * ( 1.0 - smoothstep( 0.0, 0.01, vJoint.x - gap - 0.05 * wide * max( chipN - 0.52, 0.0 ) * smoothstep( 0.0, 0.1, since ) ) );
  diffuseColor.rgb = mix( diffuseColor.rgb, vTint * ( 0.7 + 0.6 * fineN ), lip * 0.85 );
  diffuseColor.rgb *= mix( 0.56 + 0.26 * archNoise( vRest * 13.0 ) + 0.2 * chipN + 0.07 * fineN, 1.0, vInlay );
  letters *= 1.0 - lip;
  diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.42, 0.27, 0.12 ), letters );
  diffuseColor.rgb *= 1.0 - 0.97 * line;
  letters *= 1.0 - line;
} else if ( uWall > 0.0 ) {
  // behind the plaster: concrete blocks in their mortar; inside a break everything is coarse
  float seam = 1.0 - smoothstep( 0.006, 0.011, - 1.0 - vJoint.x + ( chipN - 0.5 ) * 0.006 );
  diffuseColor.rgb = mix( vTint * ( 0.6 + 0.6 * chipN ), vec3( 0.4, 0.37, 0.32 ), seam * 0.75 ) * ( 0.75 + 0.5 * fineN );
}
`;
const WALL_ROUGH = /* glsl */ `
roughnessFactor = mix( vJoint.x >= 0.0 ? roughnessFactor : 1.0, 0.36, letters );
`;
const WALL_GLOW = /* glsl */ `
#include <emissivemap_fragment>
if ( vJoint.x >= 0.0 ) {
  float halo = texture2D( uGlow, vec2( vRest.z / uWallSize.x + 0.5, vRest.y / uWallSize.y ) ).a;
  totalEmissiveRadiance += uName * ( vec3( 1.0, 0.72, 0.42 ) * letters * 1.5 + vec3( 1.0, 0.5, 0.2 ) * halo * 0.16 );
}
`;

/** Patches a standard / physical material in place. */
export function makeArch<T extends THREE.MeshStandardMaterial>(material: T, opts: ArchOptions): T {
  const lights = listFor(opts.zone);
  const local = {
    uTorchlit: { value: (opts.zone & (ZONE.corridor | ZONE.figure)) !== 0 },
    uMacro: { value: opts.macro ?? 0.18 },
    uMacroRough: { value: opts.macroRough ?? 0.12 },
    uAORadius: { value: opts.aoRadius ?? 0.7 },
    uAOStrength: { value: opts.aoStrength ?? 0.5 },
  };
  if (opts.fabric) material.defines = { ...(material.defines ?? {}), ARCH_FABRIC: 1 };
  if (opts.figure) material.defines = { ...(material.defines ?? {}), ARCH_SELF: 1 };
  if (opts.figure?.baked) material.defines = { ...(material.defines ?? {}), ARCH_BAKED: 1 };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, archUniforms, lights, local);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${VERT_HEAD}`)
      .replace("#include <project_vertex>", `#include <project_vertex>\n${VERT_BODY}`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${FRAG_HEAD}`)
      .replace("#include <map_fragment>", FRAG_MAP)
      .replace("#include <roughnessmap_fragment>", FRAG_ROUGH)
      .replace("#include <normal_fragment_maps>", FRAG_FABRIC)
      .replace("#include <lights_fragment_end>", FRAG_LIGHTS)
      .replace("#include <aomap_fragment>", FRAG_AO);
    if (opts.figure?.baked) shader.fragmentShader = shader.fragmentShader.replace("#include <lights_physical_fragment>", BAKED_SKIN);
    if (opts.figure) {
      const baked = opts.figure.baked;
      Object.assign(shader.uniforms, sandUniforms);
      shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>\n${SAND_VERT_HEAD}`).replace("#include <begin_vertex>", SAND_VERT);
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>\n${SAND_FRAG_HEAD}`)
        .replace("#include <color_fragment>", (baked ? BAKED_COLOR : "#include <color_fragment>") + SAND_COLOR)
        .replace("#include <metalnessmap_fragment>", (baked ? "roughnessFactor = vColor.a;" : "") + SAND_ROUGH + "#include <metalnessmap_fragment>");
    }
    if (opts.wall) {
      Object.assign(shader.uniforms, opts.wall);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>\n${WALL_VERT_HEAD}`)
        .replace("#include <beginnormal_vertex>", WALL_NORMAL)
        .replace("#include <begin_vertex>", WALL_POSITION);
      shader.fragmentShader = shader.fragmentShader
        // (after the shared head: it uses its noise)
        .replace("void main() {", `${WALL_FRAG_HEAD}\nvoid main() {`)
        .replace("#include <color_fragment>", WALL_COLOR)
        .replace("#include <metalnessmap_fragment>", WALL_ROUGH + "#include <metalnessmap_fragment>")
        .replace("#include <emissivemap_fragment>", WALL_GLOW);
    }
  };
  const key = `arch-${opts.fabric ? "fabric-" : ""}${opts.figure ? `sand-${opts.figure.baked}-` : ""}${opts.wall ? "wall-" : ""}13`;
  material.customProgramCacheKey = () => key;
  material.userData.arch = local;
  return material;
}

export const arch = (params: THREE.MeshStandardMaterialParameters, opts: ArchOptions) =>
  makeArch(new THREE.MeshStandardMaterial(params), opts);

export const archPhysical = (params: THREE.MeshPhysicalMaterialParameters, opts: ArchOptions) =>
  makeArch(new THREE.MeshPhysicalMaterial(params), opts);

/* ------------------------------------------------------------------ light registry */

export interface ArchLight {
  pos: [number, number, number];
  /** Spot direction (normalised on write). Omit for a point light. */
  dir?: [number, number, number];
  /** Linear colour (0..1). */
  color: [number, number, number] | string;
  /** Luminous intensity, roughly candela. */
  intensity: number;
  /** Range in metres (the light fades to zero there). */
  range: number;
  /** Cone half-angles in degrees (spot lights). */
  outer?: number;
  inner?: number;
  zone: number;
}

/** Every light by its slot, lit or not; packLights() copies the useful ones into the lists. */
const slots = Array.from({ length: LIGHT_SLOTS }, () => ({ pos: v4(0, -999, 0, 0), dir: v4(0, -1, 0, -2), col: v4(0, 0, 0, 1), zone: 0 }));
const frustum = new THREE.Frustum();
const viewProjection = new THREE.Matrix4();
const reach = new THREE.Vector3();
const tmpColor = new THREE.Color();

/** Writes one light into slot `i`. `level` scales the intensity (animated lights). */
export function setLight(i: number, l: ArchLight, level = 1) {
  const u = slots[i];
  u.pos.set(l.pos[0], l.pos[1], l.pos[2], l.range);
  if (l.dir) {
    const len = Math.hypot(...l.dir) || 1;
    u.dir.set(l.dir[0] / len, l.dir[1] / len, l.dir[2] / len, Math.cos(THREE.MathUtils.degToRad(l.outer ?? 40)));
  } else u.dir.set(0, -1, 0, -2);
  if (typeof l.color === "string") tmpColor.set(l.color);
  else tmpColor.setRGB(l.color[0], l.color[1], l.color[2]);
  const k = l.intensity * level;
  u.col.set(tmpColor.r * k, tmpColor.g * k, tmpColor.b * k, Math.cos(THREE.MathUtils.degToRad(l.inner ?? (l.outer ?? 40) * 0.6)));
  u.zone = l.zone;
}

/**
 * Hands every zone the lights that can reach something in this camera's picture, and only those: a lamp
 * twenty metres behind the visitor should not cost a pixel anything. Call before every render.
 */
export function packLights(camera: THREE.Camera) {
  frustum.setFromProjectionMatrix(viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const seen = slots.filter((l) => {
    if (l.col.x + l.col.y + l.col.z <= 0) return false;
    reach.set(l.pos.x, l.pos.y, l.pos.z);
    // (not the far plane, index 4: a clipped camera has a skewed one)
    return ![0, 1, 2, 3, 5].some((i) => frustum.planes[i].distanceToPoint(reach) < -l.pos.w);
  });
  for (const [zone, list] of lists) {
    let n = 0;
    for (const l of seen) {
      if (!(l.zone & zone) || n === MAX_LIGHTS) continue;
      list.uALPos.value[n].copy(l.pos);
      list.uALDir.value[n].copy(l.dir);
      list.uALCol.value[n++].copy(l.col);
    }
    for (; n < MAX_LIGHTS; n++) list.uALCol.value[n].set(0, 0, 0, 1);
  }
}

/** Where the torches are: the x of every place (no point in reach of more than two), and what they share. */
export function setTorches(xs: readonly number[], y: number, z: number, range: number, fire: readonly [number, number, number], intensity: number) {
  xs.forEach((x, i) => archUniforms.uTorches.value[i].set(x, 0, 0, 0));
  archUniforms.uTorchAt.value.set(y, z, range);
  archUniforms.uFire.value.set(...fire).multiplyScalar(intensity);
}
/** The calling lines: `xs` of the three arches and the window, and the levels of all four. */
export function setCue(xs: readonly number[], color: readonly [number, number, number], levels: ArrayLike<number>, strength: number) {
  let on = false;
  for (let i = 0; i < 4; i++) {
    const level = levels[i] < 0.004 ? 0 : levels[i];
    on ||= level > 0;
    archUniforms.uCue.value[i].set(xs[i], level * strength, 0, 0);
  }
  archUniforms.uCueColor.value.set(...color);
  archUniforms.uCueOn.value = on;
}
export function setTorchLevel(pair: number, right: boolean, level: number) {
  archUniforms.uTorches.value[pair].setComponent(right ? 2 : 1, level);
}

/** Scales an already written light (cheap, for animated levels). */
export function setLightLevel(i: number, l: ArchLight, level: number) {
  if (typeof l.color === "string") tmpColor.set(l.color);
  else tmpColor.setRGB(l.color[0], l.color[1], l.color[2]);
  const k = l.intensity * level;
  const c = slots[i].col;
  c.set(tmpColor.r * k, tmpColor.g * k, tmpColor.b * k, c.w);
}

export function setOcclusionVolumes(boxes: { min: [number, number, number]; max: [number, number, number] }[]) {
  const u = archUniforms;
  boxes.slice(0, MAX_AO).forEach((b, i) => {
    u.uAOMin.value[i].set(...b.min);
    u.uAOMax.value[i].set(...b.max);
  });
  u.uAOCount.value = Math.min(MAX_AO, boxes.length);
}
