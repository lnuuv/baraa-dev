import * as THREE from "three";
import { ZONE } from "@/lib/cinematic/layout";
import { world } from "@/lib/world";
import { cbox, merge, rng, tubeBetween, type Box, type Vec3 } from "../../geometry";
import type { Kit } from "../../kit";
import { pulse } from "../../lights";
import { arch } from "../../materials/arch";
import { glowMaterial, setGlow, type Library } from "../../materials/library";
import { FONT, stencilTexture } from "../../materials/signs";
import { TILE } from "../../materials/textures";

/**
 * The project that does not exist yet — the visitor's. A concrete frame three floors up and still
 * rising: rebar waiting for the next pour, scaffolding, formwork, blocks and cement on pallets, work
 * lights, dust in their beams, a tower crane with its red lamp, and on the scaffolding a banner that
 * says whose it is. (Local coordinates: the street kit turns it to the window.)
 */
export function buildSite(kit: Kit, lib: Library, cx: number, arabic: boolean, details: boolean) {
  const Z = ZONE.site;
  // the plot: compacted earth inside the pavement line
  kit.boxes([{ min: [cx - 6.5, -0.05, 9.2], max: [cx + 6.5, 0.02, 24] }], lib.surface("screed", Z, { color: "#6b5a48", normalScale: 2, macro: 0.45, macroRough: 0.2 }), TILE.screed);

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
  // the second floor stands; its slab covers two bays, the third is still open to the sky
  for (const x of xs) for (const z of zs) cols.push(cbox(x, 5.06, z, 0.42, 3.0, 0.42));
  cols.push({ min: [cx - 4.6, 6.56, 9.6], max: [cx + 0.6, 6.82, 16.4] });
  // starter columns for the floor after that, and the lift core running through all of them
  for (const z of zs) cols.push(cbox(cx - 4, 7.3, z, 0.42, 0.96, 0.42));
  cols.push({ min: [cx + 1.2, 0, 13.4], max: [cx + 1.42, 8.4, 15.6] }, { min: [cx + 1.42, 0, 15.38], max: [cx + 3.2, 7.7, 15.6] });
  // a stair flight, seen through the frame
  for (let i = 0; i < 11; i++) cols.push({ min: [cx - 2.7, i * 0.3, 11.4 + i * 0.3], max: [cx - 1.5, i * 0.3 + 0.3, 11.7 + i * 0.3] });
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
  for (const x of [cx, cx + 4]) for (const z of zs) bars(x, 6.56, z, 1.1);
  for (const z of zs) bars(cx - 4, 7.78, z, 0.8);
  kit.mesh(merge(rebar), rust);

  // formwork around one starter column, plywood sheets leaning and stacked
  kit.boxes(
    [
      { min: [cx + 3.7, 6.56, 9.9], max: [cx + 4.3, 7.8, 9.92] },
      { min: [cx + 3.7, 6.56, 10.48], max: [cx + 4.3, 7.8, 10.5] },
      { min: [cx + 1.0, 6.36, 9.62], max: [cx + 4.6, 6.42, 16.3] },
      { min: [cx - 5.9, 0, 11.2], max: [cx - 5.0, 0.36, 13.6] },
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
    barrier.push(tubeBetween([a, 1.0, 8.2], [b, 1.0, 8.2], 0.02, 6), tubeBetween([a, 0.25, 8.2], [b, 0.25, 8.2], 0.02, 6));
    for (let x = a; x <= b + 1e-3; x += (b - a) / 8) barrier.push(tubeBetween([x, 0.25, 8.2], [x, 1.0, 8.2], 0.008, 4));
    barrier.push(tubeBetween([a, 0, 8.0], [a, 1.0, 8.2], 0.02, 6), tubeBetween([b, 0, 8.0], [b, 1.0, 8.2], 0.02, 6));
  }
  kit.mesh(merge(barrier), steel);

  /* ------------------------------------------------ blocks, cement bags */
  const r = rng(23);
  const blocks: Box[] = [];
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 3; j++)
      for (let k = 0; k < 4; k++) blocks.push(cbox(cx + 2.6 + i * 0.41, 0.17 + 0.1 + k * 0.21, 10.6 + j * 0.21, 0.4, 0.2, 0.2));
  blocks.push({ min: [cx + 2.35, 0, 10.35], max: [cx + 4.4, 0.16, 11.4] });
  kit.boxes(blocks, lib.surface("concrete", Z, { color: "#9c968e", normalScale: 1.6 }), TILE.concrete);
  const bags: Box[] = [];
  for (let i = 0; i < 7; i++) bags.push(cbox(cx - 1.2 + (i % 4) * 0.48 + r() * 0.05, 0.08 + Math.floor(i / 4) * 0.15, 10.6 + r() * 0.08, 0.44, 0.15, 0.62));
  kit.boxes(bags, lib.plain(Z, { color: "#b7ad9b", roughness: 0.95, metalness: 0 }, { macro: 0.3 }));

  /* ------------------------------------------------ the banner: whose building this is */
  const lines = arabic
    ? [
        { text: "مشروعك", font: FONT.kufi, size: 0.5, y: 0.52, weight: 700, dir: "rtl" as CanvasDirection },
        { text: "YOUR BUILD", font: FONT.display, size: 0.19, y: 0.86, weight: 700, tracking: "30px", color: "#c5261a" },
      ]
    : [
        { text: "YOUR BUILD", font: FONT.display, size: 0.5, y: 0.56, weight: 800, tracking: "10px", stretch: "condensed" as CanvasFontStretch },
        { text: "BUILD YOUR WEBSITE", font: FONT.display, size: 0.17, y: 0.86, weight: 600, tracking: "26px", color: "#c5261a" },
      ];
  const cloth = kit.own(stencilTexture(lines, { w: 2048, h: 600, color: "#1c1a17", bg: "#e9e2d3" }));
  const clothMat = kit.own(arch({ map: cloth, roughness: 0.9, metalness: 0, side: THREE.DoubleSide }, { zone: Z, macro: 0.12 }));
  const sheet = new THREE.PlaneGeometry(5.6, 1.64, 40, 8);
  const sp = sheet.getAttribute("position");
  // laced to the tubes at top and bottom, so it bellies a little in between
  for (let i = 0; i < sp.count; i++) {
    const u = sp.getX(i) / 2.8;
    const v = sp.getY(i) / 0.82;
    sp.setZ(i, (1 - v * v) * 0.07 * (0.6 + 0.4 * Math.sin(u * 7)) + 0.015 * Math.sin(u * 23 + v * 3));
  }
  sheet.computeVertexNormals();
  sheet.rotateY(Math.PI);
  sheet.translate(cx - 0.6, 2.93, 8.6);
  kit.mesh(sheet, clothMat, { receive: false });

  /* ------------------------------------------------ the tower crane behind, waiting for the next lift */
  const crane: THREE.BufferGeometry[] = [];
  const kx = cx - 4.4;
  const kz = 20;
  const H = 17;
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
  crane.push(tubeBetween(jib(kx - 4.5, H), jib(kx + 13, H), 0.06, 5), tubeBetween(jib(kx - 4.5, H + 0.8), jib(kx + 12.6, H + 0.7), 0.045, 5));
  for (let x = kx - 4; x < kx + 12.6; x += 1.1) crane.push(tubeBetween(jib(x, H), jib(x + 0.55, H + 0.75), 0.022, 4), tubeBetween(jib(x + 0.55, H + 0.75), jib(x + 1.1, H), 0.022, 4));
  crane.push(tubeBetween(jib(kx, H), jib(kx, H + 3), 0.07, 5), tubeBetween(jib(kx, H + 3), jib(kx + 9, H + 0.7), 0.02, 4), tubeBetween(jib(kx, H + 3), jib(kx - 4.2, H + 0.8), 0.02, 4));
  crane.push(tubeBetween(jib(kx + 7.4, H), jib(kx + 7.4, 10.2), 0.012, 4));
  kit.mesh(merge(crane), lib.plain(Z, { color: "#a5391f", roughness: 0.55, metalness: 0.4 }));
  kit.boxes([cbox(kx - 3.8, H - 0.6, kz, 1.4, 1.1, 0.9), cbox(kx + 7.4, 10.05, kz, 0.3, 0.4, 0.3)], concrete, TILE.concrete);
  const beacon = kit.own(glowMaterial("#ff2a18", 9));
  const beacons: THREE.BufferGeometry[] = [];
  for (const [bx, by] of [
    [kx, H + 3.1],
    [kx + 13, H + 0.1],
  ]) beacons.push(new THREE.SphereGeometry(0.13, 12, 8).translate(bx, by, kz));
  // two hazard lamps on the barrier share its light
  for (const bx of [cx - 2.6, cx + 2.6]) beacons.push(new THREE.SphereGeometry(0.07, 12, 8).translate(bx, 1.09, 8.2));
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
  tripod(cx - 4.4, 9.1, 2.45, [0.5, 0.05, 1]);
  tripod(cx + 4.6, 9.3, 3.05, [-0.55, 0.05, 1]);

  /* ------------------------------------------------ dust drifting in the light */
  let dust: THREE.Points | null = null;
  if (details) {
    const n = 900;
    const p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) p.set([cx + (r() - 0.5) * 10, r() * 5.5, 8.5 + r() * 9], i * 3);
    const geo = kit.own(new THREE.BufferGeometry());
    geo.setAttribute("position", new THREE.BufferAttribute(p, 3));
    const mat = kit.own(
      new THREE.PointsMaterial({ color: new THREE.Color(1, 0.8, 0.6).multiplyScalar(0.5), size: 0.018, sizeAttenuation: true, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    dust = new THREE.Points(geo, mat);
    kit.add(dust);
  }

  return () => {
    const t = world.clock;
    setGlow(heads, 0.4 + 0.6 * world.p3);
    setGlow(beacon, 0.35 + 0.65 * pulse(0.4));
    if (dust) {
      dust.position.y = Math.sin(t * 0.13) * 0.15;
      dust.position.x = Math.sin(t * 0.07) * 0.3;
      dust.rotation.y = Math.sin(t * 0.05) * 0.02;
    }
  };
}
