/**
 * Architectural materials: three's physical materials, extended with
 *
 * 1. An "architectural light" array — up to 40 spot / point lights in world space, evaluated with
 *    three's own physical BRDF (so concrete, screed, wood and fabric respond correctly, highlights
 *    included), range-culled per fragment and zone-masked so light never leaks through a wall.
 *    Far cheaper than 40 native lights, which every fragment would pay for in full.
 * 2. Analytic corner ambient occlusion from the interior volumes (room, corridor, courtyards, hall):
 *    soft darkening where floors meet walls and walls meet ceilings — the contact shadows that make
 *    a real-time interior read as a photograph.
 * 3. World-space macro variation of colour and roughness, so a tiling texture never repeats visibly.
 *
 * All patched materials share one GLSL program (customProgramCacheKey).
 */
import * as THREE from "three";
import { CORRIDOR, OPENING } from "@/lib/cinematic/layout";

export const MAX_LIGHTS = 40;
export const MAX_AO = 8;
/**
 * Zone flag of a light that enters the corridor through a window: it is masked by the window's shape.
 * (A flag in the light's data, not a slot number: branching on the loop index makes the Direct3D
 * compiler unroll the whole loop.)
 */
export const THROUGH_WINDOW = 256;
const glf = (n: number) => n.toFixed(4);

const v4 = (x = 0, y = 0, z = 0, w = 0) => new THREE.Vector4(x, y, z, w);

/** Uniforms shared by every architectural material. Mutated in place by the light registry. */
export const archUniforms = {
  uALPos: { value: Array.from({ length: MAX_LIGHTS }, () => v4(0, -999, 0, 0)) },
  uALDir: { value: Array.from({ length: MAX_LIGHTS }, () => v4(0, -1, 0, -2)) },
  uALCol: { value: Array.from({ length: MAX_LIGHTS }, () => v4(0, 0, 0, 1)) },
  uALZone: { value: new Int32Array(MAX_LIGHTS) },
  uAOMin: { value: Array.from({ length: MAX_AO }, () => new THREE.Vector3(1e5, 1e5, 1e5)) },
  uAOMax: { value: Array.from({ length: MAX_AO }, () => new THREE.Vector3(-1e5, -1e5, -1e5)) },
  uAOCount: { value: 0 },
  uTime: { value: 0 },
  /** World-space point the pointer torch is aimed at, and its strength (figure detail reveal). */
  uTorch: { value: v4(0, -99, 0, 0) },
};

