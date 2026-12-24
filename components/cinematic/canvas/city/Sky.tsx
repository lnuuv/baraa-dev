/* eslint-disable react-hooks/immutability -- the render loop writes three.js uniforms on purpose */
"use client";
import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { world } from "@/lib/world";
import { skyFragment, skyVertex } from "./cityShaders";

/** The night sky over Amman: navy overhead, the city's warm light-pollution dome, a thin cloud deck, a few stars. */
export default function Sky() {
  const mesh = useMemo(() => {
    const m = new THREE.ShaderMaterial({
      vertexShader: skyVertex,
      fragmentShader: skyFragment,
      uniforms: { uTime: { value: 0 }, uHorizon: { value: new THREE.Color(0.11, 0.07, 0.045) } },
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    const s = new THREE.Mesh(new THREE.SphereGeometry(8000, 48, 24), m);
    s.renderOrder = 10; // after everything solid, so that it is only painted where it is seen
    s.frustumCulled = false;
    return s;
  }, []);

  useEffect(
    () => () => {
      mesh.geometry.dispose();
      mesh.material.dispose();
    },
    [mesh]
  );

  useFrame((state) => {
    mesh.position.copy(state.camera.position);
    mesh.material.uniforms.uTime.value = world.clock;
  });

  return <primitive object={mesh} />;
}
