import * as THREE from "three";
import { ZONE } from "@/lib/cinematic/layout";
import { world } from "@/lib/world";
import { cbox, merge, type Box } from "../../geometry";
import type { Kit } from "../../kit";
import { glassMaterial, glowMaterial, setGlow, type Library } from "../../materials/library";
import { FONT, signTexture } from "../../materials/signs";
import { TILE } from "../../materials/textures";
import { imageTexture } from "./street";

/** Slow bands of violet and magenta for the media facade. Pure motion graphics: no words, no claims. */
const MEDIA_FRAG = /* glsl */ `
uniform float uTime;
uniform float uLevel;
varying vec2 vUv;
void main() {
  vec2 p = vUv * vec2( 3.4, 1.0 );
  float t = uTime * 0.16;
  float a = sin( p.x * 1.7 + p.y * 2.6 + t * 2.0 + sin( p.y * 3.0 - t ) * 0.9 );
  float b = sin( p.x * 0.9 - p.y * 3.4 - t * 1.3 + a );
  vec3 c = mix( vec3( 0.16, 0.03, 0.42 ), vec3( 0.95, 0.12, 0.55 ), smoothstep( -0.5, 0.9, a ) );
  c = mix( c, vec3( 0.32, 0.22, 1.0 ), smoothstep( 0.1, 1.0, b ) * 0.8 );
  // LED pitch: columns of light, visible only as a texture
  vec2 cell = abs( fract( vUv * vec2( 150.0, 44.0 ) ) - 0.5 );
  c *= 0.72 + 0.28 * smoothstep( 0.5, 0.2, max( cell.x, cell.y ) );
  gl_FragColor = vec4( c * 1.5 * uLevel, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** The agency's initials as free-standing blocks of light, drawn as plain polygons. */
function initials() {
  const poly = (pts: [number, number][], holes: [number, number][][] = []) => {
    const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    holes.forEach((h) => shape.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y)))));
    return shape;
  };
  const a = poly(
    [[0, 0], [0.42, 0], [0.56, 0.42], [1.14, 0.42], [1.28, 0], [1.7, 0], [1.08, 2], [0.62, 2]],
    [[[0.67, 0.78], [0.85, 1.36], [1.03, 0.78]]]
  );
  const m = poly([[0, 0], [0.4, 0], [0.4, 1.24], [0.8, 0.5], [1.05, 0.5], [1.45, 1.24], [1.45, 0], [1.85, 0], [1.85, 2], [1.42, 2], [0.925, 1.06], [0.43, 2], [0, 2]]);
  const ga = new THREE.ShapeGeometry(a);
  const gm = new THREE.ShapeGeometry(m).translate(1.86, 0, 0);
  const da = new THREE.ExtrudeGeometry(a, { depth: 0.34, bevelEnabled: false });
  const dm = new THREE.ExtrudeGeometry(m, { depth: 0.34, bevelEnabled: false }).translate(1.86, 0, 0);
  return { face: merge([ga, gm]), body: merge([da, dm]) };
}

/**
 * AM Agency — a new media marketing and content agency: a dark, angular studio cantilevered over
 * a black reflecting pool, a slanted media facade, violet light fins, the initials in magenta light,
 * and inside, past the glass, desks with screens and a large wall display showing the project's own
 * artwork. (Local coordinates: the street kit turns it to the window.)
 */
export function buildAgency(kit: Kit, lib: Library, cx: number) {
  const Z = ZONE.agency;

  const cladding = lib.plain(Z, { color: "#2a2630", roughness: 0.55, metalness: 0.3 }, { macro: 0.12, aoRadius: 0.7, aoStrength: 0.5 });
  const black = lib.plain(Z, { color: "#0d0c10", roughness: 0.35, metalness: 0.6 });

  /* ------------------------------------------------ the reflecting pool */
  const pool = { x0: cx - 3.6, x1: cx + 3.6, z0: 8.6, z1: 13.8 };
  const k = 0.28;
  kit.boxes(
    [
      { min: [pool.x0 - k, 0, pool.z0 - k], max: [pool.x1 + k, 0.06, pool.z0] },
      { min: [pool.x0 - k, 0, pool.z1], max: [pool.x1 + k, 0.06, pool.z1 + k] },
      { min: [pool.x0 - k, 0, pool.z0], max: [pool.x0, 0.06, pool.z1] },
      { min: [pool.x1, 0, pool.z0], max: [pool.x1 + k, 0.06, pool.z1] },
    ],
    black
  );
  const water = lib.plain(Z, { color: "#020204", roughness: 0.03, metalness: 0, envMapIntensity: 1.6 }, { macro: 0, macroRough: 0.02 });
  kit.boxes([{ min: [pool.x0, -0.2, pool.z0], max: [pool.x1, 0.02, pool.z1] }], water);

  /* ------------------------------------------------ the studio: recessed glass ground floor, a cantilevered dark volume above */
  const b = { x0: cx - 5.2, x1: cx + 5.2, z0: 15.6, z1: 25.5, h: 3.2 };
  kit.boxes(
    [
      { min: [b.x0, 0, b.z0], max: [b.x0 + 0.3, b.h, b.z1] },
      { min: [b.x1 - 0.3, 0, b.z0], max: [b.x1, b.h, b.z1] },
      { min: [b.x0, 0, b.z1 - 0.3], max: [b.x1, b.h, b.z1] },
    ],
    cladding
  );
  const shape = new THREE.Shape();
  shape.moveTo(12.6, b.h);
  shape.lineTo(b.z1, b.h);
  shape.lineTo(b.z1, 8.4);
  shape.lineTo(14.9, 7.6);
  shape.lineTo(12.6, 3.95);
  shape.closePath();
  const upper = new THREE.ExtrudeGeometry(shape, { depth: b.x1 - b.x0, bevelEnabled: false });
  // the shape is drawn in (z, y); turning it a quarter so the extrusion runs along x maps
  // shape-x to world z and the extrusion depth to −x, so it then moves over to span b.x0 … b.x1
  upper.rotateY(-Math.PI / 2);
  upper.translate(b.x1, 0, 0);
  kit.mesh(upper, cladding);
  // thin horizontal reveals on the cladding
  const reveals: Box[] = [];
  for (const ry of [4.6, 5.6, 6.6]) reveals.push({ min: [b.x0 - 0.01, ry, 16], max: [b.x0 + 0.01, ry + 0.03, b.z1] });
  kit.boxes(reveals, black);

  // glass band, mullions and violet fins
  const glass = kit.own(glassMaterial(0.1, "#000000", 0.02));
  kit.plane([cx, 1.56, b.z0], [b.x1 - b.x0 - 0.6, 3.12], "-z", glass).renderOrder = 2;
  const fins = kit.own(glowMaterial("#7a55e0", 1.6));
  const finBoxes: Box[] = [];
  for (const fx of [-4.6, -2.3, 0, 2.3, 4.6]) finBoxes.push(cbox(cx + fx, 1.56, b.z0 - 0.05, 0.05, 3.12, 0.1));
  kit.boxes(finBoxes, fins);

  // the sign on the cantilever's fascia
  const signTex = kit.own(signTexture([{ text: "AM AGENCY", font: FONT.display, size: 0.62, y: 0.78, weight: 700, tracking: "40px" }], { w: 1536, h: 256, color: "#ffffff" }));
  const sign = kit.own(glowMaterial("#f2a6dc", 2.2, signTex, true));
  kit.plane([cx, 3.56, 12.58], [4.2, 0.7], "-z", sign);
  // the slanted media facade above it
  const media = kit.own(
    new THREE.ShaderMaterial({
      vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }",
      fragmentShader: MEDIA_FRAG,
      uniforms: { uTime: { value: 0 }, uLevel: { value: 0 } },
    })
  );
  const slope = new THREE.Vector3(0, 3.65, 2.3).normalize();
  const out = new THREE.Vector3(0, 2.3, -3.65).normalize();
  const across = new THREE.Vector3().crossVectors(slope, out);
  const led = new THREE.PlaneGeometry(9.4, 3.1);
  led.applyMatrix4(new THREE.Matrix4().makeBasis(across, slope, out));
  led.translate(cx, 5.86 + out.y * 0.05, 13.8 + out.z * 0.05);
  kit.mesh(led, media, { receive: false });

  // the initials, standing at the edge of the pool
  const { face, body } = initials();
  const letters = new THREE.Group();
  const faceMat = kit.own(glowMaterial("#ff5cc0", 1.9));
  const faceMesh = new THREE.Mesh(kit.own(face), faceMat);
  faceMesh.position.z = 0.345;
  letters.add(new THREE.Mesh(kit.own(body), black), faceMesh);
  letters.scale.setScalar(0.92);
  letters.rotation.y = Math.PI - 0.22;
  letters.position.set(cx + 5.1, 0, 12.4);
  kit.add(letters);

  // soffit downlights
  const dots = kit.own(glowMaterial("#d8c8ff", 6));
  for (const dx of [-3.6, -1.2, 1.2, 3.6])
    for (const dz of [13.6, 14.9]) {
      const d = new THREE.Mesh(kit.own(new THREE.CircleGeometry(0.06, 16)), dots);
      d.rotation.x = Math.PI / 2;
      d.position.set(cx + dx, b.h - 0.005, dz);
      kit.add(d);
    }

  /* ------------------------------------------------ inside: the wall display, desks and screens */
  kit.boxes([{ min: [b.x0, -0.05, b.z0], max: [b.x1, 0.01, b.z1] }], lib.surface("screed", Z, { color: "#45424c" }), TILE.screed);
  kit.boxes([{ min: [b.x0, b.h - 0.06, b.z0], max: [b.x1, b.h, b.z1] }], black);
  const art = imageTexture(kit, "/projects/am-agency.jpg");
  const display = kit.own(glowMaterial("#ffffff", 1.2, art));
  kit.boxes([cbox(cx + 1.6, 1.7, 16.48, 2.75, 2.75, 0.08)], black);
  kit.plane([cx + 1.6, 1.7, 16.43], [2.6, 2.6], "-z", display);
  const screens = kit.own(glowMaterial("#6f7bb8", 0.7));
  const desks: Box[] = [];
  const monitors: Box[] = [];
  for (const [dx, dz] of [
    [-3.4, 18.2],
    [-1.3, 18.2],
    [-3.4, 21.2],
    [-1.3, 21.2],
  ]) {
    desks.push({ min: [cx + dx - 0.8, 0.72, dz - 0.4], max: [cx + dx + 0.8, 0.76, dz + 0.4] });
    desks.push(cbox(cx + dx - 0.75, 0.36, dz, 0.04, 0.72, 0.7), cbox(cx + dx + 0.75, 0.36, dz, 0.04, 0.72, 0.7));
    monitors.push(cbox(cx + dx, 1.06, dz + 0.22, 0.62, 0.36, 0.02));
  }
  kit.boxes(desks, lib.plain(Z, { color: "#4a4552", roughness: 0.45, metalness: 0.15 }));
  kit.boxes(monitors, screens);
  // linear lights in the ceiling
  const strips = kit.own(glowMaterial("#e6dcff", 4));
  for (const sz of [18, 21, 24]) kit.plane([cx - 1.5, b.h - 0.07, sz], [6, 0.08], "-y", strips);

  return () => {
    const v = 0.3 + 0.7 * world.p2;
    media.uniforms.uTime.value = world.clock;
    media.uniforms.uLevel.value = v;
    setGlow(faceMat, v);
    setGlow(fins, v);
    setGlow(sign, v);
    setGlow(dots, v);
    setGlow(display, 0.5 + 0.5 * world.p2);
    setGlow(screens, v);
    setGlow(strips, v);
  };
}
