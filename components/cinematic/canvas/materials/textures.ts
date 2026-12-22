/**
 * Procedural surface textures, generated on the GPU once at load (no downloads).
 *
 * Every recipe is tileable and authored in metres, and produces three maps:
 *   albedo (sRGB) · ORM (occlusion, roughness, metalness — three reads R, G, B) · tangent normal.
 * Geometry gets world-scaled UVs (see geometry.ts), so 1 UV unit = one tile of `size` metres.
 *
 * These are honest placeholders for photo-scanned textures: replace them with KTX2 sets later
 * without touching any scene code (see docs/CINEMATIC.md §6).
 */
import * as THREE from "three";

export type RecipeId = "concrete" | "ceiling" | "screed" | "limestone" | "plywood" | "oak" | "paving" | "steel" | "plaster";

/** Real-world size of one tile, in metres [u, v]. */
export const TILE: Record<RecipeId, [number, number]> = {
  concrete: [2.4, 2.4],
  ceiling: [2.4, 2.4],
  screed: [3, 3],
  limestone: [1.2, 0.9],
  plywood: [1.22, 2.44],
  oak: [1.2, 1.2],
  paving: [1.2, 1.2],
  steel: [1, 1],
  plaster: [2, 2],
};

const RECIPE_INDEX: Record<RecipeId, number> = {
  concrete: 0,
  ceiling: 1,
  screed: 2,
  limestone: 3,
  plywood: 4,
  oak: 5,
  paving: 6,
  steel: 7,
  plaster: 8,
};

const NORMAL_STRENGTH: Record<RecipeId, number> = {
  concrete: 2.2,
  ceiling: 1.6,
  screed: 0.9,
  limestone: 2.6,
  plywood: 1.2,
  oak: 1.0,
  paving: 2.0,
  steel: 0.5,
  plaster: 1.2,
};

