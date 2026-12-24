"""The wall at the end of the corridor: how it is built, where it cracks, and into what its middle breaks.

    python scripts/film/wall.py public/models/wall.json

It is built like a wall in Amman: courses of concrete block, and plaster on the side of the corridor.
The plaster is cut into uneven shards, small along the cracks and large elsewhere. The cracks run along
the shards' edges one after another, each with a few fine branches, and here and there a shard drops off
and shows what is behind it. Then the middle bursts open towards the visitor: a hole with a ragged edge,
nothing round about it. Seven of the pieces are large (the services are written on them, see
lib/cinematic/stones.ts), the rest are chips and lumps of every size. What lies outside the hole stands.

How the pieces fly is worked out in the browser (components/cinematic/canvas/scenes/wallMotion.ts).
Coordinates: [z, y] on the wall in metres, seen from the corridor (z to the right, y up); the origin is
the middle of the wall's foot.
"""
import sys, json, math, random, heapq, os

out = sys.argv[-1]
W, H = 6.0, 4.5
SKIN, DEEP = 0.022, 0.15  # plaster, block
COURSES, LONG = 22, 0.4
HIT = (0.12, 1.75)
rnd = random.Random(20)
dist = math.dist

# ------------------------------------------------------------------ the cracks, roughly: direction (degrees), start, duration, width
RUNS = [
    (64, 0.03, 0.08, 1.0), (247, 0.045, 0.07, 1.0),
    (163, 0.17, 0.08, 0.85), (341, 0.19, 0.07, 0.8),
    (112, 0.31, 0.06, 0.75), (22, 0.33, 0.06, 0.7), (290, 0.35, 0.05, 0.7),
]
def off_run(p):
    v = (p[0] - HIT[0], p[1] - HIT[1])
    best = math.hypot(*v)
    for deg, *_ in RUNS:
        d = (math.cos(math.radians(deg)), math.sin(math.radians(deg)))
        if v[0] * d[0] + v[1] * d[1] > 0: best = min(best, abs(v[0] * d[1] - v[1] * d[0]))
    return best

# ------------------------------------------------------------------ the plaster, cut into shards
seeds = []
for _ in range(9000):
    p = (rnd.uniform(-W / 2 + 0.04, W / 2 - 0.04), rnd.uniform(0.04, H - 0.04))
    k = min(1, off_run(p) / 0.8)
    need = (0.13 + 0.36 * k * k * (3 - 2 * k)) * rnd.uniform(0.75, 1.3)
    if all(dist(p, q) > need for q in seeds): seeds.append(p)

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
    for o in sorted(seeds, key=lambda o: dist(o, s))[1:60]:
        poly = clip(poly, s, o)
    poly = [p for i, p in enumerate(poly) if dist(p, poly[i - 1]) > 0.004]
    if len(poly) > 2: cells.append(poly)

key = lambda p: (round(p[0] / 0.012), round(p[1] / 0.012))
edge = lambda a, b: (min(a, b), max(a, b))
where, graph = {}, {}
for poly in cells:
    for i, p in enumerate(poly):
        q = poly[(i + 1) % len(poly)]
        a, b = key(p), key(q)
        where.setdefault(a, p); where.setdefault(b, q)
        rim = any(abs(abs(p[0]) - W / 2) < 1e-6 and abs(p[0] - q[0]) < 1e-6 or abs(p[1] - e) < 1e-6 and abs(q[1] - e) < 1e-6 for e in (0, H))
        if a != b and not rim:
            graph.setdefault(a, set()).add(b); graph.setdefault(b, set()).add(a)

