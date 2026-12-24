"""The wall at the end of the corridor: how it cracks, and how it falls.

Run with Blender (no window):
    blender -b --factory-startup -P scripts/film/wall.py -- public/models/wall.bin

The wall is cut into uneven stones (Voronoi cells, small around the point where it gives way, large
towards the edges). The cracks run along the joints one after another, each from that point out to
an edge; the site draws them as the visitor scrolls. Then Blender's rigid-body solver drops the
stones: still partly held together, pushed from the corridor side, over backwards into the room. A
few bricks and rubble stones stand behind the plaster and are what stays on the floor.

File: uint32 length of the JSON, the JSON (padded to 4 bytes), then int16 frames[piece][frame][7]
(position x y z in 1/2000 m, quaternion x y z w in 1/32767). Coordinates are the site's: x away from
the corridor, y up, z along the wall; the origin is the middle of the wall's foot.
"""
import bpy, sys, json, math, struct, random, heapq
from mathutils import Vector

out = sys.argv[sys.argv.index("--") + 1]
W, H, T = 6.0, 4.5, 0.24
FPS, SECONDS = 24, 3.8
HIT = (0.15, 1.55)
rnd = random.Random(20)

# ------------------------------------------------------------------ the cut
seeds = []
N = 170
for i in range(N * 2):
    k = ((i + 0.5) / N) ** 0.66
    a = i * 2.39996 + rnd.uniform(-0.55, 0.55)
    r = 0.12 + k * 3.7
    p = (HIT[0] + math.cos(a) * r + rnd.uniform(-0.16, 0.16), HIT[1] + math.sin(a) * r + rnd.uniform(-0.16, 0.16))
    if abs(p[0]) < W / 2 - 0.05 and 0.05 < p[1] < H - 0.05 and all(math.hypot(p[0] - q[0], p[1] - q[1]) > 0.12 + 0.2 * k for q in seeds):
        seeds.append(p)

def clip(poly, a, b):
    mx, my, nx, ny = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, b[0] - a[0], b[1] - a[1]
    side = lambda p: (p[0] - mx) * nx + (p[1] - my) * ny
    res = []
    for i, p in enumerate(poly):
        q = poly[(i + 1) % len(poly)]
        sp, sq = side(p), side(q)
        if sp <= 0: res.append(p)
        if sp * sq < 0:
            t = sp / (sp - sq)
            res.append((p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t))
    return res

cells = []
for s in seeds:
    poly = [(-W / 2, 0), (W / 2, 0), (W / 2, H), (-W / 2, H)]
    for o in seeds:
        if o is not s and math.hypot(o[0] - s[0], o[1] - s[1]) < 3.2: poly = clip(poly, s, o)
    # joints too short to see only make slivers
    poly = [p for i, p in enumerate(poly) if math.hypot(p[0] - poly[i - 1][0], p[1] - poly[i - 1][1]) > 0.004]
    if len(poly) > 2: cells.append(poly)

# ------------------------------------------------------------------ the cracks
key = lambda p: (round(p[0] / 0.012), round(p[1] / 0.012))
where, graph = {}, {}
for poly in cells:
    for i, p in enumerate(poly):
        q = poly[(i + 1) % len(poly)]
        a, b = key(p), key(q)
        where.setdefault(a, p); where.setdefault(b, q)
        rim = any(abs(abs(p[0]) - W / 2) < 1e-6 and abs(p[0] - q[0]) < 1e-6 or abs(p[1] - e) < 1e-6 and abs(q[1] - e) < 1e-6 for e in (0, H))
        if a != b and not rim:
            graph.setdefault(a, set()).add(b); graph.setdefault(b, set()).add(a)
