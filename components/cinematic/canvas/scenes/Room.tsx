"use client";
import { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { cameraTrack } from "@/lib/cinematic/camera";
import { CORRIDOR, EXIT_DOOR, HALL, ZONE } from "@/lib/cinematic/layout";
import { world } from "@/lib/world";
import { cylinderAt, merge, type Box } from "../geometry";
import { Kit } from "../kit";
import { glowMaterial, setGlow, type Library } from "../materials/library";
import { FONT, signTexture } from "../materials/signs";
import { TILE } from "../materials/textures";

/** An arch with steps and a sphere resting on them: a small study model for the plinth. */
function studyModel() {
  const arch = new THREE.Shape();
  arch.moveTo(-0.5, 0);
  arch.lineTo(-0.5, 0.75);
  arch.absarc(0, 0.75, 0.5, Math.PI, 0, true);
  arch.lineTo(0.5, 0);
  arch.lineTo(0.3, 0);
  arch.lineTo(0.3, 0.75);
  arch.absarc(0, 0.75, 0.3, 0, Math.PI, false);
  arch.lineTo(-0.3, 0);
  arch.closePath();
  const parts: THREE.BufferGeometry[] = [new THREE.ExtrudeGeometry(arch, { depth: 0.3, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 20 }).translate(0, 0, -0.15)];
  for (let i = 0; i < 4; i++) parts.push(new THREE.BoxGeometry(0.56, 0.09, 0.14 * (4 - i), 6, 1, 3).translate(0, 0.045 + i * 0.09, 0.15 + 0.07 * (4 - i)));
  parts.push(new THREE.IcosahedronGeometry(0.13, 4).translate(0.02, 0.49, 0.22));
  return merge(parts);
}

/** The study model on paper: its elevation or its plan, in thin lines on dark board. */
function drawing(kind: "elevation" | "plan") {
  const [W, H] = [512, 704];
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext("2d") as CanvasRenderingContext2D;
  c.fillStyle = "#17110c";
  c.fillRect(0, 0, W, H);
  const line = (alpha: number, width: number, path: (p: CanvasRenderingContext2D) => void) => {
    c.strokeStyle = `rgba(255, 214, 160, ${alpha})`;
    c.lineWidth = width;
    c.beginPath();
    path(c);
    c.stroke();
  };
  const [x, half, inner] = [W / 2, 150, 90];
  const axes = kind === "elevation" ? [x - half, x, x + half] : [x - half, x - inner, x, x + inner, x + half];
  for (const a of axes) line(0.16, 1, (p) => (p.moveTo(a, 60), p.lineTo(a, H - 60)));
  if (kind === "elevation") {
    const [ground, spring] = [560, 335];
    line(0.16, 1, (p) => (p.moveTo(50, spring), p.lineTo(W - 50, spring)));
    line(0.8, 2.5, (p) => (p.moveTo(40, ground), p.lineTo(W - 40, ground)));
    for (const r of [half, inner]) line(0.75, 2.5, (p) => (p.moveTo(x - r, ground), p.lineTo(x - r, spring), p.arc(x, spring, r, Math.PI, 0), p.lineTo(x + r, ground)));
    // the joints of the arch, and the four steps
    for (let i = 1; i < 9; i++) line(0.4, 1.5, (p) => (p.moveTo(x - Math.cos((i / 9) * Math.PI) * inner, spring - Math.sin((i / 9) * Math.PI) * inner), p.lineTo(x - Math.cos((i / 9) * Math.PI) * half, spring - Math.sin((i / 9) * Math.PI) * half)));
    for (let i = 1; i < 5; i++) line(0.5, 1.5, (p) => (p.moveTo(x - inner, ground - i * 27), p.lineTo(x + inner, ground - i * 27)));
    line(0.5, 1.5, (p) => p.arc(x, ground - 4 * 27 - 39, 39, 0, Math.PI * 2));
  } else {
    const [a, b] = [250, 340];
    for (const s of [-1, 1]) line(0.75, 2.5, (p) => p.rect(s < 0 ? x - half : x + inner, a, half - inner, b - a));
    line(0.35, 1.5, (p) => (p.moveTo(x - inner, a), p.lineTo(x + inner, a), p.moveTo(x - inner, b), p.lineTo(x + inner, b)));
    for (let i = 1; i < 5; i++) line(0.5, 1.5, (p) => (p.moveTo(x - inner, b + i * 42), p.lineTo(x + inner, b + i * 42)));
    line(0.5, 1.5, (p) => (p.moveTo(x - inner, b), p.lineTo(x - inner, b + 168), p.moveTo(x + inner, b), p.lineTo(x + inner, b + 168)));
    line(0.5, 1.5, (p) => p.arc(x, (a + b) / 2, 39, 0, Math.PI * 2));
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/**
 * The final room: one tall, quiet space. Concrete side walls like the corridor, a long slot of night
 * sky, a pale stone floor, and the far wall in warm plaster, washed from a trough of light at its foot —
 * the writing rises out of that light. On a plinth, a study model turns while the steps from the empty
 * plot to the open door are on the wall; its drawings hang on the left, and more of them lie rolled up on
 * a bench. In the right-hand wall, the door that leads home.
 */
function buildRoom(lib: Library, arabic: boolean) {
  const kit = new Kit("room");
  const Z = ZONE.hall;
  const { x0, x1, z0, z1, y1 } = HALL;
  const E = EXIT_DOOR;
  const plaster = lib.surface("plaster", Z, { color: "#b79f84", aoRadius: 1.8, aoStrength: 0.5, macro: 0.14 });
  const concrete = lib.surface("concrete", Z, { color: "#b9aea0", aoRadius: 1.6, aoStrength: 0.45, macro: 0.22 });
  const stone = lib.surface("limestone", Z, { color: "#a8967e", envMapIntensity: 1.3, aoRadius: 1.2, aoStrength: 0.55 });
  const bronze = lib.plain(Z, { color: "#3a2f25", roughness: 0.34, metalness: 0.85 });

  /* ------------------------------------------------ shell */
  const trough = x1 - 0.55;
  kit.boxes([{ min: [x0 - 0.4, -0.1, z0], max: [trough, 0, z1] }], stone, TILE.limestone);
  kit.boxes([{ min: [x1, -0.4, z0 - 0.3], max: [x1 + 0.3, y1, z1 + 0.3] }], plaster, TILE.plaster);
  kit.boxes(
    [
      // left wall, and the right wall around the exit door
      { min: [x0 - 0.4, 0, z0 - 0.3], max: [x1, y1, z0] },
      { min: [x0 - 0.4, 0, z1], max: [E.x0, y1, z1 + 0.4] },
      { min: [E.x1, 0, z1], max: [x1, y1, z1 + 0.4] },
      { min: [E.x0, E.h, z1], max: [E.x1, y1, z1 + 0.4] },
      // the wall we came through
      { min: [x0 - 0.4, 0, z0], max: [x0, y1, CORRIDOR.z0] },
      { min: [x0 - 0.4, 0, CORRIDOR.z1], max: [x0, y1, z1] },
      { min: [x0 - 0.4, CORRIDOR.y1, CORRIDOR.z0], max: [x0, y1, CORRIDOR.z1] },
    ],
    concrete,
    TILE.concrete
  );
  // ceiling: two slabs with a long slot of evening sky between them, crossed by thin beams
  const slot = { z0: -1.1, z1: 1.1 };
  const beams: Box[] = [
    { min: [x0 - 0.4, y1, z0 - 0.3], max: [x1 + 0.3, y1 + 0.35, slot.z0] },
    { min: [x0 - 0.4, y1, slot.z1], max: [x1 + 0.3, y1 + 0.35, z1 + 0.4] },
  ];
  for (let x = x0 + 2.2; x < x1; x += 2.7) beams.push({ min: [x - 0.09, y1 - 0.05, slot.z0], max: [x + 0.09, y1 + 0.35, slot.z1] });
  kit.boxes(beams, concrete, TILE.concrete);
  const sky = kit.own(glowMaterial("#5b6ba8", 0.13));
  kit.plane([(x0 + x1) / 2, y1 + 0.34, 0], [x1 - x0, slot.z1 - slot.z0], "-y", sky);

  // the trough at the foot of the wall: a lip of stone, and the light inside it
  kit.boxes([{ min: [trough - 0.12, 0, z0], max: [trough, 0.09, z1] }], stone, TILE.limestone);
  const wash = kit.own(glowMaterial("#ffc48a", 5));
  kit.plane([x1 - 0.28, -0.06, 0], [0.5, z1 - z0], "+y", wash);

  /* ------------------------------------------------ the plinth and the study model */
  const side = arabic ? -1 : 1; // the writing starts at the other side
  const px = 111.4;
  const pz = side * 5.1;
  kit.boxes([{ min: [px - 0.5, 0, pz - 0.5], max: [px + 0.5, 0.95, pz + 0.5] }], stone, TILE.limestone);
  const model = new THREE.Group();
  model.position.set(px, 0.955, pz);
  const geo = kit.own(studyModel());
  // the upper part is drawn as its wireframe, the lower as finished clay; the line between them moves
  const cut = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1.6);
  const above = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.6);
  const clayBase = lib.plain(Z, { color: "#d8cbb8", roughness: 0.62, metalness: 0 });
  const clay = kit.own(clayBase.clone());
  clay.onBeforeCompile = clayBase.onBeforeCompile;
  clay.customProgramCacheKey = clayBase.customProgramCacheKey;
  clay.clippingPlanes = [cut];
  const wire = kit.own(new THREE.LineBasicMaterial({ color: new THREE.Color("#ffb545").multiplyScalar(1.6), transparent: true, opacity: 0.8, clippingPlanes: [above] }));
  model.add(new THREE.Mesh(geo, clay), new THREE.LineSegments(kit.own(new THREE.WireframeGeometry(geo)), wire));
  kit.add(model);

  /* ------------------------------------------------ its drawings, and a bench */
  for (const [x, kind] of [[106.4, "elevation"], [109, "plan"]] as const) {
    const [w, h, y] = [1.6, 2.2, 2.3];
    kit.boxes([{ min: [x - w / 2 - 0.05, y - h / 2 - 0.05, z0], max: [x + w / 2 + 0.05, y + h / 2 + 0.05, z0 + 0.05] }], bronze);
    kit.plane([x, y, z0 + 0.054], [w, h], "+z", kit.own(glowMaterial("#ffffff", 0.55, kit.own(drawing(kind)))));
  }
  const bz = -side * 6.75;
  const bx = 113.6;
  kit.boxes(
    [
      { min: [bx - 1.7, 0.36, bz - 0.26], max: [bx + 1.7, 0.46, bz + 0.26] },
      { min: [bx - 1.35, 0, bz - 0.2], max: [bx - 1.05, 0.36, bz + 0.2] },
      { min: [bx + 1.05, 0, bz - 0.2], max: [bx + 1.35, 0.36, bz + 0.2] },
    ],
    stone,
    TILE.limestone
  );
  const paper = lib.plain(Z, { color: "#cdbb9c", roughness: 0.8, metalness: 0 });
  const roll = (x: number, z: number, y: number, r: number, long: number, turn: number) =>
    new THREE.CylinderGeometry(r, r, long, 18, 1).rotateZ(Math.PI / 2).rotateY(turn).translate(x, 0.46 + y, z);
  kit.add(new THREE.Mesh(kit.own(merge([roll(bx - 0.5, bz - 0.06, 0.045, 0.045, 0.92, 0.08), roll(bx - 0.42, bz + 0.05, 0.038, 0.038, 0.8, 0.02), roll(bx - 0.47, bz - 0.005, 0.112, 0.036, 0.86, -0.12)])), paper));

  /* ------------------------------------------------ the exit door */
  const f = 0.07;
  kit.boxes(
    [
      // the threshold: the wall is thick, so the floor needs a piece of its own here
      { min: [E.x0, -0.1, z1], max: [E.x1, 0.006, z1 + 0.43] },
      { min: [E.x0 - f, 0, z1 - 0.04], max: [E.x0, E.h + f, z1 + 0.44] },
      { min: [E.x1, 0, z1 - 0.04], max: [E.x1 + f, E.h + f, z1 + 0.44] },
      { min: [E.x0 - f, E.h, z1 - 0.04], max: [E.x1 + f, E.h + f, z1 + 0.44] },
    ],
    bronze
  );
  const leaf = new THREE.Group();
  leaf.position.set(E.x1, 0, z1 + 0.36);
  const width = E.x1 - E.x0;
  const doorMat = lib.surface("oak", Z | ZONE.lane, { color: "#8a6a4a" });
  const slab = new THREE.Mesh(kit.own(new THREE.BoxGeometry(width - 0.02, E.h - 0.02, 0.07).translate(-width / 2, E.h / 2, 0)), doorMat);
  const handle = new THREE.Mesh(
    kit.own(merge([cylinderAt(-width + 0.16, 0.75, -0.085, 0.014, 0.014, 1.5, 12), new THREE.BoxGeometry(0.02, 0.02, 0.06).translate(-width + 0.16, 0.85, -0.055), new THREE.BoxGeometry(0.02, 0.02, 0.06).translate(-width + 0.16, 2.15, -0.055)])),
    bronze
  );
  leaf.add(slab, handle);
  kit.add(leaf);
  // a line of light around it, and one word above: where it leads
  const line = kit.own(glowMaterial("#ffc27a", 4));
  const o = f + 0.05;
  kit.boxes(
    [
      { min: [E.x0 - o - 0.02, 0, z1 - 0.012], max: [E.x0 - o, E.h + o, z1 + 0.002] },
      { min: [E.x1 + o, 0, z1 - 0.012], max: [E.x1 + o + 0.02, E.h + o, z1 + 0.002] },
      { min: [E.x0 - o, E.h + o - 0.02, z1 - 0.012], max: [E.x1 + o, E.h + o, z1 + 0.002] },
    ],
    line
  );
  const word = kit.own(
    signTexture(
      [
        arabic
          ? { text: "عمّان", font: FONT.kufi, size: 0.56, y: 0.62, weight: 600, dir: "rtl" }
          : { text: "AMMAN", font: FONT.display, size: 0.5, y: 0.66, weight: 700, tracking: "26px", stretch: "condensed" as CanvasFontStretch },
      ],
      { w: 1024, h: 256, color: "#ffffff" }
    )
  );
  const sign = kit.own(glowMaterial("#ffd9a6", 1.6, word, true));
  kit.plane([(E.x0 + E.x1) / 2, E.h + 0.55, z1 - 0.014], [2.2, 0.55], "-z", sign);

  const update = () => {
    const h = world.hall;
    setGlow(sky, 0.25 + 0.75 * h);
    setGlow(wash, 0.15 + 0.85 * h);
    setGlow(line, h * (0.04 + 0.96 * world.exitLight));
    setGlow(sign, h * (0.1 + 0.9 * world.exitLight));
    leaf.rotation.y = -world.exitDoor * 1.72;
    model.rotation.y = 0.5 * side + world.clock * 0.22;
    const level = 0.955 + 0.72 + Math.sin(world.clock * 0.42) * 0.55;
    cut.constant = level;
    above.constant = -level;
    wire.opacity = 0.15 + 0.75 * world.model;
  };
  return { kit, update };
}

export default function Room({ lib, arabic }: { lib: Library; arabic: boolean }) {
  const { gl } = useThree();
  const built = useMemo(() => buildRoom(lib, arabic), [lib, arabic]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/immutability -- a renderer switch the study model needs
    gl.localClippingEnabled = true;
    return () => built.kit.dispose();
  }, [built, gl]);
  const L = cameraTrack().labels;
  useFrame(() => {
    if (built.kit.show(world.wall > 0.001 && world.time < L.DOORWAY)) built.update();
  });
  return <primitive object={built.kit.root} />;
}
