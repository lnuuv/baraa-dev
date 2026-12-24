import * as THREE from "three";
import { ZONE } from "@/lib/cinematic/layout";
import { world } from "@/lib/world";
import { boxGeometry, cbox, cylinderAt, merge, rng, type Box } from "../../geometry";
import type { Kit } from "../../kit";
import { glassMaterial, glowMaterial, setGlow, type Library } from "../../materials/library";
import { FONT, letterTextures, type Line } from "../../materials/signs";
import { TILE } from "../../materials/textures";
import { imageTexture, trees } from "./street";

/**
 * Al-Ban Marj Al-Hamam — a dairy and food shop as a contemporary pavilion: a deep white roof floating
 * on oak-lined eaves, a wall of glass, and above it a second storey behind slim limestone fins with
 * warm light between them. Its name stands on the roof's edge in letters that glow. Inside, long lit
 * shelves, a marble counter and a chilled wall hold the things it sells (milk, cheese, olives, jars).
 * (Local coordinates: z = 0 is the shopfront, negative z the pavement in front of it.)
 */
export function buildDairy(kit: Kit, lib: Library, cx: number, arabic: boolean, details: boolean) {
  const Z = ZONE.dairy;
  const stone = lib.surface("limestone", Z, { color: "#f2e8d6", aoRadius: 0.9, aoStrength: 0.4 });
  const white = lib.surface("plaster", Z, { color: "#f8f4ec" });
  const oak = lib.surface("oak", Z, { color: "#d9b486", envMapIntensity: 0.8 });
  const bronze = lib.plain(Z, { color: "#33291f", roughness: 0.35, metalness: 0.85 });
  const green = lib.plain(Z, { color: "#1d4a31", roughness: 0.42, metalness: 0.15 });
  const marble = lib.surface("limestone", Z, { color: "#fbf6ec", roughness: 0.5 });

  const W = 8.4; // half width
  const H = 4.3; // height of the glass
  const D = 9; // depth
  /* ------------------------------------------------ ground floor: two stone cheeks, glass between them */
  kit.boxes(
    [
      { min: [cx - W, 0, -0.5], max: [cx - W + 0.55, H, D] },
      { min: [cx + W - 0.55, 0, -0.5], max: [cx + W, H, D] },
      { min: [cx - W, 0, D - 0.3], max: [cx + W, H, D] },
      // the plinth: two wide steps up to the door
      { min: [cx - W - 0.4, 0, -3.1], max: [cx + W + 0.4, 0.14, D] },
    ],
    stone,
    TILE.limestone
  );
  // a green wall at one side of the door, turned into the shop
  kit.boxes([{ min: [cx + 4.9, 0.14, -0.7], max: [cx + W - 0.55, H, 0.2] }], green);
  const mull: Box[] = [{ min: [cx - W + 0.5, H - 0.08, -0.05], max: [cx + 4.9, H, 0.05] }, { min: [cx - W + 0.5, 0.14, -0.05], max: [cx + 4.9, 0.24, 0.05] }];
  for (let x = -7.8; x < 4.95; x += 2.54) mull.push(cbox(cx + x, H / 2, 0, 0.06, H, 0.12));
  // the door: a tall frame with a long handle
  mull.push(cbox(cx - 0.2, 1.5, -0.08, 0.06, 2.9, 0.1), cbox(cx + 1.12, 1.5, -0.08, 0.06, 2.9, 0.1), cbox(cx + 0.46, 2.95, -0.08, 1.38, 0.06, 0.1), cbox(cx + 0.92, 1.3, -0.17, 0.04, 1.3, 0.04));
  kit.boxes(mull, bronze);
  kit.plane([cx - 1.7, H / 2 + 0.07, 0], [13.1, H - 0.14], "-z", kit.own(glassMaterial(0.05))).renderOrder = 2;

  /* ------------------------------------------------ the floating roof, lined with oak, light in its edge */
  kit.boxes([{ min: [cx - W - 1.2, H + 0.06, -3.4], max: [cx + W + 1.2, H + 1.3, D] }], white, TILE.plaster);
  kit.boxes([{ min: [cx - W - 1.1, H, -3.3], max: [cx + W + 1.1, H + 0.06, 0] }], oak, TILE.oak);
  const slot = kit.own(glowMaterial("#ffb873", 0.9));
  kit.boxes([{ min: [cx - W - 1.0, H - 0.012, -3.2], max: [cx + W + 1.0, H, -3.12] }, { min: [cx - W + 0.6, H - 0.012, -0.32], max: [cx + W - 0.6, H, -0.26] }], slot);
  const spots = kit.own(glowMaterial("#ffd3a0", 3.2));
  const discs: THREE.BufferGeometry[] = [];
  for (let x = -7.2; x <= 7.3; x += 1.8) discs.push(new THREE.CircleGeometry(0.075, 16).rotateX(Math.PI / 2).translate(cx + x, H - 0.004, -1.7));
  kit.mesh(merge(discs), spots, { receive: false });
  // two slim steel posts carry its corners
  kit.mesh(merge([cylinderAt(cx - W - 0.7, 0, -2.9, 0.06, 0.06, H, 16), cylinderAt(cx + W + 0.7, 0, -2.9, 0.06, 0.06, H, 16)]), bronze);

  /* ------------------------------------------------ upstairs: limestone fins, warm rooms between them */
  const y0 = H + 1.3;
  const y1 = y0 + 4.1;
  kit.boxes([{ min: [cx - 6.6, y1, -1.2], max: [cx + 7.4, y1 + 0.35, D - 0.5] }, { min: [cx - 6.6, y0, 0.6], max: [cx - 6.2, y1, D - 0.5] }, { min: [cx + 7, y0, 0.6], max: [cx + 7.4, y1, D - 0.5] }], stone, TILE.limestone);
  const fins: Box[] = [];
  for (let x = -6.35; x <= 7.25; x += 0.56) fins.push(cbox(cx + x, (y0 + y1) / 2, -0.55, 0.12, y1 - y0, 0.62));
  kit.boxes(fins, stone, TILE.limestone);
  const rooms = kit.own(glowMaterial("#ffa860", 0.05));
  const night = kit.own(glowMaterial("#c98a55", 0.012));
  const at = (a: number, b: number): Box => ({ min: [cx + a, y0 + 0.1, 0.55], max: [cx + b, y1 - 0.1, 0.6] });
  kit.boxes([at(-6.2, -2.2), at(1.5, 5)], rooms);
  kit.boxes([at(-2.1, 1.4), at(5.1, 7)], night);

  /* ------------------------------------------------ the name, on the roof's edge: solid letters with a glow behind */
  const lines: Line[] = arabic
    ? [
        { text: "ألبان مرج الحمام", font: FONT.kufi, size: 0.56, y: 0.55, weight: 700, dir: "rtl" },
        { text: "AL-BAN MARJ AL-HAMAM", font: FONT.display, size: 0.17, y: 0.87, weight: 600, tracking: "22px" },
      ]
    : [
        { text: "AL-BAN MARJ AL-HAMAM", font: FONT.display, size: 0.36, y: 0.47, weight: 700, tracking: "14px" },
        { text: "ألبان مرج الحمام", font: FONT.kufi, size: 0.27, y: 0.86, weight: 600, dir: "rtl" },
      ];
  const { mask, glow } = letterTextures(lines, 2048, 256, 0.06);
  kit.own(mask);
  kit.own(glow);
  // white roof edge: the letters are green by day-light and lit from within at night
  const halo = kit.own(glowMaterial("#ffb469", 0.75, glow, true));
  const sign = kit.own(glowMaterial("#ffe9c6", 1.9, mask, true));
  kit.boxes([{ min: [cx - 5.6, H + 0.14, -3.46], max: [cx + 5.6, H + 1.22, -3.4] }], green);
  kit.plane([cx, H + 0.68, -3.475], [10.6, 1.32], "-z", halo).renderOrder = 1;
  kit.plane([cx, H + 0.68, -3.5], [10.6, 1.32], "-z", sign).renderOrder = 2;

  /* ------------------------------------------------ inside */
  kit.boxes([{ min: [cx - W + 0.5, 0.14, 0], max: [cx + W - 0.5, 0.16, D - 0.3] }], marble, TILE.limestone);
  kit.boxes([{ min: [cx - W + 0.5, H - 0.05, 0], max: [cx + W - 0.5, H, D - 0.3] }], white, TILE.plaster);
  kit.boxes([{ min: [cx - W + 0.55, 0.16, D - 0.36], max: [cx + W - 0.55, H, D - 0.3] }], oak, TILE.oak);
  // the long wall of shelves, each with a line of light under it
  const levels = [0.55, 1.1, 1.65, 2.2, 2.75];
  const shelf: Box[] = [];
  const glowLine: Box[] = [];
  for (const y of levels) {
    shelf.push({ min: [cx - 7.4, y, D - 0.95], max: [cx + 3.2, y + 0.045, D - 0.36] });
    glowLine.push({ min: [cx - 7.4, y - 0.02, D - 0.42], max: [cx + 3.2, y, D - 0.38] });
  }
  for (let x = -7.4; x <= 3.3; x += 2.12) shelf.push(cbox(cx + x, 1.6, D - 0.66, 0.05, 3.1, 0.6));
  kit.boxes(shelf, oak, TILE.oak);
  const shelfLight = kit.own(glowMaterial("#ffc888", 1.7));
  kit.boxes(glowLine, shelfLight);
  // the chilled wall: cool white behind glass doors
  const cold = kit.own(glowMaterial("#cfe2ff", 0.26));
  kit.plane([cx + 5.45, 1.55, D - 0.44], [3.9, 2.7], "-z", cold);
  const cooler: Box[] = [];
  for (let i = 0; i <= 4; i++) cooler.push(cbox(cx + 3.5 + i * 0.975, 1.55, D - 1.0, 0.05, 2.8, 0.08));
  cooler.push(cbox(cx + 5.45, 2.95, D - 0.75, 4, 0.12, 0.6), cbox(cx + 5.45, 0.22, D - 0.75, 4, 0.12, 0.6));
  for (const y of [0.75, 1.3, 1.85, 2.4]) cooler.push(cbox(cx + 5.45, y, D - 0.72, 3.9, 0.02, 0.45));
  kit.boxes(cooler, bronze);
  // the counter: a marble top on green, with a chilled glass case
  kit.boxes([{ min: [cx - 5.2, 0.16, 3.1], max: [cx + 1.2, 1.02, 4.1] }], green);
  kit.boxes([{ min: [cx - 5.3, 1.02, 3.0], max: [cx + 1.3, 1.08, 4.2] }], marble, TILE.limestone);
  const case_ = kit.own(glowMaterial("#ffe2ba", 0.3));
  kit.plane([cx - 2, 0.62, 3.09], [6.0, 0.62], "-z", case_);
  const ribs: Box[] = [];
  for (let x = -5.1; x <= 1.2; x += 0.9) ribs.push(cbox(cx + x, 0.6, 3.06, 0.05, 0.84, 0.05));
  kit.boxes(ribs, bronze);
  // two display tables near the glass
  for (const x of [-6.1, 2.9]) {
    kit.boxes([cbox(cx + x, 0.8, 1.5, 1.9, 0.06, 1.0)], oak, TILE.oak);
    kit.boxes([cbox(cx + x - 0.85, 0.46, 1.5, 0.06, 0.64, 0.9), cbox(cx + x + 0.85, 0.46, 1.5, 0.06, 0.64, 0.9)], bronze);
  }

  /* ------------------------------------------------ the produce */
  const r = rng(5);
  const lathe = (pts: [number, number][], seg: number) => new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), seg);
  const kinds = {
    bottle: lathe([[0, 0], [0.052, 0], [0.055, 0.02], [0.055, 0.17], [0.026, 0.225], [0.026, 0.27], [0.03, 0.272], [0.03, 0.295], [0, 0.295]], 12),
    jar: lathe([[0, 0], [0.062, 0], [0.066, 0.02], [0.066, 0.13], [0.054, 0.15], [0.06, 0.152], [0.06, 0.18], [0, 0.18]], 12),
    tin: lathe([[0, 0], [0.09, 0], [0.09, 0.3], [0.085, 0.31], [0, 0.31]], 12),
    wheel: lathe([[0, 0], [0.17, 0], [0.18, 0.03], [0.18, 0.08], [0.17, 0.11], [0, 0.11]], 22),
  };
  const items = Object.fromEntries(Object.keys(kinds).map((k) => [k, { mats: [] as THREE.Matrix4[], colors: [] as THREE.Color[] }])) as Record<keyof typeof kinds, { mats: THREE.Matrix4[]; colors: THREE.Color[] }>;
  const put = (kind: keyof typeof kinds, x: number, y: number, z: number, color: string, s = 1) => {
    items[kind].mats.push(new THREE.Matrix4().compose(new THREE.Vector3(cx + x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * 6), new THREE.Vector3(s, s, s)));
    items[kind].colors.push(new THREE.Color(color));
  };
  // groups of one product side by side, as a shop would shelve them
  const goods: [keyof typeof kinds, string][] = [["jar", "#c99a45"], ["jar", "#5d6a2a"], ["bottle", "#f8f4ea"], ["tin", "#d9b13c"], ["jar", "#a8402a"], ["bottle", "#b9c26a"], ["tin", "#2f6b45"], ["jar", "#efe3c4"], ["bottle", "#f8f4ea"]];
  levels.forEach((y, row) => {
    for (let bay = 0; bay < 5; bay++) {
      const [kind, color] = goods[(row * 2 + bay * 3) % goods.length];
      const gap = kind === "tin" ? 0.24 : 0.165;
      for (let x = -7.4 + bay * 2.12 + 0.16; x < -7.4 + (bay + 1) * 2.12 - 0.1; x += gap)
        for (const z of details ? [D - 0.82, D - 0.62] : [D - 0.8]) if (r() > 0.05) put(kind, x, y + 0.045, z, color, 1.05);
    }
  });
  for (const y of [0.29, 0.76, 1.31, 1.86, 2.41]) for (let x = 3.62; x < 7.3; x += 0.15) if (r() > 0.05) put(r() < 0.75 ? "bottle" : "jar", x, y, D - 0.78, r() < 0.8 ? "#fbfaf5" : "#e9d9ae", 1.15);
  for (let x = -5; x < 1.2; x += 0.44) {
    put("wheel", x, 1.08, 3.55 + (r() - 0.5) * 0.15, r() < 0.5 ? "#e9c66f" : "#f4e6c0");
    if (r() < 0.6) put("wheel", x + 0.04, 1.19, 3.52, r() < 0.5 ? "#e2b85a" : "#f0dcae", 0.88);
  }
  for (const tx of [-6.1, 2.9]) for (let i = 0; i < 15; i++) put(i % 3 === 0 ? "tin" : "jar", tx - 0.75 + (i % 5) * 0.37, 0.83, 1.2 + Math.floor(i / 5) * 0.3, ["#d9b13c", "#5d6a2a", "#a8402a", "#efe3c4"][Math.floor(r() * 4)], 1.2);
  for (const [name, geo] of Object.entries(kinds)) {
    kit.own(geo);
    const it = items[name as keyof typeof kinds];
    const m = new THREE.InstancedMesh(geo, lib.plain(Z, { color: "#ffffff", roughness: name === "wheel" ? 0.55 : 0.28, metalness: 0 }, { macro: 0.04 }), it.mats.length);
    it.mats.forEach((mat, i) => {
      m.setMatrixAt(i, mat);
      m.setColorAt(i, it.colors[i]);
    });
    kit.add(m);
  }

  // a row of glass globes over the counter
  const cords: THREE.BufferGeometry[] = [];
  const globes: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const x = cx - 4.8 + i * 1.12;
    cords.push(cylinderAt(x, 2.95, 3.6, 0.008, 0.008, 1.35, 5), cylinderAt(x, 2.88, 3.6, 0.05, 0.05, 0.1, 12));
    globes.push(new THREE.SphereGeometry(0.15, 20, 14).translate(x, 2.74, 3.6));
  }
  kit.mesh(merge(cords), bronze);
  const bulbs = kit.own(glowMaterial("#ffc27e", 3));
  kit.mesh(merge(globes), bulbs, { receive: false });

  /* ------------------------------------------------ the terrace: the project's artwork, trees, churns, crates */
  const art = kit.own(glowMaterial("#ffffff", 0.34, imageTexture(kit, "/projects/marj-al-hamam.jpg")));
  const totem = new THREE.Group();
  const frame = new THREE.Mesh(kit.own(boxGeometry(cbox(0, 1.75, 0, 2.5, 3.0, 0.22))), green);
  const face = new THREE.Mesh(kit.own(new THREE.PlaneGeometry(2.24, 2.24)), art);
  face.position.set(0, 1.95, -0.115);
  face.rotation.y = Math.PI;
  totem.add(frame, face);
  totem.position.set(cx - 7.4, 0.14, -2.2);
  totem.rotation.y = -0.2;
  kit.add(totem);
  kit.boxes([cbox(cx + 7.4, 0.42, -2.3, 1.7, 0.6, 0.9), cbox(cx - 10.2, 0.3, -2.3, 1.2, 0.6, 1.2), cbox(cx + 10.2, 0.3, -2.3, 1.2, 0.6, 1.2)], stone, TILE.limestone);
  trees(kit, lib, Z, [[cx - 10.2, -2.3, 1], [cx + 10.2, -2.3, 1.05], [cx + 7.4, -2.3, 0.62]], 0.55);
  const churn = (x: number, z: number) => [cylinderAt(cx + x, 0.14, z, 0.2, 0.21, 0.52, 20), cylinderAt(cx + x, 0.66, z, 0.12, 0.2, 0.14, 20), cylinderAt(cx + x, 0.8, z, 0.14, 0.13, 0.1, 20)];
  kit.mesh(merge([...churn(5.4, -1.35), ...churn(5.95, -1.15), ...churn(5.7, -1.85)]), lib.plain(Z, { color: "#c4c7cb", roughness: 0.25, metalness: 1 }));
  const crates: Box[] = [];
  const olives: THREE.BufferGeometry[] = [];
  for (const [bx, by, bz] of [[2.4, 0.14, -0.8], [3.2, 0.14, -0.8], [4.0, 0.14, -0.8], [2.8, 0.52, -0.8], [3.6, 0.52, -0.8]]) {
    for (const oy of [0.02, 0.14, 0.26])
      crates.push(cbox(cx + bx, by + oy + 0.04, bz - 0.24, 0.7, 0.09, 0.02), cbox(cx + bx, by + oy + 0.04, bz + 0.24, 0.7, 0.09, 0.02), cbox(cx + bx - 0.34, by + oy + 0.04, bz, 0.02, 0.09, 0.48), cbox(cx + bx + 0.34, by + oy + 0.04, bz, 0.02, 0.09, 0.48));
    for (let i = 0; i < (details ? 40 : 14); i++) olives.push(new THREE.IcosahedronGeometry(0.05, 1).translate(cx + bx + (r() - 0.5) * 0.56, by + 0.32 + r() * 0.05, bz + (r() - 0.5) * 0.38));
  }
  kit.boxes(crates, lib.surface("oak", Z, { color: "#c9ad82" }), TILE.oak);
  kit.mesh(merge(olives), lib.plain(Z, { color: "#66752f", roughness: 0.35, metalness: 0 }, { macro: 0.8 }));

  return () => {
    const k = 0.4 + 0.6 * world.p1;
    for (const m of [sign, halo, bulbs, cold, slot, spots, shelfLight, case_, rooms, night]) setGlow(m, k);
    setGlow(art, 0.5 + 0.5 * world.p1);
  };
}
