/* eslint-disable react-hooks/immutability -- the render loop writes three.js state on purpose */
"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { cameraTrack } from "@/lib/cinematic/camera";
import { FIGURE, WALL, ZONE } from "@/lib/cinematic/layout";
import { TIERS, type Tier } from "@/lib/cinematic/quality";
import { world } from "@/lib/world";
import { SLOT, LIGHTS } from "../lights";
import { archPhysical, archUniforms, sandDepth, sandUniforms, setLight } from "../materials/arch";
import { precompile, warmUp } from "../warm";
import { buildSandFall, type SandFall } from "./SandFall";

/**
 * The figure is an ordinary GLB: one skinned mesh in metres, feet on the floor, facing +z, with a
 * skeleton that has a bone called "head" and one looping clip. It is his own block character, built in
 * Blender (scripts/figure/blocks.py, docs/CINEMATIC.md "The figure"), and light enough for every device.
 */
const MODEL = "/models/albaraa.glb";

interface Figure {
  root: THREE.Object3D;
  mesh: THREE.SkinnedMesh;
  head: THREE.Object3D | null;
  /** How the clip alone holds the head, before it turns to the visitor. */
  bare: THREE.Quaternion;
  mixer: THREE.AnimationMixer;
  idle: THREE.AnimationAction | null;
  length: number;
  sand: SandFall;
  dispose(): void;
}

function buildFigure(gltf: GLTF, shadows: boolean, grains: number): Figure {
  let mesh: THREE.SkinnedMesh | null = null;
  gltf.scene.traverse((o) => {
    if ((o as THREE.SkinnedMesh).isSkinnedMesh) mesh ??= o as THREE.SkinnedMesh;
  });
  if (!mesh) throw new Error("figure: no skinned mesh in the model");
  const m = mesh as THREE.SkinnedMesh;
  const source = m.material as THREE.MeshStandardMaterial;
  const baked = source.userData.baked === true;
  // (before the material goes: the grains take their colours from its picture)
  const sand = buildSandFall(m.geometry, source.map, baked, grains);
  m.material = archPhysical(
    {
      vertexColors: baked || Boolean(m.geometry.attributes.color),
      color: baked ? "#ffffff" : source.color,
      map: source.map,
      normalMap: source.normalMap,
      roughnessMap: source.roughnessMap,
      roughness: baked ? 1 : source.roughness,
      metalness: 0,
      // the soft edge light of cotton; weak graphics (no shadows either) go without
      ...(shadows ? { sheen: 0.35, sheenRoughness: 0.5, sheenColor: new THREE.Color("#8d8073") } : {}),
      envMapIntensity: 0.6,
      specularIntensity: 0.5,
      side: source.side,
    },
    { zone: ZONE.figure, fabric: true, figure: { baked }, macro: 0.04, macroRough: 0.04, aoRadius: 0.25, aoStrength: 0.75 }
  );
  source.dispose();
  m.customDepthMaterial = sandDepth();
  m.castShadow = shadows;
  m.receiveShadow = shadows;
  m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.3);
  gltf.scene.position.set(FIGURE.x, 0, FIGURE.z);
  gltf.scene.rotation.y = -Math.PI / 2;
  gltf.scene.add(sand.root);
  const mixer = new THREE.AnimationMixer(gltf.scene);
  const head = gltf.scene.getObjectByName("head") ?? null;
  const clip = gltf.animations[0];
  const idle = clip ? mixer.clipAction(clip).play() : null;
  return {
    root: gltf.scene,
    mesh: m,
    head,
    bare: head?.quaternion.clone() ?? new THREE.Quaternion(),
    mixer,
    idle,
    length: clip?.duration ?? 1,
    sand,
    dispose() {
      mixer.stopAllAction();
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
      m.customDepthMaterial?.dispose();
      m.skeleton.dispose();
      sand.dispose();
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

// the pointer is cast onto the wall behind the figure, so the circle lands right under it
const AIM_X = WALL.x - 0.05;
const plane = new THREE.Plane(new THREE.Vector3(1, 0, 0), -AIM_X);
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const hit = new THREE.Vector3();
const aim = new THREE.Vector3(FIGURE.x, 1.3, 0);
const turn = new THREE.Quaternion();
const euler = new THREE.Euler(0, 0, 0, "YXZ");
/** Candela of the pointer torch (it draws a clear circle). */
const TORCH = 48;

/**
 * Albaraa, at the end of the corridor. A shadow against the lit wall for most of the walk; after the
 * third window the light finds him, he breathes, shifts his weight and looks at whoever is there.
 * Then he runs away like sand, from the feet upwards, until only a low heap is left on the floor.
 */
export default function Developer({ tier }: { tier: Tier }) {
  const [figure, setFigure] = useState<Figure | null>(null);
  const { camera, gl, scene } = useThree();
  const contactMesh = useRef<THREE.Mesh>(null);
  const { shadows, bloom, grains } = TIERS[tier];

  useEffect(() => {
    let live = true;
    let built: Figure | null = null;
    new GLTFLoader()
      .setMeshoptDecoder(MeshoptDecoder)
      .loadAsync(MODEL)
      .then(async (gltf) => {
        if (!live) return;
        const next = (built = buildFigure(gltf, shadows, grains));
        // its shader is compiled in the background first, like every other stage of the world
        await precompile(gl, next.root, camera, scene, bloom);
        if (live) setFigure(next);
      })
      .catch((e: unknown) => console.warn("The figure could not be loaded.", e));
    return () => {
      live = false;
      built?.dispose();
    };
  }, [tier, shadows, bloom, grains, gl, camera, scene]);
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
    const here = world.time < L.ROOM_READ && camera.position.x > -4;
    const whole = world.sand < 0.999;
    sandUniforms.uSand.value = world.sand;
    contact.opacity = 0.8 * (1 - THREE.MathUtils.smoothstep(world.sand, 0.05, 0.25));
    if (contactMesh.current) contactMesh.current.visible = here && whole;
    if (figure) {
      figure.root.visible = here;
      figure.mesh.visible = whole;
      if (here) {
        // before the light finds him he stays a shadow: hardly anything comes back from his clothes
        const skin = figure.mesh.material as THREE.MeshPhysicalMaterial;
        const seen = world.reveal * world.reveal;
        skin.color.setScalar(0.05 + 0.95 * seen);
        skin.envMapIntensity = 0.03 + 0.57 * seen;
        skin.sheen = 0.01 + 0.34 * seen; // (never 0: that would switch shader programs)
        // he holds still as soon as the sand starts to run, exactly where the grains expect him
        const alive = 1 - THREE.MathUtils.smoothstep(world.sand, 0.0, 0.06);
        figure.idle?.setEffectiveWeight(alive);
        // (the mixer writes a bone only when its value changes: with the motion paused, the turn below would add up)
        figure.head?.quaternion.copy(figure.bare);
        figure.mixer.setTime(world.clock % figure.length);
        if (figure.head) {
          figure.bare.copy(figure.head.quaternion);
          // he looks at the visitor, within what a relaxed neck allows
          const dx = figure.root.position.x - camera.position.x;
          const yaw = THREE.MathUtils.clamp(Math.atan2(camera.position.z - FIGURE.z, Math.max(dx, 0.5)), -0.5, 0.5);
          euler.set(0, yaw * 0.8 * world.reveal * alive, 0);
          figure.head.quaternion.multiply(turn.setFromEuler(euler));
        }
        figure.sand.update(world.sand, world.reveal, state.size.height * gl.getPixelRatio(), (camera as THREE.PerspectiveCamera).fov);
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
