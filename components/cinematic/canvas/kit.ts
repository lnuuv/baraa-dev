/**
 * A small builder for the architecture: collects meshes into a group and remembers what it made,
 * so every scene disposes exactly its own geometry and textures (materials belong to the library).
 */
import * as THREE from "three";
import { boxesGeometry, type Box } from "./geometry";

export class Kit {
  readonly root = new THREE.Group();
  private owned: { dispose: () => void }[] = [];

  constructor(name: string) {
    this.root.name = name;
  }

  /** Adds a mesh made of world-space boxes, UVs projected at the material's tile size. */
  boxes(boxes: Box[], material: THREE.Material, tile: [number, number] = [1, 1], { cast = false, receive = true } = {}) {
    const geo = this.own(boxesGeometry(boxes, tile));
    const mesh = new THREE.Mesh(geo, material);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    this.root.add(mesh);
    return mesh;
  }

  /** Adds a mesh from a geometry already placed in world space. */
  mesh(geometry: THREE.BufferGeometry, material: THREE.Material, { cast = false, receive = true } = {}) {
    this.own(geometry);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    this.root.add(mesh);
    return mesh;
  }

  /** A flat rectangle: centre, size, and the direction it faces. */
  plane(center: [number, number, number], size: [number, number], facing: "+x" | "-x" | "+y" | "-y" | "+z" | "-z", material: THREE.Material) {
    const g = new THREE.PlaneGeometry(size[0], size[1]);
    if (facing === "+x") g.rotateY(Math.PI / 2);
    if (facing === "-x") g.rotateY(-Math.PI / 2);
    if (facing === "+y") g.rotateX(-Math.PI / 2);
    if (facing === "-y") g.rotateX(Math.PI / 2);
    if (facing === "-z") g.rotateY(Math.PI);
    g.translate(...center);
    return this.mesh(g, material, { receive: false });
  }

  /** Draws or skips everything in the kit; returns what it was told, so callers can stop there. */
  show(on: boolean) {
    this.root.visible = on;
    return on;
  }

  add<T extends THREE.Object3D>(o: T) {
    this.root.add(o);
    return o;
  }

  own<T extends { dispose: () => void }>(thing: T) {
    this.owned.push(thing);
    return thing;
  }

  dispose() {
    this.owned.forEach((o) => o.dispose());
    this.owned = [];
  }
}