# ------------------------------------------------------------------ the cracks, exactly: along the edges of the shards
crack = {}  # edge -> {end: when it opens there}, width
def run_from(start, deg, t0, dt, width, reach=None):
    """A crack from `start` in one direction, to the rim of the wall or `reach` metres far."""
    d = (math.cos(math.radians(deg)), math.sin(math.radians(deg)))
    o = where[start]
    cost, prev, heap, goal = {start: 0}, {}, [(0, start)], None
    while heap:
        c, n = heapq.heappop(heap)
        if c > cost[n]: continue
        x, y = where[n]
        if abs(abs(x) - W / 2) < 0.01 or y < 0.01 or y > H - 0.01 or (reach and dist(o, (x, y)) > reach):
            goal = n; break
        for m in graph[n]:
            ln = dist(where[m], (x, y)) or 1e-6
            v = (where[m][0] - o[0], where[m][1] - o[1])
            off = abs(v[0] * d[1] - v[1] * d[0]) + max(0, -(v[0] * d[0] + v[1] * d[1])) * 3
            w = ln * (1 + 1.6 * off + 0.9 * rnd.random() + (3 if edge(n, m) in crack else 0))
            if c + w < cost.get(m, 1e9):
                cost[m] = c + w; prev[m] = n; heapq.heappush(heap, (c + w, m))
    if goal is None: return []
    path = [goal]
    while path[-1] in prev: path.append(prev[path[-1]])
    path.reverse()
    total = sum(dist(where[a], where[b]) for a, b in zip(path, path[1:])) or 1
    run = 0
    # a crack jumps: fast, then a pause, then fast again
    f = lambda s: t0 + dt * (s / total + 0.09 * math.sin(s / total * 9.4))
    for a, b in zip(path, path[1:]):
        ln = dist(where[a], where[b])
        if edge(a, b) not in crack:
            thin = 1 - (0.45 if reach is None else 0.85) * (run + ln / 2) / total
            crack[edge(a, b)] = ({a: f(run), b: f(run + ln)}, width * thin)
        run += ln
    return [(n, crack[edge(a, n)][0][n]) for a, n in zip(path, path[1:]) if n in crack[edge(a, n)][0]]

start = min(graph, key=lambda n: dist(where[n], HIT))
for deg, t0, dt, width in RUNS:
    path = run_from(start, deg, t0, dt, width)
    for n, t in rnd.sample(path[1:-1], min(len(path) - 2, 4)):
        run_from(n, deg + rnd.choice([-1, 1]) * rnd.uniform(38, 80), t + 0.015, 0.05, 0.4 * width, rnd.uniform(0.35, 0.95))

# ------------------------------------------------------------------ the hole, and the seven large pieces of it
rnd = random.Random(8)
MID = (0.04, 1.93)
def in_hole(p):
    """The middle that breaks out. Its edge follows the shards', so this only says roughly where."""
    x, y = p[0] - MID[0], p[1] - MID[1]
    a = math.atan2(y, x)
    r = 1 + 0.1 * math.sin(2 * a + 0.6) + 0.09 * math.sin(3 * a + 2.1) + 0.07 * math.sin(5 * a + 4) + 0.05 * math.sin(9 * a)
    return math.hypot(x / 1.66, y / 1.3) < r

def hull(pts):
    pts = sorted(set(pts))
    def half(ps):
        h = []
        for p in ps:
            while len(h) > 1 and (h[-1][0] - h[-2][0]) * (p[1] - h[-2][1]) - (h[-1][1] - h[-2][1]) * (p[0] - h[-2][0]) <= 0: h.pop()
            h.append(p)
        return h[:-1]
    return half(pts) + half(pts[::-1])

# (in the order of STONES in lib/cinematic/stones.ts: round the hole, with the one in the middle fifth)
PLACES = [(-0.5, 0.68), (0.52, 0.67), (1.03, -0.01), (0.52, -0.69), (0.0, 0.0), (-0.5, -0.69), (-1.03, 0.0)]
SIZE = (0.96, 0.62)
def stone(cx, cy):
    """An uneven slab: four corners, each pulled about and most of them knocked off; no two sides parallel."""
    pts = []
    for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
        x, y = sx * SIZE[0] / 2 * rnd.uniform(0.94, 1.06), sy * SIZE[1] / 2 * rnd.uniform(0.9, 1.08)
        a, b = rnd.uniform(0.06, 0.46), rnd.uniform(0.06, 0.4)
        pts += [(cx + x - sx * a * SIZE[0] / 2 * 1.2, cy + y), (cx + x, cy + y - sy * b * SIZE[1])]
    return hull(pts)
stones = [stone(MID[0] + x + rnd.uniform(-0.01, 0.01), MID[1] + y + rnd.uniform(-0.01, 0.01)) for x, y in PLACES]

# a shard is a list of corners, each with the crack along the edge that starts there: [when at this end, when at the other, width]
NONE = (9, 9, 0)
def cut(shard, a, b):
    """Cuts a shard along the line a → b: what is left of it (inside a stone), what is right of it."""
    side = lambda p: (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])
    ins, outs = [], []
    n = len(shard)
    for i, (p, c) in enumerate(shard):
        q = shard[(i + 1) % n][0]
        sp, sq = side(p), side(q)
        here, there = (ins, outs) if sp >= 0 else (outs, ins)
        if sp * sq < 0:
            t = sp / (sp - sq)
            m = (p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t)
            tm = c[0] + (c[1] - c[0]) * t
            here.append((p, (c[0], tm, c[2])))
            here.append((m, NONE))  # along the cut
            there.append((m, (tm, c[1], c[2])))
        else:
            here.append((p, c))
    tidy = lambda s: [e for i, e in enumerate(s) if dist(e[0], s[(i + 1) % len(s)][0]) > 0.003]
    return tidy(ins), tidy(outs)

