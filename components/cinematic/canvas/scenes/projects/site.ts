import * as THREE from "three";
import { ZONE } from "@/lib/cinematic/layout";
import { world } from "@/lib/world";
import { cbox, merge, rng, tubeBetween, type Box, type Vec3 } from "../../geometry";
import type { Kit } from "../../kit";
import { arch } from "../../materials/arch";
import { glowMaterial, setGlow, type Library } from "../../materials/library";
import { FONT, stencilTexture } from "../../materials/signs";
import { TILE } from "../../materials/textures";
import { courtShell } from "./court";

/**
 * The project that does not exist yet — the visitor's. Seen through glass and never entered:
 * a concrete frame going up, rebar waiting for the next floor, scaffolding, formwork, work
 * lights on tripods, dust in their beams, and a plywood hoarding stencilled NEW BUSINESS.
 */
export function buildSite(kit: Kit, lib: Library, cx: number, arabic: boolean, details: boolean) {
  const Z = ZONE.site;
  courtShell(kit, lib, cx, Z, lib.surface("screed", Z, { color: "#6b5a48", normalScale: 2, macro: 0.45, macroRough: 0.2 }), TILE.screed);

  const concrete = lib.surface("concrete", Z, { color: "#bdb5aa", aoRadius: 0.8, aoStrength: 0.45 });
  const plywood = lib.surface("plywood", Z);
  const steel = lib.plain(Z, { color: "#8d9196", roughness: 0.42, metalness: 0.9 });
  const rust = lib.plain(Z, { color: "#5a3a26", roughness: 0.7, metalness: 0.6 });

  /* ------------------------------------------------ the concrete frame */
  const cols: Box[] = [];
  const xs = [cx - 4, cx, cx + 4];
  const zs = [10.2, 15.8];
  for (const x of xs) for (const z of zs) cols.push(cbox(x, 1.65, z, 0.42, 3.3, 0.42));
  cols.push({ min: [cx - 4.6, 3.3, 9.6], max: [cx + 4.6, 3.56, 16.4] });
  // starter columns for the next floor
  for (const x of [cx - 4, cx]) for (const z of zs) cols.push(cbox(x, 4.06, z, 0.42, 1.0, 0.42));
  // a beam edge and a core wall
  cols.push({ min: [cx + 2.2, 0, 17.2], max: [cx + 4.4, 3.3, 17.5] });
  kit.boxes(cols, concrete, TILE.concrete);

  const rebar: THREE.BufferGeometry[] = [];
  const bars = (x: number, y: number, z: number, h: number) => {
    for (const [ox, oz] of [
      [-0.14, -0.14],
      [0.14, -0.14],
      [-0.14, 0.14],
      [0.14, 0.14],
      [0, -0.14],
      [0, 0.14],
    ])
      rebar.push(tubeBetween([x + ox, y, z + oz], [x + ox * 1.05, y + h, z + oz * 1.05], 0.012, 5));
  };
  for (const z of zs) bars(cx + 4, 3.56, z, 1.1);
  for (const x of [cx - 4, cx]) for (const z of zs) bars(x, 4.56, z, 0.8);
  kit.mesh(merge(rebar), rust);

  // formwork around one starter column, plywood sheets leaning and stacked
  kit.boxes(
    [
      { min: [cx + 3.7, 3.56, 15.5], max: [cx + 4.3, 4.9, 15.52] },
      { min: [cx + 3.7, 3.56, 16.08], max: [cx + 4.3, 4.9, 16.1] },
      { min: [cx - 3.2, 0, 6.4], max: [cx - 1.98, 0.36, 8.84] },
    ],
    plywood,
    TILE.plywood
  );

  /* ------------------------------------------------ scaffolding along the front of the frame */
  const tubes: THREE.BufferGeometry[] = [];
  const sz0 = 8.7;
  const sz1 = 9.35;
  const sxs = [cx - 5, cx - 2.5, cx, cx + 2.5, cx + 5];
  const levels = [0.15, 2.0, 3.85, 5.7];
  for (const x of sxs) for (const z of [sz0, sz1]) tubes.push(tubeBetween([x, 0, z], [x, 6.3, z], 0.024, 6));
  for (const y of levels)
    for (const z of [sz0, sz1]) tubes.push(tubeBetween([cx - 5.1, y, z], [cx + 5.1, y, z], 0.022, 6));
  for (let i = 0; i < sxs.length - 1; i++) tubes.push(tubeBetween([sxs[i], 0.2, sz0], [sxs[i + 1], 3.8, sz0], 0.02, 6));
  for (const x of sxs) for (const y of levels.slice(1)) tubes.push(tubeBetween([x, y, sz0], [x, y, sz1], 0.02, 6));
  kit.mesh(merge(tubes), steel);
  const planks: Box[] = [];
  for (const y of [2.0, 3.85]) planks.push({ min: [cx - 5.05, y + 0.02, sz0 - 0.05], max: [cx + 5.05, y + 0.06, sz1 + 0.05] });
  kit.boxes(planks, plywood, TILE.plywood);
  // a crowd barrier: you look, you do not walk in
  const barrier: THREE.BufferGeometry[] = [];
  for (const [a, b] of [
    [cx - 2.6, cx - 0.1],
    [cx + 0.1, cx + 2.6],
  ] as const) {
    barrier.push(tubeBetween([a, 1.0, 5.2], [b, 1.0, 5.2], 0.02, 6), tubeBetween([a, 0.25, 5.2], [b, 0.25, 5.2], 0.02, 6));
    for (let x = a; x <= b + 1e-3; x += (b - a) / 8) barrier.push(tubeBetween([x, 0.25, 5.2], [x, 1.0, 5.2], 0.008, 4));
    barrier.push(tubeBetween([a, 0, 5.0], [a, 1.0, 5.2], 0.02, 6), tubeBetween([b, 0, 5.0], [b, 1.0, 5.2], 0.02, 6));
  }
  kit.mesh(merge(barrier), steel);

  /* ------------------------------------------------ blocks, cement bags */
  const r = rng(23);
  const blocks: Box[] = [];
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 3; j++)
      for (let k = 0; k < 4; k++) blocks.push(cbox(cx + 2.6 + i * 0.41, 0.17 + 0.1 + k * 0.21, 6.4 + j * 0.21, 0.4, 0.2, 0.2));
  blocks.push({ min: [cx + 2.35, 0, 6.15], max: [cx + 4.4, 0.16, 7.2] });
  kit.boxes(blocks, lib.surface("concrete", Z, { color: "#9c968e", normalScale: 1.6 }), TILE.concrete);
  const bags: Box[] = [];
  for (let i = 0; i < 7; i++) bags.push(cbox(cx - 1.2 + (i % 4) * 0.48 + r() * 0.05, 0.08 + Math.floor(i / 4) * 0.15, 6.9 + r() * 0.08, 0.44, 0.15, 0.62));
  kit.boxes(bags, lib.plain(Z, { color: "#b7ad9b", roughness: 0.95, metalness: 0 }, { macro: 0.3 }));

  /* ------------------------------------------------ the hoarding */
  kit.boxes([{ min: [cx - 6.4, 0, 21.4], max: [cx + 6.4, 2.6, 21.5] }], plywood, TILE.plywood);
  const posts: Box[] = [];
  for (let x = cx - 6; x <= cx + 6; x += 2) posts.push(cbox(x, 1.3, 21.55, 0.08, 2.6, 0.08));
  kit.boxes(posts, lib.surface("oak", Z, { color: "#b49a76" }), TILE.oak);
  const lines = arabic
    ? [
        { text: "مشروع جديد", font: FONT.kufi, size: 0.36, y: 0.5, weight: 700, dir: "rtl" as CanvasDirection },
        { text: "NEW BUSINESS", font: FONT.display, size: 0.2, y: 0.8, weight: 800, tracking: "24px", stretch: "condensed" as CanvasFontStretch },
      ]
    : [
        { text: "NEW BUSINESS", font: FONT.display, size: 0.36, y: 0.48, weight: 800, tracking: "24px", stretch: "condensed" as CanvasFontStretch },
        { text: "مشروع جديد", font: FONT.kufi, size: 0.18, y: 0.8, weight: 700, dir: "rtl" as CanvasDirection },
      ];
  const stencil = kit.own(stencilTexture(lines, { w: 2048, h: 512, color: "#1c1a17" }));
  const paintMat = kit.own(arch({ map: stencil, transparent: true, roughness: 0.85, metalness: 0 }, { zone: Z, macro: 0.08 }));
  kit.plane([cx, 1.45, 21.38], [8, 2], "-z", paintMat);

  /* ------------------------------------------------ work lights on tripods */
  const heads = kit.own(glowMaterial("#fff0d8", 12));
  const tripod = (x: number, z: number, h: number, aim: Vec3) => {
    const legs: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.4;
      legs.push(tubeBetween([x + Math.cos(a) * 0.45, 0, z + Math.sin(a) * 0.45], [x, h * 0.55, z], 0.015, 5));
    }
    legs.push(tubeBetween([x, h * 0.55, z], [x, h, z], 0.02, 6));
    kit.mesh(merge(legs), lib.plain(Z, { color: "#2a2a2a", roughness: 0.5, metalness: 0.7 }));
    const head = new THREE.Group();
    const box = new THREE.Mesh(kit.own(new THREE.BoxGeometry(0.42, 0.32, 0.12)), lib.plain(Z, { color: "#c8a21e", roughness: 0.5, metalness: 0.3 }));
    const lens = new THREE.Mesh(kit.own(new THREE.PlaneGeometry(0.36, 0.26)), heads);
    lens.position.z = 0.061;
    head.add(box, lens);
    head.position.set(x, h + 0.16, z);
    head.lookAt(x + aim[0], h + 0.16 + aim[1], z + aim[2]);
    kit.add(head);
  };
  tripod(cx - 4, 8, 2.45, [0.6, -0.25, 1]);
  tripod(cx + 4.5, 9, 3.05, [-0.7, -0.3, 1]);

  /* ------------------------------------------------ dust drifting in the light */
  let dust: THREE.Points | null = null;
  if (details) {
    const n = 900;
    const p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) p.set([cx + (r() - 0.5) * 10, r() * 4.5, 7 + r() * 10], i * 3);
    const geo = kit.own(new THREE.BufferGeometry());
    geo.setAttribute("position", new THREE.BufferAttribute(p, 3));
    const mat = kit.own(
      new THREE.PointsMaterial({ color: new THREE.Color(1, 0.8, 0.6).multiplyScalar(0.5), size: 0.018, sizeAttenuation: true, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    dust = new THREE.Points(geo, mat);
    kit.add(dust);
  }

  return (t: number) => {
    setGlow(heads, 0.4 + 0.6 * world.p3);
    if (dust) {
      dust.position.y = Math.sin(t * 0.13) * 0.15;
      dust.position.x = Math.sin(t * 0.07) * 0.3;
      dust.rotation.y = Math.sin(t * 0.05) * 0.02;
    }
  };
}
