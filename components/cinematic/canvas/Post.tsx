"use client";
import { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { Pass } from "three/examples/jsm/postprocessing/Pass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OPENINGS } from "@/lib/cinematic/layout";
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

/**
 * The bloom of the film. Through a corridor window the lens looks straight at lit shop fronts, whose
 * signs have to stay readable, so there it backs off to a third.
 */
class FilmBloom extends UnrealBloomPass {
  private look = new THREE.Vector3();
  constructor(private camera: THREE.Camera) {
    super(new THREE.Vector2(256, 256), 0.32, 0.55, 1.35);
  }
  render(...args: Parameters<UnrealBloomPass["render"]>) {
    const { x } = this.camera.position;
    const street = x > OPENINGS[0].x - 2 && x < OPENINGS[OPENINGS.length - 1].x + 2;
    const out = street ? THREE.MathUtils.smoothstep(Math.abs(this.camera.getWorldDirection(this.look).z), 0.3, 0.95) : 0;
    this.strength = THREE.MathUtils.lerp(0.32, 0.1, out);
    super.render(...args);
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
    c.addPass(new FilmBloom(camera));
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
