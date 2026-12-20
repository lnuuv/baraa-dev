"use client";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import type { Copy } from "@/content/copy";
import { useMediaQuery, useReducedMotion } from "@/hooks/useMediaQuery";
import { useWebGL } from "@/hooks/useWebGL";
import Cursor from "./Cursor";
import Hud from "./Hud";
import Preloader from "./Preloader";
import SceneManager from "./SceneManager";

// The WebGL world is the heaviest part of the page: never on the server, loaded after hydration.
const CanvasScene = dynamic(() => import("@/components/three/CanvasScene"), { ssr: false });

/**
 * Everything that makes the page a film rather than a document: the fixed light-world behind
 * the content, the opening title, the HUD, the cursor and the scroll choreography.
 * The content itself is server-rendered HTML and works without any of this.
 */
export default function Experience({ t, ar }: { t: Copy; ar: boolean }) {
  const webgl = useWebGL();
  const still = useReducedMotion();
  const small = useMediaQuery("(max-width: 899px)");
  const [lost, setLost] = useState(false);
  const show = webgl && !lost;

  useEffect(() => {
    document.documentElement.classList.toggle("webgl", show);
  }, [show]);

  return (
    <>
      <div className="atmos" aria-hidden="true" />
      {show && (
        <div className="world" aria-hidden="true">
          <CanvasScene count={small ? 6500 : 15000} still={still} halo={!small} onLost={() => setLost(true)} />
        </div>
      )}
      <div className="rays" data-rays aria-hidden="true" />
      <Preloader t={t.preloader} />
      <Hud t={t.hud} />
      <Cursor />
      <SceneManager ar={ar} />
    </>
  );
}
