"use client";
import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { OPENINGS } from "@/lib/cinematic/layout";
import { TIERS, type Tier } from "@/lib/cinematic/quality";
import { Kit } from "../kit";
import type { Library } from "../materials/library";
import { buildAgency } from "./projects/agency";
import { buildDairy } from "./projects/dairy";
import { buildSite } from "./projects/site";

/** The three worlds behind the corridor's display openings. */
export default function ProjectWorlds({ lib, tier, arabic }: { lib: Library; tier: Tier; arabic: boolean }) {
  const details = TIERS[tier].details;
  const built = useMemo(() => {
    const kit = new Kit("projects");
    const [dairy, agency, site] = OPENINGS;
    const updates = [buildDairy(kit, lib, dairy.x, arabic, details), buildAgency(kit, lib, agency.x), buildSite(kit, lib, site.x, arabic, details)];
    return { kit, updates };
  }, [lib, arabic, details]);
  useEffect(() => () => built.kit.dispose(), [built]);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    for (const u of built.updates) u(t);
  });
  return <primitive object={built.kit.root} />;
}
