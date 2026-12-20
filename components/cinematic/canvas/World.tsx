/* eslint-disable react-hooks/immutability -- the render loop writes three.js state on purpose */
"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { COURT, CORRIDOR, HALL, OPENINGS, ROOM } from "@/lib/cinematic/layout";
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
import Post from "./Post";
import Atrium from "./scenes/Atrium";
import Corridor from "./scenes/Corridor";
import Developer from "./scenes/Developer";
import ProjectWorlds from "./scenes/ProjectWorlds";
import ViewingRoom from "./scenes/ViewingRoom";

const VOLUMES = [
  { min: [ROOM.x0, 0, ROOM.z0], max: [ROOM.x1, ROOM.y1, ROOM.z1] },
  { min: [CORRIDOR.x0 + 0.3, 0, CORRIDOR.z0], max: [CORRIDOR.x1 - 0.1, CORRIDOR.y1, CORRIDOR.z1] },
  { min: [HALL.x0 + 0.1, 0, HALL.z0], max: [HALL.x1, HALL.y1, HALL.z1] },
  ...OPENINGS.map((o) => ({ min: [o.x - COURT.half, 0, COURT.z0], max: [o.x + COURT.half, COURT.wallH, COURT.z1] })),
] as { min: [number, number, number]; max: [number, number, number] }[];

/** Next idle moment (or a short timeout), so building a stage never blocks scrolling. */
const idle = (fn: () => void) => {
  const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
  if (w.requestIdleCallback) w.requestIdleCallback(fn, { timeout: 400 });
  else setTimeout(fn, 60);
};

/**
 * Everything inside the canvas. Built in stages so the first frame comes quickly:
 *   1 · the city, the sky and the studio (all the opening shots need)
 *   2 · the corridor, the developer and the hall
 *   3 · the three project worlds
 */
export default function World({ tier, arabic }: { tier: Tier; arabic: boolean }) {
  const { gl, scene, camera, invalidate } = useThree();
  const settings = TIERS[tier];
  const [stage, setStage] = useState(0);
  const frames = useRef(0);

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
    world.invalidate = invalidate;
    let cancelled = false;
    // canvas text needs the web fonts loaded before the signs are drawn
    document.fonts.ready.then(() => {
      if (!cancelled) setStage(1);
    });
    return () => {
      cancelled = true;
    };
  }, [invalidate]);

  // after each stage is on screen: warm its shaders up, then build the next one
  useEffect(() => {
    if (stage === 0) return;
    world.stage = stage;
    window.dispatchEvent(new CustomEvent(STAGE_EVENT, { detail: stage }));
    let cancelled = false;
    const raf = requestAnimationFrame(() => {
      gl.compileAsync(scene, camera)
        .catch(() => undefined)
        .then(() => {
          if (!cancelled && stage < 3) idle(() => !cancelled && setStage(stage + 1));
        });
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
  }, [stage, gl, scene, camera]);

  useFrame((state, delta) => {
    archUniforms.uTime.value += Math.min(delta, 0.1);
    updateLights();
    gl.toneMappingExposure = world.exposure;
    if (stage >= 1 && !world.ready && ++frames.current > 2) {
      world.ready = true;
      window.dispatchEvent(new Event(READY_EVENT));
    }
  });

  return (
    <>
      <CameraRig arabic={arabic} />
      <hemisphereLight args={[new THREE.Color(0.42, 0.45, 0.6), new THREE.Color(0.22, 0.16, 0.11), 0.22]} />
      <Sky />
      {stage >= 1 && (
        <>
          <AmmanCity tier={tier} />
          <Landmarks arabic={arabic} />
          <ViewingRoom lib={lib} />
        </>
      )}
      {stage >= 2 && (
        <>
          <Corridor lib={lib} arabic={arabic} />
          <Developer tier={tier} />
          <Atrium lib={lib} />
        </>
      )}
      {stage >= 3 && <ProjectWorlds lib={lib} tier={tier} arabic={arabic} />}
      {settings.bloom && <Post />}
    </>
  );
}
