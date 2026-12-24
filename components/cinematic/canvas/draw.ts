/**
 * How one frame of the film is drawn.
 *
 * Almost always that is simply the scene through the camera. While the exit door stands open, though,
 * the studio has to be seen through it, and the studio is ninety metres away. So the frame is drawn
 * twice: first the studio side of the world, through the same camera carried over to the studio's back
 * door (its near plane lying in the doorway, so the studio's own back wall is not in the way), then the
 * room on top, whose open door leaves that picture in view. Once the camera has crossed, it is in the
 * studio (CameraRig.tsx) and the frame is simple again.
 */
import * as THREE from "three";
import { viaDoor } from "@/lib/cinematic/doorway";
import { DOORWAY } from "@/lib/cinematic/layout";
import { packLights } from "./materials/arch";

/** The two sides of the door; World.tsx fills these in. The sky belongs to the studio's. */
export const sides: { studio: Set<THREE.Object3D>; room: Set<THREE.Object3D> } = { studio: new Set(), room: new Set() };

/** Is the door open, with the camera still in front of it? Set every frame by World.tsx. */
export const door = { open: false };

const eye = new THREE.PerspectiveCamera();
const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
const plane = new THREE.Plane();
const clip = new THREE.Vector4();
const q = new THREE.Vector4();

/** Puts the camera's near plane into the doorway (an oblique near plane, after Lengyel). */
function clipAtDoor(camera: THREE.PerspectiveCamera) {
  plane.set(new THREE.Vector3(0, 0, -1), DOORWAY.studioZ).applyMatrix4(camera.matrixWorldInverse);
  clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
  const e = camera.projectionMatrix.elements;
  q.set((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
  clip.multiplyScalar(2 / clip.dot(q));
  e[2] = clip.x;
  e[6] = clip.y;
  e[10] = clip.z + 1;
  e[14] = clip.w;
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
}

function withHidden(hidden: Set<THREE.Object3D>, draw: () => void) {
  const was = [...hidden].map((o) => [o, o.visible] as const);
  was.forEach(([o]) => (o.visible = false));
  draw();
  was.forEach(([o, v]) => (o.visible = v));
}

/** Draws a frame into whatever render target is set. */
export function drawFilm(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
  camera.updateMatrixWorld();
  packLights(camera);
  if (!door.open) {
    gl.render(scene, camera);
    return;
  }
  eye.copy(camera as THREE.PerspectiveCamera, false);
  eye.position.set(...(viaDoor([camera.position.x, camera.position.y, camera.position.z]) as [number, number, number]));
  eye.quaternion.copy(camera.quaternion).premultiply(turn);
  eye.updateMatrixWorld();
  packLights(eye);
  clipAtDoor(eye);
  withHidden(sides.room, () => gl.render(scene, eye));

  const { autoClear } = gl;
  gl.autoClear = false;
  gl.clearDepth();
  packLights(camera);
  withHidden(sides.studio, () => gl.render(scene, camera));
  gl.autoClear = autoClear;
}
