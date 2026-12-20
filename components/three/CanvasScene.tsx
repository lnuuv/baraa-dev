"use client";
import { useState } from "react";
import { Canvas } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import ParticleWorld from "./ParticleWorld";

interface Props {
  count: number;
  still: boolean;
  /** Ask for the glow pass; it is dropped again if the GPU cannot hold the frame rate. */
  halo: boolean;
  onLost: () => void;
}

/** The fixed WebGL layer behind the whole page. Loaded lazily, never on the server. */
export default function CanvasScene({ count, still, halo, onLost }: Props) {
  const [dpr, setDpr] = useState(() => Math.min(window.devicePixelRatio || 1, 1.5));
  const [slow, setSlow] = useState(false);
  const best = Math.min(window.devicePixelRatio || 1, 1.75);
  // `?quality=high` pins the full-quality render (handy for comparing devices); the monitor is then ignored
  const [pinned] = useState(() => new URLSearchParams(window.location.search).get("quality") === "high");
  return (
    <Canvas
      aria-hidden="true"
      dpr={dpr}
      frameloop={still ? "demand" : "always"}
      camera={{ fov: 35, near: 0.1, far: 100, position: [0, 0.9, 14] }}
      gl={{ antialias: false, alpha: true, powerPreference: "high-performance", stencil: false, depth: false }}
      style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      onCreated={({ gl }) => {
        gl.setClearColor(0x000000, 0);
        gl.domElement.addEventListener("webglcontextlost", onLost, { once: true });
      }}
    >
      {/* on devices that cannot hold the frame rate: lower the resolution first, then drop the glow pass */}
      {!pinned && (
        <PerformanceMonitor
          flipflops={3}
          onIncline={() => setDpr(best)}
          onDecline={() => {
            setDpr(1);
            setSlow(true);
          }}
          onFallback={() => {
            setDpr(1);
            setSlow(true);
          }}
        />
      )}
      <ParticleWorld count={count} still={still} halo={halo && !slow} />
    </Canvas>
  );
}
