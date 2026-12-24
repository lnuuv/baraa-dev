/**
 * The stones that carry the services.
 *
 * The middle of the wall behind the developer bursts open towards the visitor, time all but stops, and
 * seven large pieces of it hang in the air in a ring around the hole. The camera stands still and visits
 * them one after another with its lens; each has a service written on it. The writing is ordinary HTML
 * (components/cinematic/StoneText.tsx) laid onto the front of its stone, like the writing in the room.
 *
 * Their order is the order of the visit, and of PLACES in scripts/film/wall.py, which cuts them out.
 */
import * as THREE from "three";
import { WALL } from "./layout";

/** Where the camera stands from the first crack until the last stone has been read. */
export const WATCH = [87.9, 1.62, 0] as const;

/** The part of a stone's front that can be written on, in metres. */
export const FACE = { w: 0.84, h: 0.52 } as const;

/** The lens for one stone. `wide` keeps it nearly as wide as an upright phone. */
export const CLOSE = { fov: 13, wide: 1.05 } as const;

interface Stone {
  id: string;
  /** Where it hangs, seen from the visitor: metres to the right and up at REACH metres, and how far away it really is. */
  right: number;
  up: number;
  away: number;
  /** How far it is turned out of the visitor's sight line, in degrees: about the vertical, forwards, sideways. */
  tilt: readonly [yaw: number, pitch: number, roll: number];
}
const REACH = 4.2;

export const STONES: readonly Stone[] = [
  { id: "services", right: -0.82, up: 0.98, away: 4.0, tilt: [5, 3, 2] },
  { id: "database", right: 0.8, up: 1.0, away: 4.5, tilt: [-6, 2, -3] },
  { id: "interface", right: 1.64, up: 0.2, away: 4.1, tilt: [-5, -3, 2] },
  { id: "design", right: 1.22, up: -0.64, away: 3.8, tilt: [-4, -4, -2] },
  { id: "websites", right: 0.0, up: -0.86, away: 4.3, tilt: [4, -4, 2] },
  { id: "apps", right: -1.24, up: -0.62, away: 4.4, tilt: [6, -3, -2] },
  { id: "security", right: -1.66, up: 0.2, away: 4.0, tilt: [5, 2, 3] },
];

export type StoneId = "services" | "database" | "interface" | "design" | "websites" | "apps" | "security";

/** The film's label of the visit to a stone. */
export const stoneLabel = (id: string) => `STONE_${id.toUpperCase()}`;

/** The world position of the middle of a hanging stone. */
export const stoneAt = ({ right, up, away }: Stone): readonly [number, number, number] => [WATCH[0] + away, WATCH[1] + (up * away) / REACH, WATCH[2] + (right * away) / REACH];

/** The same in the wall's own coordinates (x away from the corridor, y up, z along it), with how it is turned there. */
export function stoneHang(stone: Stone) {
  const at = new THREE.Vector3(...stoneAt(stone));
  // x points away from the visitor, y up, z to the right
  const x = at.clone().sub(new THREE.Vector3(...WATCH)).normalize();
  const z = new THREE.Vector3().crossVectors(x, new THREE.Vector3(0, 1, 0)).normalize();
  const y = new THREE.Vector3().crossVectors(z, x);
  const turn = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  const [yaw, pitch, roll] = stone.tilt.map(THREE.MathUtils.degToRad);
  turn.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(roll, yaw, pitch, "YZX")));
  return { at: at.sub(new THREE.Vector3(WALL.x, 0, 0)), turn };
}
