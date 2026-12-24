/**
 * The corridor's torches: a forged plate and two arms on the wall, an oak shaft, an iron basket with
 * embers in it, and a flame. The flame is a recording of Blender's gas solver (scripts/film/fire.py):
 * a sheet of pictures that say how much fire there is, which the shader turns into light. Its light on
 * the walls is in lights.ts (one lamp per torch, flickering with the same numbers); the polished floor
 * shows every flame again, upside down (materials/mirror.ts).
 */
import * as THREE from "three";
import { CORRIDOR, ZONE } from "@/lib/cinematic/layout";
import { world } from "@/lib/world";
import { boxGeometry, cbox, merge, rng, tubeBetween, type Vec3 } from "./geometry";
import type { Kit } from "./kit";
import { FLAMES, flicker, TORCHES, TORCH_OUT, TORCH_Y } from "./lights";
import { glowMaterial, type Library } from "./materials/library";
import { MIRROR_GLSL, MIRRORED } from "./materials/mirror";

/** The sheet written by scripts/film/fire-strip.mjs: pictures across and down, and per second. */
const SHEET = { src: "/textures/fire.webp", across: 12, down: 5, fps: 26 } as const;
/** Size of one picture in the corridor, in metres, and how far below the rim its foot lies. */
const FLAME = { w: 0.83, h: 1.15, sink: 0.12 } as const;

const VERT = /* glsl */ `
attribute vec3 aAt;
attribute float aSeed;
attribute float aBurn;
attribute float aHalo;
uniform float uMirror;
varying vec2 vUv;
varying float vSeed;
varying float vBurn;
varying float vHalo;
varying vec3 vP;
void main() {
  vUv = uv;
  vSeed = aSeed;
  vBurn = aBurn;
  vHalo = aHalo;
  vec3 foot = ( modelMatrix * vec4( aAt, 1.0 ) ).xyz;
  // the flame stands upright and turns to the viewer; its halo simply faces them
  vec3 side = normalize( vec3( viewMatrix[ 0 ][ 0 ], 0.0, viewMatrix[ 2 ][ 0 ] ) );
  vec2 size = aHalo > 0.5 ? vec2( 2.3 ) : vec2( ${FLAME.w}, ${FLAME.h} ) * ( 0.5 + 0.5 * min( aBurn, 1.0 ) );
  float up = aHalo > 0.5 ? ( uv.y - 0.36 ) * size.y : uv.y * size.y - ${FLAME.sink};
  if ( uMirror > 0.5 ) {
    // stone is not glass: what it mirrors is drawn out towards the viewer
    size.x *= 1.15;
    up = up * 2.3 - 0.6;
  }
  vec3 p = foot + side * ( uv.x - 0.5 ) * size.x + vec3( 0.0, up, 0.0 );
  if ( uMirror > 0.5 ) p.y = - p.y;
  vP = p;
  gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 );
  if ( aBurn < 0.004 ) gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );
}
`;
const FRAG = /* glsl */ `
uniform float uTime;
uniform float uMirror;
uniform sampler2D uSheet;
varying vec2 vUv;
varying float vSeed;
varying float vBurn;
varying float vHalo;
varying vec3 vP;
const vec2 GRID = vec2( ${SHEET.across}.0, ${SHEET.down}.0 );
${MIRROR_GLSL}
float picture( float i, vec2 uv, vec2 dx, vec2 dy ) {
  i = mod( i, GRID.x * GRID.y );
  vec2 cell = vec2( mod( i, GRID.x ), GRID.y - 1.0 - floor( i / GRID.x ) );
  float v = textureGrad( uSheet, ( cell + clamp( uv, 0.02, 0.98 ) ) / GRID, dx, dy ).r;
  return v * v;
}
void main() {
  vec3 color;
  float cover = 0.0;
  if ( vHalo > 0.5 ) {
    float d = length( vUv - vec2( 0.5, 0.5 ) ) * 2.0;
    float glow = pow( clamp( 1.0 - d, 0.0, 1.0 ), 2.4 );
    // (the air glows, not the wall: it ends softly where the wall begins)
    float air = smoothstep( ${CORRIDOR.z1.toFixed(2)}, ${(CORRIDOR.z1 - 0.75).toFixed(2)}, abs( vP.z ) );
    color = vec3( 1.0, 0.4, 0.12 ) * glow * air * 0.2 * vBurn;
  } else {
    vec2 uv = vec2( vSeed > 0.5 ? 1.0 - vUv.x : vUv.x, vUv.y );
    float f = uTime * ${SHEET.fps.toFixed(1)} * ( 0.92 + 0.16 * vSeed ) + vSeed * 60.0;
    vec2 dx = dFdx( uv ) / GRID * ( 1.0 + 9.0 * uMirror );
    vec2 dy = dFdy( uv ) / GRID * ( 1.0 + 9.0 * uMirror );
    float amount = mix( picture( floor( f ), uv, dx, dy ), picture( floor( f ) + 1.0, uv, dx, dy ), fract( f ) );
    // (down in the basket the embers show, not a white glare)
    float e = amount * 5.2 * mix( 0.3, 1.0, smoothstep( 0.1, 0.36, uv.y ) );
    // little fire is dark red, more is orange, much is nearly white
    color = vec3( 1.0, 0.23, 0.028 ) * e * 1.5 + vec3( 1.0, 0.56, 0.16 ) * e * e * 0.62 + vec3( 1.0, 0.85, 0.55 ) * e * e * e * 0.06;
    color *= vBurn;
    cover = ( 1.0 - exp( - e * 1.1 ) ) * 0.72;
  }
  if ( uMirror > 0.5 ) {
    color *= mirrored( vP ) * 0.3;
    cover = 0.0;
  }
  gl_FragColor = vec4( color, cover );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const SPARK_VERT = /* glsl */ `
