/* eslint-disable react-hooks/immutability -- the render loop and scene setup mutate three.js objects and DOM signs on purpose */
"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { DEPTH, FH, GAP, RISE, ROWS, TINTS, base, landmarks, makeHouses, makeLamps, variants } from "@/lib/city";
import { buildHouse } from "@/lib/buildings";
import { makeGlassTexture, makeGlowTexture, makeRoadTexture, makeSignTexture, makeStoneTextures } from "@/lib/textures";

const WARM = ["#ffb545", "#ffcb7a", "#ffdca0"];
const DARK_GLASS = "#1c2246";

function useAssets() {
  const gl = useThree((s) => s.gl);
  return useMemo(() => {
    const aniso = Math.min(8, gl.capabilities.getMaxAnisotropy());
    const stone = makeStoneTextures(aniso);
    const wallMap = stone.map.clone();
    const wallBump = stone.bump.clone();
    for (const t of [wallMap, wallBump]) {
      t.repeat.set(20, 1.7);
      t.needsUpdate = true;
    }
    const road = makeRoadTexture(aniso);
    road.repeat.set(12, 1);
    const glassTex = makeGlassTexture();
    return {
      glassTex,
      glow: makeGlowTexture(),
      stoneMat: new THREE.MeshStandardMaterial({ map: stone.map, bumpMap: stone.bump, bumpScale: 2, roughness: 0.95, vertexColors: true }),
      propsMat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.25 }),
      glassMat: new THREE.MeshBasicMaterial({ map: glassTex, vertexColors: true, toneMapped: false }),
      wallMat: new THREE.MeshStandardMaterial({ map: wallMap, bumpMap: wallBump, bumpScale: 2, color: "#cbbba8", roughness: 0.95 }),
      dirtMat: new THREE.MeshStandardMaterial({ color: "#4a4258", roughness: 1 }),
      roadMat: new THREE.MeshStandardMaterial({ map: road, roughness: 0.92 }),
    };
  }, [gl]);
}

