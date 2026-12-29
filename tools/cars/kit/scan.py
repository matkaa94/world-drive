"""
Measured bodies: a car whose skin follows a template mesh instead of lines read off a drawing.

  python scan.py <template.glb or .npz> scans/<car id>.npz [turn]     measure once: four height fields (side, top, front, rear), nose +Y, length = 1
  spec(scan='<car id>', ...) in specs.py                      build_full() then uses ScanCar below

The template only gives the shape of the skin. Mirrors, rails, wheels, wheel wells, grille and lamps of the template are
taken out of the fields; ours are built on top, as separate parts with our own materials, like on every other car.
"""
import math, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from orvan_kit import *
from orvan_kit import MI, Car
import bpy, bmesh
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

XS = np.linspace(0, .30, 76); YS = np.linspace(-.5, .5, 251); ZS = np.linspace(0, .56, 141)
DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'scans')


# ---- measuring ----
def measure(glb, out, turn=1):
    if glb.endswith('.npz'):   # raw shape: v (x, up, nose), f
        d = np.load(glb); V = d['v'].reshape(-1, 3).astype(float)[:, [0, 2, 1]] * [-1, 1, 1]; tris = d['f'].reshape(-1, 3).tolist()
    else:
        bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=glb); o = [o for o in bpy.data.objects if o.type == 'MESH'][0]
        V = np.array([o.matrix_world @ v.co for v in o.data.vertices]); tris = [tuple(p.vertices) for p in o.data.polygons]
    lo, hi = V.min(0), V.max(0); L = hi[1] - lo[1]
    V = (V - [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2]]) / L; V[:, :2] *= turn
    t = BVHTree.FromPolygons([Vector(v) for v in V], tris); F = {}
    for k, A, B, ray in (('side', YS, ZS, lambda g, y, z: ((g, y, z), (-g, 0, 0), 0)), ('top', XS, YS, lambda g, x, y: ((g * x, y, 1), (0, 0, -1), 2)),
                         ('front', XS, ZS, lambda g, x, z: ((g * x, 1, z), (0, -1, 0), 1)), ('rear', XS, ZS, lambda g, x, z: ((g * x, -1, z), (0, 1, 0), 1))):
        f = np.full((2, len(A), len(B)), np.nan)
        for s, g in enumerate((1, -1)):
            for i, a in enumerate(A):
                for j, b in enumerate(B):
                    p, d, ax = ray(g, a, b); h = t.ray_cast(Vector(p), Vector(d))[0]
                    if h and not (ax == 0 and h.x * g <= 0): f[s, i, j] = h[ax] * (g if ax == 0 else 1)
        both = np.isfinite(f).all(0); F[k] = np.where(both, f.mean(0), np.nan).astype('f4')   # the two halves are averaged: the car is symmetric
    np.savez_compressed(out, **F); print('saved', out, os.path.getsize(out))


# ---- fields ----
def fill(f, bad):
    """Smooth surface across the holes (membrane), from their edges."""
    f = np.array(f, dtype=float); bad = bad | ~np.isfinite(f); good = ~bad; f[bad] = f[good].mean()
    for step in (16, 8, 4, 2, 1):   # coarse steps first, so wide holes settle quickly
        for _ in range(120):
            p = np.pad(f, step, mode='edge'); n = (p[2 * step:, step:-step] + p[:-2 * step, step:-step] + p[step:-step, 2 * step:] + p[step:-step, :-2 * step]) / 4
            f[bad] = n[bad]
    return f


def blur(f, s):
    r = int(s * 3) + 1; k = np.exp(-.5 * (np.arange(-r, r + 1) / s) ** 2); k /= k.sum()
    for ax in (0, 1): f = np.apply_along_axis(lambda v: np.convolve(np.pad(v, r, mode='reflect', reflect_type='odd'), k, 'valid'), ax, f)
    return f


def load(name):
    d = dict(np.load(os.path.join(DIR, name + '.npz')))   # older measurements end lower and nearer to the middle
    for k, n in (('side', (len(YS), len(ZS))), ('top', (len(XS), len(YS))), ('front', (len(XS), len(ZS))), ('rear', (len(XS), len(ZS)))): d[k] = np.pad(d[k], [(0, a - b) for a, b in zip(n, d[k].shape)], constant_values=np.nan)
    return d


