"use client";
import { useState } from "react";
import { Canvas } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import * as THREE from "three";
import { detectTier, TIERS } from "@/lib/cinematic/quality";
import { failFilm } from "@/lib/cinematic/fail";
import { world } from "@/lib/world";
import LandmarkPins from "./LandmarkPins";
import World from "./World";

/**
 * The canvas of the film. The rendering tier is picked from what the device can do; if frames
 * still drop, the resolution steps down (below 1× only on weak graphics), then the bloom goes.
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
  // weak graphics may go below one pixel per pixel: a softer picture moves better than a sharp one stutters
  const [minDpr] = useState(() => (tier === "low" ? 0.7 : window.innerWidth > 1200 ? 1 : 0.8));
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
        if (!gl.capabilities.isWebGL2) return failFilm("WebGL 2 unavailable");
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.setClearColor(new THREE.Color(0.04, 0.035, 0.03), 1);
        gl.domElement.addEventListener(
          "webglcontextlost",
          (e) => {
            e.preventDefault();
            failFilm("the WebGL context was lost");
          },
          { once: true }
        );
      }}
    >
      {!pinned && (
        <PerformanceMonitor
          flipflops={3}
          onDecline={() => setDpr((d) => Math.max(minDpr, Math.round((d - 0.25) * 100) / 100))}
          onFallback={() => setDpr((d) => Math.min(d, 1))}
        />
      )}
      <World tier={tier} arabic={arabic} />
      <LandmarkPins />
    </Canvas>
  );
}