attribute vec4 aSeed;
attribute float aTorch;
uniform float uTime;
uniform float uBurn[ ${TORCHES.length} ];
varying float vHeat;
void main() {
  // now and then a spark climbs out of the fire, wavers, and goes out
  float t = uTime * ( 0.34 + 0.2 * aSeed.x ) + aSeed.y * 9.0;
  float life = fract( t );
  float turn = floor( t ) * 1.7 + aSeed.z * 6.283;
  float up = life * ( 0.75 + 0.7 * aSeed.w );
  vec3 p = position + vec3( sin( turn ) * 0.05, 0.1, cos( turn ) * 0.04 );
  p.y += up;
  p.x += ( sin( up * 7.0 + turn ) * 0.06 + sin( turn * 3.1 ) * 0.12 ) * up;
  p.z += ( cos( up * 6.0 + turn ) * 0.05 - sign( position.z ) * 0.12 ) * up;
  vec4 mv = modelViewMatrix * vec4( p, 1.0 );
  gl_Position = projectionMatrix * mv;
  float on = step( 0.45, fract( sin( floor( t ) * 12.9 + aSeed.x * 78.2 ) * 43758.5 ) ) * uBurn[ int( aTorch + 0.5 ) ];
  vHeat = on * smoothstep( 0.0, 0.06, life ) * ( 1.0 - smoothstep( 0.45, 1.0, life ) );
  gl_PointSize = clamp( 11.0 / - mv.z, 1.0, 5.0 );
  if ( vHeat < 0.01 ) gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );
}
`;
const SPARK_FRAG = /* glsl */ `
varying float vHeat;
void main() {
  float d = length( gl_PointCoord - 0.5 ) * 2.0;
  gl_FragColor = vec4( vec3( 1.0, 0.42, 0.1 ) * smoothstep( 1.0, 0.2, d ) * vHeat * 4.0, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** One torch on a wall that faces +z: x along the wall, z out of it, y above the floor. */
function forge() {
  const lathe = (pts: [number, number][], seg = 12) => new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), seg);
  const LONG = 0.8; // from the foot of the shaft to the rim of the basket
  const lean = 0.27;
  const axis = new THREE.Vector3(0, Math.cos(lean), Math.sin(lean));
  const rim = new THREE.Vector3(0, TORCH_Y, TORCH_OUT);
  const foot = rim.clone().addScaledVector(axis, -LONG);
  const place = new THREE.Matrix4().makeRotationX(lean).setPosition(foot);
  const on = (s: number): Vec3 => foot.clone().addScaledVector(axis, s).toArray() as Vec3;

  const wood: THREE.BufferGeometry[] = [lathe([[0, 0], [0.019, 0.004], [0.024, 0.05], [0.021, 0.14], [0.026, 0.4], [0.033, 0.6]])];
  const iron: THREE.BufferGeometry[] = [
    lathe([[0, -0.03], [0.016, -0.022], [0.023, 0], [0.027, 0.03], [0.026, 0.045], [0.02, 0.046]]),
    lathe([[0.024, 0.2], [0.031, 0.203], [0.031, 0.232], [0.024, 0.235]]),
    lathe([[0.027, 0.44], [0.035, 0.443], [0.036, 0.475], [0.028, 0.478]]),
    // the basket: a flared bowl with a rolled rim
    lathe([[0.03, 0.55], [0.041, 0.555], [0.046, 0.6], [0.064, 0.66], [0.083, 0.73], [0.094, 0.785], [0.101, 0.79], [0.102, 0.802], [0.094, 0.805], [0.086, 0.79], [0.074, 0.73], [0.05, 0.665]], 18),
  ];
  // its crown: eight tines that bend outwards
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const at = (r: number, y: number): Vec3 => [Math.cos(a) * r, y, Math.sin(a) * r];
    iron.push(tubeBetween(at(0.066, 0.655), at(0.1, 0.79), 0.0075, 5), tubeBetween(at(0.1, 0.785), at(0.104, 0.87), 0.007, 5), tubeBetween(at(0.104, 0.866), at(0.124, 0.915), 0.0055, 5));
  }
  const embers: THREE.BufferGeometry[] = [];
  const r = rng(4);
  for (let k = 0; k < 11; k++) {
    const a = k * 2.4;
    const d = 0.022 * Math.sqrt(k);
    embers.push(new THREE.IcosahedronGeometry(0.02 + r() * 0.012, 0).rotateX(r() * 3).rotateY(r() * 3).translate(Math.cos(a) * d, 0.765 + r() * 0.02 - d * 0.2, Math.sin(a) * d));
  }
  for (const g of [...wood, ...iron, ...embers]) g.applyMatrix4(place);

  /* the wall plate, pointed at both ends, with its rivets; two arms; a scroll that carries them */
  const mid = (on(0.217)[1] + on(0.46)[1]) / 2;
  const plate = new THREE.Shape();
  plate.moveTo(0, -0.3);
  plate.quadraticCurveTo(0.018, -0.24, 0.052, -0.22);
  plate.lineTo(0.052, 0.22);
  plate.quadraticCurveTo(0.018, 0.24, 0, 0.3);
  plate.quadraticCurveTo(-0.018, 0.24, -0.052, 0.22);
  plate.lineTo(-0.052, -0.22);
  plate.quadraticCurveTo(-0.018, -0.24, 0, -0.3);
  iron.push(new THREE.ExtrudeGeometry(plate, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.005, bevelSegments: 1, curveSegments: 5 }).translate(0, mid, 0));
  for (const [x, y] of [[-0.03, -0.17], [0.03, -0.17], [-0.03, 0.17], [0.03, 0.17]]) iron.push(new THREE.SphereGeometry(0.011, 8, 5).scale(1, 1, 0.7).translate(x, mid + y, 0.018));
  for (const s of [0.217, 0.46]) {
    const [, y, z] = on(s);
    iron.push(boxGeometry(cbox(0, y, z / 2, 0.02, 0.026, z)));
  }
  const [, y1, z1] = on(0.46);
  const curl: THREE.Vector3[] = [new THREE.Vector3(0, mid - 0.2, 0.012)];
  for (let k = 0; k <= 22; k++) {
    const t = k / 22;
    if (t < 0.45) curl.push(new THREE.Vector3(0, mid - 0.2 + (y1 - 0.045 - mid + 0.2) * Math.sin((t / 0.45) * 1.45), 0.03 + (z1 - 0.1) * (t / 0.45)));
    else {
      const a = ((t - 0.45) / 0.55) * 5.6;
      const rad = 0.036 * (1 - 0.13 * a);
      curl.push(new THREE.Vector3(0, y1 - 0.045 - 0.036 + Math.cos(a) * rad, z1 - 0.07 + Math.sin(a) * rad));
    }
  }
  iron.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curl), 40, 0.0075, 5));
  return { wood: merge(wood), iron: merge(iron), embers: merge(embers) };
}

