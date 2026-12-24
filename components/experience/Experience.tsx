"use client";
import type { Copy } from "@/content/copy";
import Cursor from "./Cursor";
import Hud from "./Hud";
import Preloader from "./Preloader";
import SceneManager from "./SceneManager";
import Sound from "./Sound";
import ViewControls from "./ViewControls";

/**
 * Everything that makes the page a film rather than a document: the opening title, the HUD, the
 * cursor, the scroll choreography and the sound. The 3D stage itself lives inside the film section
 * (components/cinematic). The content is server-rendered HTML and works without any of this.
 */
export default function Experience({ t, ar }: { t: Copy; ar: boolean }) {
  return (
    <>
      <Preloader t={t.preloader} />
      <Hud t={t.hud} film={t.film.beats} />
      <ViewControls t={t.controls} />
      <Cursor />
      <SceneManager ar={ar} />
      <Sound />
    </>
  );
}
