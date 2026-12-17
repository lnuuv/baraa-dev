/* eslint-disable react-hooks/immutability -- the render loop mutates the camera and DOM signs on purpose */
"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { landmarks, makeHouses, windowsFor } from "@/lib/city";

const STONE = ["#b9a99a", "#c6b29c", "#a89aa4"];
const GAP_Z = 2.3;
const RISE = 1.05;
const base = (b) => [b.x, b.row * RISE, -b.row * GAP_Z];

function archGeometry(w, h) {
  const s = new THREE.Shape();
  const r = w / 2;
  s.moveTo(-r, -h / 2);
  s.lineTo(-r, h / 2 - r);
  s.absarc(0, h / 2 - r, r, Math.PI, 0, true);
  s.lineTo(r, -h / 2);
  s.closePath();
  return new THREE.ShapeGeometry(s, 10);
}

/** All ordinary houses are a handful of instanced meshes, so draw calls stay low. */
function Houses({ houses, hovered, setHovered }) {
  const bodies = useRef();
  const caps = useRef();
  const windows = useRef();
  const tanks = useRef();
  const invalidate = useThree((s) => s.invalidate);
  const arch = useMemo(() => archGeometry(0.24, 0.38), []);
  const wins = useMemo(() => houses.flatMap((h, i) => windowsFor(h).map((w) => ({ ...w, house: i }))), [houses]);
  const tanked = useMemo(() => houses.filter((h) => h.tank), [houses]);

  useLayoutEffect(() => {
    const o = new THREE.Object3D();
    const c = new THREE.Color();
    const put = (mesh, i, p, s) => {
      o.position.set(...p);
      o.scale.set(...s);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
    };
    houses.forEach((h, i) => {
      const [x, y, z] = base(h);
      // bodies reach down below their terrace so nothing floats
      put(bodies.current, i, [x, y + h.h / 2 - 1, z], [h.w, h.h + 2, 1.3]);
      bodies.current.setColorAt(i, c.set(STONE[h.tone]));
      put(caps.current, i, [x, y + h.h + 0.04, z], [h.w + 0.1, 0.09, 1.4]);
    });
    wins.forEach((w, i) => {
      const [x, y, z] = base(houses[w.house]);
      put(windows.current, i, [x + w.dx, y + w.y, z + 0.66], [1, 1, 1]);
    });
    tanked.forEach((h, i) => {
      const [x, y, z] = base(h);
      put(tanks.current, i, [x + h.w * 0.2, y + h.h + 0.27, z], [1, 1, 1]);
    });
    for (const m of [bodies, caps, windows, tanks]) {
      m.current.instanceMatrix.needsUpdate = true;
      m.current.computeBoundingSphere();
    }
    if (bodies.current.instanceColor) bodies.current.instanceColor.needsUpdate = true;
  }, [houses, wins, tanked]);

  // Pointing at a dark house switches its lights on.
  useLayoutEffect(() => {
    const c = new THREE.Color();
    wins.forEach((w, i) => {
      const lit = w.house === hovered || houses[w.house].lit;
      windows.current.setColorAt(i, c.set(lit ? "#ffb545" : "#262546"));
    });
    windows.current.instanceColor.needsUpdate = true;
    invalidate();
  }, [hovered, houses, wins, invalidate]);

  return (
    <group>
      <instancedMesh
        ref={bodies}
        args={[null, null, houses.length]}
        onPointerMove={(e) => { e.stopPropagation(); setHovered(e.instanceId); }}
        onPointerOut={() => setHovered(-1)}
      >
        <boxGeometry />
        <meshLambertMaterial />
      </instancedMesh>
      <instancedMesh ref={caps} args={[null, null, houses.length]}>
        <boxGeometry />
        <meshLambertMaterial color="#d8c8b4" />
      </instancedMesh>
      <instancedMesh ref={windows} args={[arch, null, wins.length]}>
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={tanks} args={[null, null, tanked.length]}>
        <cylinderGeometry args={[0.17, 0.17, 0.4, 10]} />
        <meshLambertMaterial color="#6f6a8d" />
      </instancedMesh>
    </group>
  );
}

