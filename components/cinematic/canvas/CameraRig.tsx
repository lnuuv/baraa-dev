"use client";
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { cameraTrack } from "@/lib/cinematic/camera";
import { pastDoor, viaDoor } from "@/lib/cinematic/doorway";
import { world } from "@/lib/world";

/** Screens narrower than this get a wider lens, so the subject still fits across. */
const REF_ASPECT = 16 / 9;

/**
 * The film camera. Its position, aim and lens are a pure function of the timeline time (so
 * scrolling back replays the shot exactly); on top of that, a slow handheld breath and, with a
 * mouse, a small look toward the pointer — both scaled by the lens, so a telephoto shot never shakes.
 */
export default function CameraRig({ arabic }: { arabic: boolean }) {
  const look = useRef({ x: 0, y: 0 });
  const track = cameraTrack();

  useFrame((state, delta) => {
    const cam = state.camera as THREE.PerspectiveCamera;
    const dt = Math.min(delta, 0.1);
    const s = track.sample(world.time);
    const t = world.clock;
    // perfectly still while the wall is read; otherwise scaled by the lens
    const lens = (s.fov / 40) * (1 - world.reading);

    const p = world.pointer;
    const wantX = p.active && !p.touch ? p.x : 0;
    const wantY = p.active && !p.touch ? p.y : 0;
    const k = 1 - Math.exp(-dt * 2.2);
    look.current.x += (wantX - look.current.x) * k;
    look.current.y += (wantY - look.current.y) * k;

    const breathYaw = (Math.sin(t * 0.37) * 0.6 + Math.sin(t * 0.91 + 2) * 0.25) * 0.0022 * lens;
    const breathPitch = (Math.sin(t * 0.29 + 1) * 0.5 + Math.sin(t * 0.73) * 0.2) * 0.0018 * lens;
    const yaw = s.yaw + breathYaw - look.current.x * 0.022 * lens;
    const pitch = s.pitch + breathPitch + look.current.y * 0.014 * lens;

    // through the exit door the track runs straight on; the studio behind it stands elsewhere, turned round
    const across = world.time >= track.labels.DOORWAY && pastDoor(s.pos.z);
    if (across) cam.position.set(...(viaDoor([s.pos.x, s.pos.y, s.pos.z]) as [number, number, number]));
    else cam.position.copy(s.pos);
    cam.rotation.set(pitch, across ? yaw + Math.PI : yaw, 0, "YXZ");

    const { width, height } = state.size;
    const aspect = width / Math.max(1, height);
    let fov = s.fov;
    if (aspect < REF_ASPECT) {
      // keep most of the horizontal framing on narrow screens (fully would distort a wide shot)
      const half = Math.atan(Math.tan(THREE.MathUtils.degToRad(fov) / 2) * Math.pow(REF_ASPECT / aspect, 0.65 * s.wide));
      fov = Math.min(80, THREE.MathUtils.radToDeg(half * 2));
    }
    cam.fov = fov;
    cam.aspect = aspect;

    // lens shift makes room for text: sideways on landscape screens, upward on portrait ones
    const landscape = aspect >= 1;
    const sx = landscape ? s.shiftX * (arabic ? -1 : 1) : 0;
    const sy = landscape && s.shiftY > 0 ? s.shiftY * 0.25 : s.shiftY;
    if (Math.abs(sx) > 1e-4 || Math.abs(sy) > 1e-4) cam.setViewOffset(width, height, -sx * width, sy * height, width, height);
    else if (cam.view) cam.clearViewOffset();
    cam.updateProjectionMatrix();
  }, -2);

  return null;
}