def speckle(f):
    """Pin holes and single spikes of the measurement out: the median of the 5 x 5 cells around."""
    p = np.pad(f, 2, mode='edge'); w = np.lib.stride_tricks.sliding_window_view(p, (5, 5)).reshape(*f.shape, 25); full = np.isfinite(w).sum(-1)
    with np.errstate(all='ignore'):
        import warnings; warnings.simplefilter('ignore', RuntimeWarning); m = np.nanmedian(w, -1)
    return np.where(~np.isfinite(f), np.where(full > 17, m, np.nan), np.where(np.abs(f - m) > .004, m, f))


def at(f, A, B, a, b):
    i = min(max((a - A[0]) / (A[1] - A[0]), 0), len(A) - 1.001); j = min(max((b - B[0]) / (B[1] - B[0]), 0), len(B) - 1.001); p, q = int(i), int(j); s, t = i - p, j - q
    return (f[p, q] * (1 - s) + f[p + 1, q] * s) * (1 - t) + (f[p, q + 1] * (1 - s) + f[p + 1, q + 1] * s) * t


def inside(poly, x, y):
    c = False
    for (a, b), (p, q) in zip(poly, poly[1:] + poly[:1]):
        if (b > y) != (q > y) and x < (p - a) * (y - b) / (q - b) + a: c = not c
    return c


