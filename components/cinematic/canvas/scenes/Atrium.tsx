"use client";
import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { HALL, ZONE } from "@/lib/cinematic/layout";
import { world } from "@/lib/world";
import { Kit } from "../kit";
import { glowMaterial, setGlow, type Library } from "../materials/library";
import { TILE } from "../materials/textures";

/**
 * The hall the corridor opens into: tall, pale and bright — limestone floor, warm white plaster,
 * a skylight and one vertical light slot on the far wall. The film ends here, and the page
 * continues in the same light.
 */
function buildAtrium(lib: Library) {
  const kit = new Kit("atrium");
  const Z = ZONE.hall;
  const { x0, x1, z0, z1, y1 } = HALL;
  const plaster = lib.surface("plaster", Z, { color: "#f3eee6", aoRadius: 1.6, aoStrength: 0.55 });
  const stone = lib.surface("limestone", Z, { color: "#f2ebdf", envMapIntensity: 1.2, aoRadius: 1.2, aoStrength: 0.6 });

  kit.boxes([{ min: [x0 - 0.3, -0.1, z0], max: [x1, 0, z1] }], stone, TILE.limestone);
  kit.boxes(
    [
      { min: [x1, 0, z0 - 0.3], max: [x1 + 0.3, y1, -0.45] },
      { min: [x1, 0, 0.45], max: [x1 + 0.3, y1, z1 + 0.3] },
      { min: [x0 - 0.3, 0, z0 - 0.3], max: [x1, y1, z0] },
      { min: [x0 - 0.3, 0, z1], max: [x1, y1, z1 + 0.3] },
    ],
    plaster,
    TILE.plaster
  );
  // ceiling with a skylight
  const sk = { x0: 64, x1: 83, z0: -5.5, z1: 5.5 };
  kit.boxes(
    [
      { min: [x0 - 0.3, y1, z0 - 0.3], max: [x1 + 0.3, y1 + 0.3, sk.z0] },
      { min: [x0 - 0.3, y1, sk.z1], max: [x1 + 0.3, y1 + 0.3, z1 + 0.3] },
      { min: [x0 - 0.3, y1, sk.z0], max: [sk.x0, y1 + 0.3, sk.z1] },
      { min: [sk.x1, y1, sk.z0], max: [x1 + 0.3, y1 + 0.3, sk.z1] },
    ],
    plaster,
    TILE.plaster
  );
  const skyGlow = kit.own(glowMaterial("#fff3e2", 4.5));
  kit.plane([(sk.x0 + sk.x1) / 2, y1 + 0.2, 0], [sk.x1 - sk.x0, sk.z1 - sk.z0], "-y", skyGlow);
  // the vertical slot in the far wall
  const slotGlow = kit.own(glowMaterial("#fff1dc", 6));
  kit.plane([x1 + 0.2, y1 / 2, 0], [0.9, y1], "-x", slotGlow);
  // a long limestone bench
  kit.boxes([{ min: [73, 0, -8.6], max: [81, 0.45, -7.6] }], stone, TILE.limestone);

  const update = () => {
    const k = 0.25 + 0.75 * world.hall;
    setGlow(skyGlow, k);
    setGlow(slotGlow, k);
  };
  return { kit, update };
}

export default function Atrium({ lib }: { lib: Library }) {
  const built = useMemo(() => buildAtrium(lib), [lib]);
  useEffect(() => () => built.kit.dispose(), [built]);
  useFrame(() => built.update());
  return <primitive object={built.kit.root} />;
}
