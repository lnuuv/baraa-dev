import * as THREE from "three";
import { ZONE } from "@/lib/cinematic/layout";
import { world } from "@/lib/world";
import { cbox, cylinderAt, merge, rng, type Box } from "../../geometry";
import type { Kit } from "../../kit";
import { glassMaterial, glowMaterial, setGlow, type Library } from "../../materials/library";
import { FONT, letterTextures, signTexture } from "../../materials/signs";
import { TILE } from "../../materials/textures";
import { imageTexture, interiorTexture, trees } from "./street";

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
  vec3 c = mix( vec3( 0.13, 0.03, 0.4 ), vec3( 0.95, 0.12, 0.55 ), smoothstep( -0.5, 0.9, a ) );
  c = mix( c, vec3( 0.3, 0.22, 1.0 ), smoothstep( 0.1, 1.0, b ) * 0.8 );
  // the blades it is made of: vertical fins of light with dark between them
  float fin = abs( fract( vUv.x * 74.0 ) - 0.5 );
  c *= 0.12 + 0.88 * smoothstep( 0.42, 0.22, fin );
  c *= 0.85 + 0.15 * smoothstep( 0.5, 0.2, abs( fract( vUv.y * 48.0 ) - 0.5 ) );
  // it is late: the light only drifts across it here and there
  c *= 0.05 + 0.95 * smoothstep( 0.15, 1.0, 0.5 + 0.5 * sin( p.x * 1.1 - t * 1.4 + b * 0.6 ) );
  gl_FragColor = vec4( c * 0.36 * uLevel, 1.0 );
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
  const a = poly([[0, 0], [0.42, 0], [0.56, 0.42], [1.14, 0.42], [1.28, 0], [1.7, 0], [1.08, 2], [0.62, 2]], [[[0.67, 0.78], [0.85, 1.36], [1.03, 0.78]]]);
  const m = poly([[0, 0], [0.4, 0], [0.4, 1.24], [0.8, 0.5], [1.05, 0.5], [1.45, 1.24], [1.45, 0], [1.85, 0], [1.85, 2], [1.42, 2], [0.925, 1.06], [0.43, 2], [0, 2]]);
  const ga = new THREE.ShapeGeometry(a);
  const gm = new THREE.ShapeGeometry(m).translate(1.86, 0, 0);
  const da = new THREE.ExtrudeGeometry(a, { depth: 0.42, bevelEnabled: false });
  const dm = new THREE.ExtrudeGeometry(m, { depth: 0.42, bevelEnabled: false }).translate(1.86, 0, 0);
  return { face: merge([ga, gm]), body: merge([da, dm]) };
}

/**
 * AM Agency — a new media marketing and content agency, as a building one would actually rent for it:
 * three dark storeys pushed over one another like stacked boxes. At street level a studio behind a wall
 * of glass, with the project's own artwork on a large display; above it a floor of glass where people
 * work late; and wrapped around the top a facade of moving light. The initials stand by a black pool.
 * (Local coordinates: z = 0 is the glass at street level, negative z the pavement in front of it.)
 */
