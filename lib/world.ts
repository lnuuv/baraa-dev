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

  /** Tone-mapping exposure. */
  exposure: 1,
  /** 0 → 1: the corridor's torches light one after another. */
  lights: 0,
  /** 0 → 1: the light that comes from nowhere fades, until only the lamps are left (the corridor and its streets). */
  dark: 0,
  /** Light level of each street outside a window (0 dark … 1 fully lit). */
  p1: 0.4,
  p2: 0.4,
  p3: 0.4,
  /** 0 → 1: the coloured light that calls before each window. It runs only while the camera walks up to it. */
  cue1: 0,
  cue2: 0,
  cue3: 0,
  /** 0 → 1: the light on the wall at the far end. It is what makes the developer a silhouette. */
  back: 0,
  /** 0 → 1: the light on the developer. 0 = only a shadow. */
  reveal: 0,
  /** 0 → 1: his name lights up on the wall behind him. */
  name: 0,
  /** 0 → 1: weight of the pointer light on the developer. */
  spot: 0,
  /** 0 → 1: he runs away like sand, from the feet upwards. */
  sand: 0,
  /** 0 → 1: the wall cracks (first half, joint by joint) and its middle bursts open towards the visitor (second half). */
  wall: 0,
  /** 0 → 1 while the camera visits the stones that hang in the air. */
  visit: 0,
  /** 0 → 1: everything that hangs in the air comes down. */
  rubble: 0,
  /** 0 → 1: the final room's light. */
  hall: 0,
  /** 0 → 1: the camera stands at the wall, perfectly still (the writing is read here). */
  reading: 0,
  /** 0 → 1 along the writing on the wall. */
  read: 0,
  /** 0 → 1: "from empty plot to open door" is on the wall (it lights the model on the plinth). */
  model: 0,
  /** 0 → 1: the light finds the exit door; then it swings open. */
  exitLight: 0,
  exitDoor: 0,
  /** 0 → 1: the lamps in the garden lane, and the studio's back door (both rest while the lane is closed). */
  lane: 0,
  backDoor: 0,

  /** Pointer in normalised device coordinates over the film stage. */
  pointer: { x: 0, y: 0, active: false, touch: false, last: 0 },

  /** Ambient motion (breathing, traffic, pulses, drifting dust) is paused by the visitor. */
  paused: false,
  /** Seconds of ambient motion so far. Stands still while `paused`. */
  clock: 0,

  /** Rendering tier picked at start (may be lowered at runtime). */
  tier: "balanced" as Tier,
  /** Which build stage the world has reached (progressive loading). */
  stage: 0,
  /** Set by the canvas once it has rendered its first frame. */
  ready: false,
  /** Set once the opening title has opened. */
  revealed: false,
};

export type World = typeof world;

export const REVEAL_EVENT = "film:reveal";
export const READY_EVENT = "film:ready";
export const STAGE_EVENT = "film:stage";
export const FAIL_EVENT = "film:fail";
/** The visitor picked the 3D film or the simple page (lib/view.ts). */
export const VIEW_EVENT = "film:view";
/** The visitor paused or resumed ambient motion. */
export const MOTION_EVENT = "film:motion";
