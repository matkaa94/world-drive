"""
Measured bodies: a car whose skin follows a template mesh instead of lines read off a drawing.

  python scan.py <template.glb> scans/<car id>.npz [turn]     measure once: four height fields (side, top, front, rear), nose +Y, length = 1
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

XS = np.linspace(0, .26, 66); YS = np.linspace(-.5, .5, 251); ZS = np.linspace(0, .48, 121)
DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'scans')


# ---- measuring ----
def measure(glb, out, turn=1):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=glb)
    o = [o for o in bpy.data.objects if o.type == 'MESH'][0]
    V = np.array([o.matrix_world @ v.co for v in o.data.vertices]); lo, hi = V.min(0), V.max(0); L = hi[1] - lo[1]
    V = (V - [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2]]) / L; V[:, :2] *= turn
    t = BVHTree.FromPolygons([Vector(v) for v in V], [tuple(p.vertices) for p in o.data.polygons]); F = {}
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
        super().__init__(spec, lite, near); s = self.s; L = self.L; d = np.load(os.path.join(DIR, s['scan'] + '.npz')); m = s.get('masks', {})
        Y, Z = np.meshgrid(YS, ZS, indexing='ij'); X, Yt = np.meshgrid(XS, YS, indexing='ij'); Xf, Zf = np.meshgrid(XS, ZS, indexing='ij')
        k = self.zk = s['zk']; self.ox = (self.N + self.T) / 2; r = (self.arch_r + .10) / L   # metres: x, y times L, z times zk
        def boxes(name, A, B): return np.any([(A > a0) & (A < a1) & (B > b0) & (B < b1) for a0, a1, b0, b1 in m.get(name, [])] or [np.zeros(A.shape, bool)], axis=0)
        side = d['side'].copy(); bad = boxes('side', Y, Z)
        for ya in (self.A, -self.A):   # wheel wells: the wing above comes straight down, the cut is made later
            for i, y in enumerate(YS):
                e = (y * L + self.ox - ya) / L
                if abs(e) < r:
                    zt = self.R / k + r * (1 - (abs(e) / r) ** 3) ** (1 / 3) * L / k; j = int(np.searchsorted(ZS, zt)); side[i, :j] = side[i, j]; bad[i, :j] = False
        low = (ZS < s.get('low', .10)); jl = int(low.sum())
        side[:, :jl] = side[:, jl:jl + 1]
        out = ~np.isfinite(side); self.side_ok = ~out | bad
        for poly in m.get('glass', []):   # windows sit a little deeper than their frames: one plain surface instead
            bad |= np.array([[inside(poly, y, z) for z in ZS] for y in YS])
        side = fill(side, bad); side[out & ~bad] = -.02
        soft = blur(fill(np.where(out & ~bad, np.nan, side), bad), s.get('soften', 1.0)); self.fs = np.where(out & ~bad, side, soft)
        top = d['top']; bt = boxes('top', X, Yt); out = ~np.isfinite(top) & ~bt; self.ft = np.where(out, 0, blur(fill(top, bt), s.get('soften', 1.0)))
        self.ff = blur(fill(d['front'], boxes('front', Xf, Zf) | (d['front'] < .30)), 1.6); self.fr = blur(fill(d['rear'], boxes('rear', Xf, Zf) | (d['rear'] > -.30)), 1.6)
        self.belt = curve([(u, z * self.H) for u, z in s['belt']]); self.zbot = s['clear']; self.memo = {}
        self.roof = lambda u: self.Zt(0, self.y(u)); self.zc = lambda u: min(self.belt(u), self.Zt(0, self.y(u))); self.cdrop = lambda u: 0
        self.plan = lambda u: self.Xs(self.y(u), .635 * self.H) / self.hw + .004; self.xb = lambda u: self.Xs(self.y(u), self.belt(u) + .02) / self.hw

    def Xs(self, y, z): return at(self.fs, YS, ZS, (y - self.ox) / self.L, z / self.zk) * self.L
    def Zt(self, x, y): return at(self.ft, XS, YS, abs(x) / self.L, (y - self.ox) / self.L) * self.zk
    def bend(self, v): return Vector(v)

    def section(self, y):
        """Half section of the skin at y: top centre to sill, always the same number of points: roof / bonnet, edge, window side, belt, flank."""
        key = round(y, 4)
        if key in self.memo: return self.memo[key]
        zb = self.zbot; c = Vector((0, max(zb + .15, min(self.Zt(0, y) - .25, .62 * self.H * .75)))); P = []; n = 150
        for i in range(n + 1):
            a = (math.pi / 2 + .0) * (1 - i / n) - 1.15 * i / n; e = Vector((math.cos(a), math.sin(a))); lo, hi = 0, 1.6
            for _ in range(18):
                r = (lo + hi) / 2; p = c + e * r
                if p.y > zb and p.x <= self.Xs(y, p.y) and p.y <= self.Zt(p.x, y): lo = r
                else: hi = r
            P.append(c + e * lo)
        P[0].x = 0
        P = [P[0]] + [(a + b * 2 + d) / 4 for a, b, d in zip(P, P[1:], P[2:])] + [P[-1]]; P[0].x = 0
        S = [0]
        for a, b in zip(P, P[1:]): S.append(S[-1] + (b - a).length)
        def get(q):
            q = min(max(q, 0), S[-1]); i = min(int(np.searchsorted(S, q)), len(P) - 1); i = max(i, 1); w = (q - S[i - 1]) / max(1e-6, S[i] - S[i - 1]); return P[i - 1].lerp(P[i], w)
        edge = next((S[i] for i in range(3, n - 3) if abs(P[i + 3].y - P[i - 3].y) > abs(P[i + 3].x - P[i - 3].x) and P[i].x > .25), S[n // 3])
        zz = min(self.belt((self.N - y) / self.L), get(edge).y - .035); belt = next((S[i] for i in range(1, n + 1) if S[i] > edge + .02 and P[i].y <= zz), S[-1] * .6); end = S[-1]
        q = [edge * t for t in (0, .25, .5, .72, .87)] + [edge - .035, edge, edge + min(.035, (belt - edge) * .3)] + [edge + (belt - edge) * t for t in (.4, .6, .8, 1)]
        q += [belt + (end - belt) * t for t in (.06, .13, .21, .3, .4, .5, .6, .7, .8, .9, 1)]
        out = [get(v) for v in q]; out[0].x = 0; out[-1].x -= .045; out[-2].x -= .008; self.memo[key] = out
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
                    if (G[i][k] - G[i - 1][k]).length > s.get('rim', 1.0) * abs(ys[i] - ys[i - 1]) and all((G[q][k] - G[q - 1][k]).length > .6 * abs(ys[q] - ys[q - 1]) for q in range(i, min(i + 4, 61))) and abs(ys[i] - lim) < s.get('reach', .5): j = i - 1; break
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
        rows = self.rows(); rows = [r + [(0, r[-1][1], r[-1][2])] for r in rows]; bm = loft(rows); hw = self.hw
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
            for v in {v for q in fs for v in q.verts}: v.co.y = keep[v] if v in keep else rim(v) if any(q not in inner for q in v.link_faces) else at(f, XS, ZS, abs(v.co.x) / self.L, v.co.z / self.zk) * self.L + self.ox
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.normal_update()
        return bm

    def shell(self, mats):
        s, H, hw = self.s, self.H, self.hw; bm = self.skin(); paint(bm.faces, 'paint'); self.tree = self.ctree = BVHTree.FromBMesh(bm)
        up = lambda f: f.normal.z > .3; Yu = lambda pts: [(self.y(u), z * H) for u, z in pts]
        test = {'f': lambda f: f.normal.y > .3, 'r': lambda f: f.normal.y < -.3}
        both = lambda pts: pts + [(-x, z) for x, z in pts]
        for mat, depth, end, pts in s.get('panels', []):   # colour areas; 'x' = both flanks (u, z), 'f' / 'r' = across the nose / tail (x, z)
            if end == 'x':
                for sg in (-1, 1): fs = region(bm, Yu(pts), 'x', lambda f, sg=sg: f.normal.x * sg > .25); (inset(bm, fs, .008, depth, mat, mat) if depth else paint(fs, mat))
            else:
                fs = region(bm, both([(x * hw, z * H) for x, z in pts]), 'y', test[end]); (inset(bm, fs, .008, depth, mat, mat) if depth else paint(fs, mat))
        for end, feats in (('f', s['front']), ('r', s['rear'])):
            for kind, mat, depth, pts, *_ in feats:
                p = [(x * hw, z * H) for x, z in pts]
                for q in ([both(p)] if kind == 'mid' else [p, [(-x, z) for x, z in p]]):
                    fs = region(bm, q, 'y', test[end]); inset(bm, fs, .012, -depth, 'trim', mat)
        paint([f for f in bm.faces if f.normal.z < -.6 and f.calc_center_median().z < .5 * H], 'trim')
        for u, lean in s['doors']:
            a = self.y(u); z1 = self.belt(u) + .02
            paint(region(bm, [(a, s['sill'] * H), (a - .007, s['sill'] * H), (a - .007 + lean, z1), (a + lean, z1)], 'x', lambda f: abs(f.normal.x) > .35), 'trim')
        fr = .016; a, b, xa, xc = s['ws']
        if s.get('dark_pillars'):   # black pillars beside the windscreen, seen from above and from the side
            e = s['dark_pillars']; paint(region(bm, [(-(xa + e) * hw, self.y(a)), ((xa + e) * hw, self.y(a)), ((xc + e) * hw, self.y(b)), (-(xc + e) * hw, self.y(b))], 'z', lambda f: f.normal.z > .12), 'trim')
        fs = region(bm, [(-xa * hw, self.y(a)), (xa * hw, self.y(a)), (xc * hw, self.y(b)), (-xc * hw, self.y(b))], 'z', lambda f: up(f) and f.normal.y > .1); inset(bm, fs, fr, -.006, 'trim', 'glass')
        a, b, xa, xc = s['rw']
        fs = region(bm, [(-xa * hw, a * H), (xa * hw, a * H), (xc * hw, b * H), (-xc * hw, b * H)], 'y', test['r']); inset(bm, fs, fr, -.006, 'trim', 'glass')
        for sg in (-1, 1):
            fs = region(bm, Yu(s['glass']), 'x', lambda f: f.normal.x * sg > .4); inset(bm, fs, fr, -.006, 'trim', 'glass')
            for ub, ut, w in s['pillars']:
                yb, yt = self.y(ub), self.y(ut)
                paint(region(bm, [(yb + w / 2, .3 * H), (yb - w / 2, .3 * H), (yt - w / 2, 1.1 * H), (yt + w / 2, 1.1 * H)], 'x', lambda f: f.normal.x * sg > .4 and f.material_index == MI['glass']), 'trim')
        for ya in (self.A, -self.A):   # wheel arch: raised black flare with straight shoulders
            q = self.arch_r + s['flare']; ring = [(ya + a * q, self.R + b * q) for a, b in s.get('arch_shape', ((-1.1, -1), (1.1, -1), (1.02, .15), (.86, .62), (.52, .96), (-.52, .96), (-.86, .62), (-1.02, .15)))]
            for sg in (-1, 1): inset(bm, region(bm, ring, 'x', lambda f, sg=sg: f.normal.x * sg > .3), .012, .020, 'trim', 'trim')
        ob = obj('shell', bm, mats, sharp=s.get('sharp', 38)); wells = []
        for ya in (self.A, -self.A):
            for sg in (-1, 1):
                t = bmesh.new(); bmesh.ops.create_cone(t, cap_ends=True, segments=28, radius1=self.arch_r, radius2=self.arch_r, depth=.66)
                bmesh.ops.transform(t, matrix=Matrix.Translation((sg * (hw - .02), ya, self.R + .01)) @ Matrix.Rotation(math.pi / 2, 4, 'Y'), verts=t.verts); paint(t.faces, 'trim'); wells.append(t)
        cu = obj('CUT', merge(wells), mats); m = ob.modifiers.new('Wells', 'BOOLEAN'); m.object = cu; m.operation = 'DIFFERENCE'; whole = len(ob.data.polygons) * .6
        for sv in ('EXACT', 'MANIFOLD', 'FLOAT'):
            m.solver = sv; bpy.context.view_layer.update()
            if len(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).data.polygons) > whole: break
        else: raise RuntimeError('wheel wells failed: ' + s['name'])
        b = ob.modifiers.new('Bevel', 'BEVEL'); b.width = .010; b.segments = 1; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(40)
        finish(ob); bpy.data.objects.remove(cu, do_unlink=True)
        return ob

    def cabin(self, mats): return None


if __name__ == '__main__': measure(sys.argv[1], sys.argv[2], float(sys.argv[3]) if len(sys.argv) > 3 else 1)
