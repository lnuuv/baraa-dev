/**
 * Builds the figure of Albaraa with Blender and writes public/models/albaraa.glb and albaraa-lite.glb.
 *
 *   FIGURE_BASE=human_base_meshes_bundle.blend FIGURE_WORK=../figure-work npm run bake:figure
 *   npm run bake:figure -- build                  (from one step onwards, with the same two variables)
 *
 * FIGURE_BASE  the bundle of human base meshes from Blender Studio, https://www.blender.org/download/demo-files/
 * FIGURE_WORK  a folder outside the repository. It has to hold photos/p04.png, the portrait the face is
 *              fitted to and coloured from. That photo is private: it is not in the repository, keep it so.
 * BLENDER      the Blender program, if it is not on the PATH (made with Blender 5.3).
 *
 * What each step does: docs/CINEMATIC.md, "The figure".
 */
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = resolve(dirname(fileURLToPath(import.meta.url)), "figure");
const models = resolve(here, "../../public/models");
const { FIGURE_BASE, FIGURE_WORK, BLENDER = "blender" } = process.env;
if (!FIGURE_BASE || !FIGURE_WORK || !existsSync(resolve(FIGURE_WORK, "photos/p04.png"))) {
  console.error("Set FIGURE_BASE and FIGURE_WORK first (see the top of scripts/bake-figure.mjs).");
  process.exit(1);
}
const env = { ...process.env, FIGURE_WORK: resolve(FIGURE_WORK).replaceAll("\\", "/") };

const STEPS = [
  ["base", resolve(FIGURE_BASE)],
  ["fit"],
  ["warp"],
  ["rig"],
  ["slim"],
  ["tex"],
  ["cloth_tex"],
  ["cloth", "polo"],
  ["cloth", "jeans"],
  ["build", "full"],
  ["build", "lite"],
];
const from = process.argv[2] ? STEPS.findIndex(([name]) => name === process.argv[2]) : 0;
if (from < 0) throw new Error(`No such step: ${process.argv[2]}`);

function run(program, args) {
  const { status, stdout, stderr, error } = spawnSync(program, args, { env, encoding: "utf8", maxBuffer: 1 << 26 });
  // Blender ends with 0 even when a script fails
  if (error || status !== 0 || /Traceback|^Error:/m.test(stdout + stderr)) throw error ?? new Error(`${args.join(" ")}\n${stdout}\n${stderr}`);
  return stdout.trim().split(/\r?\n/);
}
for (const [name, ...args] of STEPS.slice(from)) {
  const start = Date.now();
  run(BLENDER, ["-b", "--factory-startup", "-P", resolve(here, `${name}.py`), "--", ...args]);
  console.log(`${name} ${args[0] && name !== "base" ? args[0] : ""}`.padEnd(12), `${((Date.now() - start) / 1000).toFixed(0)} s`);
}
for (const [level, file] of [["full", "albaraa.glb"], ["lite", "albaraa-lite.glb"]]) {
  console.log(run(process.execPath, [resolve(here, "pack.mjs"), level, resolve(process.env.FIGURE_OUT ?? models, file)]).at(-1));
}
