"use client";
import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { cameraTrack } from "@/lib/cinematic/camera";
import { ARCHES, CALLING, CORRIDOR, HALL, OPENING, OPENINGS, ZONE } from "@/lib/cinematic/layout";
import { world } from "@/lib/world";
import { boxGeometry, cylinderAt, tubeBetween, merge, type Box } from "../geometry";
import { Kit } from "../kit";
import { CALL, CUE } from "../lights";
import { glassMaterial, glowMaterial, setGlow, type Library } from "../materials/library";
import { mirrorMaterial } from "../materials/mirror";
import { FONT, signTexture } from "../materials/signs";
import { TILE } from "../materials/textures";
import { addTorches } from "../torches";
import { archBand, arches, beams, nicheWall, PANEL } from "./corridorParts";

const C = ZONE.corridor | ZONE.figure;

/** What each window's plaque says. */
const PLAQUES = {
  en: ["AL-BAN MARJ AL-HAMAM", "AM AGENCY", "YOUR BUILD"],
  ar: ["ألبان مرج الحمام", "AM AGENCY", "مشروعك"],
};

/**
 * The corridor: ninety metres of concrete that stone arches divide into bays, under oak beams, over a
 * polished stone floor that mirrors the fire. On the city side three tall windows, each between two
 * arches; opposite each a limestone wall with three lit niches and a bench. Torches on both walls
 * light one after another as the camera turns in. Before each window light runs along the arches in
 * the window's own colour while the camera walks up, and at no other time.
 */