/** Adds the torches to a kit; returns what has to run every frame. */
export function addTorches(kit: Kit, lib: Library) {
  const C = ZONE.corridor | ZONE.figure;
  const one = forge();
  const copies = (g: THREE.BufferGeometry) =>
    merge(TORCHES.map(({ x, wall }) => g.clone().applyMatrix4(new THREE.Matrix4().makeRotationY(wall > 0 ? Math.PI : 0).setPosition(x, 0, wall > 0 ? CORRIDOR.z1 : CORRIDOR.z0))));
  kit.mesh(copies(one.iron), lib.plain(C, { color: "#2b2623", roughness: 0.5, metalness: 0.85, side: THREE.DoubleSide }, { macro: 0.5, macroRough: 0.3 }));
  kit.mesh(copies(one.wood), lib.plain(C, { color: "#5b3a22", roughness: 0.7, metalness: 0 }, { macro: 0.5 }));
  const glowing = kit.own(glowMaterial("#ff5316", 2.6));
  kit.mesh(copies(one.embers), glowing, { receive: false });
  Object.values(one).forEach((g) => g.dispose());

  /* the flames and their halos: two quads per torch, one draw call; and once more under the floor */
  const g = kit.own(new THREE.InstancedBufferGeometry());
  const quad = [0, 0, 1, 0, 1, 1, 0, 1];
  g.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(24), 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([...quad, ...quad], 2));
  g.setAttribute("aHalo", new THREE.Float32BufferAttribute([1, 1, 1, 1, 0, 0, 0, 0], 1));
  g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  g.setAttribute("aAt", new THREE.InstancedBufferAttribute(new Float32Array(TORCHES.flatMap((t) => [t.x, TORCH_Y, t.z])), 3));
  g.setAttribute("aSeed", new THREE.InstancedBufferAttribute(Float32Array.from(TORCHES, (_, i) => (i * 0.618) % 1), 1));
  const burn = new THREE.InstancedBufferAttribute(new Float32Array(TORCHES.length), 1);
  burn.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute("aBurn", burn);
  g.instanceCount = TORCHES.length;

  const sheet = kit.own(new THREE.TextureLoader().load(SHEET.src));
  sheet.colorSpace = THREE.NoColorSpace;
  const time = { value: 0 };
  const flames = (mirror: boolean) => {
    const m = kit.own(
      new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        uniforms: { uTime: time, uSheet: { value: sheet }, uMirror: { value: mirror ? 1 : 0 } },
        side: THREE.DoubleSide,
        ...MIRRORED,
        depthFunc: mirror ? THREE.GreaterDepth : THREE.LessEqualDepth,
        // the fire adds its light and hides a little of what is behind it
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
      })
    );
    const mesh = new THREE.Mesh(g, m);
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    kit.add(mesh);
  };
  flames(true);
  flames(false);

  /* sparks */
  const EACH = 6;
  const r = rng(77);
  const s = kit.own(new THREE.BufferGeometry());
  s.setAttribute("position", new THREE.Float32BufferAttribute(TORCHES.flatMap((t) => Array.from({ length: EACH }, () => [t.x, TORCH_Y, t.z]).flat()), 3));
  s.setAttribute("aSeed", new THREE.Float32BufferAttribute(Array.from({ length: TORCHES.length * EACH * 4 }, r), 4));
  s.setAttribute("aTorch", new THREE.Float32BufferAttribute(TORCHES.flatMap((_, i) => Array<number>(EACH).fill(i)), 1));
  const spark = kit.own(new THREE.ShaderMaterial({ vertexShader: SPARK_VERT, fragmentShader: SPARK_FRAG, uniforms: { uTime: time, uBurn: { value: FLAMES } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  const sparks = new THREE.Points(s, spark);
  sparks.frustumCulled = false;
  sparks.renderOrder = 4;
  kit.add(sparks);

  return () => {
    time.value = world.clock;
    for (let i = 0; i < FLAMES.length; i++) burn.array[i] = FLAMES[i] * flicker(i);
    burn.needsUpdate = true;
  };
}