export function buildAgency(kit: Kit, lib: Library, cx: number) {
  const Z = ZONE.agency;
  const cladding = lib.plain(Z, { color: "#37323f", roughness: 0.42, metalness: 0.55, envMapIntensity: 1.5 }, { macro: 0.14, aoRadius: 0.7, aoStrength: 0.4 });
  const black = lib.plain(Z, { color: "#121015", roughness: 0.3, metalness: 0.65 });
  const pale = lib.surface("plaster", Z, { color: "#cfc7da" });

  /* ------------------------------------------------ the pool and the way in */
  const pool = { x0: cx - 8.2, x1: cx - 1.6, z0: -8.4, z1: -3.6 };
  const k = 0.24;
  kit.boxes(
    [
      { min: [pool.x0 - k, 0, pool.z0 - k], max: [pool.x1 + k, 0.12, pool.z0] },
      { min: [pool.x0 - k, 0, pool.z1], max: [pool.x1 + k, 0.12, pool.z1 + k] },
      { min: [pool.x0 - k, 0, pool.z0], max: [pool.x0, 0.12, pool.z1] },
      { min: [pool.x1, 0, pool.z0], max: [pool.x1 + k, 0.12, pool.z1] },
      { min: [cx - 8.6, 0, -3.2], max: [cx + 8.6, 0.14, 0] },
    ],
    black
  );
  // still water, seen from low across the road: it shows the lit front above it, brightest at the far edge
  const water = kit.own(glowMaterial("#ffffff", 1));
  water.vertexColors = true;
  const sheet = new THREE.PlaneGeometry(pool.x1 - pool.x0, pool.z1 - pool.z0).rotateX(-Math.PI / 2).translate((pool.x0 + pool.x1) / 2, 0.07, (pool.z0 + pool.z1) / 2);
  const tint = Array.from({ length: 4 }, (_, i) => (sheet.attributes.position.getZ(i) > (pool.z0 + pool.z1) / 2 ? [0.04, 0.018, 0.09] : [0.006, 0.003, 0.018]));
  sheet.setAttribute("color", new THREE.Float32BufferAttribute(tint.flat(), 3));
  kit.mesh(sheet, water, { receive: false });
  const edge = kit.own(glowMaterial("#8b5cff", 1.1));
  kit.boxes([{ min: [cx - 8.6, 0.05, -3.225], max: [cx + 8.6, 0.085, -3.2] }, { min: [pool.x0 - k, 0.03, pool.z0 - k - 0.02], max: [pool.x1 + k, 0.055, pool.z0 - k] }], edge);

  /* ------------------------------------------------ street level: the studio */
  const H = 4.4;
  const D = 11;
  kit.boxes(
    [
      { min: [cx - 8, 0, -0.2], max: [cx - 7.5, H, D] },
      { min: [cx + 7.5, 0, -0.2], max: [cx + 8, H, D] },
      { min: [cx - 8, 0, D - 0.3], max: [cx + 8, H, D] },
    ],
    cladding
  );
  kit.plane([cx, H / 2, 0], [15, H - 0.05], "-z", kit.own(glassMaterial(0.05, "#000000", 0.02))).renderOrder = 2;
  const frames: Box[] = [];
  for (let x = -7.5; x <= 7.6; x += 2.5) frames.push(cbox(cx + x, H / 2, 0, 0.07, H, 0.16));
  frames.push(cbox(cx, 0.2, 0, 15, 0.12, 0.14), cbox(cx, H - 0.06, 0, 15, 0.12, 0.14), cbox(cx + 3.75, 3.0, -0.02, 2.5, 0.07, 0.14), cbox(cx + 3.75, 1.5, -0.02, 0.05, 2.9, 0.12), cbox(cx + 3.6, 1.35, -0.14, 0.035, 1.2, 0.035), cbox(cx + 3.9, 1.35, -0.14, 0.035, 1.2, 0.035));
  kit.boxes(frames, black);

  /* ------------------------------------------------ first floor: a longer box, pushed to one side, all glass */
  const f1 = { x0: cx - 9.4, x1: cx + 6.9, z0: -2.6, y0: H, y1: H + 3.9 };
  kit.boxes(
    [
      { min: [f1.x0, f1.y0, f1.z0], max: [f1.x1, f1.y0 + 0.42, D] },
      { min: [f1.x0, f1.y1 - 0.34, f1.z0], max: [f1.x1, f1.y1, D] },
      { min: [f1.x0, f1.y0, f1.z0], max: [f1.x0 + 0.34, f1.y1, D] },
      { min: [f1.x1 - 0.34, f1.y0, f1.z0], max: [f1.x1, f1.y1, D] },
    ],
    cladding
  );
  kit.plane([(f1.x0 + f1.x1) / 2, (f1.y0 + f1.y1) / 2, f1.z0 + 0.35], [f1.x1 - f1.x0 - 0.6, f1.y1 - f1.y0 - 0.7], "-z", kit.own(glassMaterial(0.08, "#000000", 0.02))).renderOrder = 2;
  const bars: Box[] = [];
  for (let x = f1.x0 + 1.63; x < f1.x1 - 0.5; x += 1.63) bars.push(cbox(x, (f1.y0 + f1.y1) / 2, f1.z0 + 0.36, 0.05, f1.y1 - f1.y0 - 0.7, 0.1));
  kit.boxes(bars, black);
  // the rooms behind it: pale walls and long lines of light
  const room = kit.own(glowMaterial("#8d6cff", 0.07, interiorTexture(kit, 12, 5)));
  kit.plane([(f1.x0 + f1.x1) / 2, (f1.y0 + f1.y1) / 2, 2.6], [f1.x1 - f1.x0 - 0.7, f1.y1 - f1.y0 - 0.7], "-z", room);
  const strips = kit.own(glowMaterial("#b79aff", 1.5));
  const asleep = kit.own(glowMaterial("#8d6cff", 0.22));
  const tubes: Box[] = [];
  for (const z of [-1.1, 0.7]) for (let x = f1.x0 + 1.2; x < f1.x1 - 2; x += 3.3) tubes.push(cbox(x + 1.1, f1.y1 - 0.5, z, 2.4, 0.04, 0.07));
  kit.boxes(tubes, asleep);

  /* ------------------------------------------------ the top: a dark volume wrapped in moving light */
  const f2 = { x0: cx - 7.2, x1: cx + 9.2, z0: -1.5, y0: f1.y1, y1: f1.y1 + 4.6 };
  kit.boxes([{ min: [f2.x0, f2.y0, f2.z0], max: [f2.x1, f2.y1, D] }, { min: [f2.x0 - 0.12, f2.y1, f2.z0 - 0.3], max: [f2.x1 + 0.12, f2.y1 + 0.2, D] }, { min: [f2.x0 - 0.12, f2.y0, f2.z0 - 0.3], max: [f2.x1 + 0.12, f2.y0 + 0.16, f2.z0] }], cladding);
  const media = kit.own(
    new THREE.ShaderMaterial({
      vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }",
      fragmentShader: MEDIA_FRAG,
      uniforms: { uTime: { value: 0 }, uLevel: { value: 0 } },
    })
  );
  const led = new THREE.PlaneGeometry(f2.x1 - f2.x0 - 0.3, f2.y1 - f2.y0 - 0.45);
  led.rotateY(Math.PI);
  led.translate((f2.x0 + f2.x1) / 2, (f2.y0 + f2.y1) / 2 + 0.05, f2.z0 - 0.04);
  kit.mesh(led, media, { receive: false });

  /* ------------------------------------------------ the name on the first floor's edge, and across the light */
  const name = [{ text: "AM AGENCY", font: FONT.display, size: 0.78, y: 0.79, weight: 800, tracking: "34px" }];
  const { mask, glow } = letterTextures(name, 1536, 224, 0.09);
  kit.own(mask);
  kit.own(glow);
  const sign = kit.own(glowMaterial("#ffffff", 2, mask, true));
  const halo = kit.own(glowMaterial("#c06bff", 1, glow, true));
  const board = cbox(cx + 0.9, f2.y0 + 2.4, f2.z0 - 0.12, 9.8, 1.9, 0.12);
  kit.boxes([board], black);
  kit.plane([cx + 0.9, f2.y0 + 2.4, f2.z0 - 0.19], [9.6, 1.4], "-z", halo).renderOrder = 1;
  kit.plane([cx + 0.9, f2.y0 + 2.4, f2.z0 - 0.21], [9.6, 1.4], "-z", sign).renderOrder = 2;
  const small = kit.own(signTexture([{ text: "AM AGENCY", font: FONT.display, size: 0.6, y: 0.72, weight: 700, tracking: "30px" }], { w: 1024, h: 160, color: "#ffffff" }));
  const door = kit.own(glowMaterial("#f4d8ff", 0.9, small, true));
  kit.plane([cx + 3.75, f1.y0 + 0.21, f1.z0 - 0.012], [3.4, 0.4], "-z", door);

  // the initials, standing beside the pool
  const { face, body } = initials();
  const letters = new THREE.Group();
  const faceMat = kit.own(glowMaterial("#ff5cc0", 0.9));
  const faceMesh = new THREE.Mesh(kit.own(face), faceMat);
  faceMesh.position.z = 0.425;
  letters.add(new THREE.Mesh(kit.own(body), black), faceMesh);
  letters.scale.setScalar(0.95);
  letters.rotation.y = Math.PI - 0.12;
  letters.position.set(cx + 8.9, 0, -5.4);
  kit.add(letters);

  // soffit downlights
  const dots = kit.own(glowMaterial("#c9b4ff", 2.6));
  const discs: THREE.BufferGeometry[] = [];
  for (let x = -7; x <= 6.6; x += 1.7) discs.push(new THREE.CircleGeometry(0.07, 16).rotateX(Math.PI / 2).translate(cx + x, H - 0.005, -1.4));
  kit.mesh(merge(discs), dots, { receive: false });

  /* ------------------------------------------------ inside the studio */
  kit.boxes([{ min: [cx - 7.5, 0.02, 0], max: [cx + 7.5, 0.14, D - 0.3] }], lib.surface("screed", Z, { color: "#8d879a", envMapIntensity: 1.4 }), TILE.screed);
  kit.boxes([{ min: [cx - 7.5, H - 0.08, 0], max: [cx + 7.5, H, D - 0.3] }], black);
  kit.boxes([{ min: [cx - 7.5, 0.14, 7.2], max: [cx + 7.5, H - 0.08, 7.3] }], pale, TILE.plaster);
  // the display with the project's own artwork
  const display = kit.own(glowMaterial("#ffffff", 0.7, imageTexture(kit, "/projects/am-agency.jpg")));
  kit.boxes([cbox(cx - 0.6, 2.2, 3.35, 3.5, 3.5, 0.12)], black);
  kit.plane([cx - 0.6, 2.2, 3.28], [3.34, 3.34], "-z", display);
  // two photo backdrops with softboxes, a camera on its tripod: this is where the content is made
  const sweep = kit.own(glowMaterial("#7c4dff", 0.2));
  kit.plane([cx + 5.6, 2.1, 6.9], [2.9, 3.4], "-z", sweep);
  const soft = kit.own(glowMaterial("#d9b8ff", 0.45));
  const stands: THREE.BufferGeometry[] = [];
  for (const [x, z, a] of [[4.0, 4.4, 0.5], [7.0, 4.6, -0.5]] as const) {
    stands.push(cylinderAt(cx + x, 0.14, z, 0.025, 0.025, 2.4, 8));
    const g = new THREE.PlaneGeometry(0.95, 0.95).rotateX(0.25).rotateY(a + Math.PI).translate(cx + x, 2.7, z);
    kit.mesh(g, soft, { receive: false });
  }
  stands.push(cylinderAt(cx + 5.5, 0.14, 3.2, 0.02, 0.2, 1.35, 6));
  kit.mesh(merge(stands), black);
  kit.boxes([cbox(cx + 5.5, 1.6, 3.2, 0.2, 0.16, 0.34)], black);
  const screens = kit.own(glowMaterial("#7d86e8", 0.5));
  const desks: Box[] = [];
  const monitors: Box[] = [];
  const cases: Box[] = [];
  const r = rng(8);
  for (const [dx, dz] of [[-6, 2.4], [-3.8, 2.4], [-6, 5.2], [-3.8, 5.2]]) {
    desks.push({ min: [cx + dx - 1, 0.86, dz - 0.42], max: [cx + dx + 1, 0.91, dz + 0.42] }, cbox(cx + dx - 0.92, 0.5, dz, 0.05, 0.72, 0.74), cbox(cx + dx + 0.92, 0.5, dz, 0.05, 0.72, 0.74));
    monitors.push(cbox(cx + dx - 0.32, 1.26, dz - 0.06, 0.62, 0.36, 0.02), cbox(cx + dx + 0.36, 1.26, dz - 0.06, 0.62, 0.36, 0.02));
    cases.push(cbox(cx + dx - 0.32, 1.26, dz - 0.03, 0.66, 0.4, 0.03), cbox(cx + dx + 0.36, 1.26, dz - 0.03, 0.66, 0.4, 0.03), cbox(cx + dx + (r() - 0.5), 1.0, dz, 0.06, 0.18, 0.06));
  }
  kit.boxes(desks, lib.surface("oak", Z, { color: "#d9c3a0" }), TILE.oak);
  kit.boxes(cases, black);
  kit.boxes(monitors, screens);
  const lines: Box[] = [];
  for (const z of [1.6, 4.4, 6.4]) lines.push(cbox(cx, H - 0.1, z, 13, 0.03, 0.09));
  kit.boxes(lines, strips);

  // planters at the entrance
  kit.boxes([cbox(cx + 6.2, 0.4, -2.2, 1.5, 0.62, 0.9), cbox(cx + 1.3, 0.4, -2.2, 1.5, 0.62, 0.9)], black);
  trees(kit, lib, Z, [[cx + 6.2, -2.2, 0.68], [cx + 1.3, -2.2, 0.64]], 0.6);

  return () => {
    const v = 0.35 + 0.65 * world.p2;
    media.uniforms.uTime.value = world.clock;
    media.uniforms.uLevel.value = v;
    for (const m of [faceMat, sign, halo, door, dots, screens, strips, asleep, edge, room, sweep, soft, water]) setGlow(m, v);
    setGlow(display, 0.5 + 0.5 * world.p2);
  };
}
