/**
 * The shared state of the cinematic world.
 *
 * The scroll timeline (DOM side) writes here; the WebGL world reads it every frame.
 * A plain mutable object on purpose: nothing here should ever cause a React render.
 */
import type { Tier } from "@/lib/cinematic/quality";

export const world = {
  /** Current time of the master film timeline (scrubbed by scroll). The camera is a pure function of it. */
  time: 0,
  /** 0 → 1 across the whole film. */
  progress: 0,
  /** Index of the film beat that owns the screen (for the progress readout). */
  beat: 0,

  /** Tone-mapping exposure. Rises as the corridor opens into the bright hall. */
  exposure: 1,
  /** 0 → 1: the corridor's ceiling lights switch on one after another. */
  lights: 0,
  /** 0 → 1: the halo-lit name sign behind the developer. */
  name: 0,
  /** 0 → 1: weight of the pointer torch on the developer. */
  spot: 0,
  /** 0 → 1: the corridor lights nearest the developer dim, so the torch has the stage. */
  focus: 0,
  /** 0 → 1: the end wall slides open. */
  doors: 0,
  /** 0 → 1: the bright hall beyond the corridor. */
  hall: 0,
  /** Light level of each project world (0 dark … 1 fully lit). */
  p1: 0.55,
  p2: 0.55,
  p3: 0.55,
  /** Pointer in normalised device coordinates over the film stage. */
  pointer: { x: 0, y: 0, active: false, touch: false, last: 0 },

  /** Rendering tier picked at start (may be lowered at runtime). */
  tier: "balanced" as Tier,
  /** Which build stage the world has reached (progressive loading). */
  stage: 0,
  /** Set by the canvas once it has rendered its first frame. */
  ready: false,
  /** Set once the opening title has opened. */
  revealed: false,
  /** Ask the canvas for a new frame (used when the render loop is on demand). */
  invalidate: () => {},
};

export const REVEAL_EVENT = "film:reveal";
export const READY_EVENT = "film:ready";
export const STAGE_EVENT = "film:stage";
export const FAIL_EVENT = "film:fail";