start = min(graph, key=lambda n: math.hypot(where[n][0] - HIT[0], where[n][1] - HIT[1]))
# the way each crack takes (degrees), when it starts, and how long it needs to run
RUNS = [(62, 0.03, 0.09), (205, 0.14, 0.08), (338, 0.24, 0.08), (118, 0.33, 0.07), (268, 0.40, 0.05), (18, 0.44, 0.05), (160, 0.47, 0.04)]
ALL = 0.5
crack = {}
used = set()
for deg, t0, dt in RUNS:
    d = (math.cos(math.radians(deg)), math.sin(math.radians(deg)))
    far = (HIT[0] + d[0] * 6, HIT[1] + d[1] * 6)
    dist, prev, heap = {start: 0}, {}, [(0, start)]
    goal = None
    while heap:
        c, n = heapq.heappop(heap)
        if c > dist[n]: continue
        x, y = where[n]
        if abs(abs(x) - W / 2) < 0.01 or y < 0.01 or y > H - 0.01:
            goal = n; break
        for m in graph[n]:
            e = (where[m][0] - x, where[m][1] - y)
            ln = math.hypot(*e) or 1e-6
            v = (where[m][0] - HIT[0], where[m][1] - HIT[1])
            off = abs(v[0] * d[1] - v[1] * d[0]) + max(0, -(v[0] * d[0] + v[1] * d[1])) * 3
            w = ln * (1 + 1.6 * off + 0.9 * rnd.random() + (3 if (min(n, m), max(n, m)) in used else 0))
            if c + w < dist.get(m, 1e9):
                dist[m] = c + w; prev[m] = n; heapq.heappush(heap, (c + w, m))
    path = [goal]
    while path[-1] in prev: path.append(prev[path[-1]])
    path.reverse()
    total = sum(math.dist(where[a], where[b]) for a, b in zip(path, path[1:]))
    run = 0
    for a, b in zip(path, path[1:]):
        ln = math.dist(where[a], where[b])
        # a crack jumps: fast, then a pause, then fast again
        f = lambda s: t0 + dt * (s / total + 0.09 * math.sin(s / total * 9.4))
        e = (min(a, b), max(a, b))
        if e not in used:
            ta, tb = f(run), f(run + ln)
            crack[e] = {a: ta, b: tb}; used.add(e)
        run += ln
for a in graph:
    for b in graph[a]:
        e = (min(a, b), max(a, b))
        if e not in crack:
            near = min(math.hypot(where[n][0] - HIT[0], where[n][1] - HIT[1]) for n in e)
            t = 0.30 + 0.17 * min(1, near / 3.4) + rnd.uniform(-0.03, 0.03)
            if rnd.random() < 0.35: t = ALL
            crack[e] = {a: t, b: t + rnd.uniform(0.0, 0.02)}

pieces = []
for poly in cells:
    joints = []
    for i, p in enumerate(poly):
        a, b = key(p), key(poly[(i + 1) % len(poly)])
        c = crack.get((min(a, b), max(a, b)))
        joints.append([round(c[a], 4), round(c[b], 4)] if c else [9, 9])
    pieces.append(dict(kind=0, poly=poly, crack=joints, x=0.0, t=T, keep=0))

# what will be left lying: bricks and broken stones, standing hidden behind the plaster
def lump(cx, cy, r, n):
    a0 = rnd.random() * 6
    return [(cx + math.cos(a0 + i / n * math.tau) * r * rnd.uniform(0.75, 1.15), cy + math.sin(a0 + i / n * math.tau) * r * rnd.uniform(0.65, 1.0)) for i in range(n)]
for i in range(9):
    cx, cy = rnd.uniform(-2.3, 2.3), rnd.uniform(0.3, 2.6)
    w, h = (0.23, 0.105) if i % 3 else (0.125, 0.105)
    pieces.append(dict(kind=1, poly=[(cx - w / 2, cy - h / 2), (cx + w / 2, cy - h / 2), (cx + w / 2, cy + h / 2), (cx - w / 2, cy + h / 2)], crack=[[9, 9]] * 4, x=T + 0.03, t=0.07, keep=1))
