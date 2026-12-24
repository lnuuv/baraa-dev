/**
 * Builds the figure of Albaraa with Blender and writes public/models/albaraa.glb.
 *
 *   npm run bake:figure
 *
 * BLENDER      the Blender program, if it is not on the PATH (made with Blender 5.3).
 * FIGURE_OUT   another folder for the result, to look at it before it goes into the site.
 *
 * What the figure is and what each step does: docs/CINEMATIC.md, "The figure".
 */
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = resolve(dirname(fileURLToPath(import.meta.url)), "figure");
const { BLENDER = "blender", FIGURE_OUT = resolve(here, "../../public/models") } = process.env;
const work = mkdtempSync(join(tmpdir(), "figure-"));
const env = { ...process.env, FIGURE_WORK: work.replaceAll("\\", "/") };

function run(program, args) {
  const { status, stdout, stderr, error } = spawnSync(program, args, { env, encoding: "utf8", maxBuffer: 1 << 26 });
  // Blender ends with 0 even when a script fails
  if (error || status !== 0 || /Traceback|^Error:/m.test(stdout + stderr)) throw error ?? new Error(`${args.join(" ")}\n${stdout}\n${stderr}`);
  return stdout.trim().split(/\r?\n/);
}
try {
  run(BLENDER, ["-b", "--factory-startup", "-P", join(here, "blocks.py"), "--", "lite"]);
  console.log(run(process.execPath, [join(here, "pack.mjs"), "lite", resolve(FIGURE_OUT, "albaraa.glb")]).at(-1));
} finally {
  rmSync(work, { recursive: true, force: true });
}
