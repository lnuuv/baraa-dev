/* eslint-disable react-hooks/immutability -- the render loop mutates three.js uniforms, the camera and the hero signs on purpose */
"use client";
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { buildFormations, LAMP_CENTER_Y } from "@/lib/three/formations";
import { READY_EVENT, world } from "@/lib/world";
import { fragmentShader, vertexShader } from "./shaders";

const { damp, clamp, smoothstep } = THREE.MathUtils;

interface Props {
  count: number;
  /** Reduced motion: no drift, no turbulence, formations change in one step. */
  still: boolean;
  /** Draw the glow pass (a halo and a flare around the brightest lights). Off on phones and slow GPUs. */
  halo: boolean;
}

/** Thousands of window lights that rebuild themselves for every scene of the page. */
export default function ParticleWorld({ count, still, halo }: Props) {
  const { camera, size, gl, invalidate } = useThree();
  const data = useMemo(() => buildFormations(count), [count]);

  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    data.positions.forEach((arr, i) => g.setAttribute(`aP${i}`, new THREE.BufferAttribute(arr, 4)));
    // three.js derives the draw count from `position`; the shader never reads it
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(data.count * 3), 3));
    g.setAttribute("aMeta", new THREE.BufferAttribute(data.meta, 4));
    g.setAttribute("aLamp", new THREE.BufferAttribute(data.lamp, 1));
    g.setAttribute("aWin", new THREE.BufferAttribute(data.win, 1));
    return g;
  }, [data]);

  // one set of uniforms feeds both passes, so the render loop only writes them once per frame
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uScene: { value: 0 },
      uIgnite: { value: 0 },
      uDim: { value: 1 },
      uFocus: { value: 0 },
      uFloor: { value: 0 },
      uOpen: { value: 0 },
      uGlow: { value: 0 },
      uHover: { value: 0 },
      uMirror: { value: 1 },
      uFit: { value: 1 },
      uSpread: { value: 1 },
      uSize: { value: 5 },
      uPixelRatio: { value: 1 },
      uCalm: { value: still ? 1 : 0 },
      uVelocity: { value: 0 },
      uMute: { value: 0 },
      uPointer: { value: new THREE.Vector3(99, 99, 0) },
      uPointerStrength: { value: 0 },
      uLampY: { value: LAMP_CENTER_Y },
    }),
    [still]
  );

  const [material, haloMaterial] = useMemo(() => {
    const make = (defines: Record<string, number>) =>
      new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        defines,
        transparent: true,
        depthWrite: false,
        depthTest: false,
        blending: THREE.AdditiveBlending,
        uniforms,
      });
    return [make({}), make({ HALO: 1 })] as const;
  }, [uniforms]);

  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(
    () => () => {
      material.dispose();
      haloMaterial.dispose();
    },
    [material, haloMaterial]
  );

  // the hillside signs are plain HTML links in the hero; the world only positions them
  const signs = useRef<{ el: HTMLElement; position: THREE.Vector3; half: number }[]>([]);
  useEffect(() => {
    signs.current = data.anchors.flatMap((a) => {
      const el = document.querySelector<HTMLElement>(`[data-landmark="${a.id}"]`);
      return el ? [{ el, position: new THREE.Vector3(...a.position), half: el.offsetWidth / 2 }] : [];
    });
    material.uniforms.uMirror.value = document.documentElement.dir === "rtl" ? -1 : 1;
    world.invalidate = invalidate;
    return () => {
      world.invalidate = () => {};
    };
  }, [data, material, invalidate]);
  // sign widths are measured once per viewport size, never inside the render loop
  useEffect(() => {
    for (const s of signs.current) s.half = s.el.offsetWidth / 2;
  }, [size.width]);

  const s = useRef({ scene: 0, dim: 1, focus: 0, floor: 0, open: 0, glow: 0, hover: 0, dolly: 0, cx: 0, cy: 0, vel: 0, mute: 0, fov: 35, frames: 0 });
  const tmp = useMemo(() => ({ v: new THREE.Vector3(), p: new THREE.Vector3(), look: new THREE.Vector3() }), []);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 1 / 20);
    const u = material.uniforms;
    const st = s.current;
    const ease = (from: number, to: number, lambda: number) => (still ? to : damp(from, to, lambda, dt));

    st.scene = still ? Math.round(world.scene) : damp(st.scene, world.scene, 2.4, dt);
    st.dim = ease(st.dim, world.dim, 2);
    st.focus = ease(st.focus, world.focus, 3);
    st.floor = ease(st.floor, world.floor, 3.5);
    st.open = ease(st.open, world.open, 3);
    st.glow = ease(st.glow, world.glow, 2.2);
    st.hover = world.hover;
    st.dolly = ease(st.dolly, world.dolly, 3);
    st.mute = ease(st.mute, world.mute, 3);
    // scroll speed: quick to arrive, slow to settle, like a shutter closing again
    st.vel = still ? 0 : damp(st.vel, clamp(world.velocity, -1, 1), Math.abs(world.velocity) > Math.abs(st.vel) ? 9 : 3.2, dt);

    const aspect = size.width / size.height;
    const fit = clamp(aspect / 1.55, 0.48, 1);
    u.uTime.value += still ? 0 : dt;
    u.uScene.value = st.scene;
    u.uIgnite.value = world.ignite;
    // one-column screens put every formation behind text: past the opening, the world steps back
    const narrow = size.width < 900 ? smoothstep(st.scene, 0.3, 1) : 0;
    u.uDim.value = st.dim * (1 - 0.55 * narrow);
    u.uFocus.value = st.focus;
    u.uFloor.value = st.floor;
    u.uOpen.value = st.open;
    u.uGlow.value = st.glow;
    u.uHover.value = st.hover;
    u.uVelocity.value = st.vel;
    u.uMute.value = st.mute;
    u.uFit.value = fit;
    // two-column layouts (the CSS breakpoint is 900px): side formations sit in the middle of the
    // empty half, a quarter of the visible width from the centre; one column keeps them centred
    u.uSpread.value = size.width >= 900 ? 2.2 * clamp(aspect, 0.9, 2.6) : 0;
    u.uPixelRatio.value = gl.getPixelRatio();
    u.uSize.value = 5.2 * clamp(size.height / 900, 0.7, 1.5);

    // camera: a slow push into the hillside during the manifesto, a little sway with the pointer
    const dolly = st.dolly * (1 - smoothstep(st.scene, 0, 1));
    const px = still ? 0 : world.pointer.x;
    const py = still ? 0 : world.pointer.y;
    st.cx = ease(st.cx, px * 0.55, 2);
    st.cy = ease(st.cy, py * 0.3, 2);
    const portrait = aspect < 0.9;
    camera.position.set(st.cx, 0.9 + st.cy + dolly * 0.5, (portrait ? 15.5 : 14) - dolly * 5.5);
    tmp.look.set(0, -0.35 - dolly * 0.5, -2);
    camera.lookAt(tmp.look);
    // a quick scroll opens the lens a little, the way a camera "kicks" on a fast move
    const fov = 35 + Math.abs(st.vel) * 6;
    if (Math.abs(fov - st.fov) > 0.01) {
      st.fov = fov;
      (camera as THREE.PerspectiveCamera).fov = fov;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();

    // the pointer as a torch, projected onto the z = 0 plane
    if (world.pointer.active && !still) {
      tmp.v.set(world.pointer.x, world.pointer.y, 0.5).unproject(camera).sub(camera.position).normalize();
      const t = -camera.position.z / tmp.v.z;
      tmp.p.copy(camera.position).addScaledVector(tmp.v, t);
      u.uPointer.value.copy(tmp.p);
    }
    u.uPointerStrength.value = damp(u.uPointerStrength.value, world.pointer.active && !still ? 1 : 0, 3, dt);

    // pin the hillside signs to their landmarks, and fade them as the scene moves on
    const signAlpha = clamp(1 - st.scene * 3 - st.dolly * 1.6, 0, 1) * world.ignite;
    const scrollY = window.scrollY;
    for (const { el, position, half } of signs.current) {
      tmp.v.copy(position).project(camera);
      const raw = ((tmp.v.x + 1) / 2) * size.width;
      // keep the whole sign on screen; its stem still points at the landmark
      const x = clamp(raw, half + 12, Math.max(half + 12, size.width - half - 12));
      const y = ((1 - tmp.v.y) / 2) * size.height + scrollY;
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -100%)`;
      el.style.setProperty("--stem", `${clamp(raw - x, 10 - half, half - 10).toFixed(1)}px`);
      el.style.opacity = signAlpha.toFixed(3);
      el.style.visibility = signAlpha < 0.02 ? "hidden" : "visible";
    }

    if (st.frames++ === 0) {
      world.ready = true;
      window.dispatchEvent(new Event(READY_EVENT));
      if (still) requestAnimationFrame(() => invalidate());
    }
  });

  return (
    <>
      {halo && <points geometry={geometry} material={haloMaterial} frustumCulled={false} renderOrder={0} />}
      <points geometry={geometry} material={material} frustumCulled={false} renderOrder={1} />
    </>
  );
}
