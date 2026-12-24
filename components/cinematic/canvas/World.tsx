/* eslint-disable react-hooks/immutability -- the render loop writes three.js state on purpose */
"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { cameraTrack } from "@/lib/cinematic/camera";
import { CORRIDOR, HALL, LANE_OPEN, ROOM } from "@/lib/cinematic/layout";
import { TIERS, type Tier } from "@/lib/cinematic/quality";
import { READY_EVENT, STAGE_EVENT, world } from "@/lib/world";
import CameraRig from "./CameraRig";
import AmmanCity from "./city/AmmanCity";
import Landmarks from "./city/Landmarks";
import Sky from "./city/Sky";
import { door, sides } from "./draw";
import { createEnvironment } from "./environment";
import { initLights, updateLights } from "./lights";
import { archUniforms, setOcclusionVolumes } from "./materials/arch";
import { Library } from "./materials/library";
import type { RecipeId } from "./materials/textures";
import Post, { Draw } from "./Post";
import Corridor from "./scenes/Corridor";
import Developer from "./scenes/Developer";
import FigureLight from "./scenes/FigureLight";
import Lane from "./scenes/Lane";
import NameWall from "./scenes/NameWall";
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
/** The light that comes from nowhere: reflected surroundings and sky, and how much of it the corridor swallows. */
const AMBIENT = { reflected: 0.55, sky: 0.22, fades: 0.62 } as const;
/** Textures each stage needs; their programs are compiled in the background before it is built. */
const RECIPES: RecipeId[][] = [["limestone", "oak", "plaster"], ["concrete", "ceiling", "screed", "paving"], ["plywood"], []];

/**
 * The city and the studio are drawn only where they can be seen: at the opening, from the first steps
 * of the corridor, and at the end through the exit door and beyond it.
 */
function StudioGate({ until, children }: { until: string; children: ReactNode }) {
  const group = useRef<THREE.Group>(null);
  const L = cameraTrack().labels;
  useFrame(() => {
    if (group.current) group.current.visible = world.time < L[until] || world.exitDoor > 0.001;
  });
  return <group ref={group}>{children}</group>;
}

/** A part of the world on one side of the exit door; the renderer has to know which (draw.ts). */
function Side({ of, visible = true, children }: { of: keyof typeof sides; visible?: boolean; children: ReactNode }) {
  const group = useRef<THREE.Group>(null);
  useLayoutEffect(() => {
    const g = group.current;
    if (!g) return;
    sides[of].add(g);
    return () => void sides[of].delete(g);
  }, [of]);
  return (
    <group ref={group} visible={visible}>
      {children}
    </group>
  );
}

/**
 * Everything inside the canvas. Built in stages so the first frame comes quickly:
 *   1 · the city, the sky and the studio (all the opening shots need)
 *   2 · the corridor, the developer and the wall behind him
 *   3 · the three streets with their buildings
 *   4 · the final room (and the garden lane, while it is open)
 */
export default function World({ tier, arabic }: { tier: Tier; arabic: boolean }) {
  const { gl, scene, camera } = useThree();
  const settings = TIERS[tier];
  const [stage, setStage] = useState(0); // how much of the world is built
  const [shown, setShown] = useState(0); // how much of it is compiled and may be drawn
  const frames = useRef(0);
  const ambient = useRef<THREE.HemisphereLight>(null);
  const parts = useRef<(THREE.Group | null)[]>([]);
  const L = cameraTrack().labels;
  // the material library and the reflected environment live as long as the canvas
  const lib = useMemo(() => new Library(gl, tier), [gl, tier]);
  useEffect(() => () => lib.dispose(), [lib]);
  useEffect(() => {
    const env = createEnvironment(gl);
    scene.environment = env.texture;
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
    scene.environmentIntensity = AMBIENT.reflected * (1 - AMBIENT.fades * world.dark);
    if (ambient.current) ambient.current.intensity = AMBIENT.sky * (1 - AMBIENT.fades * world.dark);
    updateLights();
    door.open = world.exitDoor > 0.001 && world.time < L.DOORWAY;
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
      <hemisphereLight ref={ambient} args={[new THREE.Color(0.42, 0.45, 0.6), new THREE.Color(0.22, 0.16, 0.11), AMBIENT.sky]} />
      <Side of="studio">
        <Sky />
      </Side>
      <FigureLight shadows={settings.shadows} />
      {stage >= 1 && (
        <Side of="studio" visible={shown >= 1}>
          <group ref={(g) => void (parts.current[1] = g)}>
            <StudioGate until="CORRIDOR_ENTER">
              <AmmanCity tier={tier} />
              <Landmarks arabic={arabic} />
            </StudioGate>
            <StudioGate until="CORRIDOR_WALK">
              <ViewingRoom lib={lib} />
            </StudioGate>
          </group>
        </Side>
      )}
      {stage >= 2 && (
        <Side of="room" visible={shown >= 2}>
          <group ref={(g) => void (parts.current[2] = g)}>
            <Corridor lib={lib} arabic={arabic} />
            <Developer tier={tier} />
            <NameWall lib={lib} arabic={arabic} tier={tier} />
          </group>
        </Side>
      )}
      {stage >= 3 && (
        <Side of="room" visible={shown >= 3}>
          <group ref={(g) => void (parts.current[3] = g)}>
            <ProjectWorlds lib={lib} tier={tier} arabic={arabic} />
          </group>
        </Side>
      )}
      {stage >= 4 && (
        <Side of="room" visible={shown >= 4}>
          <group ref={(g) => void (parts.current[4] = g)}>
            <Room lib={lib} arabic={arabic} />
            {LANE_OPEN && <Lane lib={lib} tier={tier} />}
          </group>
        </Side>
      )}
      <WallLayer />
      {settings.bloom ? <Post /> : <Draw />}
    </>
  );
}
