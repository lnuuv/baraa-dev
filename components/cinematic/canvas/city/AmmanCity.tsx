/* eslint-disable react-hooks/immutability -- the render loop writes three.js uniforms on purpose */
"use client";
import { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { TIERS, type Tier } from "@/lib/cinematic/quality";
import { world } from "@/lib/world";
import { rng } from "../geometry";
import { makeBuildings, makeFarLights, makeStreetLights, makeTraffic, terrainHeight, VALLEY_ROADS } from "./cityData";
import {
  buildingFragment,
  buildingVertex,
  pointsFragment,
  pointsVertex,
  terrainFragment,
  terrainVertex,
  trafficVertex,
} from "./cityShaders";

export const FOG = { color: new THREE.Color(0.05, 0.042, 0.038), density: 0.00052 };

const fogUniforms = () => ({
  uFogColor: { value: FOG.color },
  uFogDensity: { value: FOG.density },
});

/**
 * Amman at night, seen from the studio: layered hills, ~8,000 limestone blocks (one instanced draw
 * call) with procedural windows, rooftop water tanks and solar heaters in the near field, street
 * lights winding around the jabals, traffic in the wadis, and the glitter of far suburbs.
 * Level of detail is layered by distance: props near, boxes in the middle, points far away.
 */
export default function AmmanCity({ tier }: { tier: Tier }) {
  const settings = TIERS[tier];
  const { gl } = useThree();

  const time = useMemo(() => ({ value: 0 }), []);
  const scale = useMemo(() => ({ value: 600 }), []);
  const lights = useMemo(() => ({ value: 1 }), []);

  /* ---------------------------------------------------------------- terrain */
  const terrain = useMemo(() => {
    const g = new THREE.PlaneGeometry(7000, 6400, 220, 200);
    g.rotateX(-Math.PI / 2);
    g.translate(0, 0, -3200 + 40);
    const pos = g.getAttribute("position");
    const glow = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, terrainHeight(x, z) - 1.5);
      // a faint warm haze over the inhabited slopes
      glow[i] = z < -60 && z > -2200 ? 0.6 + 0.4 * Math.sin(x * 0.01) * Math.cos(z * 0.013) : 0.15;
    }
    g.setAttribute("aGlow", new THREE.BufferAttribute(glow, 1));
    g.computeVertexNormals();
    const m = new THREE.ShaderMaterial({ vertexShader: terrainVertex, fragmentShader: terrainFragment, uniforms: { ...fogUniforms() } });
    return new THREE.Mesh(g, m);
  }, []);

  /* ---------------------------------------------------------------- buildings */
  const { buildings, roofs } = useMemo(() => {
    const list = makeBuildings(settings.city);
    const geo = new THREE.BoxGeometry(1, 1, 1);
    geo.translate(0, 0.5, 0);
    const mat = new THREE.ShaderMaterial({
      vertexShader: buildingVertex,
      fragmentShader: buildingFragment,
      uniforms: { uTime: time, uLights: lights, ...fogUniforms() },
    });
    const mesh = new THREE.InstancedMesh(geo, mat, list.length);
    const bld = new Float32Array(list.length * 4);
    const tint = new Float32Array(list.length * 3);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    list.forEach((b, i) => {
      q.setFromAxisAngle(up, b.rot);
      m4.compose(new THREE.Vector3(b.x, b.y, b.z), q, new THREE.Vector3(b.w, b.h, b.d));
      mesh.setMatrixAt(i, m4);
      bld.set([b.seed, b.lit, b.shop, 0], i * 4);
      tint.set(b.tint, i * 3);
    });
    geo.setAttribute("aBld", new THREE.InstancedBufferAttribute(bld, 4));
    geo.setAttribute("aTint", new THREE.InstancedBufferAttribute(tint, 3));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false;

    // rooftop water tanks and solar heaters on the nearer blocks: the Amman roofscape
    const rand = rng(31);
    const tankGeo = new THREE.CylinderGeometry(0.62, 0.62, 1.35, 10);
    tankGeo.translate(0, 0.675, 0);
    const heaterGeo = new THREE.BoxGeometry(1.0, 0.06, 2.0);
    heaterGeo.rotateX(-0.75);
    heaterGeo.translate(0, 0.9, 0);
    const near = list.filter((b) => b.z > -650);
    const tanks: THREE.Matrix4[] = [];
    const heaters: THREE.Matrix4[] = [];
    for (const b of near) {
      const top = b.y + b.h;
      const count = 1 + Math.floor(rand() * 4);
      for (let k = 0; k < count; k++) {
        const lx = (rand() - 0.5) * b.w * 0.7;
        const lz = (rand() - 0.5) * b.d * 0.7;
        const c = Math.cos(b.rot);
        const s = Math.sin(b.rot);
        const p = new THREE.Vector3(b.x + lx * c + lz * s, top, b.z - lx * s + lz * c);
        const target = rand() < 0.6 ? tanks : heaters;
        q.setFromAxisAngle(up, b.rot + (target === heaters ? Math.PI : rand() * 6));
        target.push(new THREE.Matrix4().compose(p, q, new THREE.Vector3(1, 0.85 + rand() * 0.3, 1)));
      }
    }
    const roofMat = new THREE.MeshLambertMaterial({ color: new THREE.Color(0.32, 0.31, 0.3) });
    const heaterMat = new THREE.MeshLambertMaterial({ color: new THREE.Color(0.06, 0.07, 0.09) });
    const tankMesh = new THREE.InstancedMesh(tankGeo, roofMat, tanks.length);
    tanks.forEach((m, i) => tankMesh.setMatrixAt(i, m));
    const heaterMesh = new THREE.InstancedMesh(heaterGeo, heaterMat, heaters.length);
    heaters.forEach((m, i) => heaterMesh.setMatrixAt(i, m));
    tankMesh.frustumCulled = false;
    heaterMesh.frustumCulled = false;
    const group = new THREE.Group();
    group.add(tankMesh, heaterMesh);
    return { buildings: mesh, roofs: group };
  }, [settings.city, time, lights]);

  /* ---------------------------------------------------------------- points: street lights, far suburbs */
  const street = useMemo(
    () => makePoints(makeStreetLights(), (r) => 2.2 + r() * 1.4, (r, w) => (w > 0.5 ? 2.4 : 1.8) * (0.7 + r() * 0.5), 5, scale, time),
    [scale, time]
  );
  const far = useMemo(
    () => makePoints(makeFarLights(settings.farLights), (r) => 3 + r() * 5, (r) => 1.2 + r() * 1.6, 6, scale, time),
    [settings.farLights, scale, time]
  );

  /* ---------------------------------------------------------------- traffic in the wadis */
  const traffic = useMemo(() => {
    const data = makeTraffic();
    const n = data.length / 9;
    const from = new Float32Array(n * 3);
    const to = new Float32Array(n * 3);
    const car = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      from.set(data.slice(i * 9, i * 9 + 3), i * 3);
      to.set(data.slice(i * 9 + 3, i * 9 + 6), i * 3);
      car.set(data.slice(i * 9 + 6, i * 9 + 9), i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute("aFrom", new THREE.BufferAttribute(from, 3));
    g.setAttribute("aTo", new THREE.BufferAttribute(to, 3));
    g.setAttribute("aCar", new THREE.BufferAttribute(car, 3));
    const m = new THREE.ShaderMaterial({
      vertexShader: trafficVertex,
      fragmentShader: pointsFragment,
      uniforms: { uScale: scale, uTime: time, ...fogUniforms() },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const p = new THREE.Points(g, m);
    p.frustumCulled = false;
    return p;
  }, [scale, time]);

  // the valley roads themselves: faint warm ribbons under the lamps
  const roads = useMemo(() => {
    const parts: THREE.BufferGeometry[] = [];
    for (const road of VALLEY_ROADS)
      for (let i = 0; i < road.length - 1; i++) {
        const [ax, az] = road[i];
        const [bx, bz] = road[i + 1];
        const len = Math.hypot(bx - ax, bz - az);
        const g = new THREE.PlaneGeometry(len, 14, Math.ceil(len / 20), 1);
        g.rotateX(-Math.PI / 2);
        g.rotateY(-Math.atan2(bz - az, bx - ax));
        g.translate((ax + bx) / 2, 0, (az + bz) / 2);
        const p = g.getAttribute("position");
        for (let k = 0; k < p.count; k++) p.setY(k, terrainHeight(p.getX(k), p.getZ(k)) - 0.6);
        parts.push(g);
      }
    const geo = parts.length === 1 ? parts[0] : mergeAll(parts);
    const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.11, 0.06, 0.025), fog: true });
    return new THREE.Mesh(geo, m);
  }, []);

  useEffect(
    () => () => {
      for (const obj of [terrain, buildings, street, far, traffic, roads]) {
        obj.geometry.dispose();
        (obj.material as THREE.Material).dispose();
      }
      roofs.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          (o.material as THREE.Material).dispose();
        }
      });
    },
    [terrain, buildings, street, far, traffic, roads, roofs]
  );

  useFrame((state) => {
    time.value = world.clock;
    const cam = state.camera as THREE.PerspectiveCamera;
    const h = state.size.height * gl.getPixelRatio();
    scale.value = h / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2));
  });

  return (
    <group>
      <primitive object={terrain} />
      <primitive object={roads} />
      <primitive object={buildings} />
      <primitive object={roofs} />
      <primitive object={street} />
      <primitive object={traffic} />
      <primitive object={far} />
    </group>
  );
}

