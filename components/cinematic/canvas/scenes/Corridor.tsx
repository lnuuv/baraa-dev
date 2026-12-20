"use client";
import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { CORRIDOR, END, OPENING, OPENINGS, PIER_SPACING, ZONE } from "@/lib/cinematic/layout";
import { world } from "@/lib/world";
import type { Box } from "../geometry";
import { Kit } from "../kit";
import { CORRIDOR_LIGHT_X, LEVELS, SLOT } from "../lights";
import { arch } from "../materials/arch";
import { glassMaterial, type Library } from "../materials/library";
import { FONT, letterTextures, type Line } from "../materials/signs";
import { TILE } from "../materials/textures";

const C = ZONE.corridor | ZONE.figure;
const DOOR = { x0: END.x - 0.1, x1: END.x + 0.1, h: CORRIDOR.y1 };

/** The text of one sliding door: the big word and, above it, the other script. */
function doorLines(main: string, other: string, mainArabic: boolean, align: "left" | "right"): Line[] {
  const x = align === "right" ? 0.97 : 0.03;
  const textAlign: CanvasTextAlign = align === "right" ? "right" : "left";
  return [
    {
      text: main,
      font: mainArabic ? FONT.kufi : FONT.display,
      size: mainArabic ? 0.5 : 0.47,
      y: 0.86,
      x,
      align: textAlign,
      weight: mainArabic ? 600 : 700,
      tracking: mainArabic ? "0px" : "6px",
      stretch: (mainArabic ? "normal" : "condensed") as CanvasFontStretch,
      dir: mainArabic ? "rtl" : "ltr",
    },
    {
      text: other,
      font: mainArabic ? FONT.display : FONT.arabic,
      size: 0.13,
      y: 0.45,
      x,
      align: textAlign,
      weight: mainArabic ? 600 : 500,
      tracking: mainArabic ? "10px" : "0px",
      dir: mainArabic ? "ltr" : "rtl",
    },
  ];
}

/** Fits the big word into the door: shrinks the font until the longest line fits. */
function fitLines(lines: Line[], w: number, h: number, maxWidth: number) {
  const ctx = document.createElement("canvas").getContext("2d") as CanvasRenderingContext2D;
  return lines.map((l) => {
    let size = l.size;
    for (let i = 0; i < 20; i++) {
      ctx.font = `${l.weight ?? 700} ${Math.round(size * h)}px ${l.font}`;
      ctx.letterSpacing = l.tracking ?? "0px";
      ctx.fontStretch = l.stretch ?? "normal";
      if (ctx.measureText(l.text).width <= maxWidth * w) break;
      size *= 0.95;
    }
    return { ...l, size };
  });
}

/**
 * The corridor: board-formed concrete, a polished screed floor, glass bays on the city side between
 * concrete piers, three display openings on the right (two open, the third glazed — not open yet),
 * a row of ceiling washers that switch on as the camera turns in, and at the far end two sliding
 * doors carrying the developer's name in halo-lit letters.
 */
