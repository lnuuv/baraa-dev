/**
 * The door between the last room and the first.
 *
 * On the timeline the camera walks straight on through the exit door; in the world, the studio on the
 * other side stands ninety metres away. Beyond the plane of the doorway every position is therefore
 * carried over by one rigid turn, and until the camera has crossed, the renderer draws the studio
 * through the opening with a camera carried over the same way (components/cinematic/canvas/draw.ts).
 */
import { DOORWAY } from "./layout";

type V3 = readonly [number, number, number];

/** A point of the studio, as the film's track sees it: behind the exit door. (Its own inverse.) */
export const viaDoor = ([x, y, z]: V3): V3 => [DOORWAY.x - x, y, DOORWAY.z + DOORWAY.studioZ - z];

/** Is a position on the track past the doorway? */
export const pastDoor = (z: number) => z >= DOORWAY.z;
