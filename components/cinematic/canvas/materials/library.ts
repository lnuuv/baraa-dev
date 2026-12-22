/**
 * The material library: procedural texture sets baked once per recipe (lazily, so each stage of
 * the world only pays for what it shows), and architectural materials cached by recipe and zone.
 */
import * as THREE from "three";
import { TIERS, type Tier } from "@/lib/cinematic/quality";
import { arch, type ArchOptions } from "./arch";
import { Baker, type MaterialMaps, type RecipeId } from "./textures";

export interface SurfaceOptions extends Partial<ArchOptions> {
  color?: THREE.ColorRepresentation;
  roughness?: number;
  metalness?: number;
  normalScale?: number;
  envMapIntensity?: number;
  side?: THREE.Side;
}

/** Recipes that read up close and deserve the full resolution; the rest use half. */
const HERO: RecipeId[] = ["concrete", "screed", "limestone"];

export class Library {
  private maps = new Map<RecipeId, MaterialMaps>();
  private cache = new Map<string, THREE.MeshStandardMaterial>();
  private extra: { dispose: () => void }[] = [];
  private size: number;
  private baker: Baker;

  constructor(gl: THREE.WebGLRenderer, tier: Tier) {
    this.size = TIERS[tier].texture;
    this.baker = new Baker(gl);
  }

  /** Compiles what these recipes need without blocking the page. */
  prepare(recipes: readonly RecipeId[]) {
    return this.baker.prepare(recipes);
  }

  /** The baked maps of a recipe (baked on first use). */
  get(recipe: RecipeId) {
    let m = this.maps.get(recipe);
    if (!m) {
      const size = HERO.includes(recipe) ? this.size : Math.max(256, this.size / 2);
      m = this.baker.bake(recipe, size);
      this.maps.set(recipe, m);
    }
    return m;
  }

  /** A textured architectural surface: one cached material per recipe, zone and options. */
  surface(recipe: RecipeId, zone: number, opts: SurfaceOptions = {}) {
    const key = `${recipe}|${zone}|${JSON.stringify(opts, (_, v) => (v instanceof THREE.Color ? v.getHexString() : v))}`;
    let mat = this.cache.get(key);
    if (mat) return mat;
    const m = this.get(recipe);
    mat = arch(
      {
        map: m.map,
        roughnessMap: m.orm,
        metalnessMap: m.orm,
        aoMap: m.orm,
        aoMapIntensity: 0.6,
        normalMap: m.normal,
        normalScale: new THREE.Vector2(opts.normalScale ?? 1, opts.normalScale ?? 1),
        color: opts.color ?? "#ffffff",
        roughness: opts.roughness ?? 1,
        metalness: opts.metalness ?? 1,
        envMapIntensity: opts.envMapIntensity ?? 1,
        side: opts.side ?? THREE.FrontSide,
      },
      {
        zone,
        macro: opts.macro,
        macroRough: opts.macroRough,
        aoRadius: opts.aoRadius,
        aoStrength: opts.aoStrength,
        fabric: opts.fabric,
      }
    );
    this.cache.set(key, mat);
    return mat;
  }

  /** An untextured architectural material (painted steel, upholstery, props). */
  plain(zone: number, params: THREE.MeshStandardMaterialParameters, opts: Partial<ArchOptions> = {}) {
    const key = `plain|${zone}|${JSON.stringify(params, (_, v) => (v instanceof THREE.Color ? v.getHexString() : v))}|${JSON.stringify(opts)}`;
    let mat = this.cache.get(key);
    if (!mat) {
      mat = arch(params, { macro: 0.06, macroRough: 0.06, ...opts, zone });
      this.cache.set(key, mat);
    }
    return mat;
  }

  /** Keeps something for disposal with the library (textures made by scenes). */
  own<T extends { dispose: () => void }>(thing: T) {
    this.extra.push(thing);
    return thing;
  }

  dispose() {
    this.cache.forEach((m) => m.dispose());
    this.maps.forEach((m) => m.dispose());
    this.extra.forEach((e) => e.dispose());
    this.baker.dispose();
    this.cache.clear();
    this.maps.clear();
  }
}

/**
 * Architectural glass: the reflection is added on top and the scene behind is dimmed by `opacity`
 * (premultiplied "over"), so glass reads as glass even when it is almost fully transparent.
 */
export function glassMaterial(opacity = 0.08, tint: THREE.ColorRepresentation = "#000000", roughness = 0.03) {
  const m = new THREE.MeshPhysicalMaterial({
    color: tint,
    roughness,
    metalness: 0,
    transparent: true,
    opacity,
    depthWrite: false,
    envMapIntensity: 1.2,
    specularIntensity: 1,
    ior: 1.5,
  });
  m.blending = THREE.CustomBlending;
  m.blendSrc = THREE.OneFactor;
  m.blendDst = THREE.OneMinusSrcAlphaFactor;
  m.blendSrcAlpha = THREE.OneFactor;
  m.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
  return m;
}

/** A self-lit surface in scene-referred units (lamps, screens, signs). */
export function glowMaterial(color: THREE.ColorRepresentation, intensity: number, map?: THREE.Texture | null, transparent = false) {
  const m = new THREE.MeshBasicMaterial({
    color: new THREE.Color(color).multiplyScalar(intensity),
    map: map ?? null,
    transparent,
    depthWrite: !transparent,
    fog: false,
  });
  m.userData.base = new THREE.Color(color);
  m.userData.intensity = intensity;
  return m;
}

/** Sets a glow material's level (0..1) without allocating. */
export function setGlow(m: THREE.MeshBasicMaterial, level: number) {
  m.color.copy(m.userData.base as THREE.Color).multiplyScalar((m.userData.intensity as number) * level);
}