/** Every ordinary house of one type: three instanced meshes (stone, props, glass). */
function Variant({ geo, list, assets, hovered, setHovered }) {
  const stone = useRef();
  const props = useRef();
  const glass = useRef();
  const invalidate = useThree((s) => s.invalidate);

  useLayoutEffect(() => {
    const o = new THREE.Object3D();
    const c = new THREE.Color();
    list.forEach((h, i) => {
      const [x, y, z] = base(h);
      o.position.set(x, y, z);
      o.updateMatrix();
      for (const r of [stone, props, glass]) r.current?.setMatrixAt(i, o.matrix);
      stone.current.setColorAt(i, c.set(TINTS[h.tint]));
    });
    for (const r of [stone, props, glass]) if (r.current) r.current.instanceMatrix.needsUpdate = true;
    stone.current.instanceColor.needsUpdate = true;
  }, [list]);

  // Lights go on for some houses, and for whichever one you point at.
  useLayoutEffect(() => {
    const c = new THREE.Color();
    list.forEach((h, i) => glass.current.setColorAt(i, c.set(h.lit || hovered === h.id ? WARM[h.warm] : DARK_GLASS)));
    glass.current.instanceColor.needsUpdate = true;
    invalidate();
  }, [hovered, list, invalidate]);

  return (
    <>
      <instancedMesh
        ref={stone}
        args={[geo.stone, assets.stoneMat, list.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
        onPointerMove={(e) => {
          e.stopPropagation();
          setHovered(list[e.instanceId]?.id ?? null);
        }}
        onPointerOut={() => setHovered(null)}
      />
      {geo.props && <instancedMesh ref={props} args={[geo.props, assets.propsMat, list.length]} castShadow receiveShadow frustumCulled={false} />}
      <instancedMesh ref={glass} args={[geo.glass, assets.glassMat, list.length]} frustumCulled={false} />
    </>
  );
}

function Houses({ assets }) {
  const [hovered, setHovered] = useState(null);
  const groups = useMemo(() => {
    const houses = makeHouses();
    return variants
      .map((v, i) => ({ i, v, list: houses.filter((h) => h.variant === i) }))
      .filter((g) => g.list.length);
  }, []);
  const geos = useMemo(() => Object.fromEntries(groups.map((g) => [g.i, buildHouse(g.v, g.i + 1)])), [groups]);
  return (
    <group>
      {groups.map((g) => (
        <Variant key={g.i} geo={geos[g.i]} list={g.list} assets={assets} hovered={hovered} setHovered={setHovered} />
      ))}
    </group>
  );
}

function Landmark({ b, active, onHover, assets }) {
  const [x, y, z] = base(b);
  const geo = useMemo(() => buildHouse(b, 40 + b.row), [b]);
  const mats = useMemo(() => {
    const stone = assets.stoneMat.clone();
    stone.color.set(b.id === "am-agency" ? "#e6ecf7" : "#f8e9cc");
    stone.emissive = new THREE.Color(b.light);
    stone.emissiveIntensity = 0.05;
    const glass = new THREE.MeshBasicMaterial({ map: assets.glassTex, vertexColors: true, color: b.light, toneMapped: false });
    return { stone, glass };
  }, [assets, b]);
  const sign = useMemo(
    () =>
      b.id === "marj-al-hamam"
        ? makeSignTexture({ text: "ألبان مرج الحمام", bg: "#0f3b31", fg: "#f6e6c8", font: '700 70px "Reem Kufi Variable", sans-serif', rtl: true, w: 1024, h: 112 })
        : b.id === "am-agency"
          ? makeSignTexture({ text: "AM AGENCY", bg: "#0b1b33", fg: "#8fd8ff", font: '800 84px "Bricolage Grotesque Variable", sans-serif', w: 512, h: 170, border: "#8fd8ff" })
          : null,
    [b]
  );
  const light = useRef();
  useFrame((_, dt) => {
    mats.stone.emissiveIntensity = THREE.MathUtils.damp(mats.stone.emissiveIntensity, active ? 0.2 : 0.05, 8, dt);
    light.current.intensity = THREE.MathUtils.damp(light.current.intensity, active ? 9 : 4, 8, dt);
  });
  return (
    <group
      position={[x, y, z]}
      onPointerOver={(e) => {
        e.stopPropagation();
        onHover(b.id);
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        onHover(null);
        document.body.style.cursor = "";
      }}
      onClick={(e) => {
        e.stopPropagation();
        document.querySelector(b.href)?.scrollIntoView();
      }}
    >
      <mesh geometry={geo.stone} material={mats.stone} castShadow receiveShadow />
      {geo.props && <mesh geometry={geo.props} material={assets.propsMat} castShadow receiveShadow />}
      <mesh geometry={geo.glass} material={mats.glass} />
      {b.id === "marj-al-hamam" && (
        <mesh position={[0, 0.8, DEPTH / 2 + 0.034]}>
          <planeGeometry args={[b.w * 0.86, 0.17]} />
          <meshBasicMaterial map={sign} toneMapped={false} />
        </mesh>
      )}
      {b.id === "am-agency" && (
        <mesh position={[0, b.h + 0.27, DEPTH / 2 - 0.2]}>
          <planeGeometry args={[0.9, 0.3]} />
          <meshBasicMaterial map={sign} toneMapped={false} side={THREE.DoubleSide} />
        </mesh>
      )}
      <pointLight ref={light} position={[0, 1.2, 1.8]} color={b.light} intensity={4} distance={5.5} />
    </group>
  );
}

/** The empty plot: foundation and scaffolding, waiting for your business. */
function Plot({ b, active, onHover, assets }) {
  const [x, y, z] = base(b);
  const lines = useMemo(() => {
    const pts = [];
    const zf = DEPTH / 2 + 0.1;
    const hw = b.w / 2;
    const add = (...p) => pts.push(...p);
    for (const px of [-hw, 0, hw]) add(px, 0, zf, px, b.h, zf);
    for (let r = 0; r <= b.floors; r++) add(-hw, r * FH, zf, hw, r * FH, zf);
    for (let r = 0; r < b.floors; r++) add(-hw, r * FH, zf, 0, (r + 1) * FH, zf, hw, r * FH, zf, 0, (r + 1) * FH, zf);
    for (const px of [-hw, hw]) for (const pz of [-DEPTH / 2, DEPTH / 2]) add(px, 0, pz, px, b.h, pz);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    return g;
  }, [b]);
  const bulb = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([0, b.h * 0.55, DEPTH / 2 + 0.12], 3));
    return g;
  }, [b]);
  return (
    <group
      position={[x, y, z]}
      onPointerOver={(e) => {
        e.stopPropagation();
        onHover(b.id);
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        onHover(null);
        document.body.style.cursor = "";
      }}
      onClick={(e) => {
        e.stopPropagation();
        document.querySelector(b.href)?.scrollIntoView();
      }}
    >
      <mesh position={[0, 0.04, 0]} castShadow receiveShadow>
        <boxGeometry args={[b.w + 0.3, 0.08, DEPTH + 0.3]} />
        <meshStandardMaterial color="#8b83a0" roughness={0.9} />
      </mesh>
      <lineSegments geometry={lines}>
        <lineBasicMaterial color={b.light} toneMapped={false} transparent opacity={active ? 1 : 0.7} />
      </lineSegments>
      <mesh position={[0, b.h / 2, 0]}>
        <boxGeometry args={[b.w, b.h, DEPTH]} />
        <meshBasicMaterial color={b.light} transparent opacity={active ? 0.2 : 0.05} depthWrite={false} />
      </mesh>
      <points geometry={bulb}>
        <pointsMaterial map={assets.glow} size={0.9} color="#ffd98a" transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </points>
    </group>
  );
}