const vertexShader = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4( position.xy, 0.0, 1.0 );
}
`;

const fragmentShader = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform int uMode;
uniform vec2 uTile;
uniform float uSeed;

float hash( vec2 p ) {
  p = fract( p * vec2( 123.34, 456.21 ) + uSeed );
  p += dot( p, p + 45.32 );
  return fract( p.x * p.y );
}
vec2 hash2( vec2 p ) {
  return vec2( hash( p ), hash( p + 17.17 ) );
}
// value noise with period "per" cells (tileable)
float pnoise( vec2 p, vec2 per ) {
  vec2 i = floor( p );
  vec2 f = fract( p );
  vec2 u = f * f * ( 3.0 - 2.0 * f );
  float a = hash( mod( i, per ) );
  float b = hash( mod( i + vec2( 1.0, 0.0 ), per ) );
  float c = hash( mod( i + vec2( 0.0, 1.0 ), per ) );
  float d = hash( mod( i + vec2( 1.0, 1.0 ), per ) );
  return mix( mix( a, b, u.x ), mix( c, d, u.x ), u.y );
}
float pfbm( vec2 uv, vec2 per, int oct ) {
  float s = 0.0;
  float a = 0.5;
  float n = 0.0;
  vec2 p = uv * per;
  for ( int i = 0; i < 7; i ++ ) {
    if ( i >= oct ) break;
    s += a * pnoise( p, per );
    n += a;
    p *= 2.0;
    per *= 2.0;
    a *= 0.5;
  }
  return s / n;
}
// distance to the nearest feature point, tileable (pores, specks)
float pworley( vec2 uv, vec2 per ) {
  vec2 p = uv * per;
  vec2 i = floor( p );
  vec2 f = fract( p );
  float d = 1.0;
  for ( int y = -1; y <= 1; y ++ )
    for ( int x = -1; x <= 1; x ++ ) {
      vec2 g = vec2( float( x ), float( y ) );
      vec2 o = hash2( mod( i + g, per ) );
      d = min( d, length( g + o - f ) );
    }
  return d;
}
float line( float d, float w ) { return 1.0 - smoothstep( 0.0, w, abs( d ) ); }
vec3 lin( vec3 c ) { return pow( c, vec3( 2.2 ) ); }

struct Surf { vec3 albedo; float height; float rough; float metal; };

// exposed board-formed concrete: panels 1.2 × 2.4 m, tie holes, pores, laitance streaks
Surf concrete( vec2 uv, bool ties ) {
  vec2 m = uv * uTile;
  float blot = pfbm( uv, vec2( 3.0 ), 4 );
  float mid = pfbm( uv + 0.37, vec2( 14.0 ), 4 );
  float fine = pnoise( uv * vec2( 220.0 ), vec2( 220.0 ) );
  float pore = 1.0 - smoothstep( 0.0, 0.16, pworley( uv, vec2( 150.0 ) ) );
  float streak = pfbm( vec2( uv.x * 9.0, uv.y * 0.8 ), vec2( 18.0, 2.0 ), 3 );
  float seamX = line( mod( m.x + 0.6, 1.2 ) - 0.6, 0.004 );
  float seamY = line( mod( m.y + 1.2, 2.4 ) - 1.2, 0.004 );
  float seam = max( seamX, ties ? seamY : 0.0 );
  float tie = 0.0;
  float ring = 0.0;
  if ( ties ) {
    vec2 cell = vec2( mod( m.x, 0.6 ) - 0.3, mod( m.y + 0.15, 0.9 ) - 0.45 );
    float r = length( cell );
    tie = 1.0 - smoothstep( 0.011, 0.014, r );
    ring = smoothstep( 0.012, 0.016, r ) * ( 1.0 - smoothstep( 0.018, 0.026, r ) );
  }
  vec3 base = vec3( 0.6, 0.585, 0.56 );
  vec3 c = base * ( 0.88 + blot * 0.22 ) * ( 0.96 + mid * 0.08 ) * ( 0.97 + fine * 0.06 );
  c *= 1.0 - ( streak - 0.5 ) * 0.12;
  c = mix( c, c * vec3( 1.02, 1.0, 0.97 ), smoothstep( 0.4, 0.8, blot ) );
  c *= 1.0 - pore * 0.35;
  c *= 1.0 - seam * 0.18;
  c = mix( c, vec3( 0.18, 0.17, 0.16 ), tie );
  c *= 1.0 + ring * 0.06;
  Surf s;
  s.albedo = c;
  s.height = mid * 0.5 + fine * 0.25 - pore * 0.9 - seam * 0.5 + seam * 0.15 - tie * 2.0 + ring * 0.25;
  s.rough = clamp( 0.8 + ( blot - 0.5 ) * 0.14 + pore * 0.1 - seam * 0.05, 0.5, 0.97 );
  s.metal = 0.0;
  return s;
}

// power-trowelled screed floor: cloudy polish, fine aggregate, saw-cut joints every 3 m
Surf screed( vec2 uv ) {
  vec2 warp = vec2( pfbm( uv + 3.1, vec2( 4.0 ), 3 ), pfbm( uv + 8.7, vec2( 4.0 ), 3 ) );
  float cloud = pfbm( uv + warp * 0.35, vec2( 5.0 ), 5 );
  float swirl = pfbm( uv * 1.0 + warp * 0.8, vec2( 16.0 ), 3 );
  float speck = 1.0 - smoothstep( 0.0, 0.1, pworley( uv, vec2( 260.0 ) ) );
  float speck2 = 1.0 - smoothstep( 0.0, 0.07, pworley( uv + 0.5, vec2( 190.0 ) ) );
  float joint = max( line( uv.x - 0.5 + 0.5, 0.0015 ) + line( uv.x - 1.0, 0.0015 ), line( uv.y, 0.0015 ) + line( uv.y - 1.0, 0.0015 ) );
  vec3 c = vec3( 0.43, 0.42, 0.405 ) * ( 0.88 + cloud * 0.22 ) * ( 0.97 + swirl * 0.06 );
  c *= 1.0 - speck * 0.25;
  c *= 1.0 + speck2 * 0.12;
  c = mix( c, vec3( 0.12 ), joint * 0.85 );
  Surf s;
  s.albedo = c;
  s.height = cloud * 0.15 - speck * 0.2 - joint * 1.5;
  s.rough = clamp( 0.3 + ( 1.0 - cloud ) * 0.22 + swirl * 0.1 + joint * 0.4, 0.18, 0.9 );
  s.metal = 0.0;
  return s;
}

// Amman limestone cladding: 0.3 m courses, staggered 0.6 m blocks, hammered (tubzeh) faces
Surf limestone( vec2 uv, bool square ) {
  vec2 m = uv * uTile;
  vec2 size = square ? vec2( 0.6, 0.6 ) : vec2( 0.6, 0.3 );
  float row = floor( m.y / size.y );
  float off = square ? 0.0 : mod( row, 2.0 ) * 0.3;
  vec2 cell = vec2( ( m.x + off ) / size.x, m.y / size.y );
  vec2 id = floor( cell );
  vec2 f = fract( cell );
  vec2 e = min( f, 1.0 - f ) * size;
  float joint = 1.0 - smoothstep( 0.002, 0.006, min( e.x, e.y ) );
  float tint = hash( mod( id, uTile / size ) + 3.0 );
  float hammer = pfbm( uv, vec2( 40.0 ), 4 );
  float chips = 1.0 - smoothstep( 0.0, 0.2, pworley( uv, vec2( 90.0 ) ) );
  float fossil = 1.0 - smoothstep( 0.0, 0.06, pworley( uv + 0.21, vec2( 70.0 ) ) );
  vec3 c = square ? vec3( 0.7, 0.67, 0.61 ) : vec3( 0.83, 0.77, 0.66 );
  c *= 0.92 + tint * 0.12;
  c *= 0.94 + hammer * 0.1;
  c *= 1.0 - chips * 0.08;
  c = mix( c, c * vec3( 0.86, 0.82, 0.76 ), fossil * 0.6 );
  c = mix( c, vec3( 0.7, 0.68, 0.63 ), joint );
  Surf s;
  s.albedo = c;
  s.height = hammer * 0.9 - chips * 0.4 - joint * 1.6 + ( 1.0 - joint ) * 0.2 * smoothstep( 0.0, 0.02, min( e.x, e.y ) );
  s.rough = clamp( 0.78 + ( hammer - 0.5 ) * 0.1 + joint * 0.1, 0.55, 0.95 );
  s.metal = 0.0;
  return s;
}

// plywood sheets 1.22 × 2.44 m (construction hoarding) or oak boards
Surf wood( vec2 uv, bool oak ) {
  vec2 m = uv * uTile;
  float boards = oak ? 6.0 : 1.0;
  float bx = floor( uv.x * boards );
  float g = pfbm( vec2( uv.x * 26.0 + bx * 3.1, uv.y * 1.2 ), vec2( 26.0, 1.0 ), 4 );
  float rings = sin( ( uv.x * 60.0 + g * 9.0 + bx * 1.7 ) * 3.14159 );
  float fibers = pnoise( vec2( uv.x * 900.0, uv.y * 12.0 ), vec2( 900.0, 12.0 ) );
  float stain = pfbm( uv + 5.0, vec2( 3.0 ), 3 );
  float seam = oak ? line( fract( uv.x * boards + 0.5 ) - 0.5, 0.004 ) : max( line( uv.x, 0.002 ) + line( uv.x - 1.0, 0.002 ), line( uv.y, 0.001 ) + line( uv.y - 1.0, 0.001 ) );
  vec3 c = oak ? vec3( 0.5, 0.34, 0.21 ) : vec3( 0.74, 0.57, 0.37 );
  c *= 0.86 + g * 0.22;
  c *= 1.0 + rings * ( oak ? 0.05 : 0.07 );
  c *= 0.97 + fibers * 0.06;
  if ( ! oak ) c *= 1.0 - smoothstep( 0.55, 0.85, stain ) * 0.18;
  c *= 1.0 - seam * 0.5;
  Surf s;
  s.albedo = c;
  s.height = rings * 0.2 + fibers * 0.25 - seam * 1.2;
  s.rough = clamp( ( oak ? 0.55 : 0.74 ) + fibers * 0.1 + seam * 0.2, 0.3, 0.95 );
  s.metal = 0.0;
  return s;
}

// dark brushed / blackened steel
Surf steel( vec2 uv ) {
  float brush = pnoise( vec2( uv.x * 4.0, uv.y * 700.0 ), vec2( 4.0, 700.0 ) );
  float blot = pfbm( uv, vec2( 4.0 ), 4 );
  Surf s;
  s.albedo = vec3( 0.055, 0.055, 0.06 ) * ( 0.85 + blot * 0.3 );
  s.height = brush * 0.2;
  s.rough = clamp( 0.38 + brush * 0.12 + ( blot - 0.5 ) * 0.2, 0.2, 0.7 );
  s.metal = 0.9;
  return s;
}

// smooth lime plaster (the bright hall)
Surf plaster( vec2 uv ) {
  float blot = pfbm( uv, vec2( 4.0 ), 5 );
  float fine = pnoise( uv * 300.0, vec2( 300.0 ) );
  Surf s;
  s.albedo = vec3( 0.86, 0.83, 0.78 ) * ( 0.95 + blot * 0.08 ) * ( 0.99 + fine * 0.02 );
  s.height = blot * 0.6 + fine * 0.1;
  s.rough = 0.88;
  s.metal = 0.0;
  return s;
}

// one program per recipe: compiling them all into one shader takes Direct3D the better part of a minute
Surf surf( vec2 uv ) {
#if RECIPE == 0
  return concrete( uv, true );
#elif RECIPE == 1
  return concrete( uv, false );
#elif RECIPE == 2
  return screed( uv );
#elif RECIPE == 3
  return limestone( uv, false );
#elif RECIPE == 4
  return wood( uv, false );
#elif RECIPE == 5
  return wood( uv, true );
#elif RECIPE == 6
  return limestone( uv, true );
#elif RECIPE == 7
  return steel( uv );
#else
  return plaster( uv );
#endif
}

void main() {
  Surf s = surf( vUv );
  if ( uMode == 0 ) {
    gl_FragColor = vec4( lin( s.albedo ), 1.0 );
  } else if ( uMode == 1 ) {
    float cavity = clamp( 1.0 + min( s.height, 0.0 ) * 0.25, 0.55, 1.0 );
    gl_FragColor = vec4( cavity, s.rough, s.metal, 1.0 );
  } else {
    // the height, packed into two channels, for the normal pass
    float h = clamp( ( s.height + 4.0 ) / 8.0, 0.0, 0.9999 ) * 255.0;
    gl_FragColor = vec4( floor( h ) / 255.0, fract( h ), 0.0, 1.0 );
  }
}
`;

