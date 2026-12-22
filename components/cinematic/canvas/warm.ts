import * as THREE from "three";

/**
 * Getting a part of the world ready before anybody looks at it.
 *
 * `precompile` builds its shader programs in the background. That is not enough for a smooth first
 * look: the first real draw also uploads geometry and textures and makes the driver finish its work,
 * which on small graphics chips stopped the picture for half a second at the corridor and at the first
 * street. `warmUp` pays that in advance: every mesh is drawn once, a few per frame, into one hidden
 * pixel that the frame itself then paints over.
 */

/** A layer nothing else uses: only the meshes being warmed are on it. */
const LAYER = 31;
const PER_FRAME = 3;

type Job = { items: THREE.Object3D[]; done: () => void };
const queue: Job[] = [];
const eye = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
eye.layers.set(LAYER);

const drawable = (o: THREE.Object3D): o is THREE.Mesh => {
  const m = o as THREE.Mesh & { isLine?: boolean; isPoints?: boolean };
  return Boolean(m.isMesh || m.isLine || m.isPoints);
};

/** With bloom the scene is drawn into a high-range buffer, which needs its own variant of every program. */
let buffer: THREE.WebGLRenderTarget | null = null;
const bufferFor = (hdr: boolean) =>
  hdr ? (buffer ??= new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 })) : null;

/** Compiles everything under `root`, for the kind of picture the visitor will be shown. */
export function precompile(gl: THREE.WebGLRenderer, root: THREE.Object3D, camera: THREE.Camera, scene: THREE.Scene, hdr: boolean) {
  const before = gl.getRenderTarget();
  gl.setRenderTarget(bufferFor(hdr));
  const ready = gl.compileAsync(root, camera, scene);
  gl.setRenderTarget(before);
  return ready.then(
    () => undefined,
    () => undefined
  );
}

/** Queues every mesh under `root` (already part of the scene) for its first, unseen draw. */
export function warmUp(root: THREE.Object3D): Promise<void> {
  const seen = new Set<string>();
  const items: THREE.Object3D[] = [];
  root.traverse((o) => {
    if (!drawable(o)) return;
    const material = Array.isArray(o.material) ? o.material.map((m) => m.uuid).join() : o.material.uuid;
    const key = `${o.geometry.uuid}|${material}`;
    if (seen.has(key)) return;
    seen.add(key);
    items.push(o);
  });
  return new Promise((done) => queue.push({ items, done }));
}

/** One step per frame, before the frame is drawn. */
export function stepWarmUp(gl: THREE.WebGLRenderer, scene: THREE.Scene, hdr: boolean) {
  const job = queue[0];
  if (!job) return;
  const undo: (() => void)[] = [];
  let taken = 0;
  while (taken < PER_FRAME && job.items.length) {
    const item = job.items.pop()!;
    let top: THREE.Object3D = item;
    while (top.parent) top = top.parent;
    if (top !== scene) continue; // it has left the scene in the meantime
    taken++;
    const { frustumCulled } = item;
    item.layers.enable(LAYER);
    item.frustumCulled = false;
    undo.push(() => {
      item.layers.disable(LAYER);
      item.frustumCulled = frustumCulled;
    });
    for (let o: THREE.Object3D | null = item; o; o = o.parent) {
      if (o.visible) continue;
      const hidden = o;
      hidden.visible = true;
      undo.push(() => (hidden.visible = false));
    }
  }
  if (taken) {
    // the number and kind of lights is part of a program, so they all have to be there
    scene.traverse((o) => {
      if ((o as THREE.Light).isLight) o.layers.enable(LAYER);
    });
    const target = gl.getRenderTarget();
    const { autoUpdate } = gl.shadowMap;
    gl.shadowMap.autoUpdate = false;
    gl.setRenderTarget(bufferFor(hdr));
    gl.setScissor(0, 0, 1, 1);
    gl.setScissorTest(true);
    gl.render(scene, eye);
    gl.setScissorTest(false);
    gl.setRenderTarget(target);
    gl.shadowMap.autoUpdate = autoUpdate;
  }
  undo.forEach((f) => f());
  if (!job.items.length) {
    queue.shift();
    job.done();
  }
}

/** Drops whatever is still waiting, when the canvas goes away. */
export function clearWarmUp() {
  queue.splice(0).forEach((job) => job.done());
  buffer?.dispose();
  buffer = null;
}
