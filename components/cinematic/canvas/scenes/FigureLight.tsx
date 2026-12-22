/* eslint-disable react-hooks/immutability -- the render loop writes three.js state on purpose */
"use client";
import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { FIGURE } from "@/lib/cinematic/layout";
import { world } from "@/lib/world";

/** Candela of the key light over the developer. */
const KEY = 46;

/**
 * The key light over the developer: from above, in front and to one side, with a real shadow. It is
 * part of the scene from the very first frame, because adding a light later makes three.js recompile
 * every lit material. Its shadow is only drawn while he is in view.
 */
export default function FigureLight({ shadows }: { shadows: boolean }) {
  const light = useMemo(() => {
    const l = new THREE.SpotLight("#ffe2c4", 0, 12, 0.4, 0.75, 2);
    l.position.set(FIGURE.x - 3.4, 4.2, 1.9);
    l.target.position.set(FIGURE.x, 0.95, 0);
    l.castShadow = shadows;
    l.shadow.mapSize.set(1024, 1024);
    l.shadow.bias = -0.0003;
    l.shadow.normalBias = 0.012;
    l.shadow.camera.near = 1.2;
    l.shadow.camera.far = 8;
    l.shadow.autoUpdate = false;
    l.shadow.needsUpdate = true;
    return l;
  }, [shadows]);
  useEffect(() => () => light.dispose(), [light]);

  useFrame(() => {
    light.intensity = KEY * world.reveal;
    light.shadow.needsUpdate = shadows && world.reveal > 0.001;
  });
  return (
    <>
      <primitive object={light} />
      <primitive object={light.target} />
    </>
  );
}
