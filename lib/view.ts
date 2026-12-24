import { VIEW_EVENT } from "@/lib/world";

/**
 * Which version of the page this visit gets: the 3D film, or the simple page with pictures from it.
 * It is asked once at the start of a visit (components/experience/EntryChoice.tsx) and kept for that
 * visit; the boot script in components/RootDocument.tsx reads it back before the first paint.
 * `html.choosing` while the question is open, `html.cine` for the film, neither for the simple page.
 */
export type View = "film" | "simple";

const KEY = "view";

/** Remembers the choice: for this visit, and as the default for a link straight into the page (#work …). */
export function rememberView(view: View) {
  for (const store of ["sessionStorage", "localStorage"] as const) {
    try {
      window[store].setItem(KEY, view);
    } catch {
      /* private mode: the choice simply lasts for this page */
    }
  }
}

export const isChoosing = () => document.documentElement.classList.contains("choosing");
export const isCine = () => document.documentElement.classList.contains("cine");

/** Answers the question: the page becomes the chosen version, without a reload. */
export function chooseView(view: View) {
  rememberView(view);
  document.documentElement.classList.toggle("cine", view === "film");
  document.documentElement.classList.remove("choosing");
  window.dispatchEvent(new Event(VIEW_EVENT));
}

/** Runs `fn` as soon as the version is known: now, or once the visitor has chosen. Returns the way to call it off. */
export function whenChosen(fn: () => void): () => void {
  if (!isChoosing()) {
    fn();
    return () => {};
  }
  window.addEventListener(VIEW_EVENT, fn, { once: true });
  return () => window.removeEventListener(VIEW_EVENT, fn);
}