for i in range(12):
    r = rnd.choice([0.05, 0.07, 0.09, 0.12, 0.17])
    pieces.append(dict(kind=2, poly=lump(rnd.uniform(-2.5, 2.5), rnd.uniform(0.3, 3.0), r, 7), crack=[[9, 9]] * 7, x=T + 0.14, t=r * 1.3, keep=1))

# ------------------------------------------------------------------ the fall (Blender: X away, Y = -z, Z up)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.fps = FPS
bpy.ops.rigidbody.world_add()
rw = sc.rigidbody_world
rw.substeps_per_frame = 12
rw.solver_iterations = 16
frames = int(FPS * SECONDS) + 1
rw.point_cache.frame_start, rw.point_cache.frame_end = 1, frames + 1
sc.frame_start, sc.frame_end = 1, frames + 1
coll = bpy.data.collections.new("wall"); sc.collection.children.link(coll); rw.collection = coll
rw.constraints = bpy.data.collections.new("bonds"); sc.collection.children.link(rw.constraints)

def solid(name, centre, verts, faces, kind="ACTIVE", mass=1.0, shape="CONVEX_HULL"):
    me = bpy.data.meshes.new(name); me.from_pydata([Vector(v) - Vector(centre) for v in verts], [], faces)
    ob = bpy.data.objects.new(name, me); ob.location = centre
    coll.objects.link(ob)
    rb = ob.rigid_body
    if rb is None:
        bpy.context.view_layer.objects.active = ob
        with bpy.context.temp_override(object=ob): bpy.ops.rigidbody.object_add()
        rb = ob.rigid_body
    rb.type = kind; rb.collision_shape = shape
    if kind == "ACTIVE": rb.mass = mass
    rb.friction, rb.restitution = 0.75, 0.04
    rb.use_margin, rb.collision_margin = True, 0.002
    rb.linear_damping, rb.angular_damping = 0.03, 0.12
    return ob

box = lambda a, b: ([(a[0], a[1], a[2]), (b[0], a[1], a[2]), (b[0], b[1], a[2]), (a[0], b[1], a[2]), (a[0], a[1], b[2]), (b[0], a[1], b[2]), (b[0], b[1], b[2]), (a[0], b[1], b[2])],
                    [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])
for n, a, b in [("floor", (-6, -9, -1), (16, 9, 0)), ("jamb1", (-0.2, 3.03, 0), (0.3, 4, 5)), ("jamb2", (-0.2, -4, 0), (0.3, -3.03, 5))]:
    v, f = box(a, b)
    solid(n, [(p + q) / 2 for p, q in zip(a, b)], v, f, "PASSIVE", shape="BOX")
# what topples it: a shove against the upper half, that stops again
v, f = box((-0.5, -2.7, 1.7), (-0.012, 2.7, 4.3))
push = solid("push", (-0.25, 0, 3.0), v, f, "PASSIVE", shape="BOX")
push.rigid_body.kinematic = True
for fr, x in [(1, -0.25), (3, -0.25), (15, 0.55), (22, 0.72), (frames, 0.72)]:
    push.location.x = x; push.keyframe_insert("location", index=0, frame=fr)

obs = []
for i, p in enumerate(pieces):
    c2 = (sum(q[0] for q in p["poly"]) / len(p["poly"]), sum(q[1] for q in p["poly"]) / len(p["poly"]))
    p["c"] = [round(p["x"] + p["t"] / 2, 4), round(c2[1], 4), round(c2[0], 4)]
    n = len(p["poly"])
    s = 0.985 if p["kind"] == 0 else 1
    ring = [(c2[0] + (q[0] - c2[0]) * s, c2[1] + (q[1] - c2[1]) * s) for q in p["poly"]]
    vs = [(p["x"], -u, v + 0.002) for u, v in ring] + [(p["x"] + p["t"], -u, v + 0.002) for u, v in ring]
    fs = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(k, n + k, n + (k + 1) % n, (k + 1) % n) for k in range(n)]
    area = abs(sum(p["poly"][k][0] * p["poly"][(k + 1) % n][1] - p["poly"][(k + 1) % n][0] * p["poly"][k][1] for k in range(n))) / 2
    obs.append(solid(f"p{i}", (p["c"][0], -p["c"][2], p["c"][1] + 0.002), vs, fs, mass=max(0.4, area * p["t"] * 1900)))

