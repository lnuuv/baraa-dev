/* eslint-disable react-hooks/immutability -- the render loop writes three.js state on purpose */
"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { cameraTrack } from "@/lib/cinematic/camera";
import { FIGURE, GLASS, ZONE } from "@/lib/cinematic/layout";
import { TIERS, type Tier } from "@/lib/cinematic/quality";
import { world } from "@/lib/world";
import { rng } from "../geometry";
import { SLOT, LIGHTS } from "../lights";
import { archPhysical, archUniforms, fractureDepth, fractureUniforms, setLight } from "../materials/arch";
import { precompile, warmUp } from "../warm";

/**
 * The figure is an ordinary GLB: one skinned mesh in metres, feet on the floor, facing +z, with a
 * skeleton that has a bone called "head" and one looping clip. scripts/bake-figure.mjs writes it
 * today; a Blender export can take its place under the same names (docs/CINEMATIC.md, "The figure").
 */
const MODEL = { full: "/models/albaraa.glb", lite: "/models/albaraa-lite.glb" };

/** Pieces for a model that was not split beforehand: every triangle goes to the nearest of some points on it. */
function splitIntoPieces(source: THREE.BufferGeometry, count = 170) {
  const g = source.index ? source.toNonIndexed() : source;
  const p = g.attributes.position;
  const r = rng(77);
  const seeds = Array.from({ length: count }, () => new THREE.Vector3().fromBufferAttribute(p, Math.floor(r() * p.count)));
  const shard = new Uint8Array(p.count * 4);
  const mid = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    mid.set(0, 0, 0);
    for (let k = 0; k < 3; k++) mid.add(v.fromBufferAttribute(p, i + k));
    mid.divideScalar(3);
    let best = Infinity;
    let cell = 0;
    seeds.forEach((s, n) => {
      const d = s.distanceToSquared(mid);
      if (d < best) [best, cell] = [d, n];
    });
    for (let k = 0; k < 3; k++) shard.set([cell, 255, 0, 0], (i + k) * 4);
  }
  g.setAttribute("_shard", new THREE.BufferAttribute(shard, 4));
  return g;
}

/** Gives every vertex the centre, the facing direction and the random numbers of the piece it belongs to. */
function describePieces(g: THREE.BufferGeometry) {
  const shard = g.attributes._shard;
  const { position, normal } = g.attributes;
  const sum = new Float64Array(256 * 7);
  for (let i = 0; i < shard.count; i++) {
    const c = shard.getX(i) * 7;
    sum[c] += position.getX(i);
    sum[c + 1] += position.getY(i);
    sum[c + 2] += position.getZ(i);
    sum[c + 3] += normal.getX(i);
    sum[c + 4] += normal.getY(i);
    sum[c + 5] += normal.getZ(i);
    sum[c + 6]++;
  }
  const r = rng(12);
  const random = Float32Array.from({ length: 256 * 3 }, () => r());
  const centre = new Float32Array(shard.count * 3);
  const facing = new Float32Array(shard.count * 3);
  const rnd = new Uint8Array(shard.count * 4);
  for (let i = 0; i < shard.count; i++) {
    const cell = shard.getX(i);
    const c = cell * 7;
    const len = Math.hypot(sum[c + 3], sum[c + 4], sum[c + 5]) || 1;
    for (let k = 0; k < 3; k++) {
      centre[i * 3 + k] = sum[c + k] / sum[c + 6];
      facing[i * 3 + k] = sum[c + 3 + k] / len;
      rnd[i * 4 + k] = random[cell * 3 + k] * 255;
    }
    rnd[i * 4 + 3] = shard.getY(i);
  }
  g.setAttribute("aCell", new THREE.BufferAttribute(centre, 3));
  g.setAttribute("aCellN", new THREE.BufferAttribute(facing, 3));
  g.setAttribute("aCellR", new THREE.BufferAttribute(rnd, 4, true));
  g.deleteAttribute("_shard");
  return g;
}

interface Figure {
  root: THREE.Object3D;
  mesh: THREE.SkinnedMesh;
  head: THREE.Object3D | null;
  mixer: THREE.AnimationMixer;
  length: number;
  dispose(): void;
}