area = lambda poly: abs(sum(poly[k][0] * poly[(k + 1) % len(poly)][1] - poly[(k + 1) % len(poly)][0] * poly[k][1] for k in range(len(poly)))) / 2
centre = lambda poly: (sum(p[0] for p in poly) / len(poly), sum(p[1] for p in poly) / len(poly))
flat = lambda s: [p for p, _ in s]

pieces = []  # (shard, number of the stone it belongs to or None)
for poly in cells:
    todo = [[(p, (lambda c, a, b: (c[0][a], c[0][b], c[1]) if c and a in c[0] and b in c[0] else NONE)(crack.get(edge(key(p), key(poly[(i + 1) % len(poly)]))), key(p), key(poly[(i + 1) % len(poly)]))) for i, p in enumerate(poly)]]
    for k, st in enumerate(stones):
        rest = []
        for s in todo:
            inside, cuts = s, []
            for i, a in enumerate(st):
                inside, off = cut(inside, a, st[(i + 1) % len(st)])
                if len(off) > 2 and area(flat(off)) > 2e-5: cuts.append(off)
                if len(inside) < 3: break
            if len(inside) > 2 and area(flat(inside)) > 2e-5:
                pieces.append((inside, k))
                rest += cuts
            else: rest.append(s)  # (it does not reach into this stone)
        todo = rest
    pieces += [(s, None) for s in todo]

# ------------------------------------------------------------------ bodies: the stones, then every other piece of the middle by itself
bodies = [dict(c=centre(st), t=round(rnd.uniform(0.19, 0.25), 3)) for st in stones]
shards = []
for s, k in pieces:
    poly = flat(s)
    m = centre(poly)
    on = k if k is not None else -1
    if k is None and in_hole(m):
        # (never thicker than it is wide)
        on = len(bodies)
        bodies.append(dict(c=m, t=round(min(0.17, max(0.02, math.sqrt(area(poly)) * rnd.uniform(0.6, 1.1))), 3)))
    shards.append(dict(poly=poly, crack=[c for _, c in s], on=on, drop=0, c=m))

# where two bodies meet, the plaster breaks when the wall bursts, if it has not cracked there before
def touches(a, b, c, d):
    """Do the edges a–b and c–d lie along each other?"""
    ln = dist(a, b)
    if ln < 1e-4: return False
    u = ((b[0] - a[0]) / ln, (b[1] - a[1]) / ln)
    off = lambda p: abs((p[0] - a[0]) * u[1] - (p[1] - a[1]) * u[0])
    if off(c) > 0.004 or off(d) > 0.004: return False
    s, e = sorted(((c[0] - a[0]) * u[0] + (c[1] - a[1]) * u[1], (d[0] - a[0]) * u[0] + (d[1] - a[1]) * u[1]))
    return min(ln, e) - max(0, s) > 0.003
