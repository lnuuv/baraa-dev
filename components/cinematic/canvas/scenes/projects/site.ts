import * as THREE from "three";
import { ZONE } from "@/lib/cinematic/layout";
import { world } from "@/lib/world";
import { cbox, merge, rng, tubeBetween, type Box, type Vec3 } from "../../geometry";
import type { Kit } from "../../kit";
import { pulse } from "../../lights";
import { arch } from "../../materials/arch";
import { glassMaterial, glowMaterial, setGlow, type Library } from "../../materials/library";
import { FONT, stencilTexture } from "../../materials/signs";
import { TILE } from "../../materials/textures";
import { interiorTexture } from "./street";

/**
 * The project that does not exist yet — the visitor's. A contemporary building caught halfway: on one
 * side its first bays already stand finished, glass and oak and warm light; on the other the concrete
 * frame is still rising behind scaffolding, with rebar waiting for the next pour, work lights, blocks
 * on pallets, and a tower crane over it all. On the scaffolding a banner says whose it is.
 * (Local coordinates: z = 0 is the building line, negative z the square in front of it.)
 */
export function buildSite(kit: Kit, lib: Library, cx: number, arabic: boolean, details: boolean) {
  const Z = ZONE.site;
  const concrete = lib.surface("concrete", Z, { color: "#cfc7bb", aoRadius: 0.8, aoStrength: 0.4 });
  const plywood = lib.surface("plywood", Z);
  const steel = lib.plain(Z, { color: "#9a9ea3", roughness: 0.42, metalness: 0.9 });
  const rust = lib.plain(Z, { color: "#6a4128", roughness: 0.7, metalness: 0.6 });
  const dark = lib.plain(Z, { color: "#25211d", roughness: 0.4, metalness: 0.75 });
  const oak = lib.surface("oak", Z, { color: "#d6ab78" });

  // the plot: compacted earth in front of the unfinished side
  kit.boxes([{ min: [cx - 9.6, -0.05, -4.4], max: [cx + 9.6, 0.02, 14] }], lib.surface("screed", Z, { color: "#7d6b57", normalScale: 2, macro: 0.45, macroRough: 0.2 }), TILE.screed);

  /* ------------------------------------------------ the frame: slabs and columns of the whole building */
  const F = 3.7; // storey height
  const T = 0.32;
  const D = 11;
  const cols: Box[] = [];
  const xs = [-8, -4, 0, 4, 8];
  // slabs step back at the open end, floor by floor
  const reach = [8.6, 8.6, 4.6, 0.6];
  reach.forEach((x1, f) => cols.push({ min: [cx - 8.6, (f + 1) * F - T, -0.6], max: [cx + x1, (f + 1) * F, D] }));
  for (const x of xs) for (const z of [0, 5.2, 10.4]) for (let f = 0; f < 4; f++) if (x <= reach[f] + 0.1) cols.push(cbox(cx + x, f * F + (F - T) / 2, z, 0.42, F - T, 0.42));
  // the lift core, ahead of everything else, and a stair seen through the frame
  cols.push({ min: [cx + 1.2, 0, 6.6], max: [cx + 1.45, 4 * F + 1.6, 9.8] }, { min: [cx + 1.45, 0, 9.55], max: [cx + 4, 4 * F + 0.9, 9.8] });
  for (let i = 0; i < 12; i++) cols.push({ min: [cx + 4.6, i * 0.31, 2.2 + i * 0.32], max: [cx + 6.0, i * 0.31 + 0.3, 2.52 + i * 0.32] });
  kit.boxes(cols, concrete, TILE.concrete);

  /* ------------------------------------------------ the finished side: glass, oak and light, three floors of it */
  const done = { x0: cx - 8.6, x1: cx - 0.2 };
  const frames: Box[] = [];
  const panels: Box[] = [];
  const fins: Box[] = [];
  const glass = kit.own(glassMaterial(0.07));
  const warm = [31, 47, 5].map((seed) => kit.own(glowMaterial("#ffc58c", 1.15, interiorTexture(kit, seed, 3))));
  const lit = kit.own(glowMaterial("#ffdcae", 4));
  const tubesOfLight: Box[] = [];
  for (let f = 0; f < 3; f++) {
    const y0 = f * F;
    const y1 = y0 + F - T;
    kit.plane([(done.x0 + done.x1) / 2, (y0 + y1) / 2, -0.35], [done.x1 - done.x0, y1 - y0], "-z", glass).renderOrder = 2;
    kit.plane([(done.x0 + done.x1) / 2, (y0 + y1) / 2, 4.4], [done.x1 - done.x0, y1 - y0], "-z", warm[f]);
    for (let x = done.x0; x <= done.x1 + 0.01; x += 1.4) frames.push(cbox(x, (y0 + y1) / 2, -0.36, 0.06, y1 - y0, 0.12));
    frames.push(cbox((done.x0 + done.x1) / 2, y1 - 0.04, -0.36, done.x1 - done.x0, 0.08, 0.12), cbox((done.x0 + done.x1) / 2, y0 + 0.05, -0.36, done.x1 - done.x0, 0.1, 0.12));
    // the slab edges are already dressed in dark metal here
    frames.push({ min: [done.x0 - 0.12, y1, -0.86], max: [done.x1 + 0.1, y1 + T + 0.04, -0.6] });
    for (let x = done.x0 + 1; x < done.x1 - 0.6; x += 2.1) tubesOfLight.push(cbox(x + 0.5, y1 - 0.1, 1.4, 1.5, 0.04, 0.07));
    // some rooms have their inner walls and shelves
    panels.push({ min: [done.x0 + 0.1, y0, 3.9], max: [done.x0 + 2.6, y1, 4.1] }, cbox(done.x0 + 4.2 + f * 0.9, y0 + 0.45, 2.4, 2.0, 0.9, 0.7));
  }
  // slim oak fins shade the upper floors
  for (let x = done.x0 + 0.1; x < done.x0 + 5.0; x += 0.35) fins.push(cbox(x, F + (2 * F - T) / 2, -0.72, 0.07, 2 * F - T, 0.2));
  kit.boxes(frames, dark);
  kit.boxes(panels, oak, TILE.oak);
  kit.boxes(fins, oak, TILE.oak);
  kit.boxes(tubesOfLight, lit);
  kit.boxes([{ min: [cx - 9.2, 0.02, -2.4], max: [cx - 0.2, 0.14, -0.3] }], lib.surface("limestone", Z, { color: "#e6dac5" }), TILE.limestone);

  /* ------------------------------------------------ the open side: rebar, formwork, scaffolding */
  const rebar: THREE.BufferGeometry[] = [];
  const bars = (x: number, y: number, z: number, h: number) => {
    for (const [ox, oz] of [[-0.14, -0.14], [0.14, -0.14], [-0.14, 0.14], [0.14, 0.14], [0, -0.14], [0, 0.14]]) rebar.push(tubeBetween([x + ox, y, z + oz], [x + ox * 1.05, y + h, z + oz * 1.05], 0.014, 5));
  };
  for (const z of [0, 5.2, 10.4]) {
    bars(cx + 8, 2 * F, z, 1.3);
    bars(cx + 4, 3 * F, z, 1.3);
    for (const x of [-8, -4, 0]) bars(cx + x, 4 * F, z, 1.2);
  }
  kit.mesh(merge(rebar), rust);
  kit.boxes(
    [
      { min: [cx + 7.68, 2 * F, -0.33], max: [cx + 8.32, 2 * F + 1.4, -0.3] },
      { min: [cx + 7.68, 2 * F, 0.3], max: [cx + 8.32, 2 * F + 1.4, 0.33] },
      { min: [cx + 4.7, 2 * F - T - 0.08, -0.5], max: [cx + 8.7, 2 * F - T, 10] },
      { min: [cx + 7.2, 0, -3.4], max: [cx + 8.2, 0.4, -1.2] },
    ],
    plywood,
    TILE.plywood
  );
  const tubes: THREE.BufferGeometry[] = [];
  const sz0 = -1.75;
  const sz1 = -0.95;
  const sxs = [0.4, 2.45, 4.5, 6.55, 8.6].map((x) => cx + x);
  const levels = [0.2, 2.1, 4.0, 5.9, 7.8];
  for (const x of sxs) for (const z of [sz0, sz1]) tubes.push(tubeBetween([x, 0, z], [x, 8.9, z], 0.026, 6));
  for (const y of [...levels, 8.8]) for (const z of [sz0, sz1]) tubes.push(tubeBetween([sxs[0] - 0.1, y, z], [sxs[4] + 0.1, y, z], 0.024, 6));
  for (const [a, b, y] of [[0, 1, 0.2], [1, 2, 4.0], [2, 3, 0.2], [3, 4, 4.0]]) tubes.push(tubeBetween([sxs[a], y, sz0], [sxs[b], y + 3.8, sz0], 0.022, 6));
  for (const x of sxs) for (const y of levels.slice(1)) tubes.push(tubeBetween([x, y, sz0], [x, y, sz1], 0.022, 6));
  kit.mesh(merge(tubes), steel);
  const planks: Box[] = [];
  for (const y of levels.slice(1)) planks.push({ min: [sxs[0] - 0.05, y + 0.02, sz0 - 0.05], max: [sxs[4] + 0.05, y + 0.07, sz1 + 0.05] });
  kit.boxes(planks, plywood, TILE.plywood);
  // a crowd barrier: you look, you do not walk in
  const barrier: THREE.BufferGeometry[] = [];
  for (const [a, b] of [[cx + 0.6, cx + 3.2], [cx + 3.4, cx + 6], [cx + 6.2, cx + 8.8]] as const) {
    barrier.push(tubeBetween([a, 1.05, -3.9], [b, 1.05, -3.9], 0.022, 6), tubeBetween([a, 0.25, -3.9], [b, 0.25, -3.9], 0.022, 6));
    for (let x = a; x <= b + 1e-3; x += (b - a) / 9) barrier.push(tubeBetween([x, 0.25, -3.9], [x, 1.05, -3.9], 0.009, 4));
    barrier.push(tubeBetween([a, 0, -4.1], [a, 1.05, -3.9], 0.022, 6), tubeBetween([b, 0, -4.1], [b, 1.05, -3.9], 0.022, 6));
  }
  kit.mesh(merge(barrier), steel);

  /* ------------------------------------------------ blocks, cement bags */
  const r = rng(23);
  const blocks: Box[] = [];
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 4; k++) blocks.push(cbox(cx + 4.9 + i * 0.41, 0.27 + k * 0.21, -3.0 + j * 0.21, 0.4, 0.2, 0.2));
  blocks.push({ min: [cx + 4.65, 0, -3.25], max: [cx + 6.7, 0.16, -2.2] });
  kit.boxes(blocks, lib.surface("concrete", Z, { color: "#aba59c", normalScale: 1.6 }), TILE.concrete);
  const bags: Box[] = [];
  for (let i = 0; i < 7; i++) bags.push(cbox(cx + 1.4 + (i % 4) * 0.48 + r() * 0.05, 0.08 + Math.floor(i / 4) * 0.15, -2.8 + r() * 0.08, 0.44, 0.15, 0.62));
  kit.boxes(bags, lib.plain(Z, { color: "#c4baa7", roughness: 0.95, metalness: 0 }, { macro: 0.3 }));

  /* ------------------------------------------------ the banner: whose building this is */
  const lines = arabic
    ? [
        { text: "مشروعك", font: FONT.kufi, size: 0.5, y: 0.52, weight: 700, dir: "rtl" as CanvasDirection },
        { text: "YOUR BUILD", font: FONT.display, size: 0.19, y: 0.86, weight: 700, tracking: "30px", color: "#c5261a" },
      ]
    : [
        { text: "YOUR BUILD", font: FONT.display, size: 0.5, y: 0.56, weight: 800, tracking: "10px", stretch: "condensed" as CanvasFontStretch },
        { text: "BUILD YOUR WEBSITE", font: FONT.display, size: 0.17, y: 0.86, weight: 600, tracking: "26px", color: "#9c1810" },
      ];
  const cloth = kit.own(stencilTexture(lines, { w: 2048, h: 600, color: "#1c1a17", bg: "#e9e2d3" }));
  const clothMat = kit.own(arch({ map: cloth, color: "#958f85", roughness: 0.9, metalness: 0, side: THREE.DoubleSide }, { zone: Z, macro: 0.12 }));
  const sheet = new THREE.PlaneGeometry(8, 2.34, 48, 10);
  const sp = sheet.getAttribute("position");
  // laced to the tubes at top and bottom, so it bellies a little in between
  for (let i = 0; i < sp.count; i++) {
    const u = sp.getX(i) / 4;
    const v = sp.getY(i) / 1.17;
    sp.setZ(i, (1 - v * v) * 0.07 * (0.6 + 0.4 * Math.sin(u * 7)) + 0.015 * Math.sin(u * 23 + v * 3));
  }
  sheet.computeVertexNormals();
  sheet.rotateY(Math.PI);
  sheet.translate(cx + 4.5, 4.95, sz0 - 0.09);
  kit.mesh(sheet, clothMat, { receive: false });

  /* ------------------------------------------------ the tower crane behind, waiting for the next lift */
  const crane: THREE.BufferGeometry[] = [];
  const kx = cx + 10.6;
  const kz = 13;
  const H = 23;
  const m = 0.55;
  const corners: [number, number][] = [[-m, -m], [m, -m], [m, m], [-m, m]];
  for (const [ox, oz] of corners) crane.push(tubeBetween([kx + ox, 0, kz + oz], [kx + ox, H, kz + oz], 0.05, 5));
  for (let y = 0; y < H - 0.5; y += 1.4)
    corners.forEach(([ox, oz], i) => {
      const [nx, nz] = corners[(i + 1) % 4];
      crane.push(tubeBetween([kx + ox, y, kz + oz], [kx + nx, y + 1.4, kz + nz], 0.025, 4));
    });
  // jib toward the building, counter-jib behind, tie bars from the tower head
  const jib = (x: number, y: number) => [x, y, kz] as Vec3;
  crane.push(tubeBetween(jib(kx + 5, H), jib(kx - 17, H), 0.06, 5), tubeBetween(jib(kx + 5, H + 0.8), jib(kx - 16.6, H + 0.7), 0.045, 5));
  for (let x = kx - 16.6; x < kx + 4; x += 1.1) crane.push(tubeBetween(jib(x, H), jib(x + 0.55, H + 0.75), 0.022, 4), tubeBetween(jib(x + 0.55, H + 0.75), jib(x + 1.1, H), 0.022, 4));
  crane.push(tubeBetween(jib(kx, H), jib(kx, H + 3), 0.07, 5), tubeBetween(jib(kx, H + 3), jib(kx - 11, H + 0.7), 0.02, 4), tubeBetween(jib(kx, H + 3), jib(kx + 4.6, H + 0.8), 0.02, 4));
  crane.push(tubeBetween(jib(kx - 8.4, H), jib(kx - 8.4, 17.4), 0.012, 4));
  kit.mesh(merge(crane), lib.plain(Z, { color: "#a5391f", roughness: 0.55, metalness: 0.4 }));
  kit.boxes([cbox(kx + 4.2, H - 0.6, kz, 1.4, 1.1, 0.9), cbox(kx - 8.4, 17.2, kz, 0.3, 0.4, 0.3)], concrete, TILE.concrete);
  const beacon = kit.own(glowMaterial("#ff2a18", 9));
  const beacons: THREE.BufferGeometry[] = [];
  for (const [bx, by] of [
    [kx, H + 3.1],
    [kx - 17, H + 0.1],
  ]) beacons.push(new THREE.SphereGeometry(0.13, 12, 8).translate(bx, by, kz));
  // two hazard lamps on the barrier share its light
  for (const bx of [cx + 0.6, cx + 8.8]) beacons.push(new THREE.SphereGeometry(0.08, 12, 8).translate(bx, 1.15, -3.9));
  kit.mesh(merge(beacons), beacon, { receive: false });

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
  tripod(cx - 0.5, -4.6, 2.9, [0.75, 0.12, 1]);
  tripod(cx + 9.4, -4.4, 3.2, [-0.6, 0.12, 1]);

  /* ------------------------------------------------ dust drifting in the light */
  let dust: THREE.Points | null = null;
  if (details) {
    const n = 900;
    const p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) p.set([cx + 4.5 + (r() - 0.5) * 9, r() * 8, -4 + r() * 8], i * 3);
    const geo = kit.own(new THREE.BufferGeometry());
    geo.setAttribute("position", new THREE.BufferAttribute(p, 3));
    const mat = kit.own(
      new THREE.PointsMaterial({ color: new THREE.Color(1, 0.8, 0.6).multiplyScalar(0.5), size: 0.03, sizeAttenuation: true, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    dust = new THREE.Points(geo, mat);
    kit.add(dust);
  }

  return () => {
    const t = world.clock;
    setGlow(heads, 0.4 + 0.6 * world.p3);
    for (const m of warm) setGlow(m, 0.4 + 0.6 * world.p3);
    setGlow(lit, 0.4 + 0.6 * world.p3);
    setGlow(beacon, 0.35 + 0.65 * pulse(0.4));
    if (dust) {
      dust.position.y = Math.sin(t * 0.13) * 0.15;
      dust.position.x = Math.sin(t * 0.07) * 0.3;
      dust.rotation.y = Math.sin(t * 0.05) * 0.02;
    }
  };
}
