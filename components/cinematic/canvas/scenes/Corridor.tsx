"use client";
import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { cameraTrack } from "@/lib/cinematic/camera";
import { CORRIDOR, HALL, OPENING, OPENINGS, ZONE } from "@/lib/cinematic/layout";
import { world } from "@/lib/world";
import { cylinderAt, tubeBetween, merge, type Box } from "../geometry";
import { Kit } from "../kit";
import { CUE, flash } from "../lights";
import { glassMaterial, glowMaterial, setGlow, type Library } from "../materials/library";
import { FONT, signTexture } from "../materials/signs";
import { TILE } from "../materials/textures";
import { addTorches } from "../torches";

const C = ZONE.corridor | ZONE.figure;

/** What each window's plaque says. */
const PLAQUES = {
  en: ["AL-BAN MARJ AL-HAMAM", "AM AGENCY", "YOUR BUILD"],
  ar: ["ألبان مرج الحمام", "AM AGENCY", "مشروعك"],
};

/**
 * The corridor: ninety metres of board-formed concrete over a polished screed floor. On the city side
 * three tall windows, each with a numbered plaque, a concrete bench facing it, and a warning light
 * around the reveal that flashes in the window's own colour while the camera walks up, and at no other
 * time. Torches on both walls light one after another as the camera turns in.
 */
function buildCorridor(lib: Library, arabic: boolean) {
  const kit = new Kit("corridor");
  const { x0, x1, y1, z0, z1, wall } = CORRIDOR;
  const start = x0 + 0.3; // inside face of the studio's wall
  const end = x1 + 0.4;

  const concrete = lib.surface("concrete", C, { aoRadius: 0.9, aoStrength: 0.42, macro: 0.22 });
  const ceilingMat = lib.surface("ceiling", C, { aoRadius: 0.9, aoStrength: 0.4, macro: 0.2 });
  const screed = lib.surface("screed", C, { aoRadius: 0.7, aoStrength: 0.5, envMapIntensity: 1.3 });
  const bronze = lib.plain(C, { color: "#3a2f25", roughness: 0.34, metalness: 0.85 });

  /* ------------------------------------------------ floor, ceiling, the plain wall */
  kit.boxes([{ min: [x0, -0.1, z0], max: [end, 0, z1] }], screed, TILE.screed);
  kit.boxes([{ min: [x0, y1, z0 - wall], max: [end, y1 + 0.3, z1 + wall] }], ceilingMat, TILE.ceiling);
  kit.boxes([{ min: [start, 0, z1], max: [end, y1, z1 + wall] }], concrete, TILE.concrete);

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
  // concrete benches facing the windows, against the plain wall
  for (const o of OPENINGS) city.push({ min: [o.x - 2.2, 0, z1 - 0.46], max: [o.x + 2.2, 0.44, z1 + 0.01] });
  kit.boxes(city, concrete, TILE.concrete);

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
  const stops = [start + 0.6, ...OPENINGS.flatMap((o) => [o.x - 2.6, o.x + 2.6]), x1 - 8];
  for (let i = 0; i < stops.length; i += 2) {
    rail.push(tubeBetween([stops[i], 0.98, z1 - 0.09], [stops[i + 1], 0.98, z1 - 0.09], 0.02, 10));
    for (let x = stops[i] + 0.3; x < stops[i + 1]; x += 2.4) rail.push(tubeBetween([x, 0.98, z1 - 0.09], [x, 0.94, z1], 0.009, 6));
  }
  kit.mesh(merge(rail), bronze);
  kit.boxes(frames, bronze);

  /* ------------------------------------------------ each window's warning light and its plaque */
  const names = arabic ? PLAQUES.ar : PLAQUES.en;
  const cues = OPENINGS.map((o, i) => {
    const line = kit.own(glowMaterial(new THREE.Color(...CUE[i]), 5));
    const w = 0.025;
    const a = o.x - half - 0.07;
    const b = o.x + half + 0.07;
    const top = OPENING.h + 0.07;
    kit.boxes(
      [
        { min: [a - w, 0, z0 - 0.01], max: [a, top + w, z0 + 0.006] },
        { min: [b, 0, z0 - 0.01], max: [b + w, top + w, z0 + 0.006] },
        { min: [a, top, z0 - 0.01], max: [b, top + w, z0 + 0.006] },
        // the line runs on across the floor: a threshold that says "stop here"
        { min: [a - w, 0.001, z0], max: [a, 0.004, z1] },
        { min: [b, 0.001, z0], max: [b + w, 0.004, z1] },
      ],
      line
    );
    // two beacons on the lintel, one at each side of the window: a dark lens until they flash
    const lens = [a + 0.2, b - 0.2].map((x) => cylinderAt(x, top + 0.13, z0 + 0.075, 0.052, 0.045, 0.12, 18));
    kit.mesh(merge(lens), line);
    kit.mesh(merge([a + 0.2, b - 0.2].map((x) => cylinderAt(x, top + 0.095, z0 + 0.075, 0.062, 0.062, 0.035, 18))), bronze);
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
    kit.plane([o.x - half - 1.75, 1.75, z0 + 0.012], [2.4, 1.2], "+z", text);
    return { line, text };
  });

  const burn = addTorches(kit, lib);

  // two low floor lamps by the far end, so the place where he stands is somewhere, not nowhere
  kit.mesh(merge([cylinderAt(x1 - 0.5, 0, z0 + 0.35, 0.05, 0.05, 0.5, 14), cylinderAt(x1 - 0.5, 0, z1 - 0.35, 0.05, 0.05, 0.5, 14)]), bronze);

  const update = () => {
    burn();
    const on = flash();
    cues.forEach((c, i) => {
      setGlow(c.line, [world.cue1, world.cue2, world.cue3][i] * on);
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
