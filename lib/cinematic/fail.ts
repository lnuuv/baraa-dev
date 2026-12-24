import { FAIL_EVENT } from "@/lib/world";

/**
 * Drops back to the designed still version of the page (the same markup, without the 3D stage).
 * `forGood`: this browser cannot draw it at all, so the switch back to 3D is not offered either.
 */
export function failFilm(reason: unknown, forGood = false) {
  console.warn("cinematic: showing the still version of the page.", reason);
  document.documentElement.classList.remove("cine");
  if (forGood) document.documentElement.classList.remove("can-film");
  window.dispatchEvent(new Event(FAIL_EVENT));
}

/** Having the WebGL 2 classes is not the same as having a graphics card that will answer. */
export function canDraw(): boolean {
  if (answer === null) {
    try {
      const gl = document.createElement("canvas").getContext("webgl2");
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
      answer = Boolean(gl);
    } catch {
      answer = false;
    }
  }
  return answer;
}
let answer: boolean | null = null;
