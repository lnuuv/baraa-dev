/* eslint-disable react-hooks/immutability -- the render loop writes three.js state on purpose */
"use client";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { cameraTrack } from "@/lib/cinematic/camera";
import { CORRIDOR, HALL, ROOM } from "@/lib/cinematic/layout";
import { TIERS, type Tier } from "@/lib/cinematic/quality";
import { READY_EVENT, STAGE_EVENT, world } from "@/lib/world";
import CameraRig from "./CameraRig";
import AmmanCity from "./city/AmmanCity";
import Landmarks from "./city/Landmarks";
import Sky from "./city/Sky";
import { createEnvironment } from "./environment";
import { initLights, updateLights } from "./lights";
import { archUniforms, setOcclusionVolumes } from "./materials/arch";
import { Library } from "./materials/library";
import type { RecipeId } from "./materials/textures";
import Post from "./Post";
import Corridor from "./scenes/Corridor";
import Developer from "./scenes/Developer";
import FigureLight from "./scenes/FigureLight";
import GlassWall from "./scenes/GlassWall";
import Lane from "./scenes/Lane";
import ProjectWorlds from "./scenes/ProjectWorlds";
import Room from "./scenes/Room";
import ViewingRoom from "./scenes/ViewingRoom";
import WallLayer from "./WallLayer";
import { clearWarmUp, precompile, stepWarmUp, warmUp } from "./warm";

const VOLUMES = [
  { min: [ROOM.x0, 0, ROOM.z0], max: [ROOM.x1, ROOM.y1, ROOM.z1] },
  { min: [CORRIDOR.x0 + 0.3, 0, CORRIDOR.z0], max: [CORRIDOR.x1 + 0.2, CORRIDOR.y1, CORRIDOR.z1] },
  { min: [HALL.x0, 0, HALL.z0], max: [HALL.x1, HALL.y1, HALL.z1] },
] as { min: [number, number, number]; max: [number, number, number] }[];

/** Next idle moment (or a short timeout), so building a stage never blocks scrolling. */
const idle = (fn: () => void) => {
  const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
  if (w.requestIdleCallback) w.requestIdleCallback(fn, { timeout: 400 });
  else setTimeout(fn, 60);
};

const STAGES = 4;
/** Textures each stage needs; their programs are compiled in the background before it is built. */
const RECIPES: RecipeId[][] = [["limestone", "oak", "plaster"], ["concrete", "ceiling", "screed"], ["paving", "plywood"], []];

/** The city is drawn only while a window looks onto it: the opening, and the return to it. */
function CityGate({ children }: { children: ReactNode }) {
  const group = useRef<THREE.Group>(null);
  const L = cameraTrack().labels;
  useFrame(() => {
    const t = world.time;
    if (group.current) group.current.visible = t < L.CORRIDOR_ENTER + 0.3 || t > L.LANE_END - 0.4;
  });
  return <group ref={group}>{children}</group>;
}

/** The studio likewise: seen from inside, from the first steps of the corridor, and from the lane. */
function StudioGate({ children }: { children: ReactNode }) {
  const group = useRef<THREE.Group>(null);
  const L = cameraTrack().labels;
  useFrame(() => {
    const t = world.time;
    if (group.current) group.current.visible = t < L.CORRIDOR_WALK || t > L.LANE_WALK;
  });
  return <group ref={group}>{children}</group>;
}

/**
 * Everything inside the canvas. Built in stages so the first frame comes quickly:
 *   1 · the city, the sky and the studio (all the opening shots need)
 *   2 · the corridor, the developer and the glass wall
 *   3 · the three streets with their buildings
 *   4 · the final room and the lane home
 */
