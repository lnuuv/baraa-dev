/* eslint-disable react-hooks/immutability -- the render loop writes three.js uniforms on purpose */
"use client";
import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { world } from "@/lib/world";
import { boxGeometry, cbox, merge, rng, tubeBetween, type Vec3 } from "../geometry";
import { FONT, signTexture } from "../materials/signs";
import { terrainHeight } from "./cityData";
import { buildingFragment, buildingVertex } from "./cityShaders";
import { FOG } from "./AmmanCity";

/** World anchors for the DOM labels over the three buildings (top of each). */
export const LANDMARK_ANCHORS: Record<"marj-al-hamam" | "am-agency" | "new-business", Vec3> = {
  "marj-al-hamam": [-150, 0, -330],
  "am-agency": [175, 0, -420],
  "new-business": [30, 0, -230],
};

const ground = (x: number, z: number) => terrainHeight(x, z) - 0.5;

/** Emissive material (bright enough to bloom on the high tier). */
const glowMat = (color: THREE.ColorRepresentation, intensity: number, map?: THREE.Texture) =>
  new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), map: map ?? null, transparent: Boolean(map), fog: true, depthWrite: !map });

/** One-off buildings drawn with the city's facade shader (so they belong to the same city). */
export function facade(boxes: { box: ReturnType<typeof cbox>; lit: number; shop?: boolean; seed: number; tint: Vec3 }[]) {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  geo.translate(0, 0.5, 0);
  const mat = new THREE.ShaderMaterial({
    vertexShader: buildingVertex,
    fragmentShader: buildingFragment,
    uniforms: { uTime: { value: 0 }, uLights: { value: 1 }, uFogColor: { value: FOG.color }, uFogDensity: { value: FOG.density } },
  });
  const mesh = new THREE.InstancedMesh(geo, mat, boxes.length);
  const bld = new Float32Array(boxes.length * 4);
  const tint = new Float32Array(boxes.length * 3);
  boxes.forEach((b, i) => {
    const { min, max } = b.box;
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3((min[0] + max[0]) / 2, min[1], (min[2] + max[2]) / 2),
      new THREE.Quaternion(),
      new THREE.Vector3(max[0] - min[0], max[1] - min[1], max[2] - min[2])
    );
    mesh.setMatrixAt(i, m);
    bld.set([b.seed, b.lit, b.shop ? 1 : 0, 0], i * 4);
    tint.set(b.tint, i * 3);
  });
  geo.setAttribute("aBld", new THREE.InstancedBufferAttribute(bld, 4));
  geo.setAttribute("aTint", new THREE.InstancedBufferAttribute(tint, 3));
  mesh.frustumCulled = false;
  return mesh;
}

/**
 * The three buildings the film is about, placed in the real city:
 * A — Al-Ban Marj Al-Hamam: a premium limestone commercial block, glowing shopfront, green sign band.
 * B — AM Agency: a dark glass volume with violet light fins.
 * C — New business: a concrete frame under construction, scaffolding, work lights, a tower crane
 *     and a lit NEW BUSINESS sign.
 * Plus the Sixth Circle twin towers on the far hill, with blinking aviation lights.
 */
