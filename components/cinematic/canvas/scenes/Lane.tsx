"use client";
import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { cameraTrack } from "@/lib/cinematic/camera";
import { BACK_DOOR, CORRIDOR, EXIT_DOOR, HALL, LANE, ROOM, ZONE } from "@/lib/cinematic/layout";
import { TIERS, type Tier } from "@/lib/cinematic/quality";
import { world } from "@/lib/world";
import { cylinderAt, merge, rng, type Box } from "../geometry";
import { Kit } from "../kit";
import { glowMaterial, setGlow, type Library } from "../materials/library";
import { TILE } from "../materials/textures";
import { clippedTree } from "./projects/street";

/** A soft round pool of light, for the many small path lamps that do not need a real light each. */
function poolTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d") as CanvasRenderingContext2D;
  const g = x.createRadialGradient(64, 64, 2, 64, 64, 64);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.25, "rgba(255,255,255,0.42)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

/**
 * Resting for now (LANE_OPEN in lib/cinematic/layout.ts): the film goes home through the exit door.
 *
 * The way home: a paved garden lane along the back of the corridor just walked. Its long concrete wall
 * is on the right with a line of low lamps, a limestone garden wall and cypresses on the left, the
 * night sky above. It ends at the studio's back door.
 */
function buildLane(lib: Library, details: boolean) {
  const kit = new Kit("lane");
  const Z = ZONE.lane;
  const { z0, z1, x0, x1, wallH } = LANE;
  const paving = lib.surface("paving", Z, { color: "#b5a893", macro: 0.35, aoStrength: 1 });
  const concrete = lib.surface("concrete", Z, { macro: 0.28, aoStrength: 1 });
  const stone = lib.surface("limestone", Z, { color: "#cdbfa6", macro: 0.3, aoStrength: 1 });
  const bronze = lib.plain(Z, { color: "#3a2f25", roughness: 0.4, metalness: 0.8 });
  const roomBack = HALL.z1 + 0.4;

  kit.boxes([{ min: [x0, -0.1, ROOM.z1 + 0.2], max: [x1, 0, z1] }], paving, TILE.paving);
  kit.boxes(
    [
      // the corridor's outer face, its parapet, and the taller volume of the room
      { min: [CORRIDOR.x0 + 0.3, 0, z0 - 0.02], max: [CORRIDOR.x1, 4.9, z0 + 0.02] },
      { min: [CORRIDOR.x0 + 0.3, 4.9, z0 - 0.3], max: [CORRIDOR.x1, 5.05, z0 + 0.1] },
      { min: [CORRIDOR.x1 - 0.02, 0, z0], max: [CORRIDOR.x1 + 0.02, 9.4, roomBack] },
      { min: [CORRIDOR.x1, 0, roomBack - 0.02], max: [EXIT_DOOR.x0 - 0.07, 9.4, roomBack + 0.02] },
      { min: [EXIT_DOOR.x1 + 0.07, 0, roomBack - 0.02], max: [x1, 9.4, roomBack + 0.02] },
      { min: [EXIT_DOOR.x0 - 0.07, EXIT_DOOR.h + 0.07, roomBack - 0.02], max: [EXIT_DOOR.x1 + 0.07, 9.4, roomBack + 0.02] },
      // the studio's back wall around its door
      { min: [ROOM.x0 - 0.2, 0, ROOM.z1 + 0.19], max: [BACK_DOOR.x0 - 0.05, 4.7, ROOM.z1 + 0.24] },
      { min: [BACK_DOOR.x1 + 0.05, 0, ROOM.z1 + 0.19], max: [CORRIDOR.x0 + 0.3, 4.7, ROOM.z1 + 0.24] },
      { min: [BACK_DOOR.x0 - 0.05, BACK_DOOR.h + 0.05, ROOM.z1 + 0.19], max: [BACK_DOOR.x1 + 0.05, 4.7, ROOM.z1 + 0.24] },
    ],
    concrete,
    TILE.concrete
  );
  kit.boxes(
    [
      { min: [x0, 0, z1], max: [x1, wallH, z1 + 0.4] },
      { min: [x0 - 0.06, wallH, z1 - 0.06], max: [x1, wallH + 0.12, z1 + 0.46] },
      { min: [x0 - 0.4, 0, ROOM.z1 + 0.2], max: [x0, wallH, z1 + 0.4] },
      { min: [x1, 0, roomBack], max: [x1 + 0.4, wallH, z1 + 0.4] },
      // a planted edge along the garden wall
      { min: [x0, 0, z1 - 1.5], max: [x1, 0.42, z1 - 1.36] },
    ],
    stone,
    TILE.limestone
  );
  kit.boxes([{ min: [x0, 0, z1 - 1.36], max: [x1, 0.34, z1] }], lib.plain(Z, { color: "#2a2018", roughness: 1, metalness: 0 }, { macro: 0.6 }));

  /* ------------------------------------------------ planting */
  const r = rng(71);
  const bush = kit.own(new THREE.IcosahedronGeometry(1, 2));
  const leaves = lib.plain(Z, { color: "#38482a", roughness: 0.85, metalness: 0 }, { macro: 0.7, macroRough: 0.2, fabric: true });
  const n = details ? 150 : 80;
  const shrubs = new THREE.InstancedMesh(bush, leaves, n);
  const m = new THREE.Matrix4();
  for (let i = 0; i < n; i++) {
    const s = 0.28 + r() * 0.34;
    m.compose(new THREE.Vector3(x0 + 0.8 + ((i + r() * 0.8) / n) * (x1 - x0 - 2), 0.36 + s * 0.4, z1 - 0.72 + (r() - 0.5) * 0.5), new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 3, r() * 6, 0)), new THREE.Vector3(s * (1 + r() * 0.5), s, s));
    shrubs.setMatrixAt(i, m);
  }
  shrubs.computeBoundingSphere();
  kit.add(shrubs);
  // cypresses beyond the wall, dark against the sky
  const cone = kit.own(new THREE.SphereGeometry(1, 12, 14));
  const cp = cone.getAttribute("position");
  for (let i = 0; i < cp.count; i++) {
    const y = cp.getY(i);
    const taper = Math.pow(Math.max(0, 1 - (y + 1) / 2), 0.55);
    cp.setXYZ(i, Math.sign(cp.getX(i)) * Math.min(Math.abs(cp.getX(i)) * 3, taper), y, Math.sign(cp.getZ(i)) * Math.min(Math.abs(cp.getZ(i)) * 3, taper));
  }
  cone.computeVertexNormals();
  const trees = new THREE.InstancedMesh(cone, leaves, 26);
  for (let i = 0; i < 26; i++) {
    const h = 3.6 + r() * 2.6;
    m.compose(new THREE.Vector3(x0 + 4 + i * 4.4 + r() * 1.8, h - 0.3, z1 + 2.2 + r() * 2.4), new THREE.Quaternion(), new THREE.Vector3(0.75 + r() * 0.35, h, 0.75 + r() * 0.35));
    trees.setMatrixAt(i, m);
  }
  trees.computeBoundingSphere();
  kit.add(trees);
  if (details) for (const tx of [98, 70, 46, 24]) clippedTree(kit, lib, Z, tx, z1 - 3, 0.95);

  /* ------------------------------------------------ path lamps along the corridor's wall */
  const xs: number[] = [];
  for (let x = 8; x < 95; x += 5.8) xs.push(x);
  kit.mesh(merge(xs.map((x) => cylinderAt(x, 0, z0 + 0.55, 0.05, 0.05, 0.62, 12))), bronze);
  const caps: Box[] = xs.map((x) => ({ min: [x - 0.052, 0.46, z0 + 0.498], max: [x + 0.052, 0.56, z0 + 0.602] }));
  const lamp = kit.own(glowMaterial("#ffc98f", 6));
  kit.boxes(caps, lamp);
  const poolTex = kit.own(poolTexture());
  const pool = kit.own(new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  const disc = kit.own(new THREE.PlaneGeometry(1, 1));
  const pools = new THREE.InstancedMesh(disc, pool, xs.length * 2);
  const flat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
  xs.forEach((x, i) => {
    pools.setMatrixAt(i * 2, m.compose(new THREE.Vector3(x, 0.012, z0 + 1.2), flat, new THREE.Vector3(4.2, 3.6, 1)));
    pools.setMatrixAt(i * 2 + 1, m.compose(new THREE.Vector3(x, 0.8, z0 + 0.03), new THREE.Quaternion(), new THREE.Vector3(3.2, 3, 1)));
  });
  pools.computeBoundingSphere();
  pools.renderOrder = 1;
  kit.add(pools);

  const update = () => {
    setGlow(lamp, world.lane);
    pool.color.setRGB(1, 0.66, 0.38).multiplyScalar(0.34 * world.lane);
  };
  return { kit, update };
}

export default function Lane({ lib, tier }: { lib: Library; tier: Tier }) {
  const built = useMemo(() => buildLane(lib, TIERS[tier].details), [lib, tier]);
  useEffect(() => () => built.kit.dispose(), [built]);
  const L = cameraTrack().labels;
  useFrame(() => {
    if (built.kit.show(world.exitDoor > 0.001 && world.time < L.DOORWAY)) built.update();
  });
  return <primitive object={built.kit.root} />;
}
