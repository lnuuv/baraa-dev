# headless Blender: builds the figure from blocks, after Albaraa's own design, and writes flat arrays for pack.mjs
#   blender -b --factory-startup -P blocks.py -- full|lite [preview.png]
# Metres, feet on the floor, facing +z, +y up. The design is drawn at about 1 px = 1 mm, seen 22 degrees from his right.
import json, math, os, sys, time
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index("--") + 1:]
LV = ARGS[0]
FULL = LV == "full"
WORK = os.environ["FIGURE_WORK"] + "/"
T0 = time.time()
U = 0.040                      # one block of the head: the face is seven of them wide
SUB = 2 if FULL else 1         # how often each cell is divided again, for soft shade in the corners
CH = 0.0026                    # the narrow bevel on every edge
rng = np.random.default_rng(11)

# ------------------------------------------------------------------ colours, read from the design
def hx(s):
    return tuple(int(s[i:i + 2], 16) for i in (1, 3, 5))
def tint(c, k, to=(255, 255, 255)):
    return tuple(int(round(a + (b - a) * k)) for a, b in zip(c, to))
SKIN = [hx(c) for c in ("#fdb171", "#fdaa6b", "#febd7f", "#fca86a", "#f6a064")]
FACE, FACE_LOW, NOSE, EAR_IN = hx("#fdb77a"), hx("#f9ae72"), hx("#fbab70"), hx("#dc7c48")
SKIN_RIM = hx("#ffc896")
HAIR_L = [hx(c) for c in ("#3f2d2a", "#432f2c", "#3a2825")]
HAIR_D = [hx(c) for c in ("#151112", "#1b1516", "#201919")]
HAIR_RIM, HAIR_RIM_D = hx("#8a6045"), hx("#3a2a24")
BROW, PUPIL, IRIS, LASH = hx("#291e1b"), hx("#191416"), hx("#4a322d"), hx("#141012")
WHITE, WHITE_TOP, MOUTH, TEETH, TEETH_TOP = hx("#f7f7f7"), hx("#c9c6cd"), hx("#81281b"), hx("#f6f6f6"), hx("#d6d2d6")
SHIRT = [hx(c) for c in ("#1f1e25", "#17161b", "#25242b", "#1b1a20", "#2b2a31", "#131217")]
SLEEVE = [hx(c) for c in ("#1f1c20", "#181518", "#2a2529", "#332c2f", "#17161b")]
SHIRT_RIM = hx("#3c3839")
JEANS = [hx(c) for c in ("#7a99c7", "#7090c1", "#819ecb", "#6687b8", "#8aa5cf", "#7493c4")]
JEANS_L = [hx(c) for c in ("#94add5", "#a4b8d9", "#9ab1d7")]
JEANS_D = [hx(c) for c in ("#3f5a86", "#4a6896", "#36507a")]
JEANS_RIM = hx("#a9bedd")
BLACK, STRAP, DIAL, BUTTON = hx("#141318"), hx("#1b1a20"), hx("#34323a"), hx("#eeeeee")
SHOE, SHOE_D, SOLE = hx("#e9e9ea"), hx("#cfd0d4"), hx("#f4f4f4")

def patchwork(rows, cols, colours, merge=0.32, weights=None):
    """the pixel pattern of the design: single squares, some of them joined two by one"""
    m = np.empty((rows, cols), object)
    p = None if weights is None else np.array(weights) / sum(weights)
    for r in range(rows):
        for c in range(cols):
            m[r, c] = colours[rng.choice(len(colours), p=p)]
            k = rng.random()
            if c and k < merge * 0.6: m[r, c] = m[r, c - 1]
            elif r and k < merge: m[r, c] = m[r - 1, c]
    return m

# ------------------------------------------------------------------ the mesh
P, N, C, S_, R, W, Q = [], [], [], [], [], [], []   # position, normal, colour, sheet (0 skin, 1 cloth), roughness, weight tag, quads
place = [np.eye(4)]
def put(pts, nor, col, sheet, rough, tag):
    M = place[-1]
    i = len(P)
    for p in pts:
        P.append(M[:3, :3] @ np.asarray(p, float) + M[:3, 3])
        C.append(col); S_.append(sheet); R.append(rough); W.append(tag)
    for n in (nor if np.ndim(nor) == 2 else [nor] * len(pts)):
        n = M[:3, :3] @ np.asarray(n, float)
        N.append(n / (np.linalg.norm(n) + 1e-12))
    return i
def quad(pts, nor, col, out, sheet, rough, tag):
    """one four-cornered face; `out` is any direction it has to look towards"""
    a, b, c, d = [np.asarray(p, float) for p in pts]
    g = np.cross(c - a, d - b)
    if g @ np.asarray(out) < 0:
        pts = pts[::-1]
        if np.ndim(nor) == 2: nor = nor[::-1]
    i = put(pts, nor, col, sheet, rough, tag)
    Q.append((i, i + 1, i + 2, i + 3))
unit = lambda v: np.asarray(v, float) / (np.linalg.norm(v) + 1e-12)
mix = lambda a, b, t: np.asarray(a) + (np.asarray(b) - np.asarray(a)) * t

