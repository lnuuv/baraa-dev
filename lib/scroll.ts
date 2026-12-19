import type Lenis from "lenis";

/** The one smooth-scroll instance, so dialogs can pause it. Null under reduced motion. */
let instance: Lenis | null = null;

export const setLenis = (l: Lenis | null) => {
  instance = l;
};

export const getLenis = () => instance;
