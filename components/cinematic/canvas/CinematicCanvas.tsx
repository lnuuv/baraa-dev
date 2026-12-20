"use client";
import { useState } from "react";
import { Canvas } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import * as THREE from "three";
import { detectTier, TIERS } from "@/lib/cinematic/quality";
import { FAIL_EVENT, world } from "@/lib/world";
import LandmarkPins from "./LandmarkPins";
import World from "./World";

/** Drops back to the designed still version of the page (the same markup, without the stage). */
function fail(reason: string) {
  console.warn(`cinematic: ${reason}; showing the still version`);
  document.documentElement.classList.remove("cine");
  window.dispatchEvent(new Event(FAIL_EVENT));
}

/**
 * The canvas of the film. The rendering tier is picked from what the device can do; if frames
 * still drop, the resolution steps down (never below 1× on a large screen), then the bloom goes.
 */
export default function CinematicCanvas({ arabic, active }: { arabic: boolean; active: boolean }) {
  const [tier] = useState(() => {
    const t = detectTier();
    world.tier = t;
    return t;
  });
  const settings = TIERS[tier];
  const [maxDpr] = useState(() => Math.min(window.devicePixelRatio || 1, settings.dpr));
  const [dpr, setDpr] = useState(maxDpr);
  const pinned = typeof window !== "undefined" && new URLSearchParams(window.location.search).has("quality");

  return (
    <Canvas
      dpr={dpr}
      frameloop={active ? "always" : "never"}
      shadows={settings.shadows ? "soft" : false}
      camera={{ fov: 36, near: 0.12, far: 9000, position: [0, 1.62, -3.9] }}
      gl={{ antialias: !settings.bloom, powerPreference: "high-performance", alpha: false, stencil: false }}
      style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      onCreated={({ gl }) => {
        if (!gl.capabilities.isWebGL2) return fail("WebGL 2 unavailable");
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.setClearColor(new THREE.Color(0.04, 0.035, 0.03), 1);
        gl.domElement.addEventListener(
          "webglcontextlost",
          (e) => {
            e.preventDefault();
            fail("the WebGL context was lost");
          },
          { once: true }
        );
      }}
    >
      {!pinned && (
        <PerformanceMonitor
          flipflops={3}
          onDecline={() => setDpr((d) => Math.max(window.innerWidth > 1200 ? 1 : 0.8, Math.round((d - 0.25) * 100) / 100))}
          onFallback={() => setDpr(1)}
        />
      )}
      <World tier={tier} arabic={arabic} />
      <LandmarkPins />
    </Canvas>
  );
}