grid = {}
G = 0.25
boxes = []
for i, s in enumerate(shards):
    xs, ys = [p[0] for p in s["poly"]], [p[1] for p in s["poly"]]
    boxes.append((min(xs) - 0.005, max(xs) + 0.005, min(ys) - 0.005, max(ys) + 0.005))
    for gx in range(int(boxes[i][0] // G), int(boxes[i][1] // G) + 1):
        for gy in range(int(boxes[i][2] // G), int(boxes[i][3] // G) + 1): grid.setdefault((gx, gy), set()).add(i)
for i, s in enumerate(shards):
    near = set().union(*(grid[(gx, gy)] for gx in range(int(boxes[i][0] // G), int(boxes[i][1] // G) + 1) for gy in range(int(boxes[i][2] // G), int(boxes[i][3] // G) + 1))) - {i}
    n = len(s["poly"])
    s["out"] = [0] * n  # 1: this edge is a side of the body, somebody will see it
    for k in range(n):
        a, b = s["poly"][k], s["poly"][(k + 1) % n]
        others = {shards[j]["on"] for j in near if any(touches(a, b, shards[j]["poly"][m], shards[j]["poly"][(m + 1) % len(shards[j]["poly"])]) for m in range(len(shards[j]["poly"])))}
        if others - {s["on"]}:
            s["out"][k] = 1
            if s["crack"][k][2] < 0.35: s["crack"][k] = (min(0.497, s["crack"][k][0]), min(0.497, s["crack"][k][1]), 0.35 + 0.5 * rnd.random())

# ------------------------------------------------------------------ the masonry that stays, with ragged ends at the hole
hc = H / COURSES
blocks = []
for row in range(COURSES):
    x = -W / 2 - (LONG / 2 if row % 2 else 0)
    y0 = row * hc
    while x < W / 2 - 1e-6:
        a, b = max(-W / 2, x), min(W / 2, x + LONG)
        x += LONG
        ends = [in_hole((a, y0 + hc / 2)), in_hole((b, y0 + hc / 2))]
        if all(ends): continue
        poly, broken = [(a, y0), (b, y0), (b, y0 + hc), (a, y0 + hc)], [0, 0, 0, 0]
        if any(ends):
            # a block at the edge breaks somewhere, or hangs on whole, or has come out with the rest
            f = rnd.uniform(0.25, 0.95)
            if f < 0.33: continue
            if f < 0.8:
                lean = rnd.uniform(-0.07, 0.07)
                m = b - f * (b - a) if ends[0] else a + f * (b - a)
                poly = [(m, y0), (b, y0), (b, y0 + hc), (m + lean, y0 + hc)] if ends[0] else [(a, y0), (m, y0), (m + lean, y0 + hc), (a, y0 + hc)]
                broken = [0, 0, 0, 1] if ends[0] else [0, 1, 0, 0]
        blocks.append(dict(poly=poly, cut=broken))

# lumps of every size that stood behind the plaster and come out with it: [z, y, radius]
lumps = []
while len(lumps) < 84:
    p = (MID[0] + rnd.uniform(-1.6, 1.6), MID[1] + rnd.uniform(-1.3, 1.3))
    if in_hole(p): lumps.append([round(p[0], 3), round(p[1], 3), rnd.choice([0.012, 0.016, 0.02, 0.026, 0.034, 0.045, 0.06, 0.08])])

# ------------------------------------------------------------------ the shards that drop off beforehand
# small ones beside an open crack, each a moment after it has passed (not off the stones: they are written on,
# and not where the blocks have gone, too: one would look through the wall before it breaks)
def backed(s):
    if s["on"] >= 0: return True
    whole = [(b["poly"][0][0], b["poly"][1][0], b["poly"][0][1], b["poly"][2][1]) for b in blocks if not any(b["cut"])]
    return all(any(a - 1e-6 <= x <= c + 1e-6 and d - 1e-6 <= y <= e + 1e-6 for a, c, d, e in whole) for x, y in [s["c"]] + s["poly"])
loose = [s for s in shards if 0.004 < area(s["poly"]) < 0.05 and s["c"][1] > 0.5 and not 0 <= s["on"] < len(stones) and backed(s) and any(j[2] > 0.45 and j[1] < 0.49 for j in s["crack"])]
rnd.shuffle(loose)
taken = []
for s in loose:
    if len(taken) >= 15: break
    # (in small groups: where one has gone its neighbour follows)
    near = min((dist(s["c"], q["c"]) for q in taken), default=9)
    if not (near < 0.24 or near > 0.8): continue
    s["drop"] = round(min(0.47, max(j[1] for j in s["crack"] if j[2] > 0 and j[1] < 0.49) + rnd.uniform(0.03, 0.13)), 4)
    taken.append(s)

r4 = lambda poly: [[round(a, 4), round(b, 4)] for a, b in poly]
data = dict(
    w=W, h=H, skin=SKIN, deep=DEEP, hit=HIT, stones=len(stones),
    bodies=[dict(c=[round(v, 4) for v in b["c"]], t=b["t"]) for b in bodies],
    lumps=lumps,
    blocks=[dict(poly=r4(b["poly"]), cut=b["cut"]) for b in blocks],
    shards=[dict(poly=r4(s["poly"]), crack=[[round(v, 4) for v in j] for j in s["crack"]], out=s["out"], on=s["on"], drop=s["drop"]) for s in shards],
)
with open(out, "w", newline="\n") as fh: json.dump(data, fh, separators=(",", ":"))
hole = [s for s in shards if s["on"] >= 0]
print("shards", len(shards), "bodies", len(bodies), "blocks", len(blocks), "drop", len(taken), "| wall %.3f m² of %.1f, hole %.2f m²" % (sum(area(s["poly"]) for s in shards), W * H, sum(area(s["poly"]) for s in hole)))
print("hole z %.2f … %.2f, y %.2f … %.2f" % (min(p[0] for s in hole for p in s["poly"]), max(p[0] for s in hole for p in s["poly"]), min(p[1] for s in hole for p in s["poly"]), max(p[1] for s in hole for p in s["poly"])))
print("wrote", out, os.path.getsize(out))
