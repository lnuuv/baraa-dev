"use client";
import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { cameraTrack, lensFor } from "@/lib/cinematic/camera";
import { WALL } from "@/lib/cinematic/layout";
import { SHOTS } from "@/lib/cinematic/shots";
import { CLOSE, FACE, STONES, stoneHang, stoneLabel } from "@/lib/cinematic/stones";
import { faceMatrix } from "@/lib/cinematic/wall";
import { world } from "@/lib/world";
import { dress } from "./WallLayer";
import { wallFrame, type Pose, type WallMotion } from "./scenes/wallMotion";

const smooth = THREE.MathUtils.smoothstep;
const vp = new THREE.Matrix4();
const pose: Pose = { at: new THREE.Vector3(), turn: new THREE.Quaternion() };
const face = { at: new THREE.Vector3(), right: new THREE.Vector3(), up: new THREE.Vector3() };

/**
 * Lays the services (ordinary HTML, `[data-stone]`) onto the fronts of the seven flying stones. A layer is
 * as large as its stone looks when the lens is on it, so the text is drawn at its own size where it is
 * read. The writing lights up while the stones still fly, faint on all of them and bright on the one that
 * is being visited, and goes out when they fall.
 */
export default function StoneLayer({ motion }: { motion: WallMotion | null }) {
  const els = useRef<(HTMLElement | null)[]>([]);
  const measured = useRef("");
  const L = cameraTrack().labels;
  useEffect(() => {
    els.current = STONES.map((s) => document.querySelector<HTMLElement>(`[data-stone="${s.id}"]`));
    measured.current = "";
    return () => {
      els.current.forEach((el) => el?.removeAttribute("style"));
      els.current = [];
    };
  }, []);

  useFrame(({ camera, size }) => {
    const lit = smooth(world.wall, 0.8, 1) * (1 - smooth(world.rubble, 0, 0.1));
    const key = `${size.width}x${size.height}`;
    const fresh = measured.current !== key;
    const frame = wallFrame(world);
    if (lit > 0) camera.updateMatrixWorld();
    STONES.forEach((stone, i) => {
      const el = els.current[i];
      if (!el) return;
      const lens = lensFor(CLOSE.fov, CLOSE.wide, size.width / Math.max(1, size.height));
      const perMetre = size.height / (2 * Math.tan(THREE.MathUtils.degToRad(lens) / 2) * stone.away);
      const layer = { w: FACE.w * perMetre, h: FACE.h * perMetre, perMetre };
      if (fresh) {
        el.style.width = `${layer.w.toFixed(1)}px`;
        el.style.height = `${layer.h.toFixed(1)}px`;
        el.style.fontSize = `${(layer.w / 40).toFixed(2)}px`;
      }
      if (lit <= 0) return dress(el, "none", 0, false);
      const label = stoneLabel(stone.id);
      const shot = SHOTS.find((s) => s.label === label);
      const start = L[label];
      const end = start + (shot?.hold ?? 0);
      const here = smooth(world.time, start - 0.9, start - 0.15) * (1 - smooth(world.time, end + 0.15, end + 0.9));
      if (motion) motion.stonePose(i, frame, pose);
      else {
        const { at, turn } = stoneHang(stone);
        pose.at.copy(at);
        pose.turn.copy(turn);
      }
      face.right.set(0, 0, 1).applyQuaternion(pose.turn);
      face.up.set(0, 1, 0).applyQuaternion(pose.turn);
      face.at.set(-(motion?.thickness[i] ?? 0) / 2 - 0.002, 0, 0).applyQuaternion(pose.turn).add(pose.at);
      face.at.x += WALL.x;
      const m = faceMatrix(camera as THREE.PerspectiveCamera, vp, face, layer, size.width, size.height);
      if (m) dress(el, m, lit * (0.3 + 0.7 * here), here > 0.6);
      else dress(el, "none", 0, false);
    });
    measured.current = key;
  });
  return null;
}
