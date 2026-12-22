"use client";
import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { BACK_DOOR, ROOM, WINDOW, ZONE } from "@/lib/cinematic/layout";
import { world } from "@/lib/world";
import { cbox, cylinderAt, rng, type Box } from "../geometry";
import { Kit } from "../kit";
import { glassMaterial, glowMaterial, type Library } from "../materials/library";
import { TILE } from "../materials/textures";

/** Abstract lines of code on the laptop: shapes and colour only, no readable text. */
function screenTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 336;
  const x = c.getContext("2d") as CanvasRenderingContext2D;
  x.fillStyle = "#17140f";
  x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = "#211c16";
  x.fillRect(0, 0, 92, c.height);
  const r = rng(7);
  const colors = ["#d9a56a", "#9fb38a", "#c98d74", "#8fa7b8", "#e4d8c4"];
  let y = 22;
  while (y < c.height - 12) {
    let xx = 112 + Math.floor(r() * 4) * 22;
    const words = 1 + Math.floor(r() * 5);
    for (let w = 0; w < words && xx < c.width - 30; w++) {
      const len = 18 + r() * 70;
      x.fillStyle = colors[Math.floor(r() * colors.length)];
      x.globalAlpha = 0.55 + r() * 0.4;
      x.fillRect(xx, y, len, 7);
      xx += len + 10;
    }
    x.globalAlpha = 0.3;
    x.fillStyle = "#e4d8c4";
    x.fillRect(30, y, 34, 7);
    x.globalAlpha = 1;
    y += r() < 0.15 ? 30 : 17;
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/**
 * The studio: the room the visitor discovers they are standing in once the camera pulls back from
 * the glass. Plaster walls, an oak floor, a desk under a pendant facing the city, a reading chair,
 * a bookshelf, on the right a tall opening into the corridor, and behind the visitor a door.
 */
function buildRoom(lib: Library) {
  const kit = new Kit("studio");
  const Z = ZONE.room;
  const { x0, x1, y1, z0, z1 } = ROOM;
  const W = WINDOW;
  const B = BACK_DOOR;
  const wz0 = W.glassZ - W.depth / 2;

  const plaster = lib.surface("plaster", Z, { color: "#e9e1d4", aoRadius: 0.8, aoStrength: 0.45 });
  const ceiling = lib.surface("plaster", Z, { color: "#d8d0c4", aoRadius: 0.9, aoStrength: 0.4 });
  const oak = lib.surface("oak", Z, { aoRadius: 0.6, aoStrength: 0.55 });
  const steel = lib.plain(Z, { color: "#151413", roughness: 0.38, metalness: 0.75 });
  const fabric = lib.plain(Z, { color: "#4c463e", roughness: 0.95, metalness: 0 }, { macro: 0.1 });
  const rugMat = lib.plain(Z, { color: "#6e4b39", roughness: 1, metalness: 0 }, { macro: 0.16 });
  const alu = lib.plain(Z, { color: "#9a9894", roughness: 0.32, metalness: 1 });

  /* ------------------------------------------------ shell */
  const walls: Box[] = [
    { min: [x0 - 0.2, 0, wz0], max: [x0, y1, z1 + 0.2] }, // left
    // back, around the door the film comes home through
    { min: [x0 - 0.2, 0, z1], max: [B.x0, y1, z1 + 0.2] },
    { min: [B.x1, 0, z1], max: [x1 + 0.3, y1, z1 + 0.2] },
    { min: [B.x0, B.h, z1], max: [B.x1, y1, z1 + 0.2] },
    // the city wall, around the window opening
    { min: [x0 - 0.2, 0, wz0], max: [W.x0, y1, z0] },
    { min: [W.x1, 0, wz0], max: [x1 + 0.3, y1, z0] },
    { min: [W.x0, 0, wz0], max: [W.x1, W.y0, z0] },
    { min: [W.x0, W.y1, wz0], max: [W.x1, y1, z0] },
    // the corridor side: a tall opening
    { min: [x1, 0, wz0], max: [x1 + 0.3, 4.5, -2.2] },
    { min: [x1, 0, 2.2], max: [x1 + 0.3, 4.5, z1 + 0.2] },
    { min: [x1, 3.1, -2.2], max: [x1 + 0.3, 4.5, 2.2] },
  ];
  kit.boxes(walls, plaster, TILE.plaster);
  kit.boxes([{ min: [x0 - 0.2, y1, wz0], max: [x1 + 0.3, y1 + 0.2, z1 + 0.2] }], ceiling, TILE.plaster);
  kit.boxes([{ min: [x0, -0.1, z0], max: [x1 + 0.3, 0, z1] }], oak, TILE.oak);
  // skirting in the floor colour, a shadow line at the base of the walls
  kit.boxes(
    [
      { min: [x0, 0, z0], max: [x0 + 0.015, 0.08, z1] },
      { min: [x0, 0, z1 - 0.015], max: [B.x0, 0.08, z1] },
      { min: [B.x1, 0, z1 - 0.015], max: [x1, 0.08, z1] },
    ],
    lib.plain(Z, { color: "#2b2723", roughness: 0.6, metalness: 0 })
  );

  /* ------------------------------------------------ the window: black steel frame, two mullions, glass */
  const gz = W.glassZ;
  const f = 0.06;
  kit.boxes(
    [
      { min: [W.x0, W.y0, gz - 0.06], max: [W.x1, W.y0 + f, gz + 0.06] },
      { min: [W.x0, W.y1 - f, gz - 0.06], max: [W.x1, W.y1, gz + 0.06] },
      { min: [W.x0, W.y0, gz - 0.06], max: [W.x0 + f, W.y1, gz + 0.06] },
      { min: [W.x1 - f, W.y0, gz - 0.06], max: [W.x1, W.y1, gz + 0.06] },
      { min: [-1.13, W.y0, gz - 0.08], max: [-1.07, W.y1, gz + 0.08] },
      { min: [1.07, W.y0, gz - 0.08], max: [1.13, W.y1, gz + 0.08] },
    ],
    steel
  );
  // stone sill inside the reveal
  kit.boxes([{ min: [W.x0, W.y0 - 0.02, gz + 0.06], max: [W.x1, W.y0, z0 + 0.03] }], lib.surface("limestone", Z, { color: "#efe6d6" }), TILE.limestone);
  const glass = kit.own(glassMaterial(0.05));
  kit.plane([(W.x0 + W.x1) / 2, (W.y0 + W.y1) / 2, gz], [W.x1 - W.x0, W.y1 - W.y0], "+z", glass).renderOrder = 2;

  /* ------------------------------------------------ the desk under the window */
  kit.boxes([{ min: [-3.2, 0.72, -3.75], max: [-0.9, 0.76, -3.05] }], oak, TILE.oak, { cast: true });
  const legs: Box[] = [];
  for (const lx of [-3.15, -0.95]) for (const lz of [-3.7, -3.1]) legs.push(cbox(lx, 0.36, lz, 0.035, 0.72, 0.035));
  kit.boxes(legs, steel);
  // laptop
  kit.boxes([{ min: [-2.36, 0.76, -3.48], max: [-2.04, 0.775, -3.26] }], alu);
  const screen = new THREE.Group();
  const lid = new THREE.Mesh(kit.own(new THREE.BoxGeometry(0.32, 0.21, 0.006)), alu);
  lid.position.set(0, 0.105, -0.003);
  const display = new THREE.Mesh(kit.own(new THREE.PlaneGeometry(0.3, 0.19)), glowMaterial("#ffffff", 0.9, kit.own(screenTexture())));
  kit.own(display.material);
  display.position.set(0, 0.105, 0.0005);
  screen.add(lid, display);
  screen.position.set(-2.2, 0.775, -3.475);
  screen.rotation.x = -0.24;
  kit.add(screen);
  // a mug and a notebook
  kit.mesh(cylinderAt(-1.55, 0.76, -3.3, 0.04, 0.036, 0.095, 18), lib.plain(Z, { color: "#d9d2c6", roughness: 0.3, metalness: 0 }));
  kit.boxes([{ min: [-1.85, 0.76, -3.6], max: [-1.62, 0.775, -3.3] }], lib.plain(Z, { color: "#2f3a33", roughness: 0.8, metalness: 0 }));

  // chair
  kit.boxes(
    [
      { min: [-2.45, 0.44, -2.8], max: [-1.95, 0.5, -2.3] },
      { min: [-2.45, 0.5, -2.3], max: [-1.95, 1.02, -2.24] },
    ],
    fabric,
    [1, 1],
    { cast: true }
  );
  kit.boxes([cbox(-2.42, 0.22, -2.77, 0.03, 0.44, 0.03), cbox(-1.98, 0.22, -2.77, 0.03, 0.44, 0.03), cbox(-2.42, 0.22, -2.27, 0.03, 0.44, 0.03), cbox(-1.98, 0.22, -2.27, 0.03, 0.44, 0.03)], steel);

  // the pendant above the desk
  kit.boxes([cbox(-1.95, 3.0, -3.35, 0.012, 1.2, 0.012)], steel);
  kit.mesh(cylinderAt(-1.95, 2.33, -3.35, 0.07, 0.24, 0.3, 32), lib.plain(Z, { color: "#1c1a18", roughness: 0.45, metalness: 0.6, side: THREE.DoubleSide }));
  const bulb = new THREE.Mesh(kit.own(new THREE.CircleGeometry(0.22, 32)), kit.own(glowMaterial("#ffd3a1", 7)));
  bulb.rotation.x = Math.PI / 2;
  bulb.position.set(-1.95, 2.335, -3.35);
  kit.add(bulb);

  // floor uplighter in the corner by the corridor
  kit.mesh(cylinderAt(3.7, 0, 2.95, 0.15, 0.15, 0.025, 24), steel);
  kit.mesh(cylinderAt(3.7, 0.025, 2.95, 0.012, 0.012, 1.62, 8), steel);
  kit.mesh(cylinderAt(3.7, 1.64, 2.95, 0.2, 0.07, 0.13, 28), lib.plain(Z, { color: "#1c1a18", roughness: 0.45, metalness: 0.6, side: THREE.DoubleSide }));
  const up = new THREE.Mesh(kit.own(new THREE.CircleGeometry(0.19, 28)), kit.own(glowMaterial("#ffd3a1", 6)));
  up.rotation.x = -Math.PI / 2;
  up.position.set(3.7, 1.76, 2.95);
  kit.add(up);

  /* ------------------------------------------------ reading corner, rug, bookshelf */
  kit.boxes([{ min: [-2.4, 0, -1.7], max: [1.6, 0.012, 1.4] }], rugMat);
  kit.boxes(
    [
      { min: [1.9, 0.12, -3.05], max: [2.95, 0.44, -2.1] },
      { min: [1.9, 0.44, -2.28], max: [2.95, 0.95, -2.06] },
      { min: [1.84, 0.12, -3.05], max: [1.98, 0.64, -2.06] },
      { min: [2.87, 0.12, -3.05], max: [3.01, 0.64, -2.06] },
    ],
    fabric,
    [1, 1],
    { cast: true }
  );
  kit.boxes([cbox(1.9, 0.06, -3.0, 0.04, 0.12, 0.04), cbox(2.95, 0.06, -3.0, 0.04, 0.12, 0.04), cbox(1.9, 0.06, -2.1, 0.04, 0.12, 0.04), cbox(2.95, 0.06, -2.1, 0.04, 0.12, 0.04)], steel);

  const shelf: Box[] = [];
  const sx0 = x0;
  const sx1 = x0 + 0.34;
  for (const sz of [-1.0, 0.8, 2.6]) shelf.push({ min: [sx0, 0, sz - 0.02], max: [sx1, 2.4, sz + 0.02] });
  for (const sy of [0.06, 0.62, 1.18, 1.74, 2.3]) shelf.push({ min: [sx0, sy, -1.0], max: [sx1, sy + 0.03, 2.6] });
  kit.boxes(shelf, oak, TILE.oak);

  // books: one instanced draw call
  const r = rng(11);
  const palette = ["#7d3b2a", "#2d3c4a", "#c9b79a", "#3f4a37", "#8b6b3e", "#1f1d1b", "#a4523a", "#e3dacb", "#4b3b52"];
  const mats: THREE.Matrix4[] = [];
  const cols: THREE.Color[] = [];
  for (const sy of [0.09, 0.65, 1.21, 1.77]) {
    let z = -0.97;
    while (z < 2.56) {
      if (r() < 0.12) {
        z += 0.12 + r() * 0.25;
        continue;
      }
      const w = 0.022 + r() * 0.035;
      const h = 0.19 + r() * 0.15;
      const d = 0.17 + r() * 0.08;
      if (z + w > 2.56) break;
      const m = new THREE.Matrix4().compose(new THREE.Vector3(sx0 + 0.02 + d / 2, sy + h / 2, z + w / 2), new THREE.Quaternion(), new THREE.Vector3(d, h, w));
      mats.push(m);
      cols.push(new THREE.Color(palette[Math.floor(r() * palette.length)]).multiplyScalar(0.75 + r() * 0.35));
      z += w + 0.002;
    }
  }
  const bookMat = lib.plain(Z, { color: "#ffffff", roughness: 0.85, metalness: 0 }, { macro: 0.05 });
  const books = new THREE.InstancedMesh(kit.own(new THREE.BoxGeometry(1, 1, 1)), bookMat, mats.length);
  mats.forEach((m, i) => {
    books.setMatrixAt(i, m);
    books.setColorAt(i, cols[i]);
  });
  kit.add(books);

  /* ------------------------------------------------ the back door: closed until the walk home */
  kit.boxes(
    [
      { min: [B.x0 - 0.05, 0, z1 - 0.02], max: [B.x0, B.h + 0.05, z1 + 0.24] },
      { min: [B.x1, 0, z1 - 0.02], max: [B.x1 + 0.05, B.h + 0.05, z1 + 0.24] },
      { min: [B.x0, B.h, z1 - 0.02], max: [B.x1, B.h + 0.05, z1 + 0.24] },
    ],
    steel
  );
  const leaf = new THREE.Group();
  leaf.position.set(B.x0, 0, z1 + 0.16);
  const w = B.x1 - B.x0;
  leaf.add(
    new THREE.Mesh(kit.own(new THREE.BoxGeometry(w - 0.01, B.h - 0.01, 0.05).translate(w / 2, B.h / 2, 0)), lib.surface("oak", Z | ZONE.lane, { color: "#8a6a4a" })),
    new THREE.Mesh(kit.own(new THREE.BoxGeometry(0.02, 0.9, 0.03).translate(w - 0.12, 1.1, 0.06)), steel)
  );
  kit.add(leaf);
  const update = () => {
    leaf.rotation.y = -world.backDoor * 1.75;
  };

  return { kit, update };
}

export default function ViewingRoom({ lib }: { lib: Library }) {
  const built = useMemo(() => buildRoom(lib), [lib]);
  useEffect(() => () => built.kit.dispose(), [built]);
  useFrame(() => built.update());
  return <primitive object={built.kit.root} />;
}
