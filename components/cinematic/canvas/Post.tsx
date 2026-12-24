"use client";
import { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { Pass } from "three/examples/jsm/postprocessing/Pass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { drawFilm } from "./draw";

/** The film's own frame (draw.ts) as the first pass. */
class FilmPass extends Pass {
  constructor(
    private scene: THREE.Scene,
    private camera: THREE.Camera
  ) {
    super();
    this.needsSwap = false;
  }
  render(gl: THREE.WebGLRenderer, _write: THREE.WebGLRenderTarget, read: THREE.WebGLRenderTarget) {
    gl.setRenderTarget(read);
    drawFilm(gl, this.scene, this.camera);
  }
}

/** Without bloom the frame goes straight to the screen. */
export function Draw() {
  useFrame(({ gl, scene, camera }) => drawFilm(gl, scene, camera), 1);
  return null;
}

/**
 * High tier only: a restrained bloom on what is genuinely brighter than white (lamps, the name's
 * halo, signs) — the way a lens actually blooms. No lens flares, grain or chromatic aberration.
 */
export default function Post() {
  const { gl, scene, camera, size } = useThree();
  const dpr = useThree((s) => s.viewport.dpr);

  const composer = useMemo(() => {
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    const c = new EffectComposer(gl, target);
    c.addPass(new FilmPass(scene, camera));
    c.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.32, 0.55, 1.35));
    c.addPass(new OutputPass());
    return c;
  }, [gl, scene, camera]);

  useEffect(() => {
    composer.setPixelRatio(gl.getPixelRatio());
    composer.setSize(size.width, size.height);
  }, [composer, gl, size, dpr]);

  useEffect(
    () => () => {
      composer.renderTarget1.dispose();
      composer.renderTarget2.dispose();
      composer.passes.forEach((p) => p.dispose());
    },
    [composer]
  );

  useFrame((_, delta) => composer.render(delta), 1);
  return null;
}
