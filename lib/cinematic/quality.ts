/**
 * Rendering tiers. Picked from what the device can actually do (GPU, cores, memory, screen),
 * not from the user agent, then lowered at runtime if frames drop.
 * `?quality=high|balanced|low` pins a tier (handy for comparing devices).
 */
export type Tier = "high" | "balanced" | "low";

export interface TierSettings {
  /** Device pixel ratio cap. */
  dpr: number;
  /** Bloom pass on the brightest lights. */
  bloom: boolean;
  /** The figure's key light casts a real shadow. */
  shadows: boolean;
  /** City density multiplier (1 = full). */
  city: number;
  /** Far-city light points. */
  farLights: number;
  /** Foliage, dust, small props in the project worlds. */
  details: boolean;
  /** Procedural material resolution. */
  texture: number;
  /** Grains of sand the figure turns into, and dust clouds where the wall falls. */
  grains: number;
  dust: number;
}

export const TIERS: Record<Tier, TierSettings> = {
  high: { dpr: 1.75, bloom: true, shadows: true, city: 1, farLights: 14000, details: true, texture: 1024, grains: 60000, dust: 46 },
  balanced: { dpr: 1.35, bloom: false, shadows: true, city: 0.7, farLights: 9000, details: true, texture: 1024, grains: 42000, dust: 34 },
  low: { dpr: 1, bloom: false, shadows: false, city: 0.4, farLights: 5000, details: false, texture: 512, grains: 14000, dust: 16 },
};

const order: Tier[] = ["low", "balanced", "high"];
export const lowerTier = (t: Tier): Tier => order[Math.max(0, order.indexOf(t) - 1)];

/** Best guess before the first frame. */
export function detectTier(gl?: WebGL2RenderingContext | null): Tier {
  if (typeof window === "undefined") return "balanced";
  const pinned = new URLSearchParams(window.location.search).get("quality");
  if (pinned === "high" || pinned === "balanced" || pinned === "low") return pinned;

  const nav = navigator as Navigator & { deviceMemory?: number };
  const cores = nav.hardwareConcurrency || 4;
  const memory = nav.deviceMemory ?? 8;
  const small = Math.min(window.screen.width, window.screen.height) < 600;
  const coarse = window.matchMedia("(pointer: coarse)").matches;

  let renderer = "";
  try {
    const ctx = gl ?? (document.createElement("canvas").getContext("webgl2") as WebGL2RenderingContext | null);
    const info = ctx?.getExtension("WEBGL_debug_renderer_info");
    if (ctx && info) renderer = String(ctx.getParameter(info.UNMASKED_RENDERER_WEBGL)).toLowerCase();
    if (!gl) ctx?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    /* no renderer string: fall back to the other signals */
  }

  const weakGpu = /(mali|adreno [1-5]\d\d|powervr|intel\(r\) hd|intel hd|swiftshader|llvmpipe|software)/.test(renderer);
  // Safari reports every Apple GPU as "apple gpu", so Macs on Safari land on "balanced" (no bloom)
  const strongGpu = /(nvidia|geforce|rtx|radeon rx|radeon pro|apple m\d|intel\(r\) arc)/.test(renderer);

  if (small || (coarse && memory <= 4) || weakGpu || cores <= 2) return "low";
  if (strongGpu && cores >= 6 && memory >= 8 && !coarse) return "high";
  return "balanced";
}
