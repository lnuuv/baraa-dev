/* eslint-disable react-hooks/immutability -- the render loop writes three.js state on purpose */
"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { END, FIGURE, ZONE } from "@/lib/cinematic/layout";
import { TIERS, type Tier } from "@/lib/cinematic/quality";
import { world } from "@/lib/world";
import { SLOT, LIGHTS } from "../lights";
import { archPhysical, archUniforms, setLight } from "../materials/arch";

/** Reads public/models/figure.bin (see scripts/bake-figure.mjs). */
async function loadFigure(signal: AbortSignal) {
  const res = await fetch("/models/figure.bin", { signal });
  if (!res.ok) throw new Error(`figure: ${res.status}`);
  const buf = await res.arrayBuffer();
  const v = new DataView(buf);
  const magic = String.fromCharCode(v.getUint8(0), v.getUint8(1), v.getUint8(2), v.getUint8(3));
  if (magic !== "FIG1") throw new Error("figure: bad file");
  const n = v.getUint32(4, true);
  const ni = v.getUint32(8, true);
  const wide = v.getUint32(12, true) === 1;
  const b = Array.from({ length: 6 }, (_, i) => v.getFloat32(16 + i * 4, true));
  let o = 40;
  const align = (x: number) => (x + 3) & ~3;
  const q = new Uint16Array(buf, o, n * 3);
  o = align(o + n * 6);
  const nrm = new Int8Array(buf, o, n * 4);
  o += n * 4;
  const col = new Uint8Array(buf, o, n * 4);
  o += n * 4;
  const idx = wide ? new Uint32Array(buf, o, ni) : new Uint16Array(buf, o, ni);

  const pos = new Float32Array(n * 3);
  const normal = new Float32Array(n * 3);
  const color = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    for (let a = 0; a < 3; a++) {
      pos[i * 3 + a] = b[a] + (q[i * 3 + a] / 65535) * (b[a + 3] - b[a]);
      normal[i * 3 + a] = nrm[i * 4 + a] / 127;
      const c = col[i * 4 + a] / 255;
      color[i * 3 + a] = c * c;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(normal, 3));
  g.setAttribute("color", new THREE.BufferAttribute(color, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  return g;
}

/** A soft contact shadow under the feet (always on: it grounds the figure on every tier). */
function contactTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d") as CanvasRenderingContext2D;
  const g = x.createRadialGradient(64, 64, 4, 64, 64, 64);
  g.addColorStop(0, "rgba(0,0,0,0.85)");
  g.addColorStop(0.45, "rgba(0,0,0,0.4)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  return t;
}

// the pointer is cast onto the doors behind the figure, so the circle lands right under it
const AIM_X = END.x - 0.12;
const plane = new THREE.Plane(new THREE.Vector3(1, 0, 0), -AIM_X);
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const hit = new THREE.Vector3();
const aim = new THREE.Vector3(FIGURE.x, 1.3, 0);
/** Candela of the key light over the figure, and of the pointer torch (it draws a clear circle). */
const KEY = 40;
const TORCH = 340;

/**
 * The developer at the end of the corridor: a faceless figure in a hoodie, hands in the pocket,
 * standing in front of his name. A soft torch follows the pointer (or a tap on touch screens,
 * or drifts on its own when nobody moves) and reveals the weave of the fabric where it falls.
 */
export default function Developer({ tier }: { tier: Tier }) {
  const [geometry, setGeometry] = useState<THREE.BufferGeometry | null>(null);
  const { camera } = useThree();
  const group = useRef<THREE.Group>(null);
  const body = useRef<THREE.Mesh>(null);
  const shadows = TIERS[tier].shadows;

  useEffect(() => {
    const ctrl = new AbortController();
    loadFigure(ctrl.signal)
      .then(setGeometry)
      .catch((e: unknown) => {
        if ((e as Error).name !== "AbortError") console.warn(e);
      });
    return () => ctrl.abort();
  }, []);
  useEffect(() => () => geometry?.dispose(), [geometry]);

  const material = useMemo(
    () =>
      archPhysical(
        {
          vertexColors: true,
          color: "#ffffff",
          roughness: 0.86,
          metalness: 0,
          sheen: 0.7,
          sheenRoughness: 0.55,
          sheenColor: new THREE.Color("#9a9083"),
          envMapIntensity: 0.6,
        },
        { zone: ZONE.figure, fabric: true, macro: 0.05, macroRough: 0.05, aoRadius: 0.25, aoStrength: 0.75 }
      ),
    []
  );
  const contact = useMemo(() => {
    const tex = contactTexture();
    // black, with the gradient as alpha: darkens the floor under the feet
    return new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, color: "#000000", opacity: 0.8 });
  }, []);
  useEffect(
    () => () => {
      material.dispose();
      contact.map?.dispose();
      contact.dispose();
    },
    [material, contact]
  );

  // a real key light with a shadow, from above and in front
  const key = useMemo(() => {
    const l = new THREE.SpotLight("#ffe2c4", KEY, 10, 0.42, 0.7, 2);
    l.position.set(FIGURE.x - 3.2, 4.25, 1.3);
    l.target.position.set(FIGURE.x, 0.9, 0);
    l.castShadow = shadows;
    l.shadow.mapSize.set(1024, 1024);
    l.shadow.bias = -0.0004;
    l.shadow.normalBias = 0.025;
    l.shadow.camera.near = 1;
    l.shadow.camera.far = 8;
    return l;
  }, [shadows]);
  useEffect(() => () => key.shadow.map?.dispose(), [key]);

  const torch = useRef({ x: FIGURE.x, y: 1.3, z: 0, lastTouch: -10 });

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const dt = Math.min(delta, 0.1);
    // breathing and a slow weight shift
    if (body.current) {
      body.current.scale.set(1, 1 + Math.sin(t * 1.55) * 0.0035, 1 + Math.sin(t * 1.55) * 0.006);
      body.current.rotation.z = Math.sin(t * 0.21) * 0.006;
    }
    key.intensity = KEY * (0.35 + 0.65 * world.name) * (1 - 0.35 * world.focus);

    // where the torch wants to be
    const p = world.pointer;
    let tx: number;
    let ty: number;
    if (p.active && performance.now() - p.last < (p.touch ? 4500 : 2500)) {
      ndc.set(p.x, p.y);
      ray.setFromCamera(ndc, camera);
      if (ray.ray.intersectPlane(plane, hit)) {
        tx = THREE.MathUtils.clamp(hit.z, -2.6, 2.6);
        ty = THREE.MathUtils.clamp(hit.y, 0.2, 3.6);
      } else {
        tx = 0;
        ty = 1.3;
      }
    } else {
      // nobody is steering: the light wanders over the figure on its own
      tx = Math.sin(t * 0.37) * 0.6 + Math.sin(t * 0.83) * 0.16;
      ty = 1.4 + Math.sin(t * 0.53 + 1) * 0.6;
    }
    const k = 1 - Math.exp(-dt * (p.active ? 7 : 1.6));
    torch.current.z += (tx - torch.current.z) * k;
    torch.current.y += (ty - torch.current.y) * k;
    aim.set(AIM_X, torch.current.y, torch.current.z);

    const src: [number, number, number] = [FIGURE.x - 5.8, aim.y + 1.9, aim.z * 0.35 - 0.9];
    setLight(
      SLOT.torch,
      { ...LIGHTS[SLOT.torch], pos: src, dir: [aim.x - src[0], aim.y - src[1], aim.z - src[2]], intensity: TORCH },
      world.spot
    );
    // the fabric detail is revealed where the beam crosses the figure
    const f = (FIGURE.x - src[0]) / (aim.x - src[0]);
    archUniforms.uTorch.value.set(FIGURE.x, src[1] + (aim.y - src[1]) * f, src[2] + (aim.z - src[2]) * f, world.spot);
  });

  return (
    <group ref={group}>
      <primitive object={key} />
      <primitive object={key.target} />
      {geometry && (
        <mesh
          ref={body}
          geometry={geometry}
          material={material}
          position={[FIGURE.x, 0, FIGURE.z]}
          rotation={[0, -Math.PI / 2, 0]}
          castShadow={shadows}
        />
      )}
      <mesh position={[FIGURE.x, 0.003, FIGURE.z]} rotation={[-Math.PI / 2, 0, 0]} material={contact} renderOrder={1}>
        <planeGeometry args={[0.95, 0.75]} />
      </mesh>
    </group>
  );
}