def grid(p00, p10, p11, p01, cols, nor, out, st):
    """a flat face divided into cells; cols[row][col], rows run from p00 to p01"""
    nv, nu = len(cols), len(cols[0])
    at = lambda u, v: mix(mix(p00, p10, u), mix(p01, p11, u), v)
    for r in range(nv * SUB):
        for c in range(nu * SUB):
            u0, u1, v0, v1 = c / (nu * SUB), (c + 1) / (nu * SUB), r / (nv * SUB), (r + 1) / (nv * SUB)
            quad([at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)], nor, cols[r // SUB][c // SUB], out, *st)

def tube(rings, around, along, colours, *, sheet=1, rough=0.69, tag="body", rim=None, caps=(None, None), skip=(), ch=CH, dark=None, merge=0.32):
    """
    A bevelled block, or several in a row that share their joints. rings: four corners each, in order round
    the axis. around: cells on side 0 (= side 2) and on side 1 (= side 3). along: cells for each stretch.
    colours: a list to patch from, or the finished pattern. caps: colours of the first and the last end.
    """
    rings = [np.asarray(r, float) for r in rings]
    na = [around[0], around[1], around[0], around[1]]
    first = np.r_[0, np.cumsum(na)]
    rows = sum(along)
    pat = colours if isinstance(colours, np.ndarray) else patchwork(rows, sum(na), colours, merge)
    if dark is not None:
        side, shades = dark
        pat[:, first[side]:first[side + 1]] = patchwork(rows, na[side], shades)
    st = (sheet, rough, tag)
    rimmed = (lambda c: tint(c, 0.16)) if rim is None else (lambda c: rim(c) if callable(rim) else rim)
    r0 = 0
    for s, n in enumerate(along):
        A, B = rings[s], rings[s + 1]
        mid = (A.mean(0) + B.mean(0)) / 2
        ends = []
        fn = []
        for k in range(4):
            j = (k + 1) % 4
            fc = (A[k] + A[j] + B[k] + B[j]) / 4
            nn = unit(np.cross(B[j] - A[k], B[k] - A[j]))
            fn.append(nn if nn @ (fc - mid) > 0 else -nn)
        for k in range(4):
            j = (k + 1) % 4
            ea, eb = unit(A[j] - A[k]) * ch, unit(B[j] - B[k]) * ch
            a0, a1, b0, b1 = A[k] + ea, A[j] - ea, B[k] + eb, B[j] - eb
            if s == 0: a0, a1 = a0 + unit(b0 - a0) * ch, a1 + unit(b1 - a1) * ch
            if s == len(along) - 1: b0, b1 = b0 - unit(b0 - a0) * ch, b1 - unit(b1 - a1) * ch
            ends.append((a0, a1, b0, b1))
            if k not in skip: grid(a0, a1, b1, b0, pat[r0:r0 + n, first[k]:first[k + 1]], fn[k], fn[k], st)
        # the bevels between the sides
        for k in range(4):
            j = (k + 1) % 4
            a, b, c, d = ends[k][1], ends[j][0], ends[j][2], ends[k][3]
            m = n * SUB
            for i in range(m):
                t0, t1 = i / m, (i + 1) / m
                quad([mix(a, d, t0), mix(b, c, t0), mix(b, c, t1), mix(a, d, t1)], [fn[k], fn[j], fn[j], fn[k]], rimmed(pat[r0 + i // SUB, first[k + 1] - 1]), fn[k] + fn[j], *st)
        # the two ends, with their bevels
        for e, on in ((0, s == 0), (1, s == len(along) - 1)):
            if not on or caps[e] is None: continue
            ring = A if e == 0 else B
            ax = unit(A.mean(0) - B.mean(0)) * (1 if e == 0 else -1)
            nn = unit(np.cross(ring[2] - ring[0], ring[3] - ring[1]))
            nn = nn if nn @ ax > 0 else -nn
            q = [ring[k] + (unit(ring[(k + 1) % 4] - ring[k]) + unit(ring[k - 1] - ring[k])) * ch for k in range(4)]
            top = patchwork(na[1], na[0], caps[e]) if isinstance(caps[e], list) else np.full((na[1], na[0]), None)
            if not isinstance(caps[e], list):
                for i in np.ndindex(top.shape): top[i] = caps[e]
            grid(q[0], q[1], q[2], q[3], top, nn, nn, st)
            for k in range(4):
                j = (k + 1) % 4
                u, v = (ends[k][0], ends[k][1]) if e == 0 else (ends[k][2], ends[k][3])
                m = na[k] * SUB
                row = r0 if e == 0 else r0 + n - 1
                for i in range(m):
                    t0, t1 = i / m, (i + 1) / m
                    quad([mix(q[k], q[j], t0), mix(q[k], q[j], t1), mix(u, v, t1), mix(u, v, t0)], [nn, nn, fn[k], fn[k]], rimmed(pat[row, first[k] + i // SUB]), nn + fn[k], *st)
                # the corner between them
                v2 = ends[j][0] if e == 0 else ends[j][2]
                quad([q[j], v, (v + v2) / 2, v2], [nn, fn[k], unit(fn[k] + fn[j]), fn[j]], rimmed(pat[row, first[k + 1] - 1]), nn + fn[k] + fn[j], *st)
        r0 += n

def ring(x0, x1, z0, z1, y):
    """front left, front right, back right, back left (as you face him): side 0 is the front, 1 his left, 2 the back, 3 his right"""
    y = np.broadcast_to(np.asarray(y, float), (4,))
    return [(x0, y[0], z1), (x1, y[1], z1), (x1, y[2], z0), (x0, y[3], z0)]
def box(x, y, z, col, *, cells=(1, 1, 1), **kw):
    c = col if isinstance(col, list) else [col]
    kw.setdefault("caps", (c, c))
    tube([ring(*x, *z, y[0]), ring(*x, *z, y[1])], (cells[0], cells[2]), [cells[1]], c, **kw)

# ------------------------------------------------------------------ the head, in its own space: chin at 0, face towards +z
HX, HZ, HAIRLINE = 3.5 * U, 3.5 * U, 6 * U
TILT = math.radians(7)         # he leans his head to his right; the idle clip adds the other three degrees
CHIN = np.array([0, 1.452, -0.004])
c_, s_ = math.cos(TILT), math.sin(TILT)
M = np.eye(4); M[:3, :3] = [[c_, -s_, 0], [s_, c_, 0], [0, 0, 1]]; M[:3, 3] = CHIN
place.append(M)
SK = dict(sheet=0, rough=0.62, tag="head", rim=SKIN_RIM)

def cuts(lo, hi, extra, step):
    v = sorted({round(x, 6) for x in list(extra) + list(np.linspace(lo, hi, round((hi - lo) / step) + 1)) if lo - 1e-9 <= x <= hi + 1e-9})
    out = [v[0]]
    for x in v[1:]:
        if x - out[-1] > 0.0012: out.append(x)
    return out
fx = lambda a: (a - 3.5) * U   # the design measured in blocks from the left edge of the face
EYES = [(0.62, 2.62), (4.38, 6.38)]
EB, ET = 2.7 * U, 4.02 * U
MX0, MX1, MB, MT = fx(1.8), fx(5.2), 1.06 * U, 1.73 * U
MR = 0.52 * U
lipz = HZ
def panel():
    holes = [(fx(a), fx(b), EB, ET) for a, b in EYES] + [(MX0, MX1, MB, MT)]
    xs = cuts(-HX + CH, HX - CH, [v for h in holes for v in h[:2]], U / SUB)
    ys = cuts(CH, HAIRLINE + U, [v for h in holes for v in h[2:]], U / SUB)
    for x0, x1 in zip(xs, xs[1:]):
        for y0, y1 in zip(ys, ys[1:]):
            mx, my = (x0 + x1) / 2, (y0 + y1) / 2
            if any(h[0] < mx < h[1] and h[2] < my < h[3] for h in holes): continue
            quad([(x0, y0, HZ), (x1, y0, HZ), (x1, y1, HZ), (x0, y1, HZ)], (0, 0, 1), FACE, (0, 0, 1), 0, 0.62, "head")
panel()
skull = patchwork(8, 28, [FACE, SKIN[0], FACE, SKIN[2]])
for q in np.ndindex(2, 28): skull[q[0] + 6, q[1]] = HAIR_D[0]
tube([ring(-HX, HX, -HZ, HZ, 0), ring(-HX, HX, -HZ, HZ, 7.6 * U)], (7, 7), [8], skull, caps=(FACE_LOW, HAIR_D[0]), skip=(0,), **SK)
box((fx(1.15), fx(5.85)), (-0.32 * U, 0.02), (-HZ + 0.03, HZ - 0.0004), FACE, cells=(5, 1, 6), **SK)            # the chin
box((fx(2.8), fx(4.2)), (2.2 * U, 2.75 * U), (HZ - 0.01, HZ + 0.0045), NOSE, cells=(2, 1, 1), **{**SK, "rim": tint(NOSE, 0.12)}, ch=0.0014)
quad([(fx(2.45), 0.62 * U, HZ + 0.0004), (fx(4.75), 0.62 * U, HZ + 0.0004), (fx(4.75), 0.88 * U, HZ + 0.0004), (fx(2.45), 0.88 * U, HZ + 0.0004)], (0, 0, 1), FACE_LOW, (0, 0, 1), 0, 0.62, "head")

def flat(x, y, z, cols, xs=1, ys=1, rough=0.3):
    grid((x[0], y[0], z), (x[1], y[0], z), (x[1], y[1], z), (x[0], y[1], z), [[cols] * xs] * ys, (0, 0, 1), (0, 0, 1), (0, rough, "head"))
def well(x0, x1, y0, y1, d, col, top):
    """the four walls of an opening in the face"""
    for a, b, n, c in (((x0, y0), (x0, y1), (1, 0, 0), col), ((x1, y0), (x1, y1), (-1, 0, 0), col), ((x0, y0), (x1, y0), (0, 1, 0), col), ((x0, y1), (x1, y1), (0, -1, 0), top)):
        quad([(*a, HZ), (*b, HZ), (*b, HZ - d), (*a, HZ - d)], n, c, n, 0, 0.6, "head")
for i, (a, b) in enumerate(EYES):
    x0, x1, sg = fx(a), fx(b), -1 if i == 0 else 1
    D = 0.0085
    well(x0, x1, EB, ET, D, SKIN[4], LASH)
    flat((x0, x1), (EB, ET - 0.3 * U), HZ - D, WHITE, 4, 3)
    flat((x0, x1), (ET - 0.3 * U, ET), HZ - D, WHITE_TOP, 4, 1)
    c = (a + b) / 2 - sg * 0.22                                   # both look at whoever stands in front of him
    K = dict(sheet=0, rough=0.22, tag="head", ch=0.0008)
    box((fx(c - 0.48), fx(c + 0.48)), (EB + 0.33 * U, ET + 0.05 * U), (HZ - D - 0.002, HZ - D + 0.0022), PUPIL, rim=PUPIL, cells=(1, 2, 1), **K)
    box((fx(c - 0.48), fx(c + 0.48)), (EB + 0.0006, EB + 0.33 * U), (HZ - D - 0.002, HZ - D + 0.0022), IRIS, rim=IRIS, **K)
    L = dict(sheet=0, rough=0.6, tag="head", rim=LASH, ch=0.0012)
    box((x0 - 0.05 * U, x1 + 0.05 * U), (ET - 0.2 * U, ET + 0.05 * U), (HZ - D, HZ + 0.0028), LASH, cells=(4, 1, 1), **L)
    o = x0 if sg < 0 else x1
    box((o - 0.05 * U, o + 0.05 * U), (ET - 0.46 * U, ET - 0.18 * U), (HZ - D, HZ + 0.0022), LASH, **L)
    # the brow, a little higher at the nose
    y = [4.42 * U + (0.07 * U if q else 0) for q in ((0, 1, 1, 0) if sg < 0 else (1, 0, 0, 1))]
    bx = (fx(0.5), fx(2.78)) if sg < 0 else (fx(4.22), fx(6.5))
    tube([ring(*bx, HZ - 0.004, HZ + 0.006, y), ring(*bx, HZ - 0.004, HZ + 0.006, np.array(y) + 0.5 * U)], (4, 1), [1], [BROW], caps=(BROW, BROW), sheet=0, rough=0.8, tag="head", rim=hx("#3d2c27"), ch=0.0014)
# the mouth: an open smile, square at the top, round at the lower corners
D = 0.009
for sx, x in ((1, MX0), (-1, MX1)):
    arc = [(x + sx * MR * (1 - math.cos(t)), MB + MR * (1 - math.sin(t))) for t in np.linspace(0, math.pi / 2, 7)]
    for p, q in zip(arc, arc[1:]):
        quad([(x, MB, HZ), (*p, HZ), (*q, HZ), (x, MB, HZ)], (0, 0, 1), FACE, (0, 0, 1), 0, 0.62, "head")
        n = unit((x + sx * MR - (p[0] + q[0]) / 2, MB + MR - (p[1] + q[1]) / 2, 0))
        quad([(*p, HZ), (*q, HZ), (*q, HZ - D), (*p, HZ - D)], n, MOUTH, n, 0, 0.6, "head")
well(MX0, MX1, MB, MT, D, MOUTH, MOUTH)
flat((MX0, MX1), (MB, MT), HZ - D, MOUTH, 6, 2, 0.6)
tube([ring(fx(2.24), fx(4.78), HZ - D, HZ - 0.0045, y) for y in (MB, MT - 0.15 * U, MT)], (5, 1), [2, 1], np.array([[c] * 12 + [None] for c in (TEETH, TEETH, TEETH_TOP)], object)[:, :12],
     caps=(TEETH, TEETH_TOP), sheet=0, rough=0.3, tag="head", rim=lambda c: c, ch=0.0008)
# ears, with the darker hollow
for sg in (-1, 1):
    a, b = sorted((sg * (HX - 0.004), sg * (HX + 1.04 * U)))
    box((a, b), (1.02 * U, 2.98 * U), (-0.6 * U, 1.35 * U), [FACE, SKIN[0]], cells=(1, 2, 2), **SK)
    a, b = sorted((sg * HX, sg * (HX + 0.56 * U)))
    box((a, b), (1.5 * U, 2.5 * U), (1.3 * U, 1.35 * U + 0.0012), EAR_IN, sheet=0, rough=0.62, tag="head", rim=EAR_IN, ch=0.0005)
    a, b = sorted((sg * (HX + U), sg * (HX + 1.04 * U + 0.0012)))
    box((a, b), (1.5 * U, 2.5 * U), (-0.1 * U, 0.85 * U), EAR_IN, sheet=0, rough=0.62, tag="head", rim=EAR_IN, ch=0.0005)

# hair: a shell of single blocks, rounded like a crown. The light ones stand out further than the dark ones between them.
def lock(i, j, k, face, push=0.0, lo=None, hi=None, trim=None):
    """block (i, j, k) of the shell; `push` moves it out along `face`; lo and hi are heights in blocks; trim narrows it in x"""
    light = ((i + j + k) % 2 == 0) != (rng.random() < 0.12)
    d = (0.24 + 0.30 * rng.random() if light else 0.10 * rng.random()) + push
    a = np.array([i - 0.5, j if lo is None else lo, k - 0.5]); b = np.array([i + 0.5, j + 1 if hi is None else hi, k + 0.5])
    if trim: a[0], b[0] = max(a[0], trim[0]), min(b[0], trim[1])
    f = np.array(face, float)
    a += np.minimum(f, 0) * d; b += np.maximum(f, 0) * d
    e = 0.035 if light else 0.0                                # no two faces in one plane
    j_ = (rng.random(3) - 0.5) * (0.10 if light else 0.04) * (1 - np.abs(f))
    a, b = (a - e + j_) * U, (b + e + j_) * U
    box((a[0], b[0]), (a[1], b[1]), (a[2], b[2]), (HAIR_L if light else HAIR_D)[rng.integers(3)], sheet=0, rough=0.66, tag="head", rim=HAIR_RIM if light else HAIR_RIM_D, ch=0.0022)
for i in range(-3, 4):                                         # the front: a lock in the middle of the forehead, one at each corner
    lock(i, 6, 3, (0, 0, 1), 0.42)
    lock(i, 7, 3, (0, 0, 1), 0.10)
lock(0, 5, 3, (0, 0, 1), 0.40, lo=5.45)
lock(-3, 5, 3, (0, 0, 1), 0.40, lo=4.95, trim=(-3.62, -2.92))
lock(3, 5, 3, (0, 0, 1), 0.40, lo=4.95, trim=(2.92, 3.62))
for sg in (-1, 1):                                             # the sides: round the ears, down in front of them and behind
    for k in range(-3, 4):
        low = {3: 3, 2: 2.55, 1: 3, 0: 3, -1: 3, -2: 1, -3: 1}[k]
        for j in range(int(low), 8):
            out = {7: 0.18, 6: 0.55, 5: 0.72, 4: 0.66}.get(j, 0.5) - (0.18 if abs(k) == 3 else 0)
            lock(sg * 3, j, k, (sg, 0, 0), out, lo=max(j, low), trim=(3.54, 9) if k == 3 and sg > 0 else (-9, -3.54) if k == 3 else None)
for i in range(-3, 4):                                         # the back, down to the neck
    for j in range(0 if abs(i) < 3 else 1, 8):
        lock(i, j, -3, (0, 0, -1), {7: 0.18, 6: 0.55, 1: 0.5, 0: 0.4}.get(j, 0.68) - (0.18 if abs(i) == 3 else 0))
for i in range(-3, 4):                                         # the crown, higher towards the middle
    for k in range(-3, 4):
        e = max(abs(i), abs(k))
        if abs(i) == 3 and abs(k) == 3: continue
        lock(i, 8, k, (0, 1, 0), {3: -0.62, 2: -0.28}.get(e, -0.12), lo=7.2)
place.pop()

# ------------------------------------------------------------------ neck, shirt
SK = dict(sheet=0, rough=0.62, rim=SKIN_RIM)
tube([ring(-0.060, 0.060, -0.085, 0.066, 1.31), ring(-0.060, 0.060, -0.080, 0.070, 1.375), ring(-0.058, 0.058, -0.078, 0.070, 1.482)], (3, 4), [2, 2], [SKIN[0], SKIN[1], SKIN[2], SKIN[3]], caps=(None, SKIN[0]), tag="neck", **SK)
box((-0.040, 0.034), (1.285, 1.352), (0.03, 0.0955), [SKIN[0], SKIN[2]], cells=(2, 2, 1), **SK)
tube([ring(-0.068, 0.064, 0.03, 0.0965, 1.347), ring(-0.062, 0.062, 0.02, 0.074, 1.398)], (3, 1), [1], [SKIN[0], SKIN[3], SKIN[2]], caps=(SKIN[0], SKIN[0]), **{**SK, "rim": SKIN[2]})
SH = dict(rim=SHIRT_RIM)
T = lambda w, d, y, z=0.0: ring(-w / 2, w / 2, z - d / 2, z + d / 2, y)
tube([T(.350, .200, .797), T(.340, .194, .845), T(.312, .178, 1.0), T(.322, .188, 1.25), T(.322, .180, 1.348), T(.215, .150, 1.392, -.004)], (8, 5), [1, 4, 6, 2, 1], SHIRT, caps=(SHIRT[1], SHIRT[1]), merge=0.22, **SH)
# collar: a stand round the neck, falling to two stepped points in front
CO = dict(rim=hx("#46403f"))
CL = [hx(c) for c in ("#232026", "#1d1b21", "#2a272d")]
box((-0.100, 0.100), (1.342, 1.408), (-0.112, -0.076), CL, cells=(5, 2, 1), **CO)
for sg in (-1, 1):
    a, b = sorted((sg * 0.066, sg * 0.110)); lean = 0.014 * sg
    r0 = ring(a, b, -0.112, 0.092, (1.338, 1.338, 1.350, 1.350)); r1 = ring(a - lean, b - lean, -0.106, 0.080, (1.384, 1.384, 1.410, 1.410))
    tube([r0, r1], (1, 5), [2], CL, caps=(CL[0], CL[2]), **CO)
    a, b = sorted((sg * 0.074, sg * 0.115))
    tube([ring(a, b, 0.070, 0.1125, 1.309 if sg < 0 else 1.314), ring(a - lean * .6, b - lean, 0.056, 0.100, 1.380)], (1, 1), [2], CL, caps=(CL[1], CL[2]), **CO)
box((-0.0745, -0.036), (1.3165, 1.352), (0.080, 0.1105), CL[0], **CO)
box((0.031, 0.0745), (1.294, 1.350), (0.080, 0.1105), CL, cells=(1, 2, 1), **CO)
# placket and button
box((-0.040, 0.003), (1.277, 1.3185), (0.088, 0.1055), CL[1], **CO)
box((-0.0305, -0.0065), (1.2855, 1.3095), (0.100, 0.1085), BUTTON, rough=0.4, rim=WHITE, ch=0.0012)
box((0.0035, 0.0345), (1.234, 1.2965), (0.088, 0.1035), CL, cells=(1, 2, 1), **CO)

# ------------------------------------------------------------------ arms: hands in the pockets
def frame(d, twist):
    """two directions across an axis; twist 0 has the first one along x"""
    d = unit(d); a = unit(np.array([1.0, 0, 0]) - d * d[0]); b = np.cross(a, d)
    if b[2] < 0: b = -b
    c, s = math.cos(twist), math.sin(twist)
    return a * c + b * s, b * c - a * s
def square(c, a, b, w, d=None):
    d = w if d is None else d
    return np.array([c - a * w / 2 + b * d / 2, c + a * w / 2 + b * d / 2, c + a * w / 2 - b * d / 2, c - a * w / 2 - b * d / 2])
def onto(points, d, c, n):
    """slides points along d until they lie in the plane through c"""
    return np.array([p + d * (((c - p) @ n) / (d @ n)) for p in points])
for sg in (-1, 1):
    sh, el, wr, hd = (np.array(p) * (sg, 1, 1) for p in ((0.194, 1.345, 0.0), (0.268, 1.012, -0.050), (0.211, 0.806, 0.050), (0.168, 0.690, 0.056)))
    d1, d2 = unit(el - sh), unit(wr - el)
    a, b = frame(d1, sg * math.radians(-38))
    A0 = square(sh + d1 * 0.16, a, b, 0.108)
    E = onto(A0, d1, el, unit(d1 + d2))
    wrist = onto(E, d2, wr, d2); wrist = wr + (wrist - wrist.mean(0)) * 0.88
    d3 = unit(hd - wr)
    hand = onto(wrist, d3, hd, d3); hand = hd + (hand - hand.mean(0)) * 0.9
    tube([A0, E, wrist, hand], (3, 3), [5, 6, 2], SKIN, caps=(SKIN[0], SKIN[0]), **SK)
    # sleeve, with its turned-up edge
    slv = 0.222
    top = square(sh + d1 * -0.004, a, b, 0.128); top = onto(top, d1, np.array([sh[0], 1.362, 0.0]), unit(np.array([sg * 0.16, 1.0, 0.0])))
    low, cuff = sh + d1 * (slv - 0.042), sh + d1 * slv
    tube([top, square(low, a, b, 0.139)], (3, 3), [4], SLEEVE, caps=(SLEEVE, SLEEVE[1]), merge=0.1, **SH)
    tube([square(low, a, b, 0.147), square(cuff, a, b, 0.150)], (4, 4), [1], SLEEVE, caps=(BLACK, BLACK), merge=0.1, **SH)
    # the watch on his left wrist
    at = lambda t, grow: el + d2 * t + ((onto(E, d2, el + d2 * t, d2) - (el + d2 * t)) * (1 - 0.12 * t / np.linalg.norm(wr - el))) * grow
    if sg > 0:
        tube([at(0.136, 1.15), at(0.180, 1.15)], (3, 3), [1], [STRAP, BLACK, STRAP], caps=(BLACK, BLACK), rim=hx("#3a383f"))
        g = at(0.158, 1.15); n = unit((g[1] + g[2]) / 2 - g.mean(0)); fr = unit((g[0] + g[1]) / 2 - g.mean(0))
        c = (g[1] + g[2]) / 2 + fr * 0.022
        for w, h, o0, o1, col in ((0.064, 0.058, -0.006, 0.012, STRAP), (0.046, 0.042, 0.010, 0.0135, DIAL)):
            q = [c + fr * w / 2 * u + d2 * h / 2 * v for u, v in ((-1, 1), (1, 1), (1, -1), (-1, -1))]
            tube([np.array(q) + n * o0, np.array(q) + n * o1], (2, 2), [1], [col], caps=(col, [col, tint(col, 0.10)]), rough=0.3 if col == DIAL else 0.6, rim=hx("#4a4850"), ch=0.0016)

# ------------------------------------------------------------------ jeans: one leg each side, meeting in the seam
for sg in (-1, 1):
    def leg(i, o, d, y, z=0.0):
        a, b = sorted((sg * i, sg * o)); return ring(a, b, z - d / 2, z + d / 2, y)
    r = [leg(0, .164, .176, .845), leg(0, .170, .190, .800), leg(0, .196, .214, .716, .002), leg(.004, .228, .216, .600, .002), leg(.040, .243, .206, .400), leg(.058, .272, .214, .052, -.002)]
    n = [1, 2, 3, 6, 10]
    pat = patchwork(sum(n), 22, JEANS, 0.25)
    for q in range(sum(n)):                                    # worn lighter down the front of the thigh, dark between the legs
        for c in range(6):
            if 5 <= q <= 14 and 1 <= c <= 4 and rng.random() < 0.34: pat[q, c] = JEANS_L[rng.integers(3)]
    inner = 3 if sg > 0 else 1
    tube(r, (6, 5), n, pat, caps=(None, JEANS_D[0]), rim=JEANS_RIM, dark=(inner, JEANS_D))
    # the pocket: the denim goes over the hand, and its edge falls from the hem of the shirt to the side seam
    line = [np.array(p) for p in ((.090, .808), (.158, .748), (.242, .7175))]
    front, foot = (.0985, .1190, .1240), (.1040, .1050, .1040)
    for e, cells in ((0, 2), (1, 2)):
        (xa, ya), (xb, yb) = line[e], line[e + 1]
        lo_, hi_ = [], []
        for x_, y_, zf, zb in ((xa, ya, e, .0), (xb, yb, e + 1, .0), (xb, yb, e + 1, -.104), (xa, ya, e, -.104)):
            hi_.append((sg * x_, y_, front[zf] if zb == 0 else zb)); lo_.append((sg * min(x_, .2300), .47, foot[zf] if zb == 0 else zb))
        if sg < 0: lo_, hi_ = [[q[i] for i in (1, 0, 3, 2)] for q in (lo_, hi_)]
        tube([lo_, hi_], (cells, 3), [7], JEANS, caps=(None, JEANS_D[1]), rim=lambda c: c, ch=0.0006)
        d = [np.array((sg * x_, y_, front[e + o] + .0006)) for o, (x_, y_) in enumerate((line[e], line[e + 1]))]
        t = unit(d[1] - d[0]); a = unit(np.cross(t, (0, 0, 1)))
        tube([square(d[0], a, np.array([0, 0, 1.0]), .006, .004), square(d[1], a, np.array([0, 0, 1.0]), .006, .004)], (1, 1), [2], [JEANS_L[1]], caps=(JEANS_L[1], JEANS_L[1]), rim=JEANS_L[1], ch=0.0008)
    # shoes: the design ends at the thigh, so they are the plainest ones that go with it
    a, b = sorted((sg * .078, sg * .252))
    box((a, b), (0.0, 0.026), (-0.098, 0.178), SOLE, cells=(4, 1, 7), rim=SOLE, rough=0.6)
    a, b = sorted((sg * .084, sg * .246))
    tube([ring(a, b, -0.092, 0.170, 0.026), ring(a, b, -0.092, 0.166, (.062, .062, .095, .095))], (4, 6), [2], [SHOE, SHOE, SHOE_D], caps=(SHOE, [SHOE, SHOE_D, SHOE]), rough=0.6)
box((-0.0085, 0.0085), (0.705, 0.803), (0.085, 0.1125), JEANS_D, cells=(1, 3, 1), rim=hx("#5676a8"), ch=0.0014)

# ------------------------------------------------------------------ shade in the corners
P, N = np.array(P), np.array(N)
Qa = np.array(Q)
tree = BVHTree.FromPolygons([Vector(p) for p in P], [list(q) for q in Qa], epsilon=0.0)
RAYS = 40 if FULL else 28
g = (np.arange(RAYS) + 0.5) / RAYS
ph = np.arange(RAYS) * 2.399963
dirs = np.c_[np.sqrt(g) * np.cos(ph), np.sqrt(g) * np.sin(ph), np.sqrt(1 - g)]     # cosine weighted
REACH = 0.22
key = np.round(np.c_[P * 4000, N * 60]).astype(int)
_, first, back = np.unique(key, axis=0, return_index=True, return_inverse=True)
back = back.reshape(-1)
cen = P[Qa].mean(1)
of = np.empty(len(P), int); of[Qa.reshape(-1)] = np.repeat(np.arange(len(Qa)), 4)
ao = np.empty(len(first))
for u, i in enumerate(first):
    n = N[i]
    t = unit(np.cross(n, (0, 1, 0) if abs(n[1]) < 0.9 else (1, 0, 0))); b = np.cross(n, t)
    o = Vector(P[i] + (cen[of[i]] - P[i]) * 0.12 + n * 0.0012)
    s = 0.0
    for d in dirs @ np.array([t, b, n]):
        h = tree.ray_cast(o, Vector(d), REACH)
        s += 1.0 if h[0] is None else min(1.0, (h[3] / REACH) ** 0.7)
    # the floor below him takes some light as well
    ao[u] = s / RAYS
shade = 0.30 + 0.70 * np.clip(ao[back], 0, 1) ** 0.9
clear = np.array([c in (WHITE, WHITE_TOP, TEETH, TEETH_TOP, BUTTON) for c in C])
shade[clear] = 0.72 + 0.28 * shade[clear]
print("shade", len(first), "points", round(time.time() - T0, 1), "s")

# ------------------------------------------------------------------ bones: hips, spine, chest, neck, head
names = ["hips", "spine", "chest", "neck", "head"]
parent = [-1, 0, 1, 2, 3]
at = [[0, 0.90, 0], [0, 1.02, 0], [0, 1.20, 0], [0, 1.385, 0], [0, 1.445, 0]]
def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
y = P[:, 1]
up = np.c_[smooth(.86, 1.04, y), smooth(1.04, 1.24, y)]
w = np.zeros((len(P), 5))
w[:, 0] = 1 - up[:, 0]; w[:, 1] = up[:, 0] - up[:, 1]; w[:, 2] = up[:, 1]
tag = np.array(W)
w[tag == "head"] = [0, 0, 0, 0, 1]
nk = tag == "neck"; t = smooth(1.335, 1.40, y[nk]); w[nk] = 0; w[nk, 2] = 1 - t; w[nk, 3] = t

# ------------------------------------------------------------------ one small sheet of plain colours; every cell points at its own
side = np.array(S_)
swatch = {}
sheets = [[], []]
for c, s in zip(C, S_):
    if (c, s) not in swatch: swatch[(c, s)] = len(sheets[s]); sheets[s].append(c)
PX, GRID = 4, 16               # 16 x 16 colours a side, 4 pixels each
assert max(map(len, sheets)) <= GRID * GRID, [len(s) for s in sheets]
img = np.zeros((GRID * PX, GRID * PX * 2, 3), np.uint8)
for s in (0, 1):
    for i, c in enumerate(sheets[s]):
        r_, q_ = divmod(i, GRID); img[r_ * PX:(r_ + 1) * PX, (s * GRID + q_) * PX:(s * GRID + q_ + 1) * PX] = c
uv = np.array([(((s * GRID + swatch[(c, s)] % GRID) + 0.5) / (GRID * 2), (swatch[(c, s)] // GRID + 0.5) / GRID) for c, s in zip(C, S_)])

tri = np.r_[Qa[:, [0, 1, 2]], Qa[:, [0, 2, 3]]]
area = np.linalg.norm(np.cross(P[tri[:, 1]] - P[tri[:, 0]], P[tri[:, 2]] - P[tri[:, 0]]), axis=1)
tri = tri[area > 1e-10]
# corners that are the same in every respect become one
allv = np.round(np.c_[P * 1e5, N * 1e3, uv * 1e5, shade[:, None] * 255, np.array(R)[:, None] * 255, w * 255]).astype(int)
_, first, back = np.unique(allv, axis=0, return_index=True, return_inverse=True)
tri = back.reshape(-1)[tri]
P, N, uv, shade, rough, w = P[first], N[first], uv[first], shade[first], np.array(R)[first], w[first]
top = np.argsort(-w, 1)[:, :4]; tw = np.take_along_axis(w, top, 1); q = np.round(tw / tw.sum(1, keepdims=True) * 255).astype(int); q[:, 0] += 255 - q.sum(1); top = np.where(q > 0, top, 0)
col = np.c_[np.repeat(np.sqrt(shade)[:, None], 3, 1), rough]     # the site squares it again
with open(WORK + f"out_{LV}.bin", "wb") as f:
    for a, ty in ((P, "f4"), (N, "f4"), (uv, "f4"), (col, "f4"), (top, "u1"), (q, "u1"), (tri, "u4")): f.write(np.ascontiguousarray(a.astype("<" + ty)).tobytes())
with open(WORK + "sheet.rgb", "wb") as f: f.write(img.tobytes())
json.dump(dict(count=len(P), tris=len(tri), names=names, parent=parent, at=at, sheet=dict(file="sheet.rgb", width=img.shape[1], height=img.shape[0])), open(WORK + f"out_{LV}.json", "w"))
print("height", P[:, 1].min().round(3), P[:, 1].max().round(3), "width", np.ptp(P[:, 0]).round(3), len(P), "vertices", len(tri), "triangles", [len(s) for s in sheets], "colours", round(time.time() - T0, 1), "s")

# ------------------------------------------------------------------ a quick look, for work on the design only
if len(ARGS) > 1:
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    me = bpy.data.meshes.new("f"); me.from_pydata([(p[0], -p[2], p[1]) for p in P], [], tri.tolist())
    lin = (img[np.clip((uv[:, 1] * img.shape[0]).astype(int), 0, img.shape[0] - 1), (uv[:, 0] * img.shape[1]).astype(int)] / 255.0) * (shade[:, None] ** 0.6); lin = lin * (1.28 / max(1.0, 1.28 * lin.max()))
    ca = me.color_attributes.new("c", "BYTE_COLOR", "POINT"); ca.data.foreach_set("color_srgb", np.c_[lin, np.ones(len(P))].astype("f4").ravel())
    me.shade_smooth(); me.normals_split_custom_set_from_vertices([(n[0], -n[2], n[1]) for n in N])
    ob = bpy.data.objects.new("f", me); s = bpy.context.scene; s.collection.objects.link(ob)
    s.render.engine = "BLENDER_WORKBENCH"; sd = s.display.shading; sd.light = "STUDIO"; sd.color_type = "VERTEX"; sd.show_specular_highlight = False
    s.display.render_aa = "8"; s.view_settings.view_transform = "Standard"; s.world = bpy.data.worlds.new("w"); s.world.color = (.8, .8, .8)
    cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); s.collection.objects.link(cam); s.camera = cam
    for name, yaw, aim, dist, lens, size in (("design", -22, (0.0, 1.12), 5.2, 135, (1144, 1375)), ("front", 0, (0.0, 0.92), 6.2, 100, (700, 1100)), ("side", -90, (0.0, 0.92), 6.2, 100, (700, 1100)), ("back", 158, (0.0, 0.92), 6.2, 100, (700, 1100)), ("face", -8, (0.0, 1.60), 4.0, 210, (900, 900))):
        a = math.radians(yaw); s.render.resolution_x, s.render.resolution_y = size; cam.data.lens = lens
        t = Vector((aim[0], 0, aim[1])); cam.location = t + Vector((math.sin(a) * dist, -math.cos(a) * dist, -0.10 if name == "design" else 0.05)); cam.rotation_euler = (t - cam.location).to_track_quat("-Z", "Y").to_euler()
        s.render.filepath = ARGS[1].replace(".png", f"_{name}.png"); bpy.ops.render.render(write_still=True)
    print("pictures", round(time.time() - T0, 1), "s")
