"use client";
import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { cameraTrack } from "@/lib/cinematic/camera";
import { wallMatrix } from "@/lib/cinematic/wall";
import { world } from "@/lib/world";

const vp = new THREE.Matrix4();

/** One write per change: the layer's transform, visibility and whether it can be clicked. */
export function dress(el: HTMLElement, transform: string, opacity: number, live: boolean) {
  if (el.dataset.t !== transform) {
    el.dataset.t = transform;
    el.style.transform = transform;
  }
  const o = opacity.toFixed(2);
  if (el.style.opacity !== o) el.style.opacity = o;
  const p = live ? "auto" : "none";
  if (el.style.pointerEvents !== p) el.style.pointerEvents = p;
}

/**
 * Keeps the writing (ordinary HTML) on the far wall of the 3D room. While the camera rests at the wall
 * the layer has no transform at all, so the text is as sharp as any page and the form behaves
 * normally; as soon as the camera moves, the layer is projected onto the wall and moves with it.
 */
export default function WallLayer() {
  const layer = useRef<HTMLElement | null>(null);
  const L = cameraTrack().labels;
  useEffect(() => {
    layer.current = document.querySelector<HTMLElement>("[data-wall]");
    return () => {
      layer.current?.removeAttribute("style");
      layer.current = null;
    };
  }, []);

  useFrame(({ camera, size }) => {
    const el = layer.current;
    if (!el) return;
    const t = world.time;
    if (t < L.ROOM_ENTER - 0.2 || t > L.DOOR_FACE) return dress(el, "none", 0, false);
    if (world.reading > 0.999) return dress(el, "none", 1, true);
    camera.updateMatrixWorld();
    const m = wallMatrix(camera as THREE.PerspectiveCamera, vp, size.width, size.height);
    // the writing dims with the wall as the light moves on to the door
    if (m) dress(el, m, (1 - 0.55 * world.exitLight) * Math.min(1, world.hall * 1.2), false);
    else dress(el, "none", 0, false);
  }, -1);
  return null;
}
