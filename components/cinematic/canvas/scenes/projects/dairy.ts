import * as THREE from "three";
import { ZONE } from "@/lib/cinematic/layout";
import { world } from "@/lib/world";
import { cbox, cylinderAt, merge, rng, type Box } from "../../geometry";
import type { Kit } from "../../kit";
import { glassMaterial, glowMaterial, setGlow, type Library } from "../../materials/library";
import { FONT, signTexture } from "../../materials/signs";
import { TILE } from "../../materials/textures";
import { clippedTree, imageTexture } from "./street";

/**
 * Al-Ban Marj Al-Hamam — a dairy and food shop on the ground floor of a small limestone building:
 * a deep green canopy, a lit bilingual sign, and through the glass the things it sells (milk,
 * cheese, olives, pantry jars). Churns and crates stand outside; two flats above are lit. On a
 * lightbox, the project's own artwork. (Local coordinates: the street kit turns it to the window.)
 */
export function buildDairy(kit: Kit, lib: Library, cx: number, arabic: boolean, details: boolean) {
  const Z = ZONE.dairy;

  const stone = lib.surface("limestone", Z, { color: "#efe4d0", aoRadius: 0.9, aoStrength: 0.5 });
  const white = lib.surface("plaster", Z, { color: "#f4efe6" });
  const bronze = lib.plain(Z, { color: "#4a3a28", roughness: 0.35, metalness: 0.85 });
  const green = lib.plain(Z, { color: "#1f3d2b", roughness: 0.45, metalness: 0.4 });

  /* ------------------------------------------------ the pavilion */
  const p = { x0: cx - 4.6, x1: cx + 4.6, z0: 15.5, z1: 23.5, h: 4.6 };
  const g = { x0: cx - 3.8, x1: cx + 3.8, h: 3.2 };
  kit.boxes(
    [
      { min: [p.x0, 0, p.z0], max: [g.x0, p.h, p.z0 + 0.35] },
      { min: [g.x1, 0, p.z0], max: [p.x1, p.h, p.z0 + 0.35] },
      { min: [g.x0, g.h, p.z0], max: [g.x1, p.h, p.z0 + 0.35] },
      { min: [p.x0, 0, p.z0], max: [p.x0 + 0.35, p.h, p.z1] },
      { min: [p.x1 - 0.35, 0, p.z0], max: [p.x1, p.h, p.z1] },
      { min: [p.x0, 0, p.z1 - 0.35], max: [p.x1, p.h, p.z1] },
    ],
    stone,
    TILE.limestone
  );
  // two floors of flats above the shop: stone, tall windows with warm rooms behind some of them
  const top = 11.3;
  kit.boxes(
    [
      { min: [p.x0, p.h, p.z0 + 0.1], max: [p.x1, top, p.z1] },
      { min: [p.x0 - 0.12, p.h, p.z0 - 0.14], max: [p.x1 + 0.12, p.h + 0.24, p.z0 + 0.1] },
      { min: [p.x0 - 0.12, top, p.z0 - 0.08], max: [p.x1 + 0.12, top + 0.22, p.z0 + 0.5] },
      ...[-3.3, -1.1, 1.1, 3.3].flatMap((wx) => [5.55, 8.75].map((wy): Box => ({ min: [cx + wx - 0.72, wy - 0.14, p.z0 - 0.06], max: [cx + wx + 0.72, wy, p.z0 + 0.1] }))),
    ],
    stone,
    TILE.limestone
  );
  const flat = (wx: number, wy: number): Box => ({ min: [cx + wx - 0.55, wy, p.z0 + 0.04], max: [cx + wx + 0.55, wy + 1.75, p.z0 + 0.12] });
  kit.boxes([flat(-3.3, 5.55), flat(1.1, 8.75)], kit.own(glowMaterial("#ffca90", 0.6)));
  kit.boxes([flat(3.3, 5.55), flat(-1.1, 5.55), flat(-3.3, 8.75)], kit.own(glowMaterial("#e0b080", 0.14)));
  kit.boxes([flat(1.1, 5.55), flat(-1.1, 8.75), flat(3.3, 8.75)], lib.plain(Z, { color: "#0b0b0d", roughness: 0.14, metalness: 0.2 }, { macro: 0 }));
  // interior: pale stone floor, white walls, ceiling
  kit.boxes([{ min: [p.x0 + 0.35, 0, p.z0 + 0.35], max: [p.x1 - 0.35, 0.02, p.z1 - 0.35] }], lib.surface("limestone", Z, { color: "#f6f0e4" }), TILE.limestone);
  kit.boxes(
    [
      { min: [p.x0 + 0.35, 0, p.z1 - 0.37], max: [p.x1 - 0.35, p.h - 0.4, p.z1 - 0.35] },
      { min: [p.x0 + 0.35, p.h - 0.42, p.z0 + 0.35], max: [p.x1 - 0.35, p.h - 0.4, p.z1 - 0.35] },
    ],
    white,
    TILE.plaster
  );

  // shopfront: bronze mullions, glass
  const mull: Box[] = [];
  for (const mx of [g.x0, cx - 1.9, cx, cx + 1.9, g.x1]) mull.push(cbox(mx, g.h / 2, p.z0 + 0.12, 0.07, g.h, 0.12));
  mull.push({ min: [g.x0, g.h - 0.07, p.z0 + 0.06], max: [g.x1, g.h, p.z0 + 0.18] });
  mull.push({ min: [g.x0, 0, p.z0 + 0.06], max: [g.x1, 0.12, p.z0 + 0.18] });
  kit.boxes(mull, bronze);
  const glass = kit.own(glassMaterial(0.08));
  kit.plane([cx, g.h / 2, p.z0 + 0.12], [g.x1 - g.x0, g.h], "-z", glass).renderOrder = 2;

  // the green canopy over the shopfront, and the lit sign above it
  kit.boxes([{ min: [cx - 4.2, 3.34, 14.0], max: [cx + 4.2, 3.44, p.z0] }], green);
  kit.boxes([cbox(cx - 4.0, 3.4, 14.1, 0.04, 0.04, 0.04)], green);
  const signLines = [
    { text: "ألبان مرج الحمام", font: FONT.kufi, size: 0.52, y: 0.56, weight: 600, dir: "rtl" as CanvasDirection },
    { text: "AL-BAN MARJ AL-HAMAM", font: FONT.display, size: 0.2, y: 0.88, weight: 600, tracking: "18px" },
  ];
  if (arabic) signLines.reverse();
  const signTex = kit.own(signTexture(signLines, { w: 2048, h: 400, color: "#fff4e0" }));
  const signMat = kit.own(glowMaterial("#ffe9c8", 2.6, signTex, true));
  // it stands on the canopy's front edge, so the canopy never hides it from the corridor
  kit.plane([cx, 4.0, 13.99], [6.6, 1.29], "-z", signMat);
  kit.boxes([cbox(cx - 2.6, 3.62, 14.03, 0.03, 0.4, 0.03), cbox(cx + 2.6, 3.62, 14.03, 0.03, 0.4, 0.03), cbox(cx, 3.47, 14.03, 5.4, 0.03, 0.03)], green);

  /* ------------------------------------------------ inside: shelves, a fridge counter, the produce */
  const shelf: Box[] = [];
  for (const sy of [0.45, 0.95, 1.45, 1.95, 2.45]) shelf.push({ min: [cx - 3.6, sy, p.z1 - 0.75], max: [cx + 3.6, sy + 0.04, p.z1 - 0.37] });
  for (const sx of [cx - 3.6, cx - 1.2, cx + 1.2, cx + 3.6]) shelf.push({ min: [sx - 0.03, 0, p.z1 - 0.75], max: [sx + 0.03, 2.6, p.z1 - 0.37] });
  kit.boxes(shelf, lib.surface("oak", Z), TILE.oak);
  kit.boxes([{ min: [cx - 2.6, 0, 18.4], max: [cx + 2.6, 0.92, 19.2] }], lib.plain(Z, { color: "#e9e4da", roughness: 0.4, metalness: 0.1 }));
  kit.boxes([{ min: [cx - 2.6, 0.92, 18.4], max: [cx + 2.6, 0.96, 19.2] }], lib.surface("limestone", Z, { color: "#f0e8da" }), TILE.limestone);
  // a cool glow inside the fridge front
  const fridge = kit.own(glowMaterial("#eaf4ff", 0.9));
  kit.plane([cx, 0.55, 18.39], [5.0, 0.6], "-z", fridge);

  const r = rng(5);
  const bottle = new THREE.CylinderGeometry(0.045, 0.05, 0.24, 14);
  bottle.translate(0, 0.12, 0);
  const jar = new THREE.CylinderGeometry(0.06, 0.06, 0.16, 16);
  jar.translate(0, 0.08, 0);
  const wheel = new THREE.CylinderGeometry(0.17, 0.17, 0.1, 24);
  wheel.translate(0, 0.05, 0);
  kit.own(bottle);
  kit.own(jar);
  kit.own(wheel);
  type Item = { geo: THREE.BufferGeometry; mats: THREE.Matrix4[]; colors: THREE.Color[] };
  const items: Record<string, Item> = {
    bottle: { geo: bottle, mats: [], colors: [] },
    jar: { geo: jar, mats: [], colors: [] },
    wheel: { geo: wheel, mats: [], colors: [] },
  };
  const put = (kind: keyof typeof items, x: number, y: number, z: number, color: THREE.ColorRepresentation, s = 1) => {
    items[kind].mats.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * 6), new THREE.Vector3(s, s, s)));
    items[kind].colors.push(new THREE.Color(color));
  };
  const shelfY = [0.49, 0.99, 1.49, 1.99];
  shelfY.forEach((sy, row) => {
    for (let x = cx - 3.5; x < cx + 3.5; x += 0.13) {
      if (Math.abs(x - (cx - 1.2)) < 0.08 || Math.abs(x - (cx + 1.2)) < 0.08) continue;
      if (r() < 0.12) continue;
      const kind = row === 0 ? "jar" : row === 3 ? "jar" : row === 1 ? "bottle" : r() < 0.5 ? "bottle" : "jar";
      const color = kind === "bottle" ? "#f7f3ea" : row === 0 ? (r() < 0.5 ? "#3d4a22" : "#5a5f2a") : r() < 0.5 ? "#c9a25a" : "#a8442c";
      put(kind, x, sy, p.z1 - 0.56 + (r() - 0.5) * 0.08, color);
    }
  });
  for (let x = cx - 2.3; x <= cx + 2.3; x += 0.42) {
    put("wheel", x, 0.96, 18.8 + (r() - 0.5) * 0.15, r() < 0.5 ? "#e8c77a" : "#f1e3bf");
    if (r() < 0.5) put("wheel", x + 0.05, 1.06, 18.78, "#e2bd6c", 0.85);
  }
  for (const it of Object.values(items)) {
    if (!it.mats.length) continue;
    const m = new THREE.InstancedMesh(it.geo, lib.plain(Z, { color: "#ffffff", roughness: it.geo === bottle ? 0.25 : 0.5, metalness: 0 }, { macro: 0.04 }), it.mats.length);
    it.mats.forEach((mat, i) => {
      m.setMatrixAt(i, mat);
      m.setColorAt(i, it.colors[i]);
    });
    kit.add(m);
  }

  // pendants inside
  const pendants: THREE.BufferGeometry[] = [];
  for (const px of [cx - 2.5, cx, cx + 2.5]) {
    pendants.push(cylinderAt(px, 3.55, 18.6, 0.13, 0.2, 0.22, 24));
    pendants.push(new THREE.CylinderGeometry(0.006, 0.006, 0.45, 4).translate(px, 3.98, 18.6));
  }
  kit.mesh(merge(pendants), green);
  const bulbs = kit.own(glowMaterial("#ffd8a8", 8));
  for (const px of [cx - 2.5, cx, cx + 2.5]) {
    const disc = new THREE.Mesh(kit.own(new THREE.CircleGeometry(0.19, 24)), bulbs);
    disc.rotation.x = Math.PI / 2;
    disc.position.set(px, 3.552, 18.6);
    kit.add(disc);
  }

  /* ------------------------------------------------ the courtyard: lightbox with the artwork, trees */
  const lb = new THREE.Group();
  const art = imageTexture(kit, "/projects/marj-al-hamam.jpg");
  const artMat = kit.own(glowMaterial("#ffffff", 1.15, art));
  const frame = new THREE.Mesh(kit.own(new THREE.BoxGeometry(2.36, 2.36, 0.14)), bronze);
  frame.position.y = 1.78;
  const face = new THREE.Mesh(kit.own(new THREE.PlaneGeometry(2.2, 2.2)), artMat);
  face.position.set(0, 1.78, -0.075);
  face.rotation.y = Math.PI;
  const plinth = new THREE.Mesh(kit.own(new THREE.BoxGeometry(1.4, 0.6, 0.6)), stone);
  plinth.position.y = 0.3;
  const post = new THREE.Mesh(kit.own(new THREE.BoxGeometry(0.12, 0.2, 0.12)), bronze);
  post.position.y = 0.7;
  lb.add(frame, face, plinth, post);
  lb.position.set(cx + 4.0, 0, 11.8);
  lb.rotation.y = 0.35; // turned toward the corridor
  kit.add(lb);

  if (details) clippedTree(kit, lib, Z, cx - 5.4, 12.2, 0.9);
  // outside the door: steel milk churns, and crates of olives and jars under the canopy
  const churn = (x: number, z: number) => [cylinderAt(x, 0, z, 0.19, 0.2, 0.5, 20), cylinderAt(x, 0.5, z, 0.11, 0.19, 0.13, 20), cylinderAt(x, 0.63, z, 0.13, 0.12, 0.1, 20)];
  kit.mesh(merge([...churn(cx - 3.55, 14.75), ...churn(cx - 3.05, 14.95), ...churn(cx - 3.35, 14.3)]), lib.plain(Z, { color: "#b9bcc0", roughness: 0.28, metalness: 1 }));
  const crates: Box[] = [];
  const crate = (x: number, y: number, z: number) => {
    for (const oy of [0.02, 0.13, 0.24]) {
      crates.push({ min: [x - 0.32, y + oy, z - 0.22], max: [x + 0.32, y + oy + 0.08, z - 0.2] }, { min: [x - 0.32, y + oy, z + 0.2], max: [x + 0.32, y + oy + 0.08, z + 0.22] });
      crates.push({ min: [x - 0.32, y + oy, z - 0.22], max: [x - 0.3, y + oy + 0.08, z + 0.22] }, { min: [x + 0.3, y + oy, z - 0.22], max: [x + 0.32, y + oy + 0.08, z + 0.22] });
    }
    crates.push({ min: [x - 0.32, y, z - 0.22], max: [x + 0.32, y + 0.02, z + 0.22] });
  };
  const olives: THREE.BufferGeometry[] = [];
  const o = rng(17);
  for (const [bx, by, bz] of [
    [cx + 2.5, 0.42, 14.9],
    [cx + 3.25, 0.42, 14.9],
    [cx + 2.5, 0, 14.9],
    [cx + 3.25, 0, 14.9],
    [cx + 2.85, 0, 14.35],
  ]) {
    crate(bx, by, bz);
    if (by === 0 && bz > 14.5) continue; // the ones underneath are covered
    for (let i = 0; i < (details ? 42 : 16); i++) {
      const g = new THREE.IcosahedronGeometry(0.045, 1);
      g.scale(1, 0.85, 1.25);
      g.rotateY(o() * 3);
      g.translate(bx + (o() - 0.5) * 0.5, by + 0.3 + o() * 0.06, bz + (o() - 0.5) * 0.32);
      olives.push(g);
    }
  }
  kit.boxes(crates, lib.surface("oak", Z, { color: "#c9ad82" }), TILE.oak);
  kit.mesh(merge(olives), lib.plain(Z, { color: "#4a5524", roughness: 0.35, metalness: 0 }, { macro: 0.8 }));

  return () => {
    const k = 0.35 + 0.65 * world.p1;
    setGlow(signMat, k);
    setGlow(artMat, 0.5 + 0.5 * world.p1);
    setGlow(bulbs, k);
    setGlow(fridge, k);
  };
}