/** Terraces cut into the hill: stone retaining walls, a street along each, street lamps. */
function Terrain({ assets }) {
  const rows = useMemo(() => Array.from({ length: ROWS }, (_, i) => i), []);
  const mats = useMemo(() => [assets.dirtMat, assets.dirtMat, assets.dirtMat, assets.dirtMat, assets.wallMat, assets.dirtMat], [assets]);
  return (
    <group>
      {rows.map((r) => (
        <group key={r}>
          <mesh position={[0, r * RISE - 2, -r * GAP + 0.475]} material={mats} castShadow receiveShadow>
            <boxGeometry args={[48, 4, 2.35]} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, r * RISE + 0.01, -r * GAP + 1.15]} material={assets.roadMat} receiveShadow>
            <planeGeometry args={[48, 1]} />
          </mesh>
        </group>
      ))}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.005, 10]} material={assets.dirtMat} receiveShadow>
        <planeGeometry args={[60, 18]} />
      </mesh>
    </group>
  );
}

function Lamps({ assets }) {
  const lamps = useMemo(() => makeLamps(), []);
  const poles = useRef();
  const heads = useRef();
  const glow = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(lamps.flatMap(([x, y, z]) => [x, y + 0.76, z]), 3));
    return g;
  }, [lamps]);
  useLayoutEffect(() => {
    const o = new THREE.Object3D();
    lamps.forEach(([x, y, z], i) => {
      o.position.set(x, y + 0.36, z);
      o.updateMatrix();
      poles.current.setMatrixAt(i, o.matrix);
      o.position.set(x, y + 0.74, z);
      o.updateMatrix();
      heads.current.setMatrixAt(i, o.matrix);
    });
    poles.current.instanceMatrix.needsUpdate = true;
    heads.current.instanceMatrix.needsUpdate = true;
  }, [lamps]);
  return (
    <group>
      <instancedMesh ref={poles} args={[null, null, lamps.length]} frustumCulled={false} castShadow>
        <cylinderGeometry args={[0.015, 0.018, 0.72, 5]} />
        <meshStandardMaterial color="#26242f" />
      </instancedMesh>
      <instancedMesh ref={heads} args={[null, null, lamps.length]} frustumCulled={false}>
        <sphereGeometry args={[0.04, 8, 6]} />
        <meshBasicMaterial color="#ffd58a" toneMapped={false} />
      </instancedMesh>
      <points geometry={glow} frustumCulled={false}>
        <pointsMaterial map={assets.glow} size={0.8} color="#ffb85c" transparent opacity={0.85} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </points>
    </group>
  );
}

/** Low evening sun from the left, with a cool rim light from behind. */
function Sun() {
  const ref = useRef();
  const small = useThree((s) => s.size.width < 700);
  useLayoutEffect(() => {
    ref.current.target.position.set(0, 2, -5);
    ref.current.target.updateMatrixWorld();
  }, []);
  return (
    <directionalLight
      ref={ref}
      position={[-8, 7, 6]}
      color="#ffcfa0"
      intensity={2.1}
      castShadow
      shadow-mapSize={small ? [1024, 1024] : [2048, 2048]}
      shadow-camera-left={-20}
      shadow-camera-right={20}
      shadow-camera-top={14}
      shadow-camera-bottom={-12}
      shadow-camera-near={0.5}
      shadow-camera-far={45}
      shadow-bias={-0.0005}
      shadow-normalBias={0.04}
    />
  );
}

/** Frames the landmarks for any screen shape and keeps their HTML signs attached. */
function Rig({ still, labels }) {
  const { camera, size, pointer, invalidate } = useThree();
  const look = useMemo(() => new THREE.Vector3(0, 2.3, -2.3), []);
  const v = useMemo(() => new THREE.Vector3(), []);
  const entered = useRef(still ? 1 : 0);

  useEffect(() => {
    invalidate();
  }, [size, invalidate]);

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

function World({ still, labels, active, onHover }) {
  const assets = useAssets();
  return (
    <>
      <fog attach="fog" args={["#3f3378", 14, 34]} />
      <hemisphereLight args={["#8c9aff", "#3a2a55", 1.45]} />
      <Sun />
      <directionalLight position={[9, 5, -7]} color="#7fa8ff" intensity={0.9} />
      <Terrain assets={assets} />
      <Lamps assets={assets} />
      <Houses assets={assets} />
      {landmarks.map((b) =>
        b.empty ? (
          <Plot key={b.id} b={b} active={active === b.id} onHover={onHover} assets={assets} />
        ) : (
          <Landmark key={b.id} b={b} active={active === b.id} onHover={onHover} assets={assets} />
        )
      )}
      <Rig still={still} labels={labels} />
    </>
  );
}

export default function HillsideScene({ still, running, labels, active, onHover, onReady, onFail }) {
  return (
    <Canvas
      aria-hidden="true"
      shadows="percentage"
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
      <World still={still} labels={labels} active={active} onHover={onHover} />
    </Canvas>
  );
}
