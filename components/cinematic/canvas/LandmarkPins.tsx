"use client";
import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { cameraTrack } from "@/lib/cinematic/camera";
import { world } from "@/lib/world";
import { LANDMARK_ANCHORS } from "./city/Landmarks";

const v = new THREE.Vector3();

function place(el: HTMLElement, x: number, y: number, visible: boolean) {
  el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
  el.dataset.off = visible ? "false" : "true";
}

/**
 * Pins the city beat's three labels (A, B, C — real links) to their buildings, by projecting each
 * building's top through the film camera every frame while the city is on screen.
 */
export default function LandmarkPins() {
  const pins = useRef<{ el: HTMLElement; at: [number, number, number] }[]>([]);
  const { ROOM_REVEAL: until, STUDIO_CROSS: back } = cameraTrack().labels;

  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>("[data-pin]"));
    pins.current = els
      .map((el) => ({ el, at: LANDMARK_ANCHORS[el.dataset.pin as keyof typeof LANDMARK_ANCHORS] }))
      .filter((p) => Boolean(p.at));
    document.documentElement.classList.add("pins-live");
    return () => document.documentElement.classList.remove("pins-live");
  }, []);

  useFrame(({ camera, size }) => {
    if (world.time > until && world.time < back) return;
    for (const p of pins.current) {
      v.set(...p.at).project(camera);
      const visible = v.z < 1 && Math.abs(v.x) < 0.96 && v.y < 0.9 && v.y > -0.8;
      const x = ((v.x + 1) / 2) * size.width;
      const y = ((1 - v.y) / 2) * size.height;
      place(p.el, x, y, visible);
    }
  });
  return null;
}
