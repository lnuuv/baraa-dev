import * as THREE from "three";
import { ZONE } from "@/lib/cinematic/layout";
import { rng } from "../geometry";
import { arch, SAND, SAND_GLSL, sandUniforms } from "../materials/arch";

/**
 * The sand the developer turns into (materials/arch.ts cuts his surface away; this is where it goes).
 *
 * Every grain starts at a point of his surface, in that point's colour, and leaves at the very moment
 * the front reaches it. From there it is a falling body: a small push, then gravity, until it meets the
 * floor or the heap that has already gathered. The heap is a cone at the angle dry sand rests at (about
 * 33°) and grows with the sand that has come down. All of it is a function of the scroll alone, so it
 * runs backwards just as exactly.
 */

/** Seconds of falling that the whole scroll of the scene stands for. */
const SECONDS = 6;
/** The finished heap, in metres: about the volume of a person, at sand's angle of repose. */
const HEAP = { r: 0.56, h: 0.31 };

const HEAP_GLSL = /* glsl */ `
// how much sand is down at a moment, and how high the heap then is at a distance from its middle
float heapSize( float t ) { return pow( clamp( ( t - 0.07 ) / 0.86, 0.0, 1.0 ), 0.3333 ); }
float heapAt( float r, float s ) { float k = clamp( 1.0 - r / max( ${HEAP.r.toFixed(3)} * s, 1e-3 ), 0.0, 1.0 ); return ${HEAP.h.toFixed(3)} * s * k * ( 1.1 - 0.1 * k ); }
`;

const VERT = /* glsl */ `
attribute vec3 aColor;
attribute vec4 aSeed;
uniform float uSand;
uniform float uScale;
varying vec3 vColor;
${SAND_GLSL}
${HEAP_GLSL}
void main() {
  // the front passes this grain when sandAbove( home, t ) = 0
  float leaves = ( position.y + sandLump( position ) * ${SAND.uneven.toFixed(3)} - ( ${SAND.low.toFixed(3)} ) ) / ${(SAND.high - SAND.low).toFixed(3)};
  float s = ( uSand - leaves ) * ${SECONDS.toFixed(1)} - aSeed.w * 0.12;
  vec3 p = position;
  float size = 0.0;
  vColor = aColor;
  if ( uSand > 0.0 && s > 0.0 ) {
    // it slips off his surface, is carried a little to the side, and falls
    vec3 push = normal * ( 0.05 + 0.16 * aSeed.x ) + vec3( aSeed.y - 0.5, 0.0, aSeed.z - 0.5 ) * 0.22;
    float air = 1.0 - exp( - 2.6 * s );
    vec2 side = p.xz + push.xz * air * 0.5;
    // one in eight rolls away over the floor; the rest feed the heap
    float roams = step( 0.875, aSeed.x );
    float reach = mix( length( side ) * 0.85, ${HEAP.r.toFixed(3)} * ( 0.7 + 1.5 * aSeed.y * aSeed.y ), roams );
    vec2 rest = normalize( side + ( aSeed.yz - 0.5 ) * 0.5 + 1e-4 ) * reach;
    float ground = heapAt( reach, heapSize( uSand ) ) * ( 1.0 - roams ) + 0.004;
    float y = p.y + push.y * s - 4.905 * s * s;
    float falls = sqrt( max( p.y - ground, 0.0 ) / 4.905 );
    float landed = smoothstep( 0.0, 0.5, s - falls );
    p.xz = mix( side, rest, max( landed, smoothstep( 0.4, 1.0, s / max( falls, 0.05 ) ) * 0.7 ) );
    p.y = max( y, ground );
    size = mix( 0.0042, 0.0085, aSeed.z * aSeed.z );
    // what lands on the heap is soon under the next grains
    size *= mix( 1.0 - smoothstep( 0.25, 0.6, s - falls ), 1.0, roams );
    float turned = smoothstep( 0.0, 0.3, s + 0.1 );
    vColor = mix( aColor, vec3( 0.36, 0.25, 0.145 ) * ( 0.6 + 0.8 * aSeed.y ), turned );
  }
  vec4 mv = modelViewMatrix * vec4( p, 1.0 );
  gl_Position = projectionMatrix * mv;
  gl_PointSize = size > 0.0 ? max( size * uScale / - mv.z, 1.0 ) : 0.0;
  if ( size <= 0.0 ) gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );
}
`;