function buildCorridor(lib: Library, arabic: boolean) {
  const kit = new Kit("corridor");
  const { x0, x1, y1, z0, z1, wall } = CORRIDOR;
  const start = x0 + 0.3; // inside face of the studio's wall
  const end = x1 + 0.4;

  const concrete = lib.surface("concrete", C, { aoRadius: 0.9, aoStrength: 0.42, macro: 0.3, normalScale: 0.45, envMapIntensity: 0.5 });
  const ceilingMat = lib.surface("ceiling", C, { color: "#8f8a82", aoRadius: 0.9, aoStrength: 0.4, macro: 0.2, normalScale: 0.5, envMapIntensity: 0.4 });
  const limestone = lib.surface("limestone", C, { color: "#c2bcb2", normalScale: 0.45, aoRadius: 0.9, aoStrength: 0.5, macro: 0.3, envMapIntensity: 0.5 });
  const oak = lib.surface("oak", C, { color: "#9a8b78", aoRadius: 0.8, aoStrength: 0.6, macro: 0.3, envMapIntensity: 0.4 });
  const slabs = lib.surface("paving", C, { color: "#6d6255", roughness: 0.5, normalScale: 0.07, aoRadius: 0.7, aoStrength: 0.5, macro: 0.35, envMapIntensity: 0.35 });
  const dark = lib.plain(C, { color: "#1d1917", roughness: 0.34, metalness: 0 }, { macro: 0.4 });
  const bronze = lib.plain(C, { color: "#3a2f25", roughness: 0.34, metalness: 0.85 });

  /* ------------------------------------------------ floor and ceiling */
  // (the stone arches hide most of what is behind them, so they are drawn first: see `order` below)
  const floor = kit.boxes([{ min: [x0, -0.1, z0], max: [end, 0, z1] }], slabs, TILE.paving);
  const ceiling = kit.boxes([{ min: [x0, y1, z0 - wall], max: [end, y1 + 0.3, z1 + wall] }], ceilingMat, TILE.ceiling);
  const joists = kit.mesh(beams(start, end), oak);
  // dark stone let into the floor: a line along both sides, and a threshold under every arch
  const inlay: Box[] = [];
  for (const s of [-1, 1]) inlay.push({ min: [start, -0.02, s * 2.22 - 0.07], max: [end, 0.0025, s * 2.22 + 0.07] });
  for (const x of ARCHES.xs) inlay.push({ min: [x - 0.2, -0.02, z0], max: [x + 0.2, 0.003, z1] });
  kit.boxes(inlay, dark);
  const brass = lib.plain(C, { color: "#a07a45", roughness: 0.38, metalness: 0.9 });
  const strips: Box[] = [];
  for (const x of ARCHES.xs) for (const s of [-1, 1]) strips.push({ min: [x + s * 0.2 - 0.008, -0.02, z0], max: [x + s * 0.2 + 0.008, 0.0045, z1] });
  kit.boxes(strips, brass);

  /* ------------------------------------------------ the arches, and between them a foot of limestone */
  const vault = kit.mesh(arches(ARCHES.xs), limestone);
  const foot: Box[] = [];
  const cap: Box[] = [];
  const clear = (x: number) => OPENINGS.some((o) => Math.abs(o.x - x) < PANEL.half);
  const bays = [start, ...ARCHES.xs, end];
  for (let i = 0; i + 1 < bays.length; i++) {
    const [a, b] = [bays[i], bays[i + 1]];
    if (clear((a + b) / 2)) continue;
    for (const [zA, zB] of [[z0 - 0.01, z0 + 0.045], [z1 - 0.045, z1 + 0.01]]) {
      foot.push({ min: [a, 0, zA], max: [b, 1.02, zB] });
      cap.push({ min: [a, 1.02, zA < 0 ? zA : zA - 0.02], max: [b, 1.055, zA < 0 ? zB + 0.02 : zB] });
    }
  }
  const base = kit.boxes(foot, limestone, TILE.limestone);
  kit.boxes(cap, bronze);

  /* ------------------------------------------------ the plain wall; opposite each window, niches */
  const plain: Box[] = [{ min: [start, 0, z1 + PANEL.deep], max: [end, y1, z1 + wall] }];
  let from = start;
  for (const o of OPENINGS) {
    plain.push({ min: [from, 0, z1], max: [o.x - PANEL.half, y1, z1 + PANEL.deep] });
    from = o.x + PANEL.half;
  }
  plain.push({ min: [from, 0, z1], max: [end, y1, z1 + PANEL.deep] });
  const right = kit.boxes(plain, concrete, TILE.concrete);
  OPENINGS.forEach((o, i) => nicheWall(kit, lib, C, o.x, i + 1));

  /* ------------------------------------------------ the city side, with its three windows */
  const half = OPENING.w / 2;
  const city: Box[] = [];
  let cursor = start;
  for (const o of OPENINGS) {
    city.push({ min: [cursor, 0, z0 - wall], max: [o.x - half, y1, z0] });
    city.push({ min: [o.x - half, 0, z0 - wall], max: [o.x + half, OPENING.y0, z0] });
    city.push({ min: [o.x - half, OPENING.h, z0 - wall], max: [o.x + half, y1, z0] });
    cursor = o.x + half;
  }
  city.push({ min: [cursor, 0, z0 - wall], max: [end, y1, z0] });
  const left = kit.boxes(city, concrete, TILE.concrete);
  [vault, base, left, right, joists, floor, ceiling].forEach((mesh, order) => (mesh.renderOrder = order - 7));
  // stone benches facing the windows, with an oak seat
  kit.boxes(OPENINGS.map((o): Box => ({ min: [o.x - 2.4, 0, z1 - 0.42], max: [o.x + 2.4, 0.4, z1 + 0.01] })), limestone, TILE.limestone);
  kit.boxes(OPENINGS.map((o): Box => ({ min: [o.x - 2.44, 0.4, z1 - 0.46], max: [o.x + 2.44, 0.45, z1 + 0.01] })), oak, TILE.oak);

  // bronze linings, and one undivided sheet of glass: nothing may stand between the camera and the street
  const t = 0.06;
  const frames: Box[] = [];
  const glass = kit.own(glassMaterial(0.05));
  for (const o of OPENINGS) {
    const a = o.x - half;
    const b = o.x + half;
    const front = z0 + 0.02;
    const back = z0 - wall - 0.02;
    frames.push({ min: [a, OPENING.y0, back], max: [a + t, OPENING.h, front] }, { min: [b - t, OPENING.y0, back], max: [b, OPENING.h, front] });
    frames.push({ min: [a, OPENING.h - t, back], max: [b, OPENING.h, front] }, { min: [a, OPENING.y0, back], max: [b, OPENING.y0 + 0.03, front + 0.03] });
    kit.plane([o.x, (OPENING.y0 + OPENING.h) / 2, z0 - 0.21], [OPENING.w - 2 * t, OPENING.h - OPENING.y0], "+z", glass).renderOrder = 2;
  }
  // a handrail along the plain wall
  const rail: THREE.BufferGeometry[] = [];
  // (it stops at every arch)
  for (let i = 0; i + 1 < bays.length; i++) {
    const [a, b] = [bays[i] + 0.55, bays[i + 1] - 0.55];
    if (clear((a + b) / 2) || b - a < 1 || bays[i + 1] > x1 - 2) continue;
    rail.push(tubeBetween([a, 0.86, z1 - 0.13], [b, 0.86, z1 - 0.13], 0.02, 10));
    for (const x of [a + 0.35, (a + b) / 2, b - 0.35]) rail.push(tubeBetween([x, 0.86, z1 - 0.13], [x, 0.8, z1 - 0.03], 0.009, 6));
  }
  kit.mesh(merge(rail), bronze);
  kit.boxes(frames, bronze);

  /* ------------------------------------------------ the lines that call before each window, and its plaque */
  // a groove along the inside of the arches that call; dark until they do
  kit.mesh(merge(CALLING.flat().map((x) => archBand(x, 0.085, 0.004))), dark);
  const names = arabic ? PLAQUES.ar : PLAQUES.en;
  const cues = OPENINGS.map((o, i) => {
    const color = new THREE.Color(...CUE[i]);
    const a = o.x - half - 0.06;
    const b = o.x + half + 0.06;
    const top = OPENING.h + 0.06;
    const w = 0.022;
    const [near, far] = [z0 - 0.01, z0 + 0.012];
    const frame = merge([
      { min: [a - w, OPENING.y0, near], max: [a + w, top + w, far] },
      { min: [b - w, OPENING.y0, near], max: [b + w, top + w, far] },
      { min: [a, top - w, near], max: [b, top + w, far] },
    ].map((line) => boxGeometry(line as Box)));
    const lines = [...CALLING[i].map((x) => archBand(x, 0.045, 0.009)), frame].map((g) => {
      const glow = kit.own(glowMaterial(color, 4));
      glow.side = THREE.DoubleSide;
      const mesh = kit.mesh(g, glow, { receive: false });
      // the same line once more, upside down under the polished floor
      const mirror = kit.own(mirrorMaterial());
      const below = new THREE.Mesh(g, mirror);
      below.scale.y = -1;
      below.renderOrder = 3;
      kit.add(below);
      return { mesh, glow, below, mirror };
    });
    const isArabic = arabic && i !== 1;
    const plaque = kit.own(
      signTexture(
        [
          { text: `0${i + 1}`, font: FONT.display, size: 0.62, y: 0.56, x: 0.02, align: "left", weight: 700, stretch: "condensed" as CanvasFontStretch },
          { text: names[i], font: isArabic ? FONT.arabic : FONT.mono, size: isArabic ? 0.15 : 0.105, y: 0.82, x: 0.02, align: "left", weight: 500, tracking: isArabic ? "0px" : "4px", dir: isArabic ? "rtl" : "ltr" },
        ],
        { w: 1024, h: 512, color: "#ffffff" }
      )
    );
    const text = kit.own(glowMaterial(new THREE.Color(1, 0.9, 0.76), 1.1, plaque, true));
    kit.plane([o.x - half - 2.15, 1.72, z0 + 0.012], [2, 1], "+z", text);
    return { lines, text };
  });

  const burn = addTorches(kit, lib);

  // two low floor lamps by the far end, so the place where he stands is somewhere, not nowhere
  kit.mesh(merge([cylinderAt(x1 - 0.5, 0, z0 + 0.35, 0.05, 0.05, 0.5, 14), cylinderAt(x1 - 0.5, 0, z1 - 0.35, 0.05, 0.05, 0.5, 14)]), bronze);

  const update = () => {
    burn();
    cues.forEach((c, i) => {
      const calling = [world.cue1, world.cue2, world.cue3][i] > 0;
      c.lines.forEach((l, k) => {
        l.mesh.visible = l.below.visible = calling && CALL[k] > 0.004;
        if (!l.mesh.visible) return;
        setGlow(l.glow, CALL[k]);
        l.mirror.uniforms.uColor.value.copy(l.glow.color);
      });
      setGlow(c.text, world.lights * 0.55);
    });
  };

  return { kit, update };
}

export default function Corridor({ lib, arabic }: { lib: Library; arabic: boolean }) {
  const built = useMemo(() => buildCorridor(lib, arabic), [lib, arabic]);
  useEffect(() => () => built.kit.dispose(), [built]);
  const L = cameraTrack().labels;
  useFrame(({ camera }) => {
    if (built.kit.show(world.time < L.ROOM_READ + 0.2 || camera.position.x < HALL.x0)) built.update();
  });
  return <primitive object={built.kit.root} />;
}