export interface ArchOptions {
  /** Light zones this surface receives (bit mask, see ZONE in lib/cinematic/layout). */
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
  /** The figure: comes apart into its pieces (see `fracture`). `baked` = vertex colours as bake-figure writes them. */
  figure?: { baked: boolean };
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
varying vec3 vArchPos;
varying vec3 vArchN;
uniform vec4 uALPos[ AL_MAX ];
uniform vec4 uALDir[ AL_MAX ];
uniform vec4 uALCol[ AL_MAX ];
uniform int uALZone[ AL_MAX ];
uniform vec3 uAOMin[ AO_MAX ];
uniform vec3 uAOMax[ AO_MAX ];
uniform int uAOCount;
uniform int uArchZone;
uniform float uMacro;
uniform float uMacroRough;
uniform float uAORadius;
uniform float uAOStrength;
uniform float uTime;
uniform vec4 uTorch;

float archHash( vec3 p ) {
  p = fract( p * 0.3183099 + 0.1 );
  p *= 17.0;
  return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) );
}
float archNoise( vec3 x ) {
  vec3 i = floor( x );
  vec3 f = fract( x );
  f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( mix( archHash( i + vec3( 0, 0, 0 ) ), archHash( i + vec3( 1, 0, 0 ) ), f.x ),
                   mix( archHash( i + vec3( 0, 1, 0 ) ), archHash( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
              mix( mix( archHash( i + vec3( 0, 0, 1 ) ), archHash( i + vec3( 1, 0, 1 ) ), f.x ),
                   mix( archHash( i + vec3( 0, 1, 1 ) ), archHash( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z );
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
    bump *= smoothstep( 0.7, 0.85, vColor.a ) * ( 1.0 - vGlassy ); // cloth only: skin, hair and glass stay smooth
  #endif
  vec3 upV = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz );
  vec3 tanV = normalize( cross( upV, normal ) + vec3( 1e-4 ) );
  vec3 bitV = cross( normal, tanV );
  normal = normalize( normal + tanV * bump.x + bitV * bump.y );
}
#endif
`;

const FRAG_LIGHTS = /* glsl */ `
{
  for ( int i = 0; i < AL_MAX; i ++ ) {
    vec4 lc = uALCol[ i ];
    if ( lc.r + lc.g + lc.b <= 0.0 ) continue;
    if ( ( uALZone[ i ] & uArchZone ) == 0 ) continue;
    vec4 lp = uALPos[ i ];
    vec3 toL = lp.xyz - vArchPos;
    float d2 = dot( toL, toL );
    if ( d2 > lp.w * lp.w ) continue;
    float d = sqrt( d2 );
    vec3 lw = toL / max( d, 1e-4 );
    vec4 ld = uALDir[ i ];
    float cone = 1.0;
    if ( ld.w > -1.5 ) cone = smoothstep( ld.w, lc.w, dot( - lw, ld.xyz ) );
    if ( cone <= 0.0 ) continue;
    if ( ( uALZone[ i ] & ${THROUGH_WINDOW} ) != 0 ) {
      // follow the ray back to the wall and keep only what comes through the panes
      vec3 q = mix( vArchPos, lp.xyz, ( ${glf(CORRIDOR.z0 - 0.2)} - vArchPos.z ) / ( lp.z - vArchPos.z ) );
      vec2 pane = vec2( abs( q.x - lp.x ), q.y );
      float soft = 0.05 + 0.02 * d;
      cone *= ( 1.0 - smoothstep( ${glf(OPENING.w / 2)} - soft, ${glf(OPENING.w / 2)} + soft, pane.x ) )
            * smoothstep( ${glf(OPENING.y0)} - soft, ${glf(OPENING.y0)} + soft, pane.y )
            * ( 1.0 - smoothstep( ${glf(OPENING.h)} - soft, ${glf(OPENING.h)} + soft, pane.y ) );
      if ( cone <= 0.0 ) continue;
    }
    float win = saturate( 1.0 - pow2( pow2( d / lp.w ) ) );
    float att = win * win / max( d2, 0.09 );
    IncidentLight archLight;
    archLight.direction = normalize( ( viewMatrix * vec4( lw, 0.0 ) ).xyz );
    archLight.color = lc.rgb * att * cone;
    archLight.visible = true;
    RE_Direct( archLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
  }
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

/* ------------------------------------------------------------------ the figure that turns to glass */

/** Rotation of a vector about an axis, shared by everything that breaks into shards. */
export const ROTATE_GLSL = /* glsl */ `
vec3 rotateAxis( vec3 v, vec3 axis, float a ) {
  float s = sin( a ), c = cos( a );
  return v * c + cross( axis, v ) * s + axis * dot( axis, v ) * ( 1.0 - c );
}
`;
/** Uniforms of the fracture, shared by the material and its shadow. */
export const fractureUniforms = { uShatter: { value: 0 }, uBackLight: { value: 0 } };

const FRACTURE_HEAD = /* glsl */ `
attribute vec3 aCell;
attribute vec3 aCellN;
attribute vec4 aCellR;
uniform float uShatter;
varying float vGlassy;
varying float vOpen;
varying float vEdge;
${ROTATE_GLSL}
// it starts at the heart and travels outwards; every piece turns to glass, then lets go
float shardDelay() { return distance( aCell, vec3( 0.05, 1.32, 0.08 ) ) * 0.27 + aCellR.x * 0.09; }
float shardGlass() { float d = shardDelay(); return smoothstep( d, d + 0.12, uShatter ); }
float shardOpen() { float d = shardDelay(); return smoothstep( d + 0.1, d + 0.55, uShatter ); }
vec3 shardAxis() { return normalize( aCellR.xyz - 0.5 + vec3( 1e-3 ) ); }
`;
const FRACTURE_NORMAL = /* glsl */ `
#include <skinnormal_vertex>
objectNormal = normalize( mix( objectNormal, aCellN, shardGlass() * 0.82 ) );
objectNormal = rotateAxis( objectNormal, shardAxis(), shardOpen() * ( 0.7 + 1.9 * aCellR.y ) );
`;
const FRACTURE_POSITION = /* glsl */ `
#include <skinning_vertex>
{
  float glassy = shardGlass();
  float open = shardOpen();
  vec3 local = transformed - aCell;
  // each piece flattens into a facet, shrinks a little along its cuts, turns and thins out
  local -= aCellN * dot( local, aCellN ) * glassy * 0.6;
  local *= ( 1.0 - 0.05 * glassy ) * ( 1.0 - smoothstep( 0.62, 1.0, open ) );
  local = rotateAxis( local, shardAxis(), open * ( 0.7 + 1.9 * aCellR.y ) );
  vec3 away = normalize( vec3( aCell.x * 1.5, ( aCell.y - 1.0 ) * 0.45, aCell.z ) + aCellN * 0.05 + vec3( 1e-3 ) );
  vec3 drift = away * ( 0.22 + 0.6 * aCellR.z ) + vec3( ( aCellR.y - 0.5 ) * 0.3, 0.16 + 0.42 * aCellR.x, -0.3 - 0.5 * aCellR.y );
  transformed = aCell + local + drift * open * ( 0.3 + 0.7 * open );
  vGlassy = glassy;
  vOpen = open;
  vEdge = aCellR.w;
}
`;
const FRACTURE_FRAG_HEAD = /* glsl */ `
uniform float uBackLight;
varying float vGlassy;
varying float vOpen;
varying float vEdge;
`;
const BAKED_COLOR = /* glsl */ `
diffuseColor.rgb *= vColor.rgb * vColor.rgb;
diffuseColor.a = 1.0;
`;
// glass: the colour drains to a deep tint, the surface turns smooth, the cuts and grazing angles catch light
const FRACTURE_TINT = /* glsl */ `
diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * 0.3 + vec3( 0.012, 0.014, 0.018 ), vGlassy );
`;
const FRACTURE_ROUGH = /* glsl */ `
roughnessFactor = mix( roughnessFactor, 0.07, vGlassy );
`;
const FRACTURE_GLOW = /* glsl */ `
#include <emissivemap_fragment>
{
  vec3 sv = normalize( vViewPosition );
  float graze = pow( 1.0 - saturate( abs( dot( normalize( vNormal ), sv ) ) ), 2.5 );
  float line = 1.0 - smoothstep( 0.0, 0.07 + fwidth( vEdge ) * 1.5, vEdge );
  float on = vGlassy * ( 1.0 - 0.3 * vOpen );
  totalEmissiveRadiance += vec3( 1.0, 0.76, 0.5 ) * ( line * 0.85 + graze * 0.55 + 0.05 ) * on * ( 0.25 + uBackLight );
}
`;

/** Adds the fracture to a shader's vertex stage: used by the figure's material and by its shadow. */
function fractureVertex(shader: { vertexShader: string; uniforms: Record<string, THREE.IUniform> }) {
  Object.assign(shader.uniforms, fractureUniforms);
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", `#include <common>\n${FRACTURE_HEAD}`)
    .replace("#include <skinnormal_vertex>", FRACTURE_NORMAL)
    .replace("#include <skinning_vertex>", FRACTURE_POSITION);
}

/** The shadow of the figure while it comes apart. */
export function fractureDepth() {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = (shader) => {
    fractureVertex(shader);
    // the depth pass only skins normals for displacement maps
    shader.vertexShader = shader.vertexShader.replace(FRACTURE_NORMAL, "#include <skinnormal_vertex>");
  };
  m.customProgramCacheKey = () => "arch-figure-depth-1";
  return m;
}

/** Patches a standard / physical material in place. */
export function makeArch<T extends THREE.MeshStandardMaterial>(material: T, opts: ArchOptions): T {
  const local = {
    uArchZone: { value: opts.zone },
    uMacro: { value: opts.macro ?? 0.18 },
    uMacroRough: { value: opts.macroRough ?? 0.12 },
    uAORadius: { value: opts.aoRadius ?? 0.7 },
    uAOStrength: { value: opts.aoStrength ?? 0.5 },
  };
  if (opts.fabric) material.defines = { ...(material.defines ?? {}), ARCH_FABRIC: 1 };
  if (opts.figure?.baked) material.defines = { ...(material.defines ?? {}), ARCH_BAKED: 1 };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, archUniforms, local);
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
    if (opts.figure) {
      const baked = opts.figure.baked;
      fractureVertex(shader);
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>\n${FRACTURE_FRAG_HEAD}`)
        .replace("#include <color_fragment>", (baked ? BAKED_COLOR : "#include <color_fragment>") + FRACTURE_TINT)
        .replace("#include <metalnessmap_fragment>", (baked ? "roughnessFactor = vColor.a;" : "") + FRACTURE_ROUGH + "#include <metalnessmap_fragment>")
        .replace("#include <emissivemap_fragment>", FRACTURE_GLOW);
    }
  };
  const key = `arch-${opts.fabric ? "fabric-" : ""}${opts.figure ? `figure-${opts.figure.baked}-` : ""}1`;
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

const tmpColor = new THREE.Color();

/** Writes one light into slot `i`. `level` scales the intensity (animated lights). */
export function setLight(i: number, l: ArchLight, level = 1) {
  const u = archUniforms;
  u.uALPos.value[i].set(l.pos[0], l.pos[1], l.pos[2], l.range);
  if (l.dir) {
    const len = Math.hypot(...l.dir) || 1;
    u.uALDir.value[i].set(l.dir[0] / len, l.dir[1] / len, l.dir[2] / len, Math.cos(THREE.MathUtils.degToRad(l.outer ?? 40)));
  } else u.uALDir.value[i].set(0, -1, 0, -2);
  if (typeof l.color === "string") tmpColor.set(l.color);
  else tmpColor.setRGB(l.color[0], l.color[1], l.color[2]);
  const k = l.intensity * level;
  u.uALCol.value[i].set(tmpColor.r * k, tmpColor.g * k, tmpColor.b * k, Math.cos(THREE.MathUtils.degToRad(l.inner ?? (l.outer ?? 40) * 0.6)));
  u.uALZone.value[i] = l.zone;
}

/** Scales an already written light (cheap, for animated levels). */
export function setLightLevel(i: number, l: ArchLight, level: number) {
  if (typeof l.color === "string") tmpColor.set(l.color);
  else tmpColor.setRGB(l.color[0], l.color[1], l.color[2]);
  const k = l.intensity * level;
  const c = archUniforms.uALCol.value[i];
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