const normalShader = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D uHeight;
uniform float uTexel;
uniform float uNormalStrength;
float height( vec2 uv ) {
  vec2 h = texture2D( uHeight, uv ).rg;
  return ( h.x * 255.0 + h.y ) / 255.0 * 8.0 - 4.0;
}
void main() {
  float hl = height( vUv - vec2( uTexel, 0.0 ) );
  float hr = height( vUv + vec2( uTexel, 0.0 ) );
  float hd = height( vUv - vec2( 0.0, uTexel ) );
  float hu = height( vUv + vec2( 0.0, uTexel ) );
  vec3 n = normalize( vec3( ( hl - hr ) * uNormalStrength, ( hd - hu ) * uNormalStrength, 1.0 ) );
  gl_FragColor = vec4( n * 0.5 + 0.5, 1.0 );
}
`;

export interface MaterialMaps {
  map: THREE.Texture;
  orm: THREE.Texture;
  normal: THREE.Texture;
  tile: [number, number];
  dispose: () => void;
}

/**
 * Bakes recipes into textures. The programs can be compiled ahead of time without blocking the page
 * (`prepare`); baking itself is then a few full-screen draws.
 */
export class Baker {
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private quad = new THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>(new THREE.PlaneGeometry(2, 2));
  private recipes = new Map<RecipeId, THREE.ShaderMaterial>();
  private normal = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader: normalShader,
    uniforms: { uHeight: { value: null }, uTexel: { value: 1 }, uNormalStrength: { value: 1 } },
    depthTest: false,
    depthWrite: false,
  });

  constructor(private gl: THREE.WebGLRenderer) {
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }

  private material(recipe: RecipeId) {
    let m = this.recipes.get(recipe);
    if (!m) {
      m = new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        defines: { RECIPE: RECIPE_INDEX[recipe] },
        uniforms: { uMode: { value: 0 }, uTile: { value: new THREE.Vector2(...TILE[recipe]) }, uSeed: { value: 0.137 + RECIPE_INDEX[recipe] * 0.071 } },
        depthTest: false,
        depthWrite: false,
      });
      this.recipes.set(recipe, m);
    }
    return m;
  }

  /** Compiles the programs of these recipes in the background. */
  async prepare(recipes: readonly RecipeId[]) {
    const scene = new THREE.Scene();
    for (const m of [this.normal, ...recipes.map((r) => this.material(r))]) scene.add(new THREE.Mesh(this.quad.geometry, m));
    await this.gl.compileAsync(scene, this.camera);
  }

  bake(recipe: RecipeId, size: number): MaterialMaps {
    const { gl, scene, camera, quad, normal } = this;
    const aniso = Math.min(8, gl.capabilities.getMaxAnisotropy());
    const make = (srgb: boolean) => {
      const rt = new THREE.WebGLRenderTarget(size, size, {
        generateMipmaps: true,
        minFilter: THREE.LinearMipmapLinearFilter,
        magFilter: THREE.LinearFilter,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
        depthBuffer: false,
        colorSpace: srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace,
      });
      rt.texture.anisotropy = aniso;
      return rt;
    };
    const targets = [make(true), make(false), make(false)];
    const height = new THREE.WebGLRenderTarget(size, size, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      depthBuffer: false,
    });
    const prevTarget = gl.getRenderTarget();
    const prevTone = gl.toneMapping;
    gl.toneMapping = THREE.NoToneMapping;
    quad.material = this.material(recipe);
    [targets[0], targets[1], height].forEach((rt, mode) => {
      quad.material.uniforms.uMode.value = mode;
      gl.setRenderTarget(rt);
      gl.render(scene, camera);
    });
    normal.uniforms.uHeight.value = height.texture;
    normal.uniforms.uTexel.value = 1 / size;
    normal.uniforms.uNormalStrength.value = NORMAL_STRENGTH[recipe];
    quad.material = normal;
    gl.setRenderTarget(targets[2]);
    gl.render(scene, camera);
    gl.setRenderTarget(prevTarget);
    gl.toneMapping = prevTone;
    height.dispose();

    return {
      map: targets[0].texture,
      orm: targets[1].texture,
      normal: targets[2].texture,
      tile: TILE[recipe],
      dispose: () => targets.forEach((t) => t.dispose()),
    };
  }

  dispose() {
    this.quad.geometry.dispose();
    this.normal.dispose();
    this.recipes.forEach((m) => m.dispose());
    this.recipes.clear();
  }
}
