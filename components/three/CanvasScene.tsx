"use client";
import { useState } from "react";
import { Canvas } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import ParticleWorld from "./ParticleWorld";

interface Props {
  count: number;
  still: boolean;
  onLost: () => void;
}

/** The fixed WebGL layer behind the whole page. Loaded lazily, never on the server. */
export default function CanvasScene({ count, still, onLost }: Props) {
  const [dpr, setDpr] = useState(() => Math.min(window.devicePixelRatio || 1, 1.5));
  const best = Math.min(window.devicePixelRatio || 1, 1.75);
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
      {/* lower the resolution on devices that cannot hold the frame rate */}
      <PerformanceMonitor flipflops={3} onIncline={() => setDpr(best)} onDecline={() => setDpr(1)} onFallback={() => setDpr(1)} />
      <ParticleWorld count={count} still={still} />
    </Canvas>
  );
}