export default function Landmarks({ arabic }: { arabic: boolean }) {
  const scene = useMemo(() => {
    const group = new THREE.Group();
    const disposables: { dispose: () => void }[] = [];
    const add = (o: THREE.Object3D) => {
      group.add(o);
      o.traverse((c) => {
        if (c instanceof THREE.Mesh || c instanceof THREE.Points) {
          disposables.push(c.geometry);
          const mats = Array.isArray(c.material) ? c.material : [c.material];
          for (const m of mats) {
            disposables.push(m);
            if ("map" in m && m.map) disposables.push(m.map as THREE.Texture);
          }
        }
      });
    };

    /* ---------------- A · Al-Ban Marj Al-Hamam */
    {
      const [x, , z] = LANDMARK_ANCHORS["marj-al-hamam"];
      const y = ground(x, z) - 3;
      add(
        facade([
          { box: { min: [x - 15, y, z - 10], max: [x + 15, y + 22, z + 10] }, lit: 0.62, shop: true, seed: 11, tint: [0.78, 0.72, 0.6] },
          { box: { min: [x - 12, y + 22, z - 7], max: [x + 6, y + 26, z + 7] }, lit: 0.4, seed: 12, tint: [0.7, 0.66, 0.56] },
        ])
      );
      // green sign band and the shop's glowing glass front facing the studio (+Z)
      const sign = signTexture(
        [
          { text: arabic ? "ألبان مرج الحمام" : "AL-BAN MARJ AL-HAMAM", font: arabic ? FONT.kufi : FONT.display, size: 0.5, y: 0.68, weight: 700, tracking: arabic ? "0px" : "6px", dir: arabic ? "rtl" : "ltr" },
        ],
        { w: 1024, h: 128, bg: "#0e4b3b", color: "#f4f0e4" }
      );
      const band = new THREE.Mesh(new THREE.PlaneGeometry(24, 3), glowMat("#ffffff", 1.4, sign));
      band.position.set(x, y + 22 - 2.2, z + 10.05);
      add(band);
      const front = new THREE.Mesh(new THREE.PlaneGeometry(26, 3.6), glowMat("#ffcf8a", 2.6));
      front.position.set(x, y + 4.4, z + 10.06);
      add(front);
      const canopy = new THREE.Mesh(boxGeometry(cbox(x, y + 6.6, z + 11.2, 27, 0.35, 2.4)), new THREE.MeshLambertMaterial({ color: "#123a2f" }));
      add(canopy);
      const roofGlow = new THREE.Mesh(new THREE.PlaneGeometry(18, 1.2), glowMat("#7fffcf", 1.6));
      roofGlow.position.set(x - 3, y + 25.4, z + 7.05);
      add(roofGlow);
      LANDMARK_ANCHORS["marj-al-hamam"] = [x, y + 30, z];
    }

    /* ---------------- B · AM Agency */
    {
      const [x, , z] = LANDMARK_ANCHORS["am-agency"];
      const y = ground(x, z) - 3;
      const h = 38;
      add(facade([{ box: { min: [x - 9, y, z - 9], max: [x + 9, y + h, z + 9] }, lit: 0.28, seed: 21, tint: [0.12, 0.12, 0.16] }]));
      // vertical violet light fins on the facade facing the studio
      const fins: THREE.BufferGeometry[] = [];
      for (let i = 0; i < 7; i++) fins.push(boxGeometry(cbox(x - 8 + i * (16 / 6), y + h / 2 + 2, z + 9.25, 0.35, h - 6, 0.3)));
      add(new THREE.Mesh(merge(fins), glowMat("#b06bff", 2.8)));
      const crown = new THREE.Mesh(boxGeometry(cbox(x, y + h + 0.5, z, 18.6, 1, 18.6)), glowMat("#ff5ad1", 1.8));
      add(crown);
      const sign = signTexture([{ text: "AM", font: FONT.display, size: 0.78, y: 0.8, weight: 800, tracking: "8px" }], { w: 256, h: 256, color: "#ffffff" });
      const logo = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), glowMat("#ffe8ff", 2.2, sign));
      logo.position.set(x, y + h - 5, z + 9.5);
      add(logo);
      LANDMARK_ANCHORS["am-agency"] = [x, y + h + 6, z];
    }

    /* ---------------- C · New business (under construction) */
    {
      const [x, , z] = LANDMARK_ANCHORS["new-business"];
      const y = ground(x, z) - 1;
      const floors = 6;
      const fh = 3.3;
      const concrete = new THREE.MeshLambertMaterial({ color: new THREE.Color(0.2, 0.19, 0.18) });
      const parts: THREE.BufferGeometry[] = [];
      for (let f = 0; f <= floors; f++) parts.push(boxGeometry(cbox(x, y + f * fh, z, 22, 0.3, 16)));
      for (let ix = 0; ix < 4; ix++)
        for (let iz = 0; iz < 3; iz++)
          parts.push(boxGeometry(cbox(x - 10 + ix * (20 / 3), y + (floors * fh) / 2, z - 7 + iz * 7, 0.5, floors * fh, 0.5)));
      // the core and a few walls already up
      parts.push(boxGeometry(cbox(x + 6, y + (floors * fh + 4) / 2, z - 3, 4, floors * fh + 4, 4)));
      add(new THREE.Mesh(merge(parts), concrete));
      // scaffolding on the face toward the studio
      const scaf: THREE.BufferGeometry[] = [];
      for (let i = 0; i <= 11; i++) scaf.push(tubeBetween([x - 11 + i * 2, y, z + 9], [x - 11 + i * 2, y + floors * fh - 2, z + 9], 0.06, 4));
      for (let f = 1; f < floors * 2; f++) scaf.push(tubeBetween([x - 11, y + f * 1.6, z + 9], [x + 11, y + f * 1.6, z + 9], 0.05, 4));
      for (let i = 0; i < 11; i += 2) scaf.push(tubeBetween([x - 11 + i * 2, y, z + 9], [x - 9 + i * 2, y + floors * fh - 2, z + 9], 0.04, 4));
      add(new THREE.Mesh(merge(scaf), new THREE.MeshLambertMaterial({ color: "#3a332a" })));
      // warm work lights on the slabs
      const bulbs: THREE.BufferGeometry[] = [];
      const r = rng(5);
      for (let f = 1; f <= floors; f++)
        for (let k = 0; k < 3; k++) bulbs.push(boxGeometry(cbox(x - 8 + r() * 16, y + f * fh - 0.6, z + 6 - r() * 10, 0.5, 0.5, 0.5)));
      add(new THREE.Mesh(merge(bulbs), glowMat("#ffb35a", 6)));
      // the sign
      const sign = signTexture([{ text: "NEW BUSINESS", font: FONT.display, size: 0.56, y: 0.72, weight: 800, tracking: "10px" }], { w: 1024, h: 160, bg: "#14120f", color: "#ffcf7a" });
      const board = new THREE.Mesh(new THREE.PlaneGeometry(18, 2.8), glowMat("#ffffff", 1.6, sign));
      board.position.set(x, y + floors * fh + 3.2, z + 7.6);
      add(board);
      // tower crane: lattice mast, jib, counter-jib, red light on top
      const crane: THREE.BufferGeometry[] = [];
      const cx = x - 14;
      const cz = z - 4;
      const H = 52;
      for (let k = 0; k < 4; k++) {
        const ox = k % 2 ? 0.9 : -0.9;
        const oz = k < 2 ? 0.9 : -0.9;
        crane.push(tubeBetween([cx + ox, y, cz + oz], [cx + ox, y + H, cz + oz], 0.08, 4));
      }
      for (let yy = 0; yy < H; yy += 3) {
        crane.push(tubeBetween([cx - 0.9, y + yy, cz + 0.9], [cx + 0.9, y + yy + 3, cz + 0.9], 0.04, 3));
        crane.push(tubeBetween([cx - 0.9, y + yy, cz - 0.9], [cx + 0.9, y + yy + 3, cz - 0.9], 0.04, 3));
      }
      crane.push(boxGeometry(cbox(cx + 16, y + H + 1, cz, 40, 1.2, 1.2)));
      crane.push(boxGeometry(cbox(cx - 9, y + H + 1, cz, 14, 1.0, 1.4)));
      crane.push(boxGeometry(cbox(cx - 13, y + H - 0.5, cz, 4, 2.5, 2.4)));
      crane.push(tubeBetween([cx, y + H + 6, cz], [cx + 34, y + H + 1.6, cz], 0.05, 3));
      crane.push(tubeBetween([cx, y + H + 6, cz], [cx - 14, y + H + 1.6, cz], 0.05, 3));
      crane.push(tubeBetween([cx + 24, y + H + 0.4, cz], [cx + 24, y + H - 18, cz], 0.03, 3));
      add(new THREE.Mesh(merge(crane), new THREE.MeshLambertMaterial({ color: "#8a6a1e" })));
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 6), glowMat("#ff2a14", 8));
      beacon.position.set(cx, y + H + 6.4, cz);
      beacon.userData.blink = 1.1;
      add(beacon);
      LANDMARK_ANCHORS["new-business"] = [x, y + floors * fh + 7, z];
    }

    /* ---------------- the Sixth Circle twin towers, on the far hill */
    {
      const x = 420;
      const z = -1350;
      const y = ground(x, z) - 4;
      const H = 175;
      add(
        facade([
          { box: { min: [x - 30, y, z - 14], max: [x - 6, y + H, z + 10] }, lit: 0.34, seed: 41, tint: [0.32, 0.34, 0.38] },
          { box: { min: [x + 6, y, z - 14], max: [x + 30, y + H, z + 10] }, lit: 0.3, seed: 42, tint: [0.32, 0.34, 0.38] },
        ])
      );
      for (const [bx, d] of [
        [x - 18, 0],
        [x + 18, 0.6],
      ]) {
        const b = new THREE.Mesh(new THREE.SphereGeometry(1.6, 8, 6), glowMat("#ff2010", 10));
        b.position.set(bx, y + H + 2, z);
        b.userData.blink = 1.3 + d;
        add(b);
      }
    }

    return { group, dispose: () => disposables.forEach((d) => d.dispose()) };
  }, [arabic]);

  useEffect(() => () => scene.dispose(), [scene]);

  useFrame(() => {
    const t = world.clock;
    scene.group.traverse((o) => {
      if (o.userData.blink && o instanceof THREE.Mesh) {
        const on = Math.sin(t * (Math.PI * 2) / o.userData.blink) > 0.35 ? 1 : 0.08;
        o.scale.setScalar(on > 0.5 ? 1 : 0.6);
        (o.material as THREE.MeshBasicMaterial).opacity = on;
        (o.material as THREE.MeshBasicMaterial).transparent = true;
      }
      if (o instanceof THREE.InstancedMesh && o.material instanceof THREE.ShaderMaterial) o.material.uniforms.uTime.value = t;
    });
  });

  return <primitive object={scene.group} />;
}
