"""
Orvan car kit: builds every Orvan car from one short spec (specs.py), as code (`pip install bpy` = Blender without a window).

Spec units: u = 0 (nose) .. 1 (tail) along the length, z = fraction of the car's height above the road,
x = fraction of the half width. Everything else is metres. The lines are read off the turnaround sheets.
Axes of the result: metres, Z up, nose +Y (glTF -Z), +X = car's right, origin on the ground midway between the axles.

Two outputs from the same spec:
  full  car_root > body, glass, wheel_fl/fr/rl/rr, light_head/tail/brake_l/r   (cars you drive)
  lite  <id>.paint/.rest/.glass/.white/.red/.wheel, colours in the vertices      (traffic)
        near=True: rounded body for the cars around you, near=False: plain body for the ones far away

Soft shapes: the section corners are rounded with fillet(), nose and tail fold over a quarter ellipse (ROUND), and only
panel gaps, arches and openings keep an edge. Tune roundness there, not in the specs.
"""
import math
import bpy, bmesh
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

MATS = {  # base colour (linear), metallic, roughness, emission strength
    'paint': ((0.8, 0.1, 0.02), 0.15, 0.34, 0),
    'paint_2': ((0.012, 0.013, 0.016), 0.1, 0.42, 0),
    'trim': ((0.022, 0.024, 0.028), 0.2, 0.6, 0),
    'glass': ((0.022, 0.045, 0.085), 0.25, 0.16, 0),
    'rim': ((0.42, 0.44, 0.47), 0.85, 0.32, 0),
    'tyre': ((0.012, 0.012, 0.013), 0.0, 0.88, 0),
    'light_white': ((1, 1, 1), 0.0, 0.3, 1.6),
    'light_red': ((0.75, 0.012, 0.02), 0.0, 0.35, 1.2),
    # only used by working vehicles in traffic
    'white': ((0.75, 0.76, 0.77), 0.0, 0.45, 0),
    'blue': ((0.02, 0.09, 0.42), 0.0, 0.4, 0),
    'bluelight': ((0.05, 0.25, 1.0), 0.0, 0.3, 1.0),
    'yellow': ((0.85, 0.42, 0.01), 0.0, 0.45, 0),
    'red': ((0.55, 0.02, 0.015), 0.0, 0.4, 0),
    'metal': ((0.28, 0.29, 0.31), 0.5, 0.45, 0),
    'accent': ((0.75, 0.76, 0.77), 0.1, 0.36, 0),
    'chrome': ((0.72, 0.74, 0.77), 0.95, 0.14, 0),
    'amber': ((1.0, 0.36, 0.02), 0.0, 0.3, 1.0),
    'warm': ((1.0, 0.62, 0.25), 0.0, 0.3, 2.0),
    'smoke': ((0.035, 0.042, 0.052), 0.1, 0.25, 0),
    'wood': ((0.23, 0.085, 0.026), 0.0, 0.5, 0),
    'ash': ((0.52, 0.30, 0.13), 0.0, 0.5, 0),
}
# cars of the regional lines: these colours share one material each and sit in the corners, so a car stays cheap to draw
SHARE = {'trim': ('trim', 'smoke', 'red', 'amber', 'yellow', 'white', 'wood', 'ash'), 'chrome': ('chrome', 'metal')}
ORDER = list(MATS)
MI = {n: i for i, n in enumerate(ORDER)}


def materials(colour=None, over={}):
    out = []
    for n, (c, met, rough, em) in MATS.items():
        if n == 'paint' and colour: c = colour
        if n in over: c = over[n]; met = min(met, .35)   # painted rims show their colour
        m = bpy.data.materials.new(n)
        b = next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED')
        b.inputs['Base Color'].default_value = (*c, 1)
        b.inputs['Metallic'].default_value = met
        b.inputs['Roughness'].default_value = rough
        if em:
            b.inputs['Emission Color'].default_value = (*c, 1)
            b.inputs['Emission Strength'].default_value = em
        out.append(m)
    return out


# ---- small maths ----
def smooth(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def curve(pts):
    """Monotone cubic through (x, value) points: smooth lines without overshoot."""
    pts = sorted(pts)
    xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
    n = len(xs)
    if n == 1: return lambda x: ys[0]
    d = [(ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]) for i in range(n - 1)]
    m = [d[0]] + [0 if d[i - 1] * d[i] <= 0 else 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]) for i in range(1, n - 1)] + [d[-1]]

    def f(x):
        if x <= xs[0]: return ys[0]
        if x >= xs[-1]: return ys[-1]
        i = next(k for k in range(n - 1) if x <= xs[k + 1])
        h = xs[i + 1] - xs[i]; t = (x - xs[i]) / h
        return ((2 * t**3 - 3 * t**2 + 1) * ys[i] + (t**3 - 2 * t**2 + t) * h * m[i]
                + (-2 * t**3 + 3 * t**2) * ys[i + 1] + (t**3 - t**2) * h * m[i + 1])
    return f


def lines(pts):
    """Straight lines through the points."""
    pts = sorted(pts)

    def f(x):
        if x <= pts[0][0]: return pts[0][1]
        for (a, va), (b, vb) in zip(pts, pts[1:]):
            if x <= b: return va + (vb - va) * (x - a) / (b - a)
        return pts[-1][1]
    return f


def fillet(pts, cuts):
    """Round corners of an open line. cuts: {index: (tangent length, segments)}; always gives the same number of points."""
    out = []
    for i, p in enumerate(pts):
        if i not in cuts: out.append(tuple(p)); continue
        r, n = cuts[i]; p, a, b = Vector(p), Vector(pts[i - 1]), Vector(pts[i + 1])
        ka = .5 if i - 1 in cuts else .9; kb = .5 if i + 1 in cuts else .9   # neighbours share the piece between them
        A = p + (a - p) * min(ka, r / max(1e-6, (a - p).length)); B = p + (b - p) * min(kb, r / max(1e-6, (b - p).length))
        for k in range(n + 1):
            t = k / n; out.append(tuple(A * (1 - t) ** 2 + p * 2 * t * (1 - t) + B * t * t))
    return out


# rounded nose and tail: how far the fold reaches along the car, how far the end face shrinks at the sides / top (m)
ROUND = dict(len=.13, side=.085, top=.055)


