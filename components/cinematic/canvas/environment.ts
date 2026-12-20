/**
 * The image-based light every surface reflects: a dim night interior with warm light strips
 * overhead and a cool, faintly orange city glow on one side. Rendered once into a prefiltered
 * environment map (PMREM) — no HDR download, and glossy floors get believable highlights.
 */
import * as THREE from "three";

export function createEnvironment(gl: THREE.WebGLRenderer) {
  const scene = new THREE.Scene();
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const shell = new THREE.Mesh(
    new THREE.BoxGeometry(20, 8, 20),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.018, 0.016, 0.015), side: THREE.BackSide })
  );
  shell.position.y = 3;
  scene.add(shell);

  const panel = (color: [number, number, number], k: number, pos: [number, number, number], size: [number, number, number]) => {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(...color).multiplyScalar(k) }));
    m.position.set(...pos);
    m.scale.set(...size);
    scene.add(m);
  };
  // warm ceiling strips (the corridor washers)
  for (const x of [-6, -2, 2, 6]) panel([1, 0.7, 0.45], 7, [x, 6.8, 2], [1.6, 0.1, 0.25]);
  // the city through glass: dark amber below, deep blue above
  panel([0.9, 0.5, 0.25], 0.35, [0, 1.2, -9.8], [18, 2.2, 0.1]);
  panel([0.12, 0.14, 0.24], 0.45, [0, 4.5, -9.8], [18, 3.5, 0.1]);
  // a faint warm bounce from the floor
  panel([0.5, 0.36, 0.26], 0.12, [0, -0.9, 0], [18, 0.1, 18]);
  // the bright hall far away
  panel([1, 0.92, 0.82], 3, [9.8, 2.5, 0], [0.1, 3, 4]);

  const pmrem = new THREE.PMREMGenerator(gl);
  const rt = pmrem.fromScene(scene, 0.03);
  pmrem.dispose();
  scene.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    }
  });
  return rt;
}