function makePoints(
data: number[],
size: (r: () => number, w: number) => number,
bright: (r: () => number, w: number) => number,
seed: number,
scale: { value: number },
time: { value: number }
) {
  const n = data.length / 4;
  const pos = new Float32Array(n * 3);
  const attr = new Float32Array(n * 4);
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    pos.set([data[i * 4], data[i * 4 + 1], data[i * 4 + 2]], i * 3);
    const w = data[i * 4 + 3];
    attr.set([w > 0.5 ? 1 : 0, size(r, w), r(), bright(r, w)], i * 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("aLight", new THREE.BufferAttribute(attr, 4));
  const m = new THREE.ShaderMaterial({
    vertexShader: pointsVertex,
    fragmentShader: pointsFragment,
    uniforms: { uScale: scale, uTime: time, ...fogUniforms() },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const p = new THREE.Points(g, m);
  p.frustumCulled = false;
  return p;
}

function mergeAll(parts: THREE.BufferGeometry[]) {
  let count = 0;
  for (const p of parts) count += (p.index ? p.index.count : p.getAttribute("position").count);
  const pos = new Float32Array(count * 3);
  let o = 0;
  for (const p of parts) {
    const g = p.index ? p.toNonIndexed() : p;
    const a = g.getAttribute("position").array as Float32Array;
    pos.set(a, o);
    o += a.length;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  return g;
}
