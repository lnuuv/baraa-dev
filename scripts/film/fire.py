"""The torch's flame: a real fire simulation, written out as a strip of pictures.

Run with Blender (no window):
    blender -b --factory-startup -P scripts/film/fire.py -- <out folder> [resolution] [frames]

Blender's gas solver (Mantaflow) burns fuel on a disc the size of the torch's head, with a little
wind that never blows the same way twice. What burns is read straight from the solver's grid and added
up along the line of sight, so a picture holds how much fire there is behind every pixel (not a colour:
the site turns the amount into one, dark red at the rim and nearly white in the core).

Output: frame_000.pgm … (8-bit grey, square root of the amount) for scripts/film/fire-strip.mjs.
"""
import bpy, sys, os, math, tempfile
import numpy as np

args = sys.argv[sys.argv.index("--") + 1:]
out = args[0]
RES = int(args[1]) if len(args) > 1 else 128
KEEP = int(args[2]) if len(args) > 2 else 72
WARM = 36  # frames until the fire has forgotten how it was lit
os.makedirs(out, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.fps = 30
sc.frame_start, sc.frame_end = 1, WARM + KEEP

W, H = 1.3, 1.8  # the box the solver works in (its own metres); the flame must not reach its sides
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, H / 2))
dom = bpy.context.object
dom.scale = (W, W, H)
bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
m = dom.modifiers.new("Fluid", "FLUID"); m.fluid_type = "DOMAIN"
d = m.domain_settings
d.domain_type = "GAS"
d.cache_directory = tempfile.mkdtemp(prefix="torchfire")
d.cache_type = "REPLAY"
d.cache_frame_start, d.cache_frame_end = 1, WARM + KEEP
d.resolution_max = RES
d.use_adaptive_domain = False
d.use_adaptive_timesteps = True
d.cfl_condition = 3
d.vorticity = 0.12
d.burning_rate = 0.42
d.flame_smoke = 0.2
d.flame_vorticity = 0.7
d.flame_ignition = 1.3
d.flame_max_temp = 2.6
d.alpha, d.beta = 0.6, 1.1
d.use_dissolve_smoke = True
d.dissolve_speed = 8
for side in ("front", "back", "left", "right", "top", "bottom"):
    setattr(d, f"use_collision_border_{side}", side == "bottom")

bpy.ops.mesh.primitive_uv_sphere_add(radius=0.17, location=(0, 0, 0.16), segments=24, ring_count=12)
src = bpy.context.object
src.scale = (1, 1, 0.55)
f = src.modifiers.new("Fluid", "FLUID"); f.fluid_type = "FLOW"
fs = f.flow_settings
fs.flow_type, fs.flow_behavior = "FIRE", "INFLOW"
fs.fuel_amount = 1.0
fs.surface_distance = 0.6
fs.use_initial_velocity = True
fs.velocity_coord = (0, 0, 0.25)
# the fuel does not come evenly: a pattern drifts through the head
tex = bpy.data.textures.new("fuel", "CLOUDS"); tex.noise_scale = 0.22; tex.contrast = 2.2
fs.use_texture = True
fs.noise_texture = tex
fs.texture_size = 1.0
fs.texture_offset = 0
fs.keyframe_insert("texture_offset", frame=1)
fs.texture_offset = 6
fs.keyframe_insert("texture_offset", frame=WARM + KEEP)

for i, (s, size, flow) in enumerate([(0.32, 0.8, 0.0), (0.5, 0.3, 0.0)]):
    bpy.ops.object.effector_add(type="TURBULENCE", location=(0, 0, 1.2))
    t = bpy.context.object
    t.field.strength, t.field.size, t.field.flow, t.field.seed = s, size, flow, 7 + i
    # moving the field moves the gusts
    t.keyframe_insert("location", frame=1)
    t.location = (1.4, -0.9, 3.4)
    t.keyframe_insert("location", frame=WARM + KEEP)

peak = []
frames = []
for fr in range(1, WARM + KEEP + 1):
    sc.frame_set(fr)
    if fr <= WARM: continue
    ev = dom.evaluated_get(bpy.context.evaluated_depsgraph_get())
    s = ev.modifiers["Fluid"].domain_settings
    nx, ny, nz = s.domain_resolution
    g = np.empty(nx * ny * nz, dtype=np.float32)
    s.flame_grid.foreach_get(g)
    g = g.reshape(nz, ny, nx)
    # (from the front: x across, z up)
    img = g.sum(axis=1) / ny
    frames.append(img)
    peak.append(float(img.max()))
    # (kept as they come: a run that is cut short is not lost)
    np.save(os.path.join(out, f"raw_{fr - WARM - 1:03d}.npy"), img)
    print("picture", fr - WARM, "of", KEEP, flush=True)
print("grid", nx, ny, nz, "peak", min(peak), max(peak))
top = np.percentile(np.stack(frames), 99.9)
for i, img in enumerate(frames):
    v = np.sqrt(np.clip(img / top, 0, 1))[::-1]
    with open(os.path.join(out, f"frame_{i:03d}.pgm"), "wb") as fh:
        fh.write(b"P5 %d %d 255\n" % (v.shape[1], v.shape[0]))
        fh.write((v * 255 + 0.5).astype(np.uint8).tobytes())
print("wrote", len(frames), "to", out)