# neighbours stay bonded until the fall tears them apart, so it comes down in slabs that break up
ends = {}
for i, poly in enumerate(cells):
    for k, p in enumerate(poly):
        a, b = key(p), key(poly[(k + 1) % len(poly)])
        ends.setdefault((min(a, b), max(a, b)), []).append(i)
bonds = 0
for e, two in ends.items():
    if len(two) != 2 or rnd.random() < 0.28: continue
    ln = math.dist(where[e[0]], where[e[1]])
    em = bpy.data.objects.new("b", None)
    m = [(where[e[0]][k] + where[e[1]][k]) / 2 for k in (0, 1)]
    em.location = (T / 2, -m[0], m[1])
    sc.collection.objects.link(em)
    rw.constraints.objects.link(em)
    if em.rigid_body_constraint is None:
        with bpy.context.temp_override(object=em, active_object=em): bpy.ops.rigidbody.constraint_add(type="FIXED")
    c = em.rigid_body_constraint
    c.type = "FIXED"; c.object1, c.object2 = obs[two[0]], obs[two[1]]
    c.use_breaking, c.breaking_threshold = True, 5 + 34 * ln * rnd.uniform(0.4, 1.3)
    c.disable_collisions = False
    bonds += 1

data = [[] for _ in pieces]
for fr in range(1, frames + 1):
    sc.frame_set(fr)
    dg = bpy.context.evaluated_depsgraph_get()
    for i, ob in enumerate(obs):
        loc, q, _ = ob.evaluated_get(dg).matrix_world.decompose()
        q = (q.x, q.z, -q.y, q.w)
        if data[i] and sum(a * b for a, b in zip(q, data[i][-1][3:])) < 0: q = tuple(-a for a in q)
        data[i].append((loc.x, loc.z - 0.002, -loc.y, *q))

moved = [max(0, d[-1][0] - p["c"][0]) for d, p in zip(data, pieces)]
up = [d[-1][1] for d in data]
print("pieces", len(pieces), "cells", len(cells), "bonds", bonds, "frames", frames)
print("fell to x mean %.2f max %.2f | back (x<0): %d | still above 0.7 m: %d | speed at the end %.3f" % (sum(moved) / len(moved), max(moved), sum(d[-1][0] < 0 for d in data), sum(u > 0.7 for u in up), max(math.dist(d[-1][:3], d[-4][:3]) for d in data) * FPS / 3))
for p in pieces: p["poly"] = [[round(a, 4), round(b, 4)] for a, b in p["poly"]]
head = json.dumps(dict(w=W, h=H, t=T, fps=FPS, frames=frames, hit=HIT, pieces=pieces), separators=(",", ":")).encode()
head += b" " * (-len(head) % 4)
clampi = lambda v: max(-32767, min(32767, int(round(v))))
with open(out, "wb") as fh:
    fh.write(struct.pack("<I", len(head))); fh.write(head)
    for d in data:
        for r in d: fh.write(struct.pack("<7h", *(clampi(v * 2000) for v in r[:3]), *(clampi(v * 32767) for v in r[3:])))
import os
print("wrote", out, os.path.getsize(out))
# a side view of a few moments, as text: how far and how high it is
for fr in (0, 8, 14, 20, 28, 40, frames - 1):
    print(fr, " ".join("%.1f/%.1f" % (sum(data[i][fr][0] for i in b) / len(b), sum(data[i][fr][1] for i in b) / len(b)) for b in [[i for i, p in enumerate(pieces) if p["kind"] == 0 and lo <= p["c"][1] < lo + 1.1] for lo in (0, 1.1, 2.2, 3.3)]))