const FRAG = /* glsl */ `
uniform float uLight;
varying vec3 vColor;
void main() {
  vec2 q = gl_PointCoord - 0.5;
  float d = dot( q, q );
  if ( d > 0.25 ) discard;
  // lit from above and in front, like him
  gl_FragColor = vec4( vColor * uLight * ( 1.15 - q.y * 0.9 - d * 1.4 ), 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** Reads the model's picture once, so each grain can take the colour of the place it leaves. */
function readPicture(map: THREE.Texture | null) {
  const image = map?.image as (CanvasImageSource & { width: number; height: number }) | undefined;
  if (!image) return null;
  const c = document.createElement("canvas");
  c.width = Math.min(1024, image.width);
  c.height = Math.round((c.width / image.width) * image.height);
  const x = c.getContext("2d", { willReadFrequently: true });
  if (!x) return null;
  x.drawImage(image, 0, 0, c.width, c.height);
  return { w: c.width, h: c.height, data: x.getImageData(0, 0, c.width, c.height).data, flip: map!.flipY };
}

const linear = Float32Array.from({ length: 256 }, (_, i) => (i / 255 <= 0.04045 ? i / 255 / 12.92 : Math.pow((i / 255 + 0.055) / 1.055, 2.4)));

export interface SandFall {
  root: THREE.Object3D;
  update(sand: number, light: number, pixels: number, fov: number): void;
  dispose(): void;
}

export function buildSandFall(body: THREE.BufferGeometry, map: THREE.Texture | null, baked: boolean, count: number): SandFall {
  const { position, normal, uv, color } = body.attributes;
  const index = body.index;
  const triangles = (index ? index.count : position.count) / 3;
  const at = (i: number) => (index ? index.getX(i) : i);
  const r = rng(4021);

  // spread the grains by area
  const sum = new Float32Array(triangles);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  let total = 0;
  for (let t = 0; t < triangles; t++) {
    a.fromBufferAttribute(position, at(t * 3));
    b.fromBufferAttribute(position, at(t * 3 + 1)).sub(a);
    c.fromBufferAttribute(position, at(t * 3 + 2)).sub(a);
    total += b.cross(c).length();
    sum[t] = total;
  }
  const picture = uv ? readPicture(map) : null;
  const home = new Float32Array(count * 3);
  const dir = new Float32Array(count * 3);
  const tint = new Float32Array(count * 3);
  const seed = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const want = ((i + r()) / count) * total;
    let lo = 0;
    let hi = triangles - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (sum[mid] < want) lo = mid + 1;
      else hi = mid;
    }
    let u = r();
    let v = r();
    if (u + v > 1) [u, v] = [1 - u, 1 - v];
    const k = [1 - u - v, u, v];
    let s = 0;
    let q = 0;
    const paint = [0, 0, 0];
    for (let j = 0; j < 3; j++) {
      const n = at(lo * 3 + j);
      home[i * 3] += position.getX(n) * k[j];
      home[i * 3 + 1] += position.getY(n) * k[j];
      home[i * 3 + 2] += position.getZ(n) * k[j];
      dir[i * 3] += normal.getX(n) * k[j];
      dir[i * 3 + 1] += normal.getY(n) * k[j];
      dir[i * 3 + 2] += normal.getZ(n) * k[j];
      if (uv) {
        s += uv.getX(n) * k[j];
        q += uv.getY(n) * k[j];
      }
      if (color) {
        paint[0] += color.getX(n) * k[j];
        paint[1] += color.getY(n) * k[j];
        paint[2] += color.getZ(n) * k[j];
      } else paint.fill(1);
    }
    let texel = [0.5, 0.45, 0.4];
    if (picture) {
      const px = Math.min(picture.w - 1, Math.max(0, Math.floor(s * picture.w)));
      const py = Math.min(picture.h - 1, Math.max(0, Math.floor((picture.flip ? 1 - q : q) * picture.h)));
      const o = (py * picture.w + px) * 4;
      texel = [linear[picture.data[o]], linear[picture.data[o + 1]], linear[picture.data[o + 2]]];
    }
    for (let j = 0; j < 3; j++) tint[i * 3 + j] = texel[j] * (baked ? paint[j] * paint[j] : paint[j]);
    for (let j = 0; j < 4; j++) seed[i * 4 + j] = r();
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(home, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(dir, 3));
  g.setAttribute("aColor", new THREE.BufferAttribute(tint, 3));
  g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 4));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.8);
  const m = new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: { ...sandUniforms, uScale: { value: 900 }, uLight: { value: 1 } },
  });
  const grains = new THREE.Points(g, m);

  // the heap: a low cone with a soft, slightly wandering edge
  const rings = 16;
  const around = 56;
  const cone = new THREE.BufferGeometry();
  const cp: number[] = [];
  const cc: number[] = [];
  const ci: number[] = [];
  for (let i = 0; i <= rings; i++)
    for (let j = 0; j < around; j++) {
      const w = (j / around) * Math.PI * 2;
      const k = i / rings;
      const wander = 1 + 0.1 * Math.sin(w * 3 + 1) + 0.05 * Math.sin(w * 7 + 2) + 0.03 * Math.sin(w * 13);
      const h = i === rings ? 0 : (1 - k) * (1.1 - 0.1 * (1 - k)) - 0.06 * Math.exp(-k * k * 60) + (r() - 0.5) * 0.02 * k;
      cp.push(Math.cos(w) * k * wander, Math.max(0, h), Math.sin(w) * k * wander);
      const tone = 0.78 + r() * 0.44;
      cc.push(tone, tone, tone);
      if (i < rings) {
        const p0 = i * around + j;
        const p1 = i * around + ((j + 1) % around);
        ci.push(p0, p1, p0 + around, p1, p1 + around, p0 + around);
      }
    }
  cone.setAttribute("position", new THREE.Float32BufferAttribute(cp, 3));
  cone.setAttribute("color", new THREE.Float32BufferAttribute(cc, 3));
  cone.setIndex(ci);
  cone.computeVertexNormals();
  const speckle = grainPicture();
  const heapMat = arch(
    { color: "#9c8f7a", vertexColors: true, roughness: 1, metalness: 0, map: speckle, bumpMap: speckle, bumpScale: 0.6 },
    { zone: ZONE.figure | ZONE.corridor, macro: 0.25, aoStrength: 1 }
  );
  const uvs = new Float32Array((cp.length / 3) * 2);
  for (let i = 0; i < cp.length / 3; i++) uvs.set([cp[i * 3] * 2.2, cp[i * 3 + 2] * 2.2], i * 2);
  cone.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  const heap = new THREE.Mesh(cone, heapMat);
  heap.receiveShadow = true;

  const root = new THREE.Group();
  root.name = "sand";
  root.add(grains, heap);
  return {
    root,
    update(sand, light, pixels, fov) {
      const on = sand > 0.0005;
      grains.visible = on;
      const size = Math.cbrt(Math.min(1, Math.max(0, (sand - 0.07) / 0.86)));
      heap.visible = size > 0.02;
      heap.scale.set(HEAP.r * size, HEAP.h * size, HEAP.r * size);
      m.uniforms.uScale.value = pixels / (2 * Math.tan(THREE.MathUtils.degToRad(fov) / 2));
      m.uniforms.uLight.value = 0.15 + 1.25 * light;
    },
    dispose() {
      g.dispose();
      m.dispose();
      cone.dispose();
      heapMat.dispose();
      speckle.dispose();
    },
  };
}

/** Sand up close: light and dark grains, repeating. */
function grainPicture() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const x = c.getContext("2d") as CanvasRenderingContext2D;
  const img = x.createImageData(256, 256);
  const r = rng(9);
  for (let i = 0; i < 256 * 256; i++) {
    const v = 150 + r() * 105;
    img.data.set([v, v * (0.94 + r() * 0.06), v * (0.86 + r() * 0.08), 255], i * 4);
  }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