function buildCorridor(lib: Library, arabic: boolean) {
  const kit = new Kit("corridor");
  const { x0, x1, y1, z0, z1, wall } = CORRIDOR;
  const start = x0 + 0.3; // inside face of the studio's wall
  const end = DOOR.x1;

  const concrete = lib.surface("concrete", C, { aoRadius: 0.9, aoStrength: 0.42, macro: 0.22 });
  const ceilingMat = lib.surface("ceiling", C, { aoRadius: 0.9, aoStrength: 0.4, macro: 0.2 });
  const screed = lib.surface("screed", C, { aoRadius: 0.7, aoStrength: 0.5, envMapIntensity: 1.3 });
  const bronze = lib.plain(C, { color: "#3a2f25", roughness: 0.34, metalness: 0.85 });

  /* ------------------------------------------------ floor, ceiling */
  kit.boxes([{ min: [x0, -0.1, z0], max: [end, 0, z1] }], screed, TILE.screed);
  kit.boxes([{ min: [x0, y1, z0 - wall], max: [end, y1 + 0.3, z1 + wall] }], ceilingMat, TILE.ceiling);

  /* ------------------------------------------------ city side: upstand, header, piers, glass */
  const left: Box[] = [
    { min: [start, 0, z0 - wall], max: [end + 0.3, 0.5, z0] },
    { min: [start, 3.8, z0 - wall], max: [end + 0.3, y1, z0] },
  ];
  for (let x = start + PIER_SPACING; x < end - 1; x += PIER_SPACING) left.push({ min: [x - 0.4, 0, z0 - wall], max: [x + 0.4, y1, z0] });
  left.push({ min: [end - 0.6, 0, z0 - wall], max: [end + 0.3, y1, z0] });
  kit.boxes(left, concrete, TILE.concrete);
  const cityGlass = kit.own(glassMaterial(0.1));
  kit.plane([(start + end) / 2, 2.15, z0 - wall / 2], [end - start, 3.3], "+z", cityGlass).renderOrder = 2;
  // low concrete benches under the glass
  kit.boxes(
    [12.3, 26.3, 40.3].map((bx) => ({ min: [bx, 0, z0 - 0.02 - 0.45], max: [bx + 3.6, 0.44, z0] }) as Box),
    concrete,
    TILE.concrete
  );

  /* ------------------------------------------------ right side: wall with three openings */
  const half = OPENING.w / 2;
  const right: Box[] = [];
  let cursor = start;
  for (const o of OPENINGS) {
    right.push({ min: [cursor, 0, z1], max: [o.x - half, y1, z1 + wall] });
    right.push({ min: [o.x - half, OPENING.h, z1], max: [o.x + half, y1, z1 + wall] });
    cursor = o.x + half;
  }
  right.push({ min: [cursor, 0, z1], max: [end + 0.3, y1, z1 + wall] });
  kit.boxes(right, concrete, TILE.concrete);

  // bronze frames lining each opening
  const frames: Box[] = [];
  const t = 0.07;
  for (const o of OPENINGS) {
    frames.push({ min: [o.x - half, 0, z1 - 0.02], max: [o.x - half + t, OPENING.h, z1 + wall + 0.02] });
    frames.push({ min: [o.x + half - t, 0, z1 - 0.02], max: [o.x + half, OPENING.h, z1 + wall + 0.02] });
    frames.push({ min: [o.x - half, OPENING.h - t, z1 - 0.02], max: [o.x + half, OPENING.h, z1 + wall + 0.02] });
    frames.push({ min: [o.x - half, -0.001, z1 - 0.02], max: [o.x + half, 0.006, z1 + wall + 0.02] });
  }
  // the third opening is glazed, with a slim transom bar: the project has not opened yet
  const third = OPENINGS[2];
  frames.push({ min: [third.x - 0.03, 0, z1 + wall / 2 - 0.04], max: [third.x + 0.03, OPENING.h, z1 + wall / 2 + 0.04] });
  kit.boxes(frames, bronze);
  const siteGlass = kit.own(glassMaterial(0.13));
  kit.plane([third.x, OPENING.h / 2, z1 + wall / 2], [OPENING.w - 2 * t, OPENING.h - t], "-z", siteGlass).renderOrder = 2;

  /* ------------------------------------------------ ceiling washers: visible fixtures */
  const fixtureGeo = kit.own(new THREE.PlaneGeometry(0.9, 0.16));
  fixtureGeo.rotateX(Math.PI / 2);
  const fixtureMat = kit.own(new THREE.MeshBasicMaterial({ color: "#ffffff", toneMapped: true }));
  const fixtures = new THREE.InstancedMesh(fixtureGeo, fixtureMat, CORRIDOR_LIGHT_X.length);
  CORRIDOR_LIGHT_X.forEach((x, i) => {
    fixtures.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, y1 - 0.004, z1 - 1.1));
    fixtures.setColorAt(i, new THREE.Color(0, 0, 0));
  });
  kit.add(fixtures);
  // a recessed slot runs along the ceiling above the washers
  kit.boxes([{ min: [start, y1 - 0.002, z1 - 1.22], max: [end, y1, z1 - 0.98] }], lib.plain(C, { color: "#141210", roughness: 0.7, metalness: 0 }));

  /* ------------------------------------------------ the end doors and the name */
  // blackened steel, matt enough for the torch to draw its circle on it
  const doorMat = lib.plain(C, { color: "#2f2a25", roughness: 0.62, metalness: 0.3 }, { aoRadius: 0.6, aoStrength: 0.5 });
  const W = 2048;
  const H = 1024;
  const words = arabic
    ? [
        { main: "عمّار", other: "ALBARAA", align: "right" as const },
        { main: "البراء", other: "AMMAR", align: "left" as const },
      ]
    : [
        { main: "ALBARAA", other: "عمّار", align: "right" as const },
        { main: "AMMAR", other: "البراء", align: "left" as const },
      ];
  // text block on each door: 2.9 m × 1.45 m, its bottom just above the developer's head
  const block = { w: 2.9, h: 1.45, y: 1.6 };
  const doors: { group: THREE.Group; side: -1 | 1; glow: THREE.MeshBasicMaterial }[] = [];
  words.forEach((wd, i) => {
    const side = i === 0 ? -1 : 1;
    const group = new THREE.Group();
    const panel = kit.mesh(
      new THREE.BoxGeometry(DOOR.x1 - DOOR.x0, DOOR.h, 3).translate(END.x, DOOR.h / 2, side * 1.5),
      doorMat
    );
    group.add(panel);
    const lines = fitLines(doorLines(wd.main, wd.other, arabic, wd.align), W, H, 0.92);
    const tex = letterTextures(lines, W, H, 0.075);
    kit.own(tex.mask);
    kit.own(tex.glow);
    const cz = side * (0.05 + block.w / 2);
    const cy = block.y + block.h / 2;
    const glow = kit.own(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(1, 0.72, 0.46),
        map: tex.glow,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    const halo = new THREE.Mesh(kit.own(new THREE.PlaneGeometry(block.w, block.h).rotateY(-Math.PI / 2)), glow);
    halo.position.set(DOOR.x0 - 0.01, cy, cz);
    const letterMat = kit.own(
      arch({ color: "#6a5340", roughness: 0.42, metalness: 0.8, alphaMap: tex.mask, alphaTest: 0.5, transparent: false }, { zone: C, macro: 0.05 })
    );
    const letters = new THREE.Mesh(kit.own(new THREE.PlaneGeometry(block.w, block.h).rotateY(-Math.PI / 2)), letterMat);
    letters.position.set(DOOR.x0 - 0.035, cy, cz);
    group.add(halo, letters);
    kit.add(group);
    doors.push({ group, side: side as -1 | 1, glow });
  });
  // the hall's west wall: the doors slide into it
  kit.boxes(
    [
      { min: [DOOR.x1, 0, -10], max: [DOOR.x1 + 0.3, 12, z0 - wall] },
      { min: [DOOR.x1, 0, z1 + wall], max: [DOOR.x1 + 0.3, 12, 10] },
      { min: [DOOR.x1, y1, z0 - wall], max: [DOOR.x1 + 0.3, 12, z1 + wall] },
    ],
    concrete,
    TILE.concrete
  );

  const color = new THREE.Color();
  const update = () => {
    CORRIDOR_LIGHT_X.forEach((_, i) => {
      const l = LEVELS[SLOT.corridor + i];
      fixtures.setColorAt(i, color.setRGB(1, 0.8, 0.6).multiplyScalar(0.05 + l * 7));
    });
    if (fixtures.instanceColor) fixtures.instanceColor.needsUpdate = true;
    for (const d of doors) {
      d.group.position.z = d.side * world.doors * 3.05;
      d.glow.color.setRGB(1, 0.7, 0.42).multiplyScalar(0.12 + world.name * 3.2);
    }
  };

  return { kit, update };
}

export default function Corridor({ lib, arabic }: { lib: Library; arabic: boolean }) {
  const built = useMemo(() => buildCorridor(lib, arabic), [lib, arabic]);
  useEffect(() => () => built.kit.dispose(), [built]);
  useFrame(() => built.update());
  return <primitive object={built.kit.root} />;
}

