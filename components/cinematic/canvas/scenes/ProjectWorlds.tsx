"use client";
import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { cameraTrack } from "@/lib/cinematic/camera";
import { CORRIDOR, OPENINGS, STREET, ZONE } from "@/lib/cinematic/layout";
import { TIERS, type Tier } from "@/lib/cinematic/quality";
import { world } from "@/lib/world";
import { Kit } from "../kit";
import { activeStreet } from "../lights";
import type { Library } from "../materials/library";
import { buildAgency } from "./projects/agency";
import { buildDairy } from "./projects/dairy";
import { buildSite } from "./projects/site";
import { buildStreet } from "./projects/street";

/**
 * The three streets outside the corridor's windows, each with the building its window is about.
 * Only the street that can be seen is drawn.
 */
export default function ProjectWorlds({ lib, tier, arabic }: { lib: Library; tier: Tier; arabic: boolean }) {
  const details = TIERS[tier].details;
  const built = useMemo(() => {
    const kits: Kit[] = [];
    const streets = OPENINGS.map((o, i) => {
      const group = new THREE.Group();
      // local (x, z) → world (2·cx − x, −z): the street faces the window
      group.rotation.y = Math.PI;
      group.position.x = 2 * o.x;
      const zone = [ZONE.dairy, ZONE.agency, ZONE.site][i];
      const street = new Kit(`street-${o.id}`);
      buildStreet(street, lib, o.x, zone, 11 + i * 37, details, i === 2);
      const building = new Kit(o.id);
      const update =
        i === 0 ? buildDairy(building, lib, o.x, arabic, details) : i === 1 ? buildAgency(building, lib, o.x) : buildSite(building, lib, o.x, arabic, details);
      building.root.position.z = STREET.front;
      group.add(street.root, building.root);
      kits.push(street, building);
      return { group, update };
    });
    return { streets, kits };
  }, [lib, arabic, details]);
  useEffect(() => () => built.kits.forEach((k) => k.dispose()), [built]);

  const L = cameraTrack().labels;
  useFrame(({ camera }) => {
    // not before the camera itself is in the corridor: from the studio the first street would stand,
    // dark, in the window that looks out over the city
    const on = camera.position.x > CORRIDOR.x0 + 0.6 && world.time > L.CORRIDOR_TURN && world.time < L.CHARACTER_REVEAL ? activeStreet() : -1;
    built.streets.forEach((s, i) => {
      s.group.visible = i === on;
      if (i === on) s.update();
    });
  });
  return (
    <>
      {built.streets.map((s, i) => (
        <primitive key={OPENINGS[i].id} object={s.group} />
      ))}
    </>
  );
}
