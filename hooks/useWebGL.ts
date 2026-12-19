"use client";
import { useSyncExternalStore } from "react";

let supported: boolean | null = null;

export function canUseWebGL() {
  if (supported === null) {
    try {
      const canvas = document.createElement("canvas");
      const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
      supported = Boolean(gl);
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
      supported = false;
    }
  }
  return supported;
}

const noop = () => () => {};

/** Whether this browser can draw WebGL. Always false on the server and during hydration. */
export const useWebGL = () => useSyncExternalStore(noop, canUseWebGL, () => false);
