/**
 * What is heard where. Pure data: the player (lib/sound/player.ts) reads it against the film's timeline.
 *
 * - `air`: the quiet base under the whole film, a little more open or closed in every scene.
 * - `loops`: the sound of a place, for as long as the camera is there.
 * - `shots`: single sounds, each at one moment. They play on the way forward only.
 *
 * Gains are in decibels, on files that all have the same loudness. Albaraa chose every sound and these
 * levels by ear, so change them only with him. Where the files come from: assets/sounds/README.md.
 */
import { BURST, SHOTS } from "@/lib/cinematic/shots";
import { STONES, stoneLabel } from "@/lib/cinematic/stones";

// written out one by one, so the build finds them and gives every version of a file its own address
export const FILES = {
  "air-city": new URL("../../assets/sounds/air-city.mp3", import.meta.url).href,
  "air-studio": new URL("../../assets/sounds/air-studio.mp3", import.meta.url).href,
  "air-marj": new URL("../../assets/sounds/air-marj.mp3", import.meta.url).href,
  "air-agency": new URL("../../assets/sounds/air-agency.mp3", import.meta.url).href,
  "air-yours": new URL("../../assets/sounds/air-yours.mp3", import.meta.url).href,
  "air-figure": new URL("../../assets/sounds/air-figure.mp3", import.meta.url).href,
  "air-hall": new URL("../../assets/sounds/air-hall.mp3", import.meta.url).href,
  "air-room": new URL("../../assets/sounds/air-room.mp3", import.meta.url).href,
  city: new URL("../../assets/sounds/city.mp3", import.meta.url).href,
  studio: new URL("../../assets/sounds/studio.mp3", import.meta.url).href,
  keyboard: new URL("../../assets/sounds/keyboard.mp3", import.meta.url).href,
  fire: new URL("../../assets/sounds/fire.mp3", import.meta.url).href,
  shop: new URL("../../assets/sounds/shop.mp3", import.meta.url).href,
  "shop-door": new URL("../../assets/sounds/shop-door.mp3", import.meta.url).href,
  "call-centre": new URL("../../assets/sounds/call-centre.mp3", import.meta.url).href,
  neon: new URL("../../assets/sounds/neon.mp3", import.meta.url).href,
  figure: new URL("../../assets/sounds/figure.mp3", import.meta.url).href,
  sand: new URL("../../assets/sounds/sand.mp3", import.meta.url).href,
  "knock-1": new URL("../../assets/sounds/knock-1.mp3", import.meta.url).href,
  "knock-2": new URL("../../assets/sounds/knock-2.mp3", import.meta.url).href,
  "knock-3": new URL("../../assets/sounds/knock-3.mp3", import.meta.url).href,
  "knock-4": new URL("../../assets/sounds/knock-4.mp3", import.meta.url).href,
  "knock-5": new URL("../../assets/sounds/knock-5.mp3", import.meta.url).href,
  "wall-falls": new URL("../../assets/sounds/wall-falls.mp3", import.meta.url).href,
  stones: new URL("../../assets/sounds/stones.mp3", import.meta.url).href,
  lamp: new URL("../../assets/sounds/lamp.mp3", import.meta.url).href,
  "stone-1": new URL("../../assets/sounds/stone-1.mp3", import.meta.url).href,
  "stone-2": new URL("../../assets/sounds/stone-2.mp3", import.meta.url).href,
  room: new URL("../../assets/sounds/room.mp3", import.meta.url).href,
  door: new URL("../../assets/sounds/door.mp3", import.meta.url).href,
  "step-1": new URL("../../assets/sounds/step-1.mp3", import.meta.url).href,
  "step-2": new URL("../../assets/sounds/step-2.mp3", import.meta.url).href,
  "step-3": new URL("../../assets/sounds/step-3.mp3", import.meta.url).href,
  "step-4": new URL("../../assets/sounds/step-4.mp3", import.meta.url).href,
} as const;
export type SoundFile = keyof typeof FILES;

/** A stretch of the timeline. The sound fades over `fade` units around each end. */
export interface Stretch {
  from: number;
  to: number;
  fade: number;
}

export interface Loop {
  file: SoundFile;
  /** Length of one round. Each file carries 0.2 s of itself before and after it (`PAD`), so it repeats without a gap. */
  seconds: number;
  /** One gain for all stretches, or one for each. */
  gain: number;
  stretches: Stretch[];
  /** Heard only while the picture moves: the sand stands still when the scroll does. */
  moving?: true;
  /** Heard once when the place is reached, before its loop has anything to say. The place then fades with time, not with the scroll. */
  opening?: { file: SoundFile; gain: number };
}

export interface Single {
  file: SoundFile;
  gain: number;
  at: number;
  /** Sounds of one group do not pile up: a new stone hushes the one before, and quick blows leave some out. */
  group?: "stone" | "wall";
}

export const PAD = 0.2;
/** Over everything: the level of the page on which the sounds were chosen. */
export const MASTER = 2.7;
/** Steps in the corridor: metres apart, and never faster than a calm walk however fast the page is scrolled. */
export const STEPS = { files: ["step-1", "step-2", "step-3", "step-4"], gain: -9, metres: 0.75, seconds: 0.58 } as const;