function Landmark({ b, active, onHover }) {
  const [x, y, z] = base(b);
  const door = useMemo(() => archGeometry(0.42, 0.66), []);
  const win = useMemo(() => archGeometry(0.28, 0.44), []);
  const edges = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(b.w, b.h, 1.3)), [b]);
  const group = useRef();
  useFrame((_, dt) => {
    const g = group.current;
    g.position.y = THREE.MathUtils.damp(g.position.y, y + (active ? 0.22 : 0), 8, dt);
  });
  return (
    <group
      ref={group}
      position={[x, y, z]}
      onPointerOver={(e) => { e.stopPropagation(); onHover(b.id); document.body.style.cursor = "pointer"; }}
      onPointerOut={() => { onHover(null); document.body.style.cursor = ""; }}
      onClick={(e) => { e.stopPropagation(); document.querySelector(b.href)?.scrollIntoView(); }}
    >
      <mesh position={[0, -1, 0]}>
        <boxGeometry args={[b.w + 0.2, 2, 1.45]} />
        <meshLambertMaterial color="#6b6190" />
      </mesh>
      {b.empty ? (
        <>
          <lineSegments position={[0, b.h / 2, 0]} geometry={edges}>
            <lineBasicMaterial color={b.light} toneMapped={false} />
          </lineSegments>
          <mesh position={[0, b.h / 2, 0]}>
            <boxGeometry args={[b.w, b.h, 1.3]} />
            <meshBasicMaterial color={b.light} transparent opacity={active ? 0.22 : 0.06} depthWrite={false} />
          </mesh>
        </>
      ) : (
        <>
          <mesh position={[0, b.h / 2, 0]}>
            <boxGeometry args={[b.w, b.h, 1.3]} />
            <meshLambertMaterial color="#f1e4c9" emissive={b.light} emissiveIntensity={active ? 0.3 : 0.08} />
          </mesh>
          <mesh position={[0, b.h + 0.07, 0]}>
            <boxGeometry args={[b.w + 0.2, 0.14, 1.5]} />
            <meshLambertMaterial color="#fff3da" />
          </mesh>
          {windowsFor(b).map((w, i) => (
            <mesh key={i} geometry={win} position={[w.dx, w.y, 0.66]}>
              <meshBasicMaterial color={b.light} toneMapped={false} />
            </mesh>
          ))}
          <mesh geometry={door} position={[0, 0.33, 0.665]}>
            <meshBasicMaterial color={b.door} toneMapped={false} />
          </mesh>
          <pointLight position={[0, 1.2, 1.6]} color={b.light} intensity={active ? 9 : 4} distance={5} />
        </>
      )}
    </group>
  );
}

/** Frames the landmarks for any screen shape and keeps their HTML signs attached. */
function Rig({ still, labels }) {
  const { camera, size, pointer, invalidate } = useThree();
  const look = useMemo(() => new THREE.Vector3(0, 2.3, -2.3), []);
  const v = useMemo(() => new THREE.Vector3(), []);
  const entered = useRef(still ? 1 : 0);

  useEffect(() => { invalidate(); }, [size, invalidate]);

  useFrame((_, dt) => {
    const aspect = size.width / size.height;
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const distance = Math.max(10.5, 4.9 / (t * aspect));
    entered.current = Math.min(1, entered.current + dt / 2.2);
    const e = 1 - Math.pow(1 - entered.current, 3);
    const tx = still ? 0 : pointer.x * 0.9;
    const ty = 3.6 + (still ? 0 : pointer.y * 0.35) + (1 - e) * 2.5;
    camera.position.x = THREE.MathUtils.damp(camera.position.x, tx, 3, dt);
    camera.position.y = still ? ty : THREE.MathUtils.damp(camera.position.y, ty, 4, dt);
    camera.position.z = look.z + distance + (1 - e) * 4;
    camera.lookAt(look);
    camera.updateMatrixWorld();

    for (const b of landmarks) {
      const el = labels.current[b.id];
      if (!el) continue;
      const [x, y, z] = base(b);
      v.set(x, y + b.h + 0.35, z).project(camera);
      const half = el.offsetWidth / 2 + 8;
      const sx = THREE.MathUtils.clamp(((v.x + 1) / 2) * size.width, half, size.width - half);
      const sy = THREE.MathUtils.clamp(((1 - v.y) / 2) * size.height, el.offsetHeight + 8, size.height - 8);
      el.style.transform = `translate(${sx}px, ${sy}px) translate(-50%, -100%)`;
    }
  });
  return null;
}

export default function HillsideScene({ still, running, labels, active, onHover, onReady, onFail }) {
  const houses = useMemo(() => makeHouses(), []);
  const [hovered, setHovered] = useState(-1);
  return (
    <Canvas
      aria-hidden="true"
      dpr={[1, 1.6]}
      frameloop={!running ? "never" : still ? "demand" : "always"}
      camera={{ fov: 36, position: [0, 4, 12] }}
      gl={{ antialias: true, alpha: true, powerPreference: "low-power" }}
      style={{ touchAction: "pan-y" }}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener("webglcontextlost", onFail, { once: true });
        requestAnimationFrame(onReady);
      }}
    >
      <fog attach="fog" args={["#5a4a7a", 17, 38]} />
      <hemisphereLight args={["#aab4ff", "#3b2a4a", 1.25]} />
      <directionalLight position={[-6, 6, 7]} color="#ffb48a" intensity={1.5} />
      <Houses houses={houses} hovered={hovered} setHovered={setHovered} />
      {landmarks.map((b) => (
        <Landmark key={b.id} b={b} active={active === b.id} onHover={onHover} />
      ))}
      <Rig still={still} labels={labels} />
    </Canvas>
  );
}