function buildFigure(gltf: GLTF, shadows: boolean): Figure {
  let mesh: THREE.SkinnedMesh | null = null;
  gltf.scene.traverse((o) => {
    if ((o as THREE.SkinnedMesh).isSkinnedMesh) mesh ??= o as THREE.SkinnedMesh;
  });
  if (!mesh) throw new Error("figure: no skinned mesh in the model");
  const m = mesh as THREE.SkinnedMesh;
  const source = m.material as THREE.MeshStandardMaterial;
  const baked = source.userData.baked === true;
  if (!m.geometry.attributes._shard) m.geometry = splitIntoPieces(m.geometry);
  describePieces(m.geometry);
  m.material = archPhysical(
    {
      vertexColors: baked || Boolean(m.geometry.attributes.color),
      color: baked ? "#ffffff" : source.color,
      map: source.map,
      normalMap: source.normalMap,
      roughnessMap: source.roughnessMap,
      roughness: baked ? 1 : source.roughness,
      metalness: 0,
      sheen: 0.35,
      sheenRoughness: 0.5,
      sheenColor: new THREE.Color("#8d8073"),
      envMapIntensity: 0.6,
    },
    { zone: ZONE.figure, fabric: true, figure: { baked }, macro: 0.04, macroRough: 0.04, aoRadius: 0.25, aoStrength: 0.75 }
  );
  source.dispose();
  m.customDepthMaterial = fractureDepth();
  m.castShadow = shadows;
  m.receiveShadow = shadows;
  // room for the pieces to drift in, so the mesh is only culled when all of them are out of view
  m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.1, -0.3), 2.4);
  gltf.scene.position.set(FIGURE.x, 0, FIGURE.z);
  gltf.scene.rotation.y = -Math.PI / 2;
  const mixer = new THREE.AnimationMixer(gltf.scene);
  const clip = gltf.animations[0];
  if (clip) mixer.clipAction(clip).play();
  return {
    root: gltf.scene,
    mesh: m,
    head: gltf.scene.getObjectByName("head") ?? null,
    mixer,
    length: clip?.duration ?? 1,
    dispose() {
      mixer.stopAllAction();
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
      m.customDepthMaterial?.dispose();
      m.skeleton.dispose();
    },
  };
}