export default function World({ tier, arabic }: { tier: Tier; arabic: boolean }) {
  const { gl, scene, camera } = useThree();
  const settings = TIERS[tier];
  const [stage, setStage] = useState(0); // how much of the world is built
  const [shown, setShown] = useState(0); // how much of it is compiled and may be drawn
  const frames = useRef(0);
  const parts = useRef<(THREE.Group | null)[]>([]);

  // the material library and the reflected environment live as long as the canvas
  const lib = useMemo(() => new Library(gl, tier), [gl, tier]);
  useEffect(() => () => lib.dispose(), [lib]);
  useEffect(() => {
    const env = createEnvironment(gl);
    scene.environment = env.texture;
    scene.environmentIntensity = 0.55;
    scene.background = null;
    return () => {
      scene.environment = null;
      env.dispose();
    };
  }, [gl, scene]);

  useEffect(() => {
    initLights();
    setOcclusionVolumes(VOLUMES);
    let cancelled = false;
    // canvas text needs the web fonts loaded before the signs are drawn
    Promise.all([document.fonts.ready, lib.prepare(RECIPES[0])]).then(() => {
      if (!cancelled) setStage(1);
    });
    return () => {
      cancelled = true;
    };
  }, [lib]);

  useEffect(() => clearWarmUp, []);

  // a stage is built hidden, its programs compile in the background, each of its meshes is drawn once
  // out of sight, and only then is it shown — so nothing the visitor is looking at ever waits.
  // Then the next stage starts.
  useEffect(() => {
    if (stage === 0) return;
    let cancelled = false;
    const raf = requestAnimationFrame(() => {
      precompile(gl, scene, camera, scene, settings.bloom)
        .then(() => (!cancelled && parts.current[stage] ? warmUp(parts.current[stage]) : undefined))
        .then(() => {
          if (cancelled) return;
          setShown(stage);
          world.stage = stage;
          window.dispatchEvent(new CustomEvent(STAGE_EVENT, { detail: stage }));
          if (stage === STAGES) return;
          return lib
            .prepare(RECIPES[stage])
            .catch(() => undefined)
            .then(() => idle(() => !cancelled && setStage(stage + 1)));
        });
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
  }, [stage, gl, scene, camera, lib, settings.bloom]);

  useFrame((state, delta) => {
    if (!world.paused) world.clock += Math.min(delta, 0.1);
    archUniforms.uTime.value = world.clock;
    updateLights();
    gl.toneMappingExposure = world.exposure;
    stepWarmUp(gl, scene, settings.bloom);
    if (shown >= 1 && !world.ready && ++frames.current > 2) {
      world.ready = true;
      window.dispatchEvent(new Event(READY_EVENT));
    }
  });

  return (
    <>
      <CameraRig arabic={arabic} />
      <hemisphereLight args={[new THREE.Color(0.42, 0.45, 0.6), new THREE.Color(0.22, 0.16, 0.11), 0.22]} />
      <Sky />
      <FigureLight shadows={settings.shadows} />
      {stage >= 1 && (
        <group ref={(g) => void (parts.current[1] = g)} visible={shown >= 1}>
          <CityGate>
            <AmmanCity tier={tier} />
            <Landmarks arabic={arabic} />
          </CityGate>
          <StudioGate>
            <ViewingRoom lib={lib} />
          </StudioGate>
        </group>
      )}
      {stage >= 2 && (
        <group ref={(g) => void (parts.current[2] = g)} visible={shown >= 2}>
          <Corridor lib={lib} arabic={arabic} />
          <Developer tier={tier} />
          <GlassWall arabic={arabic} shards={tier === "low" ? 170 : 300} />
        </group>
      )}
      {stage >= 3 && (
        <group ref={(g) => void (parts.current[3] = g)} visible={shown >= 3}>
          <ProjectWorlds lib={lib} tier={tier} arabic={arabic} />
        </group>
      )}
      {stage >= 4 && (
        <group ref={(g) => void (parts.current[4] = g)} visible={shown >= 4}>
          <Room lib={lib} arabic={arabic} />
          <Lane lib={lib} tier={tier} />
        </group>
      )}
      <WallLayer />
      {settings.bloom && <Post />}
    </>
  );
}
