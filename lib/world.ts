/**
 * The shared state of the cinematic world.
 *
 * Scroll timelines (DOM side) write targets here; the WebGL world reads them every frame
 * and eases toward them. A plain mutable object on purpose: nothing here should ever
 * cause a React render.
 */
export const SCENES = [
  { id: "hero", formation: 0, dim: 1 },
  { id: "manifesto", formation: 0, dim: 0.55 },
  { id: "work", formation: 1, dim: 0.85 },
  { id: "services", formation: 2, dim: 0.9 },
  { id: "process", formation: 3, dim: 0.85 },
  { id: "about", formation: 4, dim: 0.75 },
  { id: "contact", formation: 5, dim: 1 },
] as const;

export type SceneId = (typeof SCENES)[number]["id"];

export const world = {
  /** Formation index as a float: 1.5 is halfway between the two windows and the building. */
  scene: 0,
  /** Overall brightness, lowered behind text-heavy scenes so copy stays readable. */
  dim: 1,
  /** 0 → 1 as the city switches on after the preloader. */
  ignite: 0,
  /** Camera push into the hillside during the manifesto. */
  dolly: 0,
  /** Which project window is lit: 0 = first, 1 = second. */
  focus: 0,
  /** Floors of the building that are switched on (0–5). */
  floor: 0,
  /** How far the door is open (0–1). */
  open: 0,
  /** Contact lamp brightness, from how much of the form is filled (0–1). */
  glow: 0,
  /** Landmark hovered in the hero: 0 none, 1 Marj Al-Hamam, 2 AM Agency, 3 the empty plot. */
  hover: 0,
  /** Scroll speed from the smooth scroller, about −1 … 1 (negative is up). Stretches the light as you scroll fast. */
  velocity: 0,
  /** 0 → 1: quiets the formations while long text sits on top of them. */
  mute: 0,
  /** Pointer in normalised device coordinates. */
  pointer: { x: 0, y: 0, active: false },
  /** Index into SCENES of the scene that owns the screen, for the HUD. */
  current: 0,
  /** Set by the canvas once it has rendered its first frame. */
  ready: false,
  /** Set once the preloader has opened. */
  revealed: false,
  /** Ask the canvas for a new frame (used when the render loop is on demand). */
  invalidate: () => {},
};

export const REVEAL_EVENT = "lights:reveal";
export const READY_EVENT = "lights:ready";