class ScanCar(Car):
    """Spec fields of its own: scan (name), masks (boxes left out of a field: side/top/front/rear), zk (height of the template x length),
    belt [(u, z)], panels [(material, depth, axis, points)] and the usual front, rear, glass, ws, rw, doors, extras, lamps."""

    def __init__(self, spec, lite=False, near=True):
        d = load(spec['scan']); L, W, H, wb = spec['size']; self.sx = sx = spec.get('sx', 1); spec = dict(spec, waist=1.0)
        zk = spec.get('zk') or H / float(np.nanpercentile(d['top'][10:23], 99.5))   # the roof of the template beside the middle (no aerial, no rails) becomes H
        i, j = [int(np.searchsorted(ZS, q * H / zk)) for q in (.35, .60)]
        W = W or round(2 * sx * L * float(np.nanpercentile(d['side'][30:-30, i:j], 97)), 2); spec['size'] = (L, W, H, wb)
        super().__init__(spec, lite, near); s = self.s; hw = self.hw; m = {k: list(v) for k, v in s.get('masks', {}).items()}
        if s.get('auto', True):   # parts of the template that are not body: mirrors, window recess, wiper gap, grille, lamps, vents
            u = s['mirror_u'] or s['ws'][0] + .09; zb = dict(s['belt'])[max(k for k, _ in s['belt'] if k <= .5)] if s.get('belt') else .7; f = H / zk; X = hw / L / sx
            m.setdefault('side', []).append((.5 - u - .055, .5 - u + .055, (zb - .10) * f, (zb + .17) * f))
            g = s['glass']; cu, cz = sum(p[0] for p in g) / len(g), sum(p[1] for p in g) / len(g); gu = s.get('grow', .02)
            m.setdefault('glass', []).append([(.5 - (a + math.copysign(gu, a - cu)), (b + math.copysign(.018, b - cz)) * f) for a, b in g])
            m['glass'] += [[(.5 - a, b * f) for a, b in p] for _, _, p in s['side']]
            m.setdefault('top', []).append((-1, X * .86, .5 - s['ws'][0] - .022, .5 - s['ws'][0] + .022))
            for end, feats, lamps in (('front', s['front'], s['head']), ('rear', s['rear'], s['tail'] + s['brake'])):
                for kind, _, _, p, *_ in feats:
                    x = [q[0] for q in p]; z = [q[1] for q in p]; m.setdefault(end, []).append(((-1 if kind == 'mid' else (min(x) - .02) * X), (max(x) + .02) * X, (min(z) - .02) * f, (max(z) + .02) * f))
                for q in lamps:
                    if q[0] == 'poly': q = (min(p[0] for p in q[1]), max(p[0] for p in q[1]), min(p[1] for p in q[1]), max(p[1] for p in q[1]))
                    if isinstance(q[0], (int, float)): m.setdefault(end, []).append(((q[0] - .02) * X, (q[1] + .02) * X, (min(q[2:4]) - .015) * f, (max(q[2:4]) + .015) * f))
        Y, Z = np.meshgrid(YS, ZS, indexing='ij'); X, Yt = np.meshgrid(XS, YS, indexing='ij'); Xf, Zf = np.meshgrid(XS, ZS, indexing='ij')
        k = self.zk = zk; self.ox = (self.N + self.T) / 2; r = (self.arch_r + s.get('well', .17 if s['clad'] else .10)) / L   # metres: x, y times L, z times zk
        def boxes(name, A, B): return np.any([(A > a0) & (A < a1) & (B > b0) & (B < b1) for a0, a1, b0, b1 in m.get(name, [])] or [np.zeros(A.shape, bool)], axis=0)
        side = speckle(d['side']); bad = boxes('side', Y, Z)
        for ya in (self.A, -self.A):   # wheel wells: the wing above comes straight down, the cut is made later
            col = []
            for i, y in enumerate(YS):
                e = (y * L + self.ox - ya) / L
                if abs(e) < r:
                    zt = self.R / k + r * (1 - (abs(e) / r) ** 3) ** (1 / 3) * L / k; j = int(np.searchsorted(ZS, zt)); ok = np.where(np.isfinite(side[i]))[0]
                    col.append((i, min(j, int(ok[-1]) - 4 if len(ok) else j), min(1, 3 * (1 - abs(e) / r))))   # low bonnets: stay below their edge
            v = np.array([side[i, j] for i, j, _ in col]); v = np.where(np.isfinite(v), v, np.nanmedian(v)); g = np.exp(-.5 * (np.arange(-8, 9) / 3.5) ** 2); w = np.convolve(np.pad(v, 8, mode='edge'), g / g.sum(), 'valid')
            for (i, j, t), p, q in zip(col, v, w): side[i, :j] = q * t + p * (1 - t); bad[i, :j] = False   # evened out along the car
        low = (ZS < s.get('low', min(.10, H / k * .225))); jl = int(low.sum())
        side[:, :jl] = side[:, jl:jl + 1]
        out = ~np.isfinite(side); self.side_ok = ~out | bad
        for poly in m.get('glass', []):   # windows sit a little deeper than their frames: one plain surface instead
            bad |= np.array([[inside(poly, y, z) for z in ZS] for y in YS])
        side = fill(side, bad); side[out & ~bad] = -.02
        soft = blur(fill(np.where(out & ~bad, np.nan, side), bad), s.get('soften', 1.0)); self.fs = np.where(out & ~bad, side, soft)
        top = speckle(d['top']); bt = boxes('top', X, Yt); out = ~np.isfinite(top) & ~bt; self.ft = np.where(out, 0, blur(fill(top, bt), s.get('soften', 1.0)))
        self.ff = blur(fill(d['front'], boxes('front', Xf, Zf) | (d['front'] < .30)), s.get('soft_end', 2.4)); self.fr = blur(fill(d['rear'], boxes('rear', Xf, Zf) | (d['rear'] > -.30)), s.get('soft_end', 2.4))
        self.belt = curve([(u, z * self.H) for u, z in s.get('belt') or [(u, z - .005) for u, z in s['top']]]); self.zbot = s['clear']; self.memo = {}
        self.roof = lambda u: self.Zt(0, self.y(u)); end = s['rw'][1] if s['rw_axis'] == 'z' else 2; self.zc = lambda u: self.Zt(0, self.y(u)) if u < s['ws'][0] or u > end else min(self.belt(u), self.Zt(0, self.y(u))); self.cdrop = lambda u: 0
        self.plan = lambda u: self.Xs(self.y(u), .605 * self.H) / self.hw + .010; self.xb = lambda u: self.Xs(self.y(u), self.belt(u) + .02) / self.hw

    def Xs(self, y, z): return at(self.fs, YS, ZS, (y - self.ox) / self.L, z / self.zk) * self.L * self.sx
    def Zt(self, x, y): return at(self.ft, XS, YS, abs(x) / self.L / self.sx, (y - self.ox) / self.L) * self.zk
    def bend(self, v): return Vector(v)

    def outline(self, y):
        """Dense half outline of the skin at y, seen from a point in its middle, with the running length."""
        zb = self.zbot; h = self.Zt(0, y); c = Vector((0, zb + max(.04, min(h - zb, .75 * self.H - zb) * .5))); P = []; n = 150
        low = math.atan2(c.y - zb, self.hw * 1.02)
        for i in range(n + 1):
            a = math.pi / 2 * (1 - i / n) - low * i / n; e = Vector((math.cos(a), math.sin(a))); lo, hi = 0, 1.7
            for _ in range(18):
                r = (lo + hi) / 2; p = c + e * r
                if p.y > zb and p.x <= self.Xs(y, p.y) and p.y <= self.Zt(p.x, y): lo = r
                else: hi = r
            P.append(c + e * lo)
        P[0].x = 0; P = [P[0]] + [(a + b * 2 + d) / 4 for a, b, d in zip(P, P[1:], P[2:])] + [P[-1]]; P[0].x = 0; S = [0]
        for a, b in zip(P, P[1:]): S.append(S[-1] + (b - a).length)
        return P, S

    def marks(self):
        """Where the roof edge (or bonnet edge) and the belt sit on the outline, evened out along the car so that no ring jumps."""
        ys = np.arange(self.T + .06, self.N - .05, .03); E = []
        for y in ys:
            P, S = self.outline(y); n = len(P) - 1; belt = self.belt((self.N - y) / self.L)
            e = next((i for i in range(4, n - 4) if abs(P[i + 4].y - P[i - 4].y) > abs(P[i + 4].x - P[i - 4].x) and P[i].x > .25), n // 3)
            zz = min(belt, P[e].y - .035); b = next((i for i in range(e + 1, n + 1) if S[i] > S[e] + .02 and P[i].y <= zz), int(n * .6)); E.append((S[e], S[b]))
        E = np.array(E); k = np.exp(-.5 * (np.arange(-9, 10) / self.s.get('flow', 2.6)) ** 2); k /= k.sum()
        for j in (0, 1):
            v = np.pad(E[:, j], 9, mode='edge'); v = np.array([np.median(v[max(0, i - 1):i + 2]) for i in range(len(v))]); E[:, j] = np.convolve(v, k, 'valid')
        return ys, E

    def section(self, y):
        """Half section of the skin at y: top centre to sill, always the same number of points: roof / bonnet, edge, window side, belt, flank."""
        key = round(y, 4)
        if key in self.memo: return self.memo[key]
        if not hasattr(self, 'mk'): self.mk = self.marks()
        P, S = self.outline(y); end = S[-1]; edge, belt = [float(np.interp(y, self.mk[0], self.mk[1][:, j])) for j in (0, 1)]; edge = min(edge, end * .75); belt = min(max(belt, edge + .03), end * .9)
        def get(q):
            q = min(max(q, 0), end); i = max(1, min(int(np.searchsorted(S, q)), len(P) - 1)); w = (q - S[i - 1]) / max(1e-6, S[i] - S[i - 1]); return P[i - 1].lerp(P[i], w)
        q = [edge * t for t in (0, .25, .5, .72, .87)] + [edge - min(.035, edge * .06), edge, edge + min(.035, (belt - edge) * .3)] + [edge + (belt - edge) * t for t in (.4, .6, .8, 1)]
        q += [belt + (end - belt) * t for t in (.06, .13, .21, .3, .4, .5, .6, .7, .8, .9, 1)]
        out = [get(v) for v in q]; out[0].x = 0; out[-1].x -= .045; out[-2].x -= .008; w = min(1, max(0, (self.A + .1 - abs(y)) / .3)); out[-1].y += (self.zbot - out[-1].y) * w; out[-2].y += (min(out[-2].y, (out[-3].y + self.zbot) / 2 + .01) - out[-2].y) * w; self.memo[key] = out
        return out

    def rows(self):
        """Rings along the car. The first and last few run from a straight section to the rim of the end face, each point at its own y."""
        s, L = self.s, self.L; yf, yr = self.y(s.get('uf', .17)), self.y(s.get('ur', .84)); n = 30
        mids = sorted({self.y(u) for u in np.arange(s.get('uf', .17), s.get('ur', .84), s.get('step', .025))} | {yr}, reverse=True); R = []
        def end(y0, lim, d):
            m = len(self.section(y0)); ys = [y0 + (lim - y0) * i / 60 for i in range(61)]; rim = []
            G = [self.section(y) for y in ys]
            for k in range(m):
                j = 60
                for i in range(1, 61):
                    if (G[i][k] - G[i - 1][k]).length > (s.get('rim', 1.0) if d > 0 else s.get('rim_r', 1.0)) * abs(ys[i] - ys[i - 1]) and all((G[q][k] - G[q - 1][k]).length > .6 * abs(ys[q] - ys[q - 1]) for q in range(i, min(i + 4, 61))) and abs(ys[i] - lim) < s.get('reach', .5): j = i - 1; break
                rim.append(ys[j])
            for _ in range(s.get('even', 6)): rim = [rim[0] * .75 + rim[1] * .25] + [(a + 2 * b + c) / 4 for a, b, c in zip(rim, rim[1:], rim[2:])] + [rim[-1]]
            out = []
            for t in (.22, .42, .6, .75, .87, .95, 1):
                r = []
                for k in range(m):
                    y = y0 + (rim[k] - y0) * t; p = self.section(y)[k]; r.append((p.x, y, p.y))
                out.append(r)
            return out
        for y in mids: R.append([(p.x, y, p.y) for p in self.section(y)])
        return end(yf, self.N - .004, 1)[::-1] + R + end(yr, self.T + .004, -1)

    def skin(self):
        """Closed skin of the car without openings."""
        s = self.s; rows = self.rows(); rows = [r + [(0, r[-1][1], r[-1][2])] for r in rows]; bm = loft(rows); hw = self.hw
        for row, f, d in ((rows[0], self.ff, 1), (rows[-1], self.fr, -1)):
            big = [q for q in bm.faces if len(q.verts) > 20]; face = max(big, key=lambda q: d * q.calc_center_median().y)
            keep = {v: v.co.y for v in face.verts}; y0 = (self.N if d > 0 else self.T) + d
            for v in keep: v.co.y = y0
            fs = [face]; z0, z1 = min(p[2] for p in row), max(p[2] for p in row)
            for ax, vs in ((0, [hw * i / 9 for i in range(-9, 10)]), (2, [z0 + (z1 - z0) * i / 16 for i in range(1, 16)])):
                for v in vs:
                    co = Vector((0, 0, 0)); co[ax] = v; no = Vector((0, 0, 0)); no[ax] = 1; fs = cut(bm, fs, co, no)
            ring = [Vector((p[0] * g, p[2])) for g, r in ((1, row), (-1, row[::-1])) for p in r]; ry = [p[1] for r in (row, row[::-1]) for p in r]; inner = set(fs)
            def rim(v):   # new points on the edge of the end face stay on the line between their neighbours
                p = Vector((v.co.x, v.co.z)); best = (9, 0)
                for i in range(len(ring)):
                    a, b = ring[i - 1], ring[i]; e = b - a; t = min(1, max(0, (p - a).dot(e) / max(1e-9, e.length_squared))); q = (a + e * t - p).length
                    if q < best[0]: best = (q, ry[i - 1] * (1 - t) + ry[i] * t)
                return best[1]
            for v in {v for q in fs for v in q.verts}: v.co.y = keep[v] if v in keep else rim(v) if any(q not in inner for q in v.link_faces) else at(f, XS, ZS, abs(v.co.x) / self.L / self.sx, v.co.z / self.zk) * self.L + self.ox
            near = {v for q in fs for v in q.verts if any(p not in inner for p in v.link_faces)}
            for _ in range(s.get('seam', 3)): near |= {e.other_vert(v) for v in near for e in v.link_edges}
            near = [v for v in near if v.co.z > z0 + .06]
            for _ in range(s.get('seam_n', 8)): bmesh.ops.smooth_vert(bm, verts=near, factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)   # no dents along the seam
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.normal_update()
        return bm

    def shell(self, mats):
        s, H, hw = self.s, self.H, self.hw; bm = self.skin(); paint(bm.faces, 'paint'); self.tree = self.ctree = BVHTree.FromBMesh(bm)
        up = lambda f: f.normal.z > .3; Yu = lambda pts: [(self.y(u), z * H) for u, z in pts]
        test = {'f': lambda f: f.normal.y > .3 and f.calc_center_median().y > self.A + self.arch_r * .8, 'r': lambda f: f.normal.y < -.3 and f.calc_center_median().y < -self.A - self.arch_r * .8}   # not the front of a wheel arch
        both = lambda pts: pts + [(-x, z) for x, z in pts]
        for mat, depth, end, pts in s.get('panels') or self.dark():   # colour areas; 'x' = both flanks (u, z), 'f' / 'r' = across the nose / tail (x, z)
            if end == 'x':
                for sg in (-1, 1): fs = region(bm, Yu(pts), 'x', lambda f, sg=sg: f.normal.x * sg > .25); (inset(bm, fs, .008, depth, mat, mat) if depth else paint(fs, mat))
            else:
                fs = region(bm, both([(x * hw, z * H) for x, z in pts]), 'y', test[end]); (inset(bm, fs, .008, depth, mat, mat) if depth else paint(fs, mat))
        for end, feats in (('f', s['front']), ('r', s['rear'])):
            for kind, mat, depth, pts, *_ in feats:
                p = [(x * hw, z * H) for x, z in pts]
                for q in ([both(p)] if kind == 'mid' else [p, [(-x, z) for x, z in p]]):
                    fs = region(bm, q, 'y', test[end]); inset(bm, fs, .012, -depth, 'trim', mat)
        for mat, depth, pts in s['side']:   # scoops in the flanks
            for sg in (-1, 1): fs = region(bm, Yu(pts), 'x', lambda f, sg=sg: f.normal.x * sg > .3); inset(bm, fs, .014, -depth, 'trim', mat)
        if s['stripe']:
            for a, b in s['stripe']: paint(region(bm, [(a, 9), (b, 9), (b, -9), (a, -9)], 'z', lambda f: f.normal.z > .1 and f.calc_center_median().z > .47 * H and f.material_index == MI['paint']), s.get('stripe_mat', 'paint_2'))
        if s.get('bumper_r'): paint([f for f in bm.faces if f.normal.z > .4 and f.calc_center_median().z < s['bumper_r'] * H and f.calc_center_median().y < -self.A - self.arch_r], 'trim')   # a ledge under the tail is part of the black bumper
        paint([f for f in bm.faces if f.normal.z < -.6 and f.calc_center_median().z < s['clear'] + .16], 'trim')
        for u, lean in s['doors']:
            a = self.y(u); z1 = self.belt(u) + .02
            paint(region(bm, [(a, s['sill'] * H), (a - .007, s['sill'] * H), (a - .007 + lean, z1), (a + lean, z1)], 'x', lambda f: abs(f.normal.x) > .35), 'trim')
        fr = .016; a, b, xa, xc = s['ws']
        if s.get('dark_pillars'):   # black pillars beside the windscreen, seen from above and from the side
            e = s['dark_pillars']; paint(region(bm, [(-(xa + e) * hw, self.y(a)), ((xa + e) * hw, self.y(a)), ((xc + e) * hw, self.y(b)), (-(xc + e) * hw, self.y(b))], 'z', lambda f: f.normal.z > .12), 'trim')
        ya, yb = self.y(a), self.y(b); z0, z1 = self.Zt(0, ya) - .004, self.Zt(0, yb)   # seen from the front: both edges stay level, also where the roof is rounded in plan
        def wide(z, lim):   # how far out the glass can go before the body turns round the corner
            def fy(x):
                y = ya + .10
                while y > yb - .5 and not (self.Zt(x, y) >= z and self.Xs(y, z) >= x): y -= .01
                return y
            x = .3 * hw; y0 = fy(0)
            while x < lim * hw and y0 - fy(x) < s.get('ws_turn', .055) * self.L and fy(x - .02) - fy(x + .02) < .05: x += .01
            return x / hw - .01
        xa, xc = wide(z0 + .05, xa) , wide(z1 - .03, xc)
        fs = region(bm, [(-xa * hw, z0), (xa * hw, z0), (xc * hw, z1), (-xc * hw, z1)], 'y', lambda f: f.normal.y > .1 and yb - .12 * self.L < f.calc_center_median().y < ya + .10); inset(bm, fs, fr, -.006, 'trim', 'glass')
        a, b, xa, xc = s['rw']
        if s['rw_axis'] == 'z': fs = region(bm, [(-xa * hw, self.y(a)), (xa * hw, self.y(a)), (xc * hw, self.y(b)), (-xc * hw, self.y(b))], 'z', lambda f: up(f) and f.normal.y < .05)
        else: fs = region(bm, [(-xa * hw, a * H), (xa * hw, a * H), (xc * hw, b * H), (-xc * hw, b * H)], 'y', lambda f: f.normal.y < -.3)
        inset(bm, fs, fr, -.006, 'trim', s.get('rw_mat', 'glass'))
        for sg in (-1, 1):
            fs = region(bm, Yu(s['glass']), 'x', lambda f: f.normal.x * sg > .4); inset(bm, fs, fr, -.006, 'trim', 'glass')
            for ub, ut, w in s['pillars']:
                yb, yt = self.y(ub), self.y(ut)
                paint(region(bm, [(yb + w / 2, .3 * H), (yb - w / 2, .3 * H), (yt - w / 2, 1.1 * H), (yt + w / 2, 1.1 * H)], 'x', lambda f: f.normal.x * sg > .4 and f.material_index == MI['glass']), s.get('pillar_mat', 'trim'))
        for ya in (self.A, -self.A):   # wheel arch: raised black flare with straight shoulders
            if not s['clad']:   # painted lip
                q = self.arch_r + s['arch']; ring = [(ya + q * math.cos(math.pi * k / 12), self.R + .01 + q * math.sin(math.pi * k / 12)) for k in range(24)]
                for sg in (-1, 1): inset(bm, region(bm, ring, 'x', lambda f, sg=sg: f.normal.x * sg > .3), .012, .010, None, None)
                continue
            q = self.arch_r + s.get('flare', s['clad']['arch']); ring = [(ya + a * q, self.R + b * q) for a, b in s.get('arch_shape', ((-1.1, -1), (1.1, -1), (1.02, .15), (.86, .62), (.52, .96), (-.52, .96), (-.86, .62), (-1.02, .15)))]
            for sg in (-1, 1): inset(bm, region(bm, ring, 'x', lambda f, sg=sg: f.normal.x * sg > .3), .012, .020, 'trim', 'trim')
        ob = obj('shell', bm, mats, sharp=s.get('sharp', 38)); wells = []
        for ya in (self.A, -self.A):
            for sg in (-1, 1):
                t = bmesh.new(); bmesh.ops.create_cone(t, cap_ends=True, segments=28, radius1=self.arch_r, radius2=self.arch_r, depth=.66)
                bmesh.ops.transform(t, matrix=Matrix.Translation((sg * (hw - .02), ya, self.R + .01)) @ Matrix.Rotation(math.pi / 2, 4, 'Y'), verts=t.verts); paint(t.faces, 'trim'); wells.append(t)
        cu = obj('CUT', merge(wells), mats); m = ob.modifiers.new('Wells', 'BOOLEAN'); m.object = cu; m.operation = 'DIFFERENCE'; whole = len(ob.data.polygons) * .6
        for sv in ('EXACT', 'MANIFOLD', 'FLOAT'):
            m.solver = sv; bpy.context.view_layer.update()
            me = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).data   # good: nothing lost, and the cutters did not stay on the car
            if len(me.polygons) > whole and max(abs(v.co.x) for v in me.vertices) < hw + .12: print('WELLS', sv); break
        else: raise RuntimeError('wheel wells failed: ' + s['name'])
        b = ob.modifiers.new('Bevel', 'BEVEL'); b.width = .010; b.segments = 1; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(40)
        finish(ob); bpy.data.objects.remove(cu, do_unlink=True)
        return ob

    def dark(self):
        """Black lower body: bumpers and sills."""
        s = self.s; c = s['clad']; z = s['sill']; a, b = (self.N - self.A) / self.L, (self.N + self.A) / self.L; P = [('trim', 0, 'x', [(a, z), (b, z), (b, 0), (a, 0)])]
        for end, k, u in (('f', 'bumper_f', (-1, a - self.arch_r / self.L)), ('r', 'bumper_r', (b + self.arch_r / self.L, 2))):   # black bumper on a car without black arches
            if s.get(k): P += [('trim', 0, end, [(2, s[k]), (2, 0)]), ('trim', 0, 'x', [(u[0], s[k]), (u[1], s[k]), (u[1], 0), (u[0], 0)])]
        if c:
            f, r = c['front'], c['rear']; P += [('trim', 0, 'x', [(-1, f), (a, f), (a, 0), (-1, 0)]), ('trim', 0, 'x', [(b, r), (2, r), (2, 0), (b, 0)]), ('trim', 0, 'f', [(2, f), (2, 0)]), ('trim', 0, 'r', [(2, r), (2, 0)])]
        return P

    def cabin(self, mats): return None


if __name__ == '__main__': measure(sys.argv[1], sys.argv[2], float(sys.argv[3]) if len(sys.argv) > 3 else 1)