export function score(L: Record<string, number>) {
  const hold = (label: string) => SHOTS.find((s) => s.label === label)?.hold ?? 0;
  const between = (from: number, to: number, fade: number): Stretch => ({ from, to, fade });

  // a place outside a window is heard from the moment the camera turns to it until it has turned away
  const visit = (id: string) => ({ from: L[`${id}_ARRIVE`] + hold(`${id}_ARRIVE`) + 0.4, to: L[`${id}_RETURN`] + hold(`${id}_RETURN`) + 0.6 });
  const [marj, agency, yours] = ["MARJ", "AGENCY", "YOURS"].map(visit);

  const leaveCity = L.WINDOW_REVEAL + 0.4;
  const corridor = L.CORRIDOR_ENTER - 0.8;
  const figure = L.CHARACTER_REVEAL - 1.2;
  const burst = L.WALL_BREAK + BURST;
  const hang = L.WALL_BREAK + hold("WALL_BREAK");
  const backHome = L.STUDIO_WINDOW + 0.4;

  /** The scenes in order. The one before fades out while the next fades in. */
  const scenes: [file: SoundFile, from: number, gain: number][] = [
    ["air-city", -Infinity, -13],
    ["air-studio", leaveCity, -15],
    ["air-marj", marj.from, -13],
    ["air-studio", marj.to, -15],
    ["air-agency", agency.from, -13],
    ["air-studio", agency.to, -15],
    ["air-yours", yours.from, -13],
    ["air-studio", yours.to, -15],
    ["air-figure", figure, -13],
    ["air-hall", burst, -13],
    ["air-room", L.ROOM_ENTER, -13],
    ["air-studio", L.DOORWAY, -15],
    ["air-city", backHome, -13],
  ];
  const air: Loop[] = [];
  scenes.forEach(([file, from, gain], i) => {
    const stretch = between(from, scenes[i + 1]?.[1] ?? Infinity, 1);
    const known = air.find((a) => a.file === file);
    if (known) known.stretches.push(stretch);
    else air.push({ file, seconds: 24, gain, stretches: [stretch] });
  });

  // the studio and the corridor share one soft background. Between the windows the corridor is back
  const walks = [between(corridor, marj.from, 1), between(marj.to, agency.from, 1), between(agency.to, yours.from, 1), between(yours.to, figure, 1)];
  const loops: Loop[] = [
    { file: "city", seconds: 48, gain: -8, stretches: [between(-Infinity, leaveCity, 1.4), between(backHome, Infinity, 1.2)] },
    { file: "studio", seconds: 24, gain: -15, stretches: [between(leaveCity, marj.from, 1), ...walks.slice(1), between(L.DOORWAY, backHome, 1)] },
    { file: "keyboard", seconds: 40, gain: -9, stretches: [between(leaveCity, corridor, 1.2), between(L.DOORWAY, backHome, 1)] },
    { file: "fire", seconds: 44, gain: -9, stretches: walks },
    { file: "shop", seconds: 30, gain: -13, stretches: [between(marj.from, marj.to, 0.8)], opening: { file: "shop-door", gain: -12 } },
    { file: "call-centre", seconds: 48, gain: -7, stretches: [between(agency.from, agency.to, 0.8)] },
    { file: "neon", seconds: 24, gain: -5, stretches: [between(yours.from, yours.to, 0.8)] },
    { file: "sand", seconds: 6, gain: -7, stretches: [between(L.CHARACTER_SAND, L.CHARACTER_SAND + hold("CHARACTER_SAND"), 0.5)], moving: true },
    { file: "stones", seconds: 30, gain: -13, stretches: [between(hang, L.ROOM_ENTER, 1)] },
    { file: "lamp", seconds: 30, gain: -17, stretches: [between(hang, L.ROOM_ENTER, 1)] },
    { file: "room", seconds: 24, gain: -13, stretches: [between(L.ROOM_ENTER, L.DOORWAY, 1.2)] },
  ];

  // somebody knocks on the wall from the other side: once unseen, then with every crack (`uWall` in
  // materials/arch.ts opens them at 0.03, 0.17 and 0.31 of the way to 1), and then it gives way
  const crack = (wall: number) => L.WALL_BREAK - 0.35 + (wall / 0.5) * (BURST + 0.35);
  const blows: [SoundFile, number][] = [
    ["knock-1", crack(-0.07)],
    ["knock-2", crack(0.03)],
    ["knock-3", crack(0.17)],
    ["knock-4", crack(0.31)],
    ["knock-5", crack(0.42)],
    ["wall-falls", burst + 0.12],
  ];
  const shots: Single[] = [
    { file: "figure", gain: -4, at: L.CHARACTER_REVEAL - 1.5 },
    ...blows.map(([file, at]): Single => ({ file, gain: -5, at, group: "wall" })),
    ...STONES.map((s, i): Single => ({ file: i % 2 ? "stone-2" : "stone-1", gain: -8, at: L[stoneLabel(s.id)] - (i ? 0.6 : 1), group: "stone" })),
    { file: "door", gain: -5, at: L.DOOR_FACE - 0.7 },
  ];

  return { loops: [...air, ...loops], shots, steps: { from: L.CORRIDOR_TURN, to: L.CHARACTER_REVEAL } };
}