/** A soft contact shadow under the feet (always on: it grounds the figure on every tier). */
function contactTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d") as CanvasRenderingContext2D;
  const g = x.createRadialGradient(64, 64, 4, 64, 64, 64);
  g.addColorStop(0, "rgba(0,0,0,0.85)");
  g.addColorStop(0.45, "rgba(0,0,0,0.4)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

// the pointer is cast onto the glass behind the figure, so the circle lands right under it
const AIM_X = GLASS.x - 0.05;
const plane = new THREE.Plane(new THREE.Vector3(1, 0, 0), -AIM_X);
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const hit = new THREE.Vector3();
const aim = new THREE.Vector3(FIGURE.x, 1.3, 0);
const turn = new THREE.Quaternion();
const euler = new THREE.Euler(0, 0, 0, "YXZ");
/** Candela of the pointer torch (it draws a clear circle). */
const TORCH = 210;

/**
 * Albaraa, at the end of the corridor. A shadow against the lit glass for most of the walk; after the
 * third window the light finds him, he breathes, shifts his weight and looks at whoever is there.
 * Then he turns to glass, splits along his fractures and drifts apart, and the way is open.
 */
export default function Developer({ tier }: { tier: Tier }) {
  const [figure, setFigure] = useState<Figure | null>(null);
  const { camera, gl, scene } = useThree();
  const contactMesh = useRef<THREE.Mesh>(null);
  const { shadows, bloom } = TIERS[tier];

  useEffect(() => {
    let live = true;
    let built: Figure | null = null;
    new GLTFLoader()
      .setMeshoptDecoder(MeshoptDecoder)
      .loadAsync(tier === "low" ? MODEL.lite : MODEL.full)
      .then(async (gltf) => {
        if (!live) return;
        const next = (built = buildFigure(gltf, shadows));
        // its shader is compiled in the background first, like every other stage of the world
        await precompile(gl, next.root, camera, scene, bloom);
        if (live) setFigure(next);
      })
      .catch((e: unknown) => console.warn("The figure could not be loaded.", e));
    return () => {
      live = false;
      built?.dispose();
    };
  }, [tier, shadows, bloom, gl, camera, scene]);
  // and he is drawn once out of sight, so his first appearance costs nothing
  useEffect(() => {
    if (figure) void warmUp(figure.root);
  }, [figure]);

  const contact = useMemo(
    () => new THREE.MeshBasicMaterial({ map: contactTexture(), transparent: true, depthWrite: false, color: "#000000", opacity: 0.8 }),
    []
  );
  useEffect(
    () => () => {
      contact.map?.dispose();
      contact.dispose();
    },
    [contact]
  );

  const torch = useRef({ y: 1.3, z: 0 });
  const L = cameraTrack().labels;

  useFrame((state, delta) => {
    const here = world.shatter < 0.999 && world.time < L.ROOM_READ;
    fractureUniforms.uShatter.value = world.shatter;
    fractureUniforms.uBackLight.value = world.back;
    contact.opacity = 0.8 * (1 - THREE.MathUtils.smoothstep(world.shatter, 0.25, 0.7));
    if (contactMesh.current) contactMesh.current.visible = here;
    if (figure) {
      figure.root.visible = here;
      if (here) {
        // before the light finds him he stays a shadow: hardly anything comes back from his clothes
        const skin = figure.mesh.material as THREE.MeshPhysicalMaterial;
        const seen = world.reveal * world.reveal;
        skin.color.setScalar(0.06 + 0.94 * seen);
        skin.envMapIntensity = 0.04 + 0.56 * seen;
        skin.sheen = 0.01 + 0.34 * seen; // (never 0: that would switch shader programs)
        figure.mixer.setTime(world.clock % figure.length);
        if (figure.head) {
          // he looks at the visitor, within what a relaxed neck allows
          const dx = figure.root.position.x - camera.position.x;
          const yaw = THREE.MathUtils.clamp(Math.atan2(camera.position.z - FIGURE.z, Math.max(dx, 0.5)), -0.5, 0.5);
          euler.set(0, yaw * 0.8 * world.reveal * (1 - world.shatter), 0);
          figure.head.quaternion.multiply(turn.setFromEuler(euler));
        }
      }
    }

    const t = state.clock.elapsedTime;
    const dt = Math.min(delta, 0.1);
    // where the torch wants to be
    const p = world.pointer;
    let tz = 0;
    let ty = 1.3;
    if (p.active && performance.now() - p.last < (p.touch ? 4500 : 2500)) {
      ndc.set(p.x, p.y);
      ray.setFromCamera(ndc, camera);
      if (ray.ray.intersectPlane(plane, hit)) {
        tz = THREE.MathUtils.clamp(hit.z, -2.6, 2.6);
        ty = THREE.MathUtils.clamp(hit.y, 0.2, 3.6);
      }
    } else if (!world.paused) {
      // nobody is steering: the light wanders over the figure on its own
      tz = Math.sin(t * 0.37) * 0.6 + Math.sin(t * 0.83) * 0.16;
      ty = 1.4 + Math.sin(t * 0.53 + 1) * 0.6;
    }
    const k = 1 - Math.exp(-dt * (p.active ? 7 : 1.6));
    torch.current.z += (tz - torch.current.z) * k;
    torch.current.y += (ty - torch.current.y) * k;
    aim.set(AIM_X, torch.current.y, torch.current.z);

    const src: [number, number, number] = [FIGURE.x - 5.8, aim.y + 1.9, aim.z * 0.35 - 0.9];
    setLight(
      SLOT.torch,
      { ...LIGHTS[SLOT.torch], pos: src, dir: [aim.x - src[0], aim.y - src[1], aim.z - src[2]], intensity: TORCH },
      world.spot
    );
    // the weave of the shirt is revealed where the beam crosses the figure
    const f = (FIGURE.x - src[0]) / (aim.x - src[0]);
    archUniforms.uTorch.value.set(FIGURE.x, src[1] + (aim.y - src[1]) * f, src[2] + (aim.z - src[2]) * f, world.spot);
  });

  return (
    <group>
      {figure && <primitive object={figure.root} />}
      <mesh ref={contactMesh} position={[FIGURE.x, 0.003, FIGURE.z]} rotation={[-Math.PI / 2, 0, 0]} material={contact} renderOrder={1}>
        <planeGeometry args={[0.95, 0.75]} />
      </mesh>
    </group>
  );
}