# ---- mesh helpers ----
def loft(sections):
    """sections: half rings [(x, y, z)...] from the top centre to the bottom centre; mirrored here."""
    bm = bmesh.new(); rings = []
    for s in sections:
        right = [bm.verts.new(p) for p in s]
        left = [right[0]] + [bm.verts.new((-p[0], p[1], p[2])) for p in s[1:-1]] + [right[-1]]
        rings.append((right, left))
    for (ar, al), (br, bl) in zip(rings, rings[1:]):
        for k in range(len(ar) - 1):
            for q in ((ar[k], ar[k + 1], br[k + 1], br[k]), (al[k + 1], al[k], bl[k], bl[k + 1])):
                if len(set(q)) == 4: bm.faces.new(q)
    for r, l in (rings[0], rings[-1]): bm.faces.new(r + l[-2:0:-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


AX = {'x': 0, 'y': 1, 'z': 2}


def cut(bm, faces, co, no):
    faces = [f for f in faces if f.is_valid]
    if not faces: return []
    geom = list({e for f in faces for e in f.edges}) + list({v for f in faces for v in f.verts}) + faces
    r = bmesh.ops.bisect_plane(bm, geom=geom, plane_co=co, plane_no=no, dist=1e-5)
    return [g for g in r['geom'] if isinstance(g, bmesh.types.BMFace)]


def region(bm, poly, axis, keep):
    """Cut a convex polygon (seen along `axis`) into the faces `keep` accepts; returns the faces inside."""
    i, j = [k for k in range(3) if k != AX[axis]]
    cx = sum(p[0] for p in poly) / len(poly); cy = sum(p[1] for p in poly) / len(poly)
    poly = sorted(poly, key=lambda q: math.atan2(q[1] - cy, q[0] - cx))
    lo = [min(p[k] for p in poly) for k in (0, 1)]; hi = [max(p[k] for p in poly) for k in (0, 1)]

    def near(f):
        for k, ax in ((0, i), (1, j)):
            c = [v.co[ax] for v in f.verts]
            if max(c) < lo[k] or min(c) > hi[k]: return False
        return True
    faces = [f for f in bm.faces if keep(f) and near(f)]
    planes = []
    for a, b in zip(poly, poly[1:] + poly[:1]):
        n = Vector((b[1] - a[1], a[0] - b[0])).normalized()
        if n.dot(Vector((cx - a[0], cy - a[1]))) > 0: n = -n
        co = Vector((0, 0, 0)); co[i], co[j] = a
        no = Vector((0, 0, 0)); no[i], no[j] = n
        planes.append((co, no))
    for co, no in planes:   # only the part inside goes on to the next cut, so the panels around stay whole
        faces = [f for f in cut(bm, faces, co, no) if (f.calc_center_median() - co).dot(no) < 1e-5]
    return [f for f in faces if all((f.calc_center_median() - co).dot(no) < 1e-5 for co, no in planes)]


def paint(faces, mat):
    for f in faces:
        if f.is_valid: f.material_index = MI[mat]


def inset(bm, faces, width, depth, rim_mat=None, in_mat=None):
    # weld slivers left by the cuts first: they would turn into spikes
    vs = list({v for f in faces if f.is_valid for v in f.verts}); bmesh.ops.remove_doubles(bm, verts=vs, dist=.006)
    faces[:] = [f for f in faces if f.is_valid]
    if not faces: return
    r = bmesh.ops.inset_region(bm, faces=faces, thickness=width, depth=depth, use_even_offset=False, use_boundary=True)
    if rim_mat: paint(r['faces'], rim_mat)
    if in_mat: paint(faces, in_mat)


def box(size, at, mat, rot=None, taper=None):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        if taper and v.co.z > 0: v.co.x *= taper[0]; v.co.y *= taper[1]
        v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
        if rot: v.co = rot @ v.co
        v.co += Vector(at)
    paint(bm.faces, mat)
    return bm


def pod(size, at, mat, rot=None, lite=False):
    """Mirror housing: rounded shell, flat at the back where the glass sits."""
    bm = bmesh.new(); m, n = (4, 8) if lite else (6, 14); k = lambda c, e: math.copysign(abs(c) ** e, c); w, d, h = [q / 2 for q in size]; rows = []
    for i in range(m):
        a = math.pi / 2 * i / m; r = math.cos(a) ** .55; y = -d + 2 * d * math.sin(a) ** 1.1
        rows.append([bm.verts.new((w * r * k(math.cos(2 * math.pi * j / n), .62), y, h * r * k(math.sin(2 * math.pi * j / n), .62))) for j in range(n)])
    for A, B in zip(rows, rows[1:]):
        for j in range(n): bm.faces.new((A[j], A[(j + 1) % n], B[(j + 1) % n], B[j]))
    tip = bm.verts.new((0, d, 0)); bm.faces.new(rows[0])
    for j in range(n): bm.faces.new((rows[-1][j], rows[-1][(j + 1) % n], tip))
    for v in bm.verts: v.co = (rot @ v.co if rot else v.co) + Vector(at)
    paint(bm.faces, mat)
    return bm


def prism(pts, x0, x1, mat):
    """Side profile [(y, z)...] pulled across the car from x0 to x1."""
    bm = bmesh.new()
    a = [bm.verts.new((x0, *p)) for p in pts]; b = [bm.verts.new((x1, *p)) for p in pts]
    bm.faces.new(a); bm.faces.new(b[::-1])
    for i in range(len(pts)):
        k = (i + 1) % len(pts); bm.faces.new((a[i], b[i], b[k], a[k]))
    paint(bm.faces, mat)
    return bm


def merge(bms):
    out = bmesh.new()
    for b in bms:
        bmesh.ops.recalc_face_normals(b, faces=b.faces)
        t = bpy.data.meshes.new('t'); b.to_mesh(t); b.free(); out.from_mesh(t); bpy.data.meshes.remove(t)
    return out


def obj(name, bm, mats, bevel=0, seg=1, angle=30, sharp=38):
    me = bpy.data.meshes.new(name)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()
    for m in mats: me.materials.append(m)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    if bevel:
        b = ob.modifiers.new('Bevel', 'BEVEL')
        b.width = bevel; b.segments = seg; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(angle); b.use_clamp_overlap = True
    ob['sharp'] = sharp
    return ob


def finish(ob):
    """Apply modifiers, smooth shading with sharp edges by angle, triangulate, area-weighted normals."""
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    ob.modifiers.clear(); old = ob.data; name = old.name; ob.data = me
    bpy.data.meshes.remove(old); me.name = name
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-4)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=2e-4)
    lim = math.radians(ob.get('sharp', 38))
    if ob.get('lite'):   # traffic: no underside, no edges that make no visible difference
        lo = min(v.co.z for v in bm.verts)
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.z < -.9 and f.calc_center_median().z < lo + .12], context='FACES')
        bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(ob['lite']), verts=bm.verts, edges=bm.edges, delimit={'MATERIAL'})
    for f in bm.faces: f.smooth = True
    for e in bm.edges: e.smooth = len(e.link_faces) == 2 and e.calc_face_angle(0) < lim
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()
    w = ob.modifiers.new('WN', 'WEIGHTED_NORMAL'); w.keep_sharp = True; w.weight = 80
    dg = bpy.context.evaluated_depsgraph_get()
    me2 = bpy.data.meshes.new_from_object(ob.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    ob.modifiers.clear(); ob.data = me2; bpy.data.meshes.remove(me); me2.name = name
    return ob


def join_objects(name, obs):
    for o in bpy.context.view_layer.objects: o.select_set(False)
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    bpy.ops.object.join()
    obs[0].name = name; obs[0].data.name = name
    return obs[0]


# ---- one car ----
PLAN = [(0, .86), (.09, .945), (.19, .985), (.36, .955), (.55, .95), (.8, 1.0), (.92, .96), (1, .88)]


class Car:
    def __init__(self, spec, lite=False, near=True):
        s = dict(plan=PLAN, crown=.84, crown_drop=.03, shoulder=.10, waist=.965, clear=.17, bowF=.22, bowR=.13, profF=[(.3, .04), (.45, 0), (.6, .05)],
                 profR=[(.25, .12), (.45, 0), (.62, .04)], ws_bow=.12, rw_bow=.07, belt_x=.83, belt_r=None, roof_x=.62, clad=None, sill=.19, arch_gap=.05,
                 arch=0.035, wheel='five', wheel_w=.21, front=[], rear=[], head=[], tail=[], brake=[], extras={}, doors=[], handles=[], mirror='paint',
                 mirror_u=None, bulge=None, pillars=[], colour=(.5, .5, .5), rw_axis='z', side=[], roof_mat=None, stripe=None, float=None, ctree=None)
        s.update(spec); self.s = s; self.lite = lite; self.soft = near or not lite; self.tree = self.ctree = None
        self.rl, self.rs, self.rt = [ROUND[k] * s.get('round', 1) if self.soft else 0 for k in ('len', 'side', 'top')]
        self.L, self.W, self.H, self.wb = s['size']
        self.hw = self.W / 2; self.R = s['wheel_d'] / 2
        tail = (1 - s['roof'][-1][0]) * self.L   # hatchbacks: the cabin stands almost on the tail, so that end folds less
        self.fold = ((self.rl, self.rs, self.rt), (min(self.rl, max(.05, tail)), self.rs * min(1, .45 + tail * 2), min(self.rt, .012 + tail * .12)))
        self.A = self.wb / 2
        self.N = self.A + s['axle_u'] * self.L; self.T = self.N - self.L
        self.track = self.hw - s['wheel_w'] / 2 - .02
        self.arch_r = self.R + s['arch_gap']
        self.y = lambda u: self.N - u * self.L
        H = self.H
        self.zc = curve([(u, z * H) for u, z in s['top']])
        self.plan = curve(s['plan'])
        self.pf = lines([(z * H, d) for z, d in s['profF']]); self.pr = lines([(z * H, d) for z, d in s['profR']])
        cd, sd = s['crown_drop'], s['shoulder']
        self.cdrop = curve(cd) if isinstance(cd, list) else (lambda u: cd)
        self.sdrop = curve(sd) if isinstance(sd, list) else (lambda u: sd)
        cl = s['clear']
        self.zb = curve([(0, cl + .05), (.1, cl), (.85, cl), (1, cl + .10)])
        self.roof = curve([(u, z * H) for u, z in s['roof']])
        u0, u1 = s['roof'][0][0], s['roof'][-1][0]
        self.gu = (u0, u1)
        rx, bx, br = s['roof_x'], s['belt_x'], s['belt_r'] or s['belt_x']
        self.xr = curve([(u, x) for u, x in rx]) if isinstance(rx, list) else curve([(u0, min(bx, rx + .13)), (u0 + .17, rx), (u1 - .2, rx * .985), (u1, rx * .93)])
        self.xb = curve([(u0, bx), (u0 + (u1 - u0) * .55, bx), (u1, br)])

    # -- shape --
    def bend(self, v):
        """Plan bow and side rake of the two ends, applied after all the straight cuts."""
        x, y, z = v; r = abs(x) / (self.hw * .88)
        span = self.s.get('spanF', .105) * self.L if y > 0 else .105 * self.L
        if y > self.N - span:
            w = smooth((y - self.N + span) / span)
            y -= w * (self.s['bowF'] * r ** 2.3 + self.pf(z))
        elif y < self.T + span:
            w = smooth((self.T + span - y) / span)
            y += w * (self.s['bowR'] * r ** 2.3 + self.pr(z))
        return Vector((x, y, z))

    def surf(self, x, z, end):
        """y of the body seen from the front (end=1) or the back (-1): lamps and trims follow the rounded corners."""
        y = self.N if end > 0 else self.T
        if self.tree and (self.soft or (end > 0 and self.s.get('cast'))):
            hit = self.tree.ray_cast(Vector((x, y + end, z)), Vector((0, -end, 0)))[0]
            if hit and abs(hit.y - y) < .9: return hit.y
        return self.bend((x, y, z)).y

    def fy(self, x, z): return self.surf(x, z, 1)
    def ry(self, x, z): return self.surf(x, z, -1)

    def ring(self, u):
        s, hw = self.s, self.hw; y = self.y(u); p = self.plan(u) * hw
        zc = self.zc(u); zr = zc - self.cdrop(u); zs = zr - self.sdrop(u); zb = self.zb(u)
        # the wing always clears the wheel well
        d = min(abs(y - self.A), abs(y + self.A)) / self.arch_r
        need = self.R + self.arch_r + .045; k = 1 - smooth((d - .7) / 1.2)
        if zs < need: zs += (need - zs) * k
        zr = max(zr, zs + .014)
        xc = p * s['crown']
        out = [(0, y, zc)]
        if s['bulge']:
            bx, bh, b0, b1 = s['bulge']; b = bh * smooth((u - b0) / .1) * (1 if u < b1 else 0)
            zi = zc + (zr - zc) * (bx * hw / xc) ** 2
            out += [(bx * hw, y, zi + b), (bx * hw + .035, y, zi)]; out[0] = (0, y, zc + b)
        else:
            out += [(xc * .5, y, zc - (zc - zr) * .25)]
        out += [(xc, y, zr), (p, y, zs), (p * s['waist'] + .006, y, zb + (zs - zb) * .5), (p * .985, y, zb + .10), (p * .985 - .05, y, zb), (0, y, zb)]
        if not self.soft: return out
        n = len(out) - 6; q = 1 if self.lite else 2
        out = fillet(out, {n: (.10, q + 1), n + 1: (.11, q + 1), n + 2: (.16, q), n + 3: (.07, q)})
        # fold over the ends
        e = min(u, 1 - u) * self.L
        rl, rs, rt = self.fold[u > .5]
        if e < rl:
            k = 1 - math.sqrt(max(0, 1 - (1 - e / rl) ** 2)); zm = (zc + zb) / 2; hh = (zc - zb) / 2
            fx, fz = 1 - k * rs / p, 1 - k * rt / hh
            out = [(x * fx, y, zm + (z - zm) * (fz if z > zm else 1 - (1 - fz) * .5)) for x, y, z in out]
        return out

    def shell(self, mats):
        s, L, H, hw, lite = self.s, self.L, self.H, self.hw, self.lite
        us = [0, .03, .07, .12, .18, .25, .32, .4, .48, .56, .64, .72, .8, .87, .93, .97, 1]
        if lite: us = [0, .05, .12, .2, .32, .5, .68, .8, .9, .96, 1]
        ax = [(self.N - y) / L for y in (self.A, -self.A)]
        for a in ax: us = [u for u in us if min(abs(u - a - d) for d in (-.05, 0, .05)) > .017] + [a - .05, a, a + .05]
        if self.soft:   # sections on the quarter ellipse of the two ends
            n = 2 if lite else 4; a, b = [[f[0] / L * (1 - math.sin(math.pi / 2 * k / n)) for k in range(n)] + [0] for f in self.fold]
            us = [u for u in us if a[0] + .012 < u < 1 - b[0] - .012] + a + [1 - e for e in b]
        us = sorted(set(us)); bm = loft([self.ring(u) for u in us])
        paint(bm.faces, 'paint')
        side = lambda f: abs(f.normal.x) > .55
        lim = .30 if self.soft else .8; ce = self.rl * 1.02 + .01
        front = lambda f: f.normal.y > lim and (not self.soft or f.calc_center_median().y > self.N - ce)
        rear = lambda f: f.normal.y < -lim and (not self.soft or f.calc_center_median().y < self.T + ce)
        cap = lambda f: abs(f.normal.y) > .98
        top = lambda f: f.normal.z > .5
        xs = (-.8, -.6, -.3, 0, .3, .6, .8) if not lite else (-.72, -.36, 0, .36, .72)
        for test_, u, prof in ((front, 0, s['profF']), (rear, 1, s['profR'])):
            test = (lambda f, t=test_: t(f) and cap(f)) if self.soft else test_
            for x in xs: cut(bm, [f for f in bm.faces if test(f)], (x * hw, 0, 0), (1, 0, 0))
            z0, z1 = self.zb(u), self.zc(u) - self.cdrop(u); n = 7 if not lite else 4
            zs = [z * H for z, _ in prof if z0 + .02 < z * H < z1 - .015]   # the corners of the profile are always there
            zs += [z for z in (z0 + (z1 - z0) * k / n for k in range(1, n)) if all(abs(z - q) > .035 for q in zs)]
            for z in zs: cut(bm, [f for f in bm.faces if test(f)], (0, 0, z), (0, 0, 1))
        if self.soft or s.get('cast'):   # plain skin before anything is cut in: the lamps sit on this
            t = bm.copy()
            for v in t.verts: v.co = self.bend(v.co)
            t.normal_update(); self.tree = BVHTree.FromBMesh(t); t.free()
        if s['stripe']:
            for a, b in s['stripe']: paint(region(bm, [(a, 9), (b, 9), (b, -9), (a, -9)], 'z', top), s.get('stripe_mat', 'paint_2'))
        if s.get('bed'):   # open load bed: u front, u rear, half width, depth (m)
            a, b, x, d = s['bed']
            fs = region(bm, [(-x * hw, self.y(a)), (x * hw, self.y(a)), (x * hw, self.y(b)), (-x * hw, self.y(b))], 'z', top)
            inset(bm, fs, .035, .012, 'trim', 'trim'); inset(bm, fs, .004, -d, 'trim', 'trim')
        if s.get('two_tone'):   # second colour below a line
            paint(region(bm, [(9, s['two_tone'] * H), (-9, s['two_tone'] * H), (-9, 0), (9, 0)], 'x', lambda f: f.normal.z < .7 and f.material_index == MI['paint']), 'accent')
        # openings in the nose and tail: symmetric ('slot', x_top, z_top, x_bottom, z_bottom, depth) or a mirrored pair
        for test, feats, yy in ((front, s['front'], 0), (rear, s['rear'], 1)):
            for f in feats:
                kind, mat, depth, pts = f[:4]
                pts = [(x * hw, z * H) for x, z in pts]
                polys = [pts + [(-x, z) for x, z in pts]] if kind == 'mid' else [pts, [(-x, z) for x, z in pts]]
                for p in polys:
                    fs = region(bm, p, 'y', test)
                    if depth: inset(bm, fs, .010, -depth * (.6 if lite else 1), 'metal' if len(f) > 4 else 'trim', mat)
                    else: paint(fs, mat)
        # lower body in black: bumpers and sill
        c = s['clad']
        if c:
            paint(region(bm, [(-9, c['front'] * H), (9, c['front'] * H), (9, 0), (-9, 0)], 'y', lambda f: front(f)), 'trim')
            paint(region(bm, [(-9, c['rear'] * H), (9, c['rear'] * H), (9, 0), (-9, 0)], 'y', lambda f: rear(f)), 'trim')
            for zz, a, b in ((c['front'], self.N + .1, self.A), (c['rear'], -self.A, self.T - .1)):
                paint(region(bm, [(a, zz * H), (b, zz * H), (b, 0), (a, 0)], 'x', side), 'trim')
        ye = self.A - self.arch_r * .9
        paint(region(bm, [(ye, s['sill'] * H), (-ye, s['sill'] * H), (-ye, 0), (ye, 0)], 'x', side), 'trim')
        paint([f for f in bm.faces if f.normal.z < -.7], 'trim')
        # side openings (scoops)
        for mat, depth, pts in s['side']:
            for sg in (-1, 1):
                fs = region(bm, [(self.y(u), z * H) for u, z in pts], 'x', lambda f, sg=sg: f.normal.x * sg > .4)
                inset(bm, fs, .014, -depth, 'trim', mat)
        # shut lines
        if not lite:
            for u, lean in s['doors']:
                a = self.y(u); z1 = self.zc(u) + .02
                paint(region(bm, [(a, s['sill'] * H), (a - .007, s['sill'] * H), (a - .007 + lean, z1), (a + lean, z1)], 'x', lambda f: abs(f.normal.x) > (.35 if self.soft else .8)), 'trim')
        # arches: raised ring, black when the car has cladding
        for ya in (self.A, -self.A):
            wide = self.arch_r + (c['arch'] if c else s['arch'])
            if c and c.get('square'):
                q = wide * 1.02; ring = [(ya + a * q, self.R + b * q) for a, b in ((-1.12, -1), (1.12, -1), (1.05, .2), (.62, .97), (-.62, .97), (-1.05, .2))]
            else:
                n = 24 if not lite else 10
                ring = [(ya + wide * math.cos(2 * math.pi * k / n), self.R + .01 + wide * math.sin(2 * math.pi * k / n)) for k in range(n)]
            for sg in (-1, 1):
                fs = region(bm, ring, 'x', lambda f, sg=sg: f.normal.x * sg > (.45 if self.soft else .8))
                inset(bm, fs, .012, .012 if not c else .022, 'trim' if c else None, 'trim' if c else 'paint')
        for v in bm.verts: v.co = self.bend(v.co)
        ob = obj('shell', bm, mats, sharp=38 if self.soft else s.get('sharp', 38))
        wells = []
        for ya in (self.A, -self.A):
            for sg in (-1, 1):
                t = bmesh.new()
                bmesh.ops.create_cone(t, cap_ends=True, segments=24 if not lite else 12, radius1=self.arch_r, radius2=self.arch_r, depth=.62)
                bmesh.ops.transform(t, matrix=Matrix.Translation((sg * (hw - .02), ya, self.R + .01)) @ Matrix.Rotation(math.pi / 2, 4, 'Y'), verts=t.verts)
                paint(t.faces, 'trim'); wells.append(t)
        if lite: ob['lite'] = 7.0
        cu = obj('CUT', merge(wells), mats)
        m = ob.modifiers.new('Wells', 'BOOLEAN'); m.object = cu; m.solver = 'EXACT'; m.operation = 'DIFFERENCE'
        dg = bpy.context.evaluated_depsgraph_get()
        whole = len(ob.data.polygons) * .6
        for sv in ('EXACT', 'MANIFOLD', 'FLOAT'):   # a rare sliver makes one solver give up: take the next
            m.solver = sv; bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
            if len(ob.evaluated_get(dg).data.polygons) > whole: break
        else: raise RuntimeError('wheel wells failed: ' + s['name'])
        if not lite:
            b = ob.modifiers.new('Bevel', 'BEVEL'); b.width = .011; b.segments = 1 if s.get('one_bevel') else 2; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(32)
        finish(ob); bpy.data.objects.remove(cu, do_unlink=True)
        return ob

    def cabin(self, mats):
        s, H, hw, lite = self.s, self.H, self.hw, self.lite; u0, u1 = self.gu
        step = .045 if not lite else .10; us = {u0, u1}
        ks = [p[0] for p in s['roof']]
        for a, b in zip(ks, ks[1:]):
            n = max(1, math.ceil((b - a) / step))
            us |= {round(a + (b - a) * k / n, 5) for k in range(n + 1)}
        secs = []
        for u in sorted(us):
            y = self.y(u); zr, xr, xb = self.roof(u), self.xr(u) * hw, self.xb(u) * hw
            zb = min(self.zc(u) - self.cdrop(u) * .6, zr - .02)
            h = zr - zb; crown = min(.028, h * .3)
            xb = max(min(xb, self.plan(u) * s['crown'] * hw - .022), xr + .01)
            if self.soft and u > .9: xb = min(xb, max(p[0] for p in self.ring(u) if p[2] > zb - .02) - .03); xr = min(xr, xb - .01)
            if self.soft:   # one soft roof edge instead of two hard ones
                secs.append(fillet([(0, y, zr), (xr * .5, y, zr - crown * .22), (xr + min(.02, (xb - xr) * .2), y, zr - crown - min(.012, h * .1)),
                                    (xb, y, zb), (xb, y, zb - .12), (0, y, zb - .12)], {2: (min(.15, h * .55), 2 if lite else 4)}))
                continue
            secs.append([(0, y, zr), (xr * .55, y, zr - crown * .3), (xr, y, zr - crown), (xr + min(.045, (xb - xr) * .4), y, zr - crown - min(.05, h * .25)),
                         (xb, y, zb), (xb, y, zb - .12), (0, y, zb - .12)])
        bm = loft(secs)
        paint(bm.faces, 'paint')
        up = lambda f: f.normal.z > .22 and abs(f.normal.x) < (.72 if self.soft else .45)
        if s['stripe']:
            for a, b in s['stripe']: paint(region(bm, [(a, 9), (b, 9), (b, -9), (a, -9)], 'z', up), s.get('stripe_mat', 'paint_2'))
        fr = .016 if not lite else .012
        a, b, xa, xc = s['ws']
        fs = region(bm, [(-xa * hw, self.y(a)), (xa * hw, self.y(a)), (xc * hw, self.y(b)), (-xc * hw, self.y(b))], 'z', lambda f: up(f) and f.normal.y > .1)
        inset(bm, fs, fr, -.006, 'trim', 'glass')
        if s.get('rw'):
            a, b, xa, xc = s['rw']   # first edge = upper edge
            if s['rw_axis'] == 'z':
                fs = region(bm, [(-xa * hw, self.y(a)), (xa * hw, self.y(a)), (xc * hw, self.y(b)), (-xc * hw, self.y(b))], 'z', up)
            else:
                fs = region(bm, [(-xa * hw, a * H), (xa * hw, a * H), (xc * hw, b * H), (-xc * hw, b * H)], 'y', lambda f: f.normal.y < -.35)
            inset(bm, fs, fr, -.006, 'trim', s.get('rw_mat', 'glass'))
        for sg in (-1, 1):
            fs = region(bm, [(self.y(u), z * H) for u, z in s['glass']], 'x', lambda f: f.normal.x * sg > .45)
            inset(bm, fs, fr, -.006, 'trim', 'glass')
            for ub, ut, w in s['pillars']:
                yb, yt = self.y(ub), self.y(ut)
                paint(region(bm, [(yb + w / 2, .3 * H), (yb - w / 2, .3 * H), (yt - w / 2, 1.1 * H), (yt + w / 2, 1.1 * H)], 'x',
                             lambda f: f.normal.x * sg > .45 and f.material_index == MI['glass']), s.get('pillar_mat', 'trim'))
        if s['float']:   # dark rear pillar: the roof seems to float
            for sg in (-1, 1): paint(region(bm, [(self.y(u), z * H) for u, z in s['float']], 'x', lambda f: f.normal.x * sg > .3 and f.material_index == MI['paint']), 'trim')
        if s['roof_mat']:
            z0 = s.get('roof_line', .90) * H
            fs = [f for f in bm.faces if f.material_index == MI['paint']]
            cut(bm, fs, (0, 0, z0), (0, 0, 1)); paint([f for f in bm.faces if f.material_index == MI['paint'] and f.calc_center_median().z > z0], s['roof_mat'])
        ym = self.y(u0 + .16); ye = self.y(u1 - .16)
        for v in bm.verts:
            r = (abs(v.co.x) / (.72 * hw)) ** 2; y = v.co.y
            v.co.y -= smooth((y - ym) / .3) * s['ws_bow'] * r
            v.co.y += smooth((ye - y) / .4) * s['rw_bow'] * r
        self.ctree = BVHTree.FromBMesh(bm)
        ob = obj('cabin', bm, mats, bevel=0 if lite else .009, seg=2, angle=32, sharp=38 if self.soft else s.get('sharp', 38))
        if lite: ob['lite'] = 7.0
        return finish(ob)

    # -- parts that follow the bow of the nose / tail --
    def strip(self, end, x0, x1, z0, z1, mat, out=.004, depth=.03, n=None, slant=0):
        """Box strip on the nose ('f') or tail ('r'); x in half widths, z in heights; slant = extra height at the outer end."""
        hw, H = self.hw, self.H; fn = self.fy if end == 'f' else self.ry; d = 1 if end == 'f' else -1
        if self.tree and not self.lite: return self.skin_strip(d, x0, x1, z0, z1, mat, out, depth, n, slant)
        n = n or max(1, math.ceil(abs(x1 - x0) * (12 if not self.lite else 8 if self.soft else 3)))
        if self.soft: out += .014 if self.lite else .003 if out <= 0 else .006; depth += .02   # facets are longer than the lamps are thin: keep the strip clear of them
        bm = bmesh.new(); rows = []; far = max(abs(x0), abs(x1)); near = min(abs(x0), abs(x1)) if x0 * x1 > 0 else 0
        for k in range(n + 1):
            x = (x0 + (x1 - x0) * k / n); sl = slant * (abs(x) - near) / max(1e-6, far - near); X = x * hw
            a, b = (z0 + sl) * H, (z1 + sl) * H; ya, yb = fn(X, a) + d * out, fn(X, b) + d * out
            rows.append([bm.verts.new(p) for p in ((X, ya, a), (X, yb, b), (X, yb - d * depth, b), (X, ya - d * depth, a))])
        for a, b in zip(rows, rows[1:]):
            for i in range(4): bm.faces.new((a[i], a[(i + 1) % 4], b[(i + 1) % 4], b[i]))
        bm.faces.new(rows[0]); bm.faces.new(rows[-1][::-1])
        paint(bm.faces, mat)
        return bm

    def skin_strip(self, d, x0, x1, z0, z1, mat, out, depth, n, slant):
        """Strip laid on the finished skin: a fine grid pushed out along the surface normal, so it follows rounded corners."""
        hw, H = self.hw, self.H; bm = bmesh.new(); out = out + .006 if out > -.01 else out
        nx = n or max(1, math.ceil(abs(x1 - x0) * hw / (.075 if (z1 - z0) * H < .032 else .035))); nz = max(1, math.ceil((z1 - z0) * H / .035)); y0 = self.N if d > 0 else self.T
        far = max(abs(x0), abs(x1)); near = min(abs(x0), abs(x1)) if x0 * x1 > 0 else 0; lo = self.zb(0 if d > 0 else 1) + .035
        def at(x, z):
            X = x * hw
            for k in range(12):
                hit, no = self.tree.ray_cast(Vector((X, y0 + d, max(z, lo))), Vector((0, -d, 0)))[:2]
                if hit and abs(hit.y - y0) < .8: break
                X *= .985
            else: return Vector((X, y0, z)), Vector((0, d, 0))
            if z < lo: no = Vector((no.x, no.y, 0)).normalized()
            return Vector((hit.x, hit.y, z)), no
        F = []; B = []
        for i in range(nx + 1):
            x = x0 + (x1 - x0) * i / nx; sl = slant * (abs(x) - near) / max(1e-6, far - near); f = []; b = []
            for j in range(nz + 1):
                p, no = at(x, (z0 + sl + (z1 - z0) * j / nz) * H); f.append(bm.verts.new(p + no * out))
                b.append(bm.verts.new(p + no * out - (no * depth if depth < .07 else Vector((no.x * .06, d * depth, 0)))))
            if out > .03:   # bumpers and lips: one clean upright band, not every ripple of the skin
                cs = [at(x, (z0 + sl + (z1 - z0) * j / 4) * H) for j in range(5)]; p, no = max(cs, key=lambda q: q[0].y * d); m = Vector((sum(q[1].x for q in cs) / 5, sum(q[1].y for q in cs) / 5, 0)).normalized()
                for j in range(nz + 1):
                    q = Vector((p.x, p.y, (z0 + sl + (z1 - z0) * j / nz) * H)) + m * out; f[j].co = q; b[j].co = q - (m * depth if depth < .07 else Vector((m.x * .06, d * depth, 0)))
            F.append(f); B.append(b)
        if out > .03 and nx > 4:   # even out the plan of the band
            for G in (F, B):
                for _ in range(3):
                    ys = [[v.co.copy() for v in c] for c in G]
                    for i in range(1, nx):
                        for j in range(nz + 1): G[i][j].co = Vector(((ys[i - 1][j].x + 2 * ys[i][j].x + ys[i + 1][j].x) / 4, (ys[i - 1][j].y + 2 * ys[i][j].y + ys[i + 1][j].y) / 4, ys[i][j].z))
        for i in range(nx):
            for j in range(nz):
                bm.faces.new((F[i][j], F[i + 1][j], F[i + 1][j + 1], F[i][j + 1])); bm.faces.new((B[i][j], B[i][j + 1], B[i + 1][j + 1], B[i + 1][j]))
            bm.faces.new((F[i][0], B[i][0], B[i + 1][0], F[i + 1][0])); bm.faces.new((F[i][nz], F[i + 1][nz], B[i + 1][nz], B[i][nz]))
        for i in (0, nx):
            for j in range(nz): bm.faces.new((F[i][j], F[i][j + 1], B[i][j + 1], B[i][j]))
        paint(bm.faces, mat)
        return bm

    def skin_at(self, end, x, z):
        """Point and outward normal of the plain skin on the nose ('f') or tail ('r'); x in half widths, z in heights."""
        d = 1 if end == 'f' else -1; X, Z = x * self.hw, z * self.H
        if not self.tree:
            y = (self.fy if d > 0 else self.ry)(X, Z); return Vector((X, y, Z)), Vector((0, d, 0))
        y0 = self.N if d > 0 else self.T; Z = max(Z, self.zb(0 if d > 0 else 1) + .02)
        for k in range(14):
            hit, no = self.tree.ray_cast(Vector((X, y0 + d, Z)), Vector((0, -d, 0)))[:2]
            if hit and abs(hit.y - y0) < .8: return Vector((hit.x, hit.y, Z)), no
            X *= .985
        return Vector((X, y0, Z)), Vector((0, d, 0))

    def ribbon(self, end, pts, w, mat, out=.008, depth=.03, closed=False, step=.07):
        """Flat strip of w metres along a line of (x, z) points on the nose or tail, with mitred corners: frames, light hooks, letters."""
        hw, H = self.hw, self.H; q = [Vector((x * hw, z * H)) for x, z in pts]; n = len(q); step = step if not self.lite else .30; bm = bmesh.new(); rows = []
        dirs = [(q[(i + 1) % n] - q[i]).normalized() for i in range(n if closed else n - 1)]
        def side(i):
            a = dirs[i - 1] if closed or i > 0 else dirs[0]; b = dirs[i % len(dirs)] if closed or i < n - 1 else dirs[-1]
            na, nb = Vector((-a.y, a.x)), Vector((-b.y, b.x)); m = (na + nb).normalized() if (na + nb).length > .2 else na
            return m * min(2.2, 1 / max(.35, m.dot(na)))
        seq = []
        for i in range(n if closed else n - 1):
            a, b = q[i], q[(i + 1) % n]; sa, sb = side(i), side((i + 1) % n if closed else i + 1); k = max(1, math.ceil((b - a).length / step))
            seq += [(a + (b - a) * t / k, sa + (sb - sa) * t / k) for t in range(k)]
        if not closed: seq.append((q[-1], side(n - 1)))
        for c, s in seq:
            f = []; b = []
            for g in (-.5, .5):
                e = c + s * w * g; p, no = self.skin_at(end, e.x / hw, e.y / H); f.append(bm.verts.new(p + no * out)); b.append(bm.verts.new(p + no * (out - depth)))
            rows.append((f[0], f[1], b[1], b[0]))
        for a, b in list(zip(rows, rows[1:])) + ([(rows[-1], rows[0])] if closed else []):
            for i in range(3 if self.lite else 4): bm.faces.new((a[i], a[(i + 1) % 4], b[(i + 1) % 4], b[i])) if not (self.lite and i == 2) else None
        if not closed and not self.lite: bm.faces.new(rows[0]); bm.faces.new(rows[-1][::-1])
        paint(bm.faces, mat)
        return bm

    def patch(self, end, pts, mat, out=.004, depth=.02, step=.09):
        """Flat plate with any outline of (x, z) points laid on the nose or tail: lamp housings, lamps, dark panels."""
        hw, H = self.hw, self.H; bm = bmesh.new(); step = step if not self.lite else .40; q = [(x * hw, z * H) for x, z in pts]
        bm.faces.new([bm.verts.new((x, 0, z)) for x, z in q])
        for ax in (0, 2):
            v = [p[ax // 2] for p in q]; k = math.floor((max(v) - min(v)) / step)
            for i in range(1, k + 1):
                co = Vector((0, 0, 0)); co[ax] = min(v) + (max(v) - min(v)) * i / (k + 1); no = Vector((0, 0, 0)); no[ax] = 1; cut(bm, list(bm.faces), co, no)
        rim = [e for e in bm.edges if e.is_boundary]; F = {}; B = {}
        for v in list(bm.verts):
            p, no = self.skin_at(end, v.co.x / hw, v.co.z / H); F[v] = p + no * out; B[v] = p + no * (out - depth)
        r = bmesh.ops.extrude_edge_only(bm, edges=rim); new = [v for v in r['geom'] if isinstance(v, bmesh.types.BMVert)]
        old = {tuple(round(c, 6) for c in v.co): v for v in F}
        for v in new: v.co = B[old[tuple(round(c, 6) for c in v.co)]]
        for v, p in F.items(): v.co = p
        paint(bm.faces, mat)
        return bm

    def ducktail(self, half, h, mat):
        """Boot spoiler that grows out of the deck and fades away towards its ends."""
        n = 6 if self.lite else 16; bm = bmesh.new(); rows = []; rl = self.fold[1][0]
        for k in range(n + 1):
            t = -1 + 2 * k / n; X = t * half * self.hw; f = (1 - abs(t) ** 6) ** .5; row = []
            for back, up in ((.24, -.012), (.10, h * .55 + .004), (.0, h + .012), (-.012, h + .004), (.012, -.05)):
                y = self.T + rl * .45 + back; u = (self.N - y) / self.L
                q = self.bend((X, y, 0)); z = self.zc(min(u, 1 - rl / self.L)) - self.cdrop(u) * (X / (self.plan(u) * self.s['crown'] * self.hw)) ** 2
                row.append(bm.verts.new((X, q.y, z - .012 + (up + .012) * f if up > 0 else z + up)))
            rows.append(row)
        for a, b in zip(rows, rows[1:]):
            for i in range(5): bm.faces.new((a[i], a[(i + 1) % 5], b[(i + 1) % 5], b[i]))
        bm.faces.new(rows[0]); bm.faces.new(rows[-1][::-1])
        paint(bm.faces, mat)
        return bm

    def pillar_lamp(self, sg, xb, xt, zb, zt, w, mat):
        """Upright lamp on the rear pillar beside the window: x at the bottom / top, z bottom / top, width."""
        hw, H = self.hw, self.H; bm = bmesh.new(); vs = []
        def yy(x, z):
            a, b = self.gu[1] - .16, self.gu[1]
            for _ in range(30):
                m = (a + b) / 2
                if self.roof(m) > z * H: a = m
                else: b = m
            return self.y(a) + self.s['rw_bow'] * (x / .72) ** 2 - .004
        for d in (0, .05):
            for x, z in ((xb, zb), (xb + w, zb), (xt + w, zt), (xt, zt)): vs.append(bm.verts.new((sg * x * hw, yy(x, z) + d, z * H)))
        bm.faces.new(vs[:4]); bm.faces.new(vs[4:][::-1])
        for i in range(4): bm.faces.new((vs[i], vs[(i + 1) % 4], vs[4 + (i + 1) % 4], vs[4 + i]))
        paint(bm.faces, mat)
        return bm

    def disc(self, end, x, z, r, mat, out=.006, depth=.03, n=20, ring=None):
        """Round lamp: a short cylinder square to the surface; ring = outer radius of a plain dark bezel."""
        fn = self.fy if end == 'f' else self.ry; d = 1 if end == 'f' else -1
        X, Z = x * self.hw, z * self.H; e = .03
        nx = -(fn(X + e, Z) - fn(X - e, Z)) / (2 * e); nz = -(fn(X, Z + e) - fn(X, Z - e)) / (2 * e)
        no = Vector((nx * d, 1, nz * d)); no = Vector((nx, 1, nz)) if d > 0 else Vector((-nx, -1, -nz)); no.normalize()
        q = no.to_track_quat('Z', 'Y').to_matrix().to_4x4()
        if self.lite: n = 10
        c = Vector((X, fn(X, Z), Z)) + no * (out - depth / 2)
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=ring or r, radius2=ring or r, depth=depth, matrix=Matrix.Translation(c) @ q)
        paint(bm.faces, mat)
        return bm

    def details(self, mats):
        s, H, hw, lite, L = self.s, self.H, self.hw, self.lite, self.L; e = s['extras']; P = []
        # lower lips
        if 'splitter' in e:
            z = self.zb(0) / H; P.append(self.strip('f', -.9, .9, z - .01, z + .016, 'trim', out=e['splitter'], depth=.25))
        if not s['clad']:
            for sg in (-1, 1): P.append(box((.05, self.wb - 2 * self.arch_r - .06, .05), (sg * (hw * .955), 0, s['clear'] + .02), 'trim'))
        for end, x0, x1, z0, z1, n in ([] if lite else e.get('bars', [])):   # mesh / louvre bars inside an opening
            for k in range(n):
                z = z0 + (z1 - z0) * (k + .5) / n; P.append(self.strip(end, -x1, x1, z - .005, z + .005, 'paint_2' if not e.get('bar_mat') else e['bar_mat'], out=-e.get('bar_in', .022), depth=.014) if x0 == 0 else self.strip(end, x0, x1, z - .005, z + .005, 'paint_2', out=-.022, depth=.014))
        for end, x0, x1, z0, z1, mat, out in e.get('strips', []):
            P.append(self.strip(end, x0, x1, z0, z1, mat, out=out))
            if x0 != -x1: P.append(self.strip(end, -x1, -x0, z0, z1, mat, out=out))
        if 'fins' in e and not lite:
            zz = self.zb(1); yy = self.ry(0, zz + .04)
            for x in e['fins']: P.append(box((.018, .20, .11), (x * hw, yy + .06, zz + .05), 'trim'))
        for x, z, w, h in ([] if lite else e.get('exhaust', [])):   # rectangular tip
            for sg in ((-1, 1) if x else (1,)):
                t = box((w, .16, h), (sg * x * hw, self.ry(x * hw, z * H) + .045, z * H), 'rim'); t.normal_update()
                back = [f for f in t.faces if f.normal.y < -.9]; inset(t, back, .010, 0); inset(t, back, .001, -.06, 'trim', 'trim'); P.append(t)
        for x, z, r in e.get('pipes', []):
            for sg in (-1, 1):
                P.append(self.disc('r', sg * x, z, r, 'rim', out=.03, depth=.12, n=16)); P.append(self.disc('r', sg * x, z, r * .74, 'trim', out=.032, depth=.05, n=16))
        if 'skid' in e:   # satin plate under the bumper
            for end in e['skid']:
                z = self.zb(0 if end == 'f' else 1) / H; P.append(self.strip(end, -.5, .5, z + .01, z + .055, 'metal', out=.012, depth=.05))
        if 'rails' in e:
            a, b, x = e['rails']; za = self.roof((a + b) / 2)
            for sg in (-1, 1):
                pts = [(self.y(a), za - .035), (self.y(a + .035), za + .035), (self.y(b - .03), za + .035), (self.y(b), za - .035)]
                P.append(prism(pts + ([(self.y(b - .045), za - .01), (self.y(b - .05), za + .012), (self.y(a + .055), za + .012), (self.y(a + .05), za - .01)] if not lite else []), sg * x * hw - .022, sg * x * hw + .022, 'trim'))
        if 'scoop' in e:
            a, b, x, h = e['scoop']; za, zb = self.zc(a), self.zc(b)
            if s['bulge']: za += s['bulge'][1] * .8; zb += s['bulge'][1]
            if self.soft:   # one soft hump with a dark mouth
                bm = bmesh.new(); rows = []; n = 6 if lite else 14
                for t in (0, .1, .3, .6, .85, 1):
                    zz = za + (zb - za) * t; hh = h * (1 - t ** 2.2); yy = self.y(a + (b - a) * t) - (.02 if t == .1 else 0)
                    rows.append([bm.verts.new((X * x * hw, yy, zz - .03 + (hh + .03) * (1 - abs(X) ** 5) ** .45)) for X in (-math.cos(math.pi * k / n) for k in range(n + 1))])
                for A, B in zip(rows, rows[1:]):
                    for k in range(n): bm.faces.new((A[k], A[k + 1], B[k + 1], B[k]))
                paint(bm.faces, 'paint'); P.append(bm)
                m = bmesh.new(); m.faces.new([m.verts.new((X * x * hw, self.y(a) - .006, za - .03 + (h + .024) * (1 - abs(X) ** 5) ** .45)) for X in (-math.cos(math.pi * k / n) for k in range(n + 1))])
                paint(m.faces, 'trim'); P.append(m)
            else:
                P.append(prism([(self.y(a), za - .02), (self.y(a), za + h), (self.y(a + (b - a) * .5), (za + zb) / 2 + h * .95), (self.y(b), zb - .01)], -x * hw, x * hw, 'paint'))
                P.append(box((x * hw * 1.8, .02, h * .62), (0, self.y(a) + .004, za + h * .5), 'trim'))
        if 'lip' in e:    # boot spoiler: u, half width, height, material
            u, x, h, mat = e['lip']; z = self.zc(1); yy = self.y(u); c0 = self.ry(0, z) + .015
            if self.soft: P.append(self.ducktail(x, h, mat))
            else: P.append(self.strip('r', -x, x, z / H - .012, z / H + h / H, mat, out=.0, depth=.10))
        if 'roofspoiler' in e:
            u, d, mat = e['roofspoiler']; z = self.roof(u); x = self.xr(u) * hw * .96
            P.append(prism([(self.y(u) + .10, z - .005), (self.y(u) - d, z - .028), (self.y(u) - d + .02, z - .052), (self.y(u) + .06, z - .06)], -x, x, mat))
        if 'wing' in e:
            u, x, z, chord = e['wing']; z *= H; yy = self.y(u)
            P.append(prism([(yy + chord * .5, z - .012), (yy + chord * .2, z + .016), (yy - chord * .5, z + .028), (yy - chord * .5, z + .012), (yy, z - .012)], -x * hw, x * hw, 'paint_2'))
            for sg in (-1, 1):
                P.append(prism([(yy + chord * .5, z - .06), (yy + chord * .45, z + .04), (yy - chord * .58, z + .055), (yy - chord * .5, z - .05)], sg * x * hw - .009, sg * x * hw + .009, 'paint'))
                zd = self.zc(u) - .03; P.append(prism([(yy + .11, zd), (yy + .05, z), (yy - .05, z), (yy - .01, zd)], sg * .42 * hw - .011, sg * .42 * hw + .011, 'trim'))
        if 'louvres' in e:   # slats over the engine
            a, b, x, n = e['louvres']
            for k in range(n if not lite else 3):
                u = a + (b - a) * (k + .5) / (n if not lite else 3); sl = math.atan2(self.roof(u - .02) - self.roof(u + .02), .04 * L)
                P.append(box((2 * x * hw, .085, .014), (0, self.y(u), self.roof(u) + .012), 'trim', Matrix.Rotation(sl - .10, 3, 'X')))
        # door mirrors and handles
        um = s['mirror_u'] or s['ws'][0] + .09; ymr = self.y(um); zm = self.zc(um) + .085; xm = self.xb(um) * hw
        for sg in (-1, 1):
            big = 1.18 if s['clad'] else 1
            if not lite: P.append(box((.09, .05, .05), (sg * (xm + .025), ymr + .02, zm - .055), 'trim', Matrix.Rotation(sg * .5, 3, 'Y')))
            if self.soft: P.append(pod((.165 * big, .12, .115 * big), (sg * (xm + .115), ymr, zm), s['mirror'], Matrix.Rotation(-sg * .18, 3, 'Z'), lite))
            else: P.append(box((.165 * big, .10, .11 * big), (sg * (xm + .115), ymr, zm), s['mirror'], Matrix.Rotation(-sg * .18, 3, 'Z'), (.86, .8)))
            if not lite:
                for u, z in s['handles']: P.append(box((.014, .17, .024), (sg * (self.plan(u) * hw * (.75 + .25 * s['waist']) + .003), self.y(u), z * H), e.get('handle', 'trim')))
        for fn in e.get('custom', []): P += fn(self)
        ob = obj('details', merge(P), mats, bevel=0 if lite else .006, seg=1, angle=40)
        if lite: ob['lite'] = 9.0; return [finish(ob)]
        finish(ob)
        g = [box((.125, .006, .078), (sg * (xm + .108), ymr - .053, zm - .002), 'glass', Matrix.Rotation(-sg * .18, 3, 'Z')) for sg in (-1, 1)]
        return [ob, finish(obj('mirror_glass', merge(g), mats))]

    def lamp_parts(self, items, end, sg, mat):
        out = []
        for it in items:
            if it[0] == 'disc':
                _, x, z, r = it; out.append(self.disc(end, sg * x, z, r, mat, out=.010))
            elif it[0] == 'pillar': out.append(self.pillar_lamp(sg, *it[1:], mat))
            elif it[0] == 'line': out.append(self.ribbon(end, [(sg * x, z) for x, z in it[1]], it[2], mat, out=it[3] if len(it) > 3 else .012))
            elif it[0] == 'ring': out.append(self.ribbon(end, [(sg * it[1] + it[3] * math.cos(math.pi / 6 * k) / self.hw, it[2] + it[3] * math.sin(math.pi / 6 * k) / self.H) for k in range(12)], it[4], mat, out=it[5], closed=True))
            elif it[0] == 'poly': out.append(self.patch(end, [(sg * x, z) for x, z in it[1]], mat, out=it[2] if len(it) > 2 else .010, step=it[3] if len(it) > 3 else .09))
            else:
                x0, x1, z0, z1 = it[:4]; o = max(.004, it[4] if len(it) > 4 else .004); sl = it[5] if len(it) > 5 else 0
                out.append(self.strip(end, sg * x0, sg * x1, z0, z1, mat, out=o, depth=.02 if o < 0 else .035, slant=sl))
        return out

    def lights(self, mats):
        res = []
        for sg, n in ((-1, 'l'), (1, 'r')):
            for name, items, end, mat in (('head', self.s['head'], 'f', 'light_white'), ('tail', self.s['tail'], 'r', 'light_red'), ('brake', self.s['brake'], 'r', 'light_red')):
                if items: res.append(finish(obj(f'light_{name}_{n}', merge(self.lamp_parts(items, end, sg, mat)), mats, bevel=0 if self.lite else .003, seg=1, angle=50)))
        return res


# ---- wheels ----
def spin(prof, mat, n):
    bm = bmesh.new(); rows = []
    for k in range(n):
        a = 2 * math.pi * k / n; rows.append([bm.verts.new((x, r * math.cos(a), r * math.sin(a))) for x, r in prof])
    for k in range(n):
        A, B = rows[k], rows[(k + 1) % n]
        for i in range(len(prof) - 1): bm.faces.new((A[i], B[i], B[i + 1], A[i + 1]))
    paint(bm.faces, mat)
    return bm


def wheel(name, mats, o, R, W, style='five', rim_ratio=.74, white=False):
    """Tyre, rim and spokes; hub centre at the object origin, spins around local X; o = +1 right side, -1 left side."""
    h = W / 2; q = R * rim_ratio; S = q / .262; P = []
    sh = [(h * (.74 + .26 * math.cos(a)), R - .045 + .045 * math.sin(a)) for a in (0, .5, 1.05, math.pi / 2)]   # round tyre shoulder
    P.append(spin([(o * h * .80, q), (o * h * .94, q + .012), *[(o * x, r) for x, r in sh], *[(-o * x, r) for x, r in sh[::-1]], (-o * h, q)], 'tyre', 36))
    P.append(spin([(o * h * .80, q + .002), (o * h * .86, q - .006), (o * h * .70, q - .024), (-o * h * .6, q - .037), (-o * h * .9, q)], 'rim', 36))
    P.append(spin([(o * .03, .19 * S), (o * .03, .02)], 'trim', 20))
    if white: P.append(spin([(o * (h * .955 + .003), q + .014), (o * (h + .003), q + .020 + (R - q) * .38)], 'white', 36))   # white ring on the tyre
    face = o * h * .62
    n, offs, w0, w1, turn = {'five': (5, (0,), .040, .034, 0), 'twin': (5, (-.15, .15), .017, .014, 0), 'six': (6, (0,), .030, .030, 0), 'seven': (7, (0,), .024, .032, 0),
                             'blade': (5, (0,), .028, .058, .10), 'ten': (10, (0,), .013, .012, 0), 'steel': (8, (0,), .030, .040, 0)}[style]
    for k in range(n):
        for off in offs:
            a = 2 * math.pi * k / n; bm = bmesh.new(); a0, a1 = a + off * 1.9, a + off + turn
            c0 = Vector((0, math.cos(a0), math.sin(a0))) * .052; c1 = Vector((0, math.cos(a1), math.sin(a1))) * (q - .016)
            d = (c1 - c0).normalized(); t = Vector((1, 0, 0)).cross(d); vs = []
            for c, wd, xo in ((c0, w0, 0), (c1, w1, o * .012)):
                for sx, sw in ((0, 1), (0, -1), (-o * .034, -1.25), (-o * .034, 1.25)): vs.append(bm.verts.new(c + t * wd * sw + Vector((face + sx + xo, 0, 0))))
            for i in range(4): bm.faces.new((vs[i], vs[(i + 1) % 4], vs[4 + (i + 1) % 4], vs[4 + i]))
            bm.faces.new(vs[:4]); bm.faces.new(vs[4:][::-1]); paint(bm.faces, 'rim'); P.append(bm)
    if style == 'steel': P.append(spin([(face + o * .014, q - .012), (face + o * .014, q - .045), (face - o * .02, q - .05)], 'rim', 24))
    cap = .040 if style != 'steel' else .07
    P.append(spin([(face + o * .018, .0001), (face + o * .018, cap), (face + o * .006, cap + .022), (face - o * .034, cap + .026)], 'rim', 15))
    return finish(obj(name, merge(P), mats, sharp=40))


def wheel_lite(name, mats, R, W, n=5, rim_ratio=.72, back=False, near=False):
    """About 90 triangles, right-hand wheel: tyre, flat rim face with painted spokes. The left side uses the same mesh turned round.
    back closes the inside too, for open wheels such as the tractor's."""
    h = W / 2; q = R * rim_ratio; seg = 20 if near else 12
    P = [spin([(h * .75, q), (h, q + (R - q) * .4), (h, R - .04), (h * .86, R - .008), (h * .7, R), (-h * .8, R)] if near else [(h * .75, q), (h, R - .035), (h * .8, R), (-h * .8, R)], 'tyre', seg)]
    bm = bmesh.new(); c = bm.verts.new((h * .5, 0, 0)); m = n * 2
    ring = [bm.verts.new((h * .7, q * 1.04 * math.cos(math.pi * 2 * (k + .5) / m), q * 1.04 * math.sin(math.pi * 2 * (k + .5) / m))) for k in range(m)]
    for k in range(m):
        f = bm.faces.new((c, ring[k], ring[(k + 1) % m])); f.material_index = MI['rim' if k % 2 else 'trim']
    if back: P.append(spin([(-h * .7, .001), (-h * .7, q * 1.04), (-h * .5, q * 1.04), (-h * .5, .001)], 'trim', seg))   # closed, so its outside is always the outside
    P.append(bm)
    out = bmesh.new()
    for b in P:
        t = bpy.data.meshes.new('t'); b.to_mesh(t); b.free(); out.from_mesh(t)
    ob = obj(name, out, mats, sharp=30)
    return finish(ob)


def split_material(ob, names, new):
    """Move the faces with the given materials into their own object (None when there are none)."""
    ids = {MI[n] for n in names}; me = ob.data
    if not any(p.material_index in ids for p in me.polygons): return None
    for o in bpy.context.view_layer.objects: o.select_set(False)
    ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_mode(type='FACE'); bpy.ops.mesh.select_all(action='DESELECT'); bpy.ops.object.mode_set(mode='OBJECT')   # by face: a pillar between two windows is not glass
    for p in me.polygons: p.select = p.material_index in ids
    if all(p.select for p in me.polygons): ob.name = me.name = new; return ob
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.separate(type='SELECTED'); bpy.ops.object.mode_set(mode='OBJECT')
    g = next(o for o in bpy.context.selected_objects if o != ob); g.name = g.data.name = new
    return g


def share_colours(ob):
    """Small plain colours (SHARE) go into the corners of one material: fewer pieces to draw."""
    me = ob.data; names = [m.name.split('.')[0] for m in me.materials]; where = {n: k for k, v in SHARE.items() for n in v}
    if not any(names[p.material_index] in where for p in me.polygons): return
    col = me.color_attributes.new('Color', 'FLOAT_COLOR', 'CORNER')
    for p in me.polygons:
        n = names[p.material_index]; c = (*MATS[n][0], 1) if n in where else (1, 1, 1, 1)
        for li in p.loop_indices: col.data[li].color = c
        if n in where: p.material_index = names.index(where[n])


def white_with_corner_colours(mats):
    for m in mats:
        if m.name not in SHARE: continue
        b = next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED'); met, rough = (0, .8) if m.name == 'trim' else (.5, .24)   # half metal: bright without a sky to mirror too
        b.inputs['Metallic'].default_value = met; b.inputs['Roughness'].default_value = rough
        nt = m.node_tree; b = next(x for x in nt.nodes if x.type == 'BSDF_PRINCIPLED'); v = nt.nodes.new('ShaderNodeVertexColor'); v.layer_name = 'Color'; nt.links.new(v.outputs['Color'], b.inputs['Base Color'])


def build_full(spec, over={}, parts=(), lift=0, track=0, corner=False):
    """Every node of a driven car under car_root. parts: functions from parts.py; those with a garage choice of their own
    become separate nodes (own_e spoiler, own_b front, own_d rear, own_k sides, own_o arches, own_q roof, own_h bonnet),
    so the game can take them off when the player fits something else. corner: small colours into the corners (SHARE)."""
    if 'scan' in spec: from scan import ScanCar as Kind   # body measured from a template
    else: Kind = Car
    c = Kind(spec); mats = materials(spec['colour'], over)
    base = [o for o in (c.shell(mats), c.cabin(mats), *c.details(mats)) if o]; own = {}
    for f in parts: own.setdefault(getattr(f, 'field', ''), []).extend(f(c))
    fin = lambda n, bms: finish(obj(n, merge(bms), mats, bevel=.005 if n in ('parts', 'own_e') else 0, seg=1, angle=40))
    if own.get(''): base.append(fin('parts', own['']))
    body = join_objects('body', base)
    glass = split_material(body, ['glass'], 'glass'); ls = c.lights(mats); wh = []; extra = [fin('own_' + k, b) for k, b in sorted(own.items()) if k and b]
    for o in (body, glass, *ls, *extra):
        if lift: o.data.transform(Matrix.Translation((0, 0, lift)))
    for n, x, y in (('wheel_fl', -1, 1), ('wheel_fr', 1, 1), ('wheel_rl', -1, -1), ('wheel_rr', 1, -1)):
        w = wheel(n, mats, x, c.R, c.s['wheel_w'], c.s['wheel'], c.s.get('rim_ratio', .74), c.s.get('whitewall', False)); w.location = (x * (c.track + track), y * c.A, c.R); wh.append(w)
    root = bpy.data.objects.new('car_root', None); bpy.context.scene.collection.objects.link(root)
    obs = [body, glass, *ls, *extra, *wh]
    if corner:
        for o in obs: share_colours(o)
        white_with_corner_colours(mats)
    for o in obs:
        o.parent = root; bpy.context.view_layer.objects.active = o
        for x in bpy.context.view_layer.objects: x.select_set(x == o)
        bpy.ops.object.material_slot_remove_unused()
    return c, obs


def bake_colours(ob):
    """Material colours into the vertices, one material slot less to draw."""
    me = ob.data; col = me.color_attributes.new('Color', 'FLOAT_COLOR', 'CORNER')
    for p in me.polygons:
        n = ORDER[p.material_index]; c = (1, 1, 1) if n in ('paint', 'light_white') else MATS[n][0]
        for li in p.loop_indices: col.data[li].color = (*c, 1)
    me.materials.clear()


def export_lite(cid, obs, wheels, mats):
    """obs: finished objects; splits them by look and names them <id>.<part>."""
    ob = join_objects(cid, obs); parts = []
    for names, p in ((['glass'], 'glass'), (['light_white', 'bluelight'], 'white'), (['light_red'], 'red'), (['paint'], 'paint')):
        g = split_material(ob, names, f'{cid}.{p}')
        if g: parts.append(g)
    if ob not in parts: ob.name = ob.data.name = f'{cid}.rest'; parts.append(ob)
    parts.append(wheels)
    for o in parts: o.data.validate(); bake_colours(o)
    return parts


def build_lite(cid, spec, near=False, over={}, parts=(), lift=0, track=0):
    """Light traffic copy. over, parts, lift, track: as in build_full, for the regional cars (their faces are drawn on by parts)."""
    keep = {k: MATS[k] for k in over}; MATS.update({k: (v, *MATS[k][1:]) for k, v in over.items()})   # these colours go into the vertices
    c = Car(spec, lite=True, near=near); mats = materials(spec['colour'])
    obs = [c.shell(mats), c.cabin(mats), *c.details(mats), *c.lights(mats)]; bms = [b for f in parts for b in f(c)]
    if bms: ob = obj('parts', merge(bms), mats, angle=40); obs.append(finish(ob))
    if lift:
        for o in obs: o.data.transform(Matrix.Translation((0, 0, lift)))
    w = wheel_lite(f'{cid}.wheel', mats, c.R, c.s['wheel_w'], 5 if c.s['wheel'] != 'six' else 6, near=near)
    out = export_lite(cid, obs, w, mats); MATS.update(keep)
    info = dict(L=c.L, W=c.W + 2 * track, H=c.H + lift, r=c.R, wheels=[[x * (c.track + track), y * c.A] for y in (1, -1) for x in (-1, 1)])
    return out, info
