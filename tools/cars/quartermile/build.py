"""
Orvan Quartermile 48V8: parametric low-poly build (Blender 4.2+ / `pip install bpy`).

  python build.py --out quartermile.blend --glb quartermile.raw.glb

Source: car-references/orvan/48v8-quartermile/orvan-quartermile-48v8-turnaround-01.png (Matej's own generated sheet).
Design changes against the sheet (docs/car-pipeline.md stage 2): modern slim light band and big lower intake instead of
the retro grille, no vent behind the door, one offset stripe pair, one-piece side window, stepped tail lights, twin-spoke wheels.

Axes: metres, Z up, nose +Y (glTF -Z), +X = car's right, origin on the ground midway between the axles.
"""
import argparse, math, sys
import bpy, bmesh
from mathutils import Vector, Matrix

# ---- measured / specified (m) ----
NOSE, TAIL = 2.35, -2.45          # 4.80 long
AXLE = 1.45                       # wheelbase 2.90 (sheet 3.04 at this length, spec 2.75)
HALF_W = 0.96
WHEEL_R, WHEEL_W, TRACK = 0.355, 0.26, 0.815
ARCH_R = 0.405

MATS = {  # name: (base colour linear, metallic, roughness, emission strength)
    'paint': ((0.92, 0.17, 0.008), 0.15, 0.34, 0),
    'paint_2': ((0.012, 0.013, 0.016), 0.1, 0.42, 0),
    'trim': ((0.022, 0.024, 0.028), 0.2, 0.6, 0),
    'glass': ((0.022, 0.045, 0.085), 0.25, 0.16, 0),
    'rim': ((0.42, 0.44, 0.47), 0.85, 0.32, 0),
    'tyre': ((0.012, 0.012, 0.013), 0.0, 0.88, 0),
    'light_white': ((1, 1, 1), 0.0, 0.3, 1.6),
    'light_red': ((0.75, 0.012, 0.02), 0.0, 0.35, 1.2),
}
ORDER = list(MATS)
MI = {n: i for i, n in enumerate(ORDER)}


def materials():
    out = []
    for n, (c, met, rough, em) in MATS.items():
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
    """Monotone cubic through (y, value) points: smooth lines without overshoot."""
    pts = sorted(pts)
    xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
    n = len(xs)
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


# ---- mesh helpers ----
def loft(sections, close=True):
    """sections: list of half rings [(x, y, z)...] from the top centre to the bottom centre; mirrored here."""
    bm = bmesh.new()
    rings = []
    for s in sections:
        right = [bm.verts.new(p) for p in s]
        left = [right[0]] + [bm.verts.new((-p[0], p[1], p[2])) for p in s[1:-1]] + [right[-1]]
        rings.append((right, left))
    for (ar, al), (br, bl) in zip(rings, rings[1:]):
        for k in range(len(ar) - 1):
            for q in ((ar[k], ar[k + 1], br[k + 1], br[k]), (al[k + 1], al[k], bl[k], bl[k + 1])):
                if len(set(q)) == 4: bm.faces.new(q)
    if close:
        for r, l in (rings[0], rings[-1]):
            bm.faces.new(r + l[-2:0:-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


AX = {'x': 0, 'y': 1, 'z': 2}


def cut(bm, faces, co, no):
    faces = [f for f in faces if f.is_valid]
    geom = list({e for f in faces for e in f.edges}) + list({v for f in faces for v in f.verts}) + faces
    r = bmesh.ops.bisect_plane(bm, geom=geom, plane_co=co, plane_no=no, dist=1e-5)
    return [g for g in r['geom'] if isinstance(g, bmesh.types.BMFace)]


def region(bm, poly, axis, keep):
    """Cut a convex polygon (2D, projected along `axis`) into the faces `keep` accepts; returns the faces inside."""
    i, j = [k for k in range(3) if k != AX[axis]]
    cx = sum(p[0] for p in poly) / len(poly); cy = sum(p[1] for p in poly) / len(poly)
    faces = [f for f in bm.faces if keep(f)]
    planes = []
    for a, b in zip(poly, poly[1:] + poly[:1]):
        n = Vector((b[1] - a[1], a[0] - b[0])).normalized()
        if n.dot(Vector((cx - a[0], cy - a[1]))) > 0: n = -n
        co = Vector((0, 0, 0)); co[i], co[j] = a
        no = Vector((0, 0, 0)); no[i], no[j] = n
        planes.append((co, no))
    for co, no in planes:
        faces = cut(bm, faces, co, no)
    out = []
    for f in faces:
        c = f.calc_center_median()
        if all((c - co).dot(no) < 1e-5 for co, no in planes): out.append(f)
    return out


def paint(faces, mat):
    for f in faces: f.material_index = MI[mat]


def inset(bm, faces, width, depth, rim_mat=None, in_mat=None):
    r = bmesh.ops.inset_region(bm, faces=faces, thickness=width, depth=depth, use_even_offset=True, use_boundary=True)
    if rim_mat: paint(r['faces'], rim_mat)
    if in_mat: paint([f for f in faces if f.is_valid], in_mat)
    return faces


def box(size, at, mat, rot=None, taper=None):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        if taper and v.co.z > 0: v.co.x *= taper[0]; v.co.y *= taper[1]
        v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
        if rot: v.co = rot @ v.co
        v.co += Vector(at)
    for f in bm.faces: f.material_index = MI[mat]
    return bm


def obj(name, bm, mats, bevel=0, seg=1, angle=30, sharp=38):
    me = bpy.data.meshes.new(name)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()
    for m in mats: me.materials.append(m)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    if bevel:
        b = ob.modifiers.new('Bevel', 'BEVEL')
        b.width = bevel; b.segments = seg; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(angle)
        b.use_clamp_overlap = True; b.material = -1
    ob['sharp'] = sharp
    return ob


def finish(ob):
    """Apply modifiers, smooth shading with sharp edges by angle, triangulate."""
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    ob.modifiers.clear(); old = ob.data; name = old.name; ob.data = me
    bpy.data.meshes.remove(old); me.name = name
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-4)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=2e-4)
    lim = math.radians(ob.get('sharp', 38))
    for f in bm.faces: f.smooth = True
    for e in bm.edges:
        e.smooth = len(e.link_faces) == 2 and e.calc_face_angle(0) < lim and True
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()
    # area-weighted normals keep the big panels flat next to the small bevels
    w = ob.modifiers.new('WN', 'WEIGHTED_NORMAL'); w.keep_sharp = True; w.weight = 80
    dg = bpy.context.evaluated_depsgraph_get()
    me2 = bpy.data.meshes.new_from_object(ob.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    ob.modifiers.clear(); ob.data = me2; bpy.data.meshes.remove(me); me2.name = name
    return ob




# ---- body shape: lines along the car (y, value) ----
Z_CENTRE = curve([(2.35, .735), (2.0, .80), (1.45, .865), (.75, .935), (0, .95), (-1.2, .95), (-1.9, .945), (-2.25, .955), (-2.45, .965)])
Z_CROWN = curve([(2.35, .715), (2.0, .785), (1.45, .855), (.75, .90), (0, .905), (-.6, .915), (-1.35, .955), (-1.9, .94), (-2.45, .93)])   # wing crown
X_CROWN = curve([(2.35, .70), (1.9, .775), (1.45, .80), (.7, .79), (-.2, .79), (-.9, .80), (-1.45, .80), (-2.0, .765), (-2.45, .70)])
Z_SHOUL = curve([(2.35, .655), (2.0, .72), (1.45, .775), (.7, .785), (-.2, .795), (-.8, .815), (-1.4, .865), (-2.0, .855), (-2.45, .83)])
X_SHOUL = curve([(2.35, .82), (1.9, .905), (1.45, .945), (.8, .915), (.0, .90), (-.6, .91), (-1.4, .96), (-2.0, .925), (-2.45, .84)])
X_MID = curve([(2.35, .85), (1.9, .92), (1.45, .945), (.8, .905), (.0, .888), (-.6, .895), (-1.4, .955), (-2.0, .93), (-2.45, .86)])
X_LOW = curve([(2.35, .83), (1.9, .915), (1.45, .94), (.8, .915), (.0, .905), (-.6, .91), (-1.4, .95), (-2.0, .92), (-2.45, .83)])
Z_BOT = curve([(2.35, .235), (1.9, .19), (1.2, .185), (-1.2, .185), (-1.9, .22), (-2.45, .30)])
BULGE = curve([(2.35, 0), (2.15, .004), (1.7, .026), (1.2, .04), (.7, .045), (.5, .04)])
STATIONS = [2.35, 2.2, 2.0, 1.72, 1.45, 1.15, .85, .5, .1, -.3, -.7, -1.05, -1.4, -1.75, -2.05, -2.3, -2.45]


def section(y):
    zc, zr = Z_CENTRE(y), Z_CROWN(y)
    b = BULGE(y) if y > .45 else 0
    bx = .30 + .06 * smooth((2.35 - y) / 1.6)
    zi = zc + (zr - zc) * (bx / X_CROWN(y)) ** 2
    zb = Z_BOT(y)
    return [(0, y, zc + b), (bx, y, zi + b), (bx + .035, y, zi), (X_CROWN(y), y, zr), (X_SHOUL(y), y, Z_SHOUL(y)),
            (X_MID(y), y, zb + (Z_SHOUL(y) - zb) * .52), (X_LOW(y), y, zb + .10), (X_LOW(y) - .05, y, zb), (0, y, zb)]


def nose_tail(v):
    """Plan bow and side rake of the two ends, applied after all the straight cuts."""
    x, y, z = v
    if y > 1.92:
        w = smooth((y - 1.92) / .43)
        y -= w * .25 * (abs(x) / .85) ** 2.4
        y -= w * (.05 * smooth((.52 - z) / .30) + .055 * smooth((z - .60) / .16))   # chin and bonnet lip tucked, bumper bar furthest out
    elif y < -1.95:
        w = smooth((-1.95 - y) / .5)
        y += w * .15 * (abs(x) / .85) ** 2.4
        y += w * (.16 * smooth((.62 - z) / .34) + .05 * smooth((.80 - z) / .2))     # deck lip furthest back, diffuser tucked
    return Vector((x, y, z))


def body_shell(mats):
    bm = loft([section(y) for y in STATIONS])
    for f in bm.faces: f.material_index = MI['paint']
    side = lambda f: abs(f.normal.x) > .55
    front = lambda f: f.normal.y > .8
    rear = lambda f: f.normal.y < -.8
    top = lambda f: f.normal.z > .5
    # grid the two end caps, so the bow and rake have points to work with
    for test in (front, rear):
        for x in (-.7, -.5, -.25, 0, .25, .5, .7): cut(bm, [f for f in bm.faces if test(f)], (x, 0, 0), (1, 0, 0))
        for z in (.36, .46, .60, .70, .80): cut(bm, [f for f in bm.faces if test(f)], (0, 0, z), (0, 0, 1))
    # stripes: one wide, one slim, offset to the driver's side
    for a, b in ((-.42, -.13), (-.085, -.045)):
        paint(region(bm, [(a, 2.6), (b, 2.6), (b, -2.6), (a, -2.6)], 'z', top), 'paint_2')
    # bonnet heat vents beside the bulge
    for s in (-1, 1):
        for y0 in (1.12, 1.0):
            fs = region(bm, sorted_poly([(s * .47, y0 + .03), (s * .66, y0 - .02), (s * .66, y0 - .075), (s * .47, y0 - .035)]), 'z', top)
            inset(bm, fs, .006, -.012, 'trim', 'trim')
    # front: slim band with lamps + mesh, big lower intake
    fs = region(bm, [(-.80, .665), (.80, .665), (.77, .535), (-.77, .535)], 'y', front)
    inset(bm, fs, .012, -.035, 'trim', 'trim')
    fs = region(bm, [(-.56, .435), (.56, .435), (.66, .275), (-.66, .275)], 'y', front)
    inset(bm, fs, .014, -.05, 'trim', 'trim')
    # tail: dark panel across, number plate recess, diffuser
    fs = region(bm, [(-.79, .80), (.79, .80), (.76, .635), (-.76, .635)], 'y', rear)
    inset(bm, fs, .012, -.02, 'trim', 'trim')
    paint(region(bm, [(-.66, .40), (.66, .40), (.80, .28), (-.80, .28)], 'y', rear), 'trim')
    # sill in black
    paint(region(bm, [(.985, .27), (-.985, .27), (-.985, 0), (.985, 0)], 'x', side), 'trim')
    paint([f for f in bm.faces if f.normal.z < -.7], 'trim')
    # shut lines: door, bonnet, boot
    for a, b in ((.66, .667), (-.695, -.702)):
        paint(region(bm, [(a, .27), (b, .27), (b - .02, .90), (a - .02, .90)], 'x', side), 'trim')
    paint(region(bm, [(.667, .27), (-.70, .27), (-.70, .277), (.667, .277)], 'x', side), 'trim')
    for s in (-1, 1):
        paint(region(bm, sorted_poly([(s * .722, 2.2), (s * .728, 2.2), (s * .748, .74), (s * .742, .74)]), 'z', top), 'trim')
    # arch lips: slightly raised ring
    for ya in (AXLE, -AXLE):
        n = 24
        ring = [(ya + (ARCH_R + .045) * math.cos(2 * math.pi * k / n), WHEEL_R + .01 + (ARCH_R + .045) * math.sin(2 * math.pi * k / n)) for k in range(n)]
        for s in (-1, 1):
            fs = region(bm, ring, 'x', lambda f, s=s: f.normal.x * s > .55)
            inset(bm, fs, .012, .012)
            paint([f for f in fs if f.is_valid], 'paint')
    for v in bm.verts: v.co = nose_tail(v.co)
    ob = obj('shell', bm, mats)
    # wheel wells
    cb = bmesh.new()
    for ya in (AXLE, -AXLE):
        for s in (-1, 1):
            t = bmesh.new()
            bmesh.ops.create_cone(t, cap_ends=True, segments=24, radius1=ARCH_R, radius2=ARCH_R, depth=.62)
            bmesh.ops.transform(t, matrix=Matrix.Translation((s * .90, ya, WHEEL_R + .01)) @ Matrix.Rotation(math.pi / 2, 4, 'Y'), verts=t.verts)
            tm = bpy.data.meshes.new('t'); t.to_mesh(tm); t.free(); cb.from_mesh(tm)
    for f in cb.faces: f.material_index = MI['trim']
    cu = obj('CUT_wells', cb, mats)
    m = ob.modifiers.new('Wells', 'BOOLEAN'); m.object = cu; m.solver = 'EXACT'; m.operation = 'DIFFERENCE'
    b = ob.modifiers.new('Bevel', 'BEVEL'); b.width = .011; b.segments = 2; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(24)
    finish(ob)
    bpy.data.objects.remove(cu, do_unlink=True)
    return ob


def sorted_poly(p):
    cx = sum(q[0] for q in p) / len(p); cy = sum(q[1] for q in p) / len(p)
    return sorted(p, key=lambda q: math.atan2(q[1] - cy, q[0] - cx))


# ---- glasshouse ----
Z_ROOF = curve([(.72, .925), (.40, 1.155), (.06, 1.365), (-.25, 1.392), (-.65, 1.375), (-1.15, 1.262), (-1.75, 1.06), (-2.12, .945)])
X_RAIL = curve([(.72, .69), (.06, .565), (-.4, .565), (-.9, .55), (-1.5, .53), (-2.12, .53)])
X_BELT = curve([(.72, .80), (0, .80), (-.7, .79), (-1.3, .73), (-1.8, .64), (-2.12, .56)])
Z_BELT = curve([(.72, .88), (0, .89), (-.7, .90), (-1.3, .93), (-2.12, .925)])
GH = [.72, .56, .40, .23, .06, -.1, -.4, -.7, -.95, -1.2, -1.5, -1.8, -2.12]


def glasshouse(mats):
    secs = []
    for y in GH:
        zr, xr, xb = Z_ROOF(y), X_RAIL(y), X_BELT(y)
        zb = min(Z_BELT(y), zr - .02)
        h = zr - zb
        crown = min(.022, h * .3)
        secs.append([(0, y, zr), (xr * .55, y, zr - crown * .3), (xr, y, zr - crown), (xr + min(.045, (xb - xr) * .4), y, zr - crown - min(.05, h * .25)),
                     (xb, y, zb), (xb, y, zb - .12), (0, y, zb - .12)])
    bm = loft(secs)
    for f in bm.faces: f.material_index = MI['paint']
    up = lambda f: f.normal.z > .25 and abs(f.normal.x) < .45
    for a, b in ((-.42, -.13), (-.085, -.045)):
        paint(region(bm, [(a, 2.6), (b, 2.6), (b, -2.6), (a, -2.6)], 'z', up), 'paint_2')
    # windscreen and rear window (seen from above)
    fs = region(bm, [(-.665, .70), (.665, .70), (.545, .095), (-.545, .095)], 'z', up)
    inset(bm, fs, .018, -.006, 'trim', 'glass')
    fs = region(bm, [(-.50, -.80), (.50, -.80), (.455, -1.72), (-.455, -1.72)], 'z', up)
    inset(bm, fs, .020, -.006, 'trim', 'glass')
    # one-piece side window: rises to the rear and ends in a cut-off point
    for s in (-1, 1):
        fs = region(bm, [(.50, .935), (.02, 1.29), (-.30, 1.315), (-.70, 1.29), (-1.12, 1.10), (-1.02, 1.03), (-.60, .955)], 'x', lambda f, s=s: f.normal.x * s > .45)
        inset(bm, fs, .014, -.006, 'trim', 'glass')
        fs = region(bm, [(-.575, .9), (-.60, .9), (-.66, 1.4), (-.635, 1.4)], 'x', lambda f, s=s: f.normal.x * s > .45 and f.material_index == MI['glass'])
        paint(fs, 'trim')
    # curved screens
    for v in bm.verts:
        y = v.co.y
        w = smooth((y + .1) / .3)
        v.co.y -= w * .15 * (abs(v.co.x) / .7) ** 2
        w = smooth((-1.2 - y) / .6)
        v.co.y += w * .10 * (abs(v.co.x) / .55) ** 2
    return finish(obj('glasshouse', bm, mats, bevel=.009, seg=2, angle=26))


# ---- details ----
def lerp_front(x, z, back):
    return nose_tail(Vector((x, NOSE, z))).y - back


def strip(x0, x1, z0, z1, y_fn, depth, mat, n=5):
    """Box strip that follows the bow of the nose / tail."""
    bm = bmesh.new()
    rows = []
    for k in range(n + 1):
        x = x0 + (x1 - x0) * k / n
        y = y_fn(x)
        rows.append([bm.verts.new(p) for p in ((x, y, z0), (x, y, z1), (x, y + depth, z1), (x, y + depth, z0))])
    for a, b in zip(rows, rows[1:]):
        for i in range(4): bm.faces.new((a[i], a[(i + 1) % 4], b[(i + 1) % 4], b[i]))
    bm.faces.new(rows[0]); bm.faces.new(rows[-1][::-1])
    for f in bm.faces: f.material_index = MI[mat]
    return bm


def merge(bms):
    out = bmesh.new()
    for b in bms:
        bmesh.ops.recalc_face_normals(b, faces=b.faces)
        t = bpy.data.meshes.new('t'); b.to_mesh(t); b.free(); out.from_mesh(t); bpy.data.meshes.remove(t)
    return out


def details(mats):
    fy = lambda z, back: (lambda x: nose_tail(Vector((x, NOSE, z))).y - back)
    ry = lambda z, back: (lambda x: nose_tail(Vector((x, TAIL, z))).y + back)
    parts = []
    # splitter, sills, diffuser fins, spoiler lip
    parts.append(strip(-.80, .80, .180, .222, fy(.2, .30), .325, 'trim', 10))
    for s in (-1, 1):
        parts.append(box((.05, 2.02, .055), (s * .895, 0, .205), 'trim'))
    for x in (-.36, -.18, 0, .18, .36): parts.append(box((.018, .16, .10), (x, -2.15, .30), 'trim'))
    parts.append(strip(-.64, .64, .925, .985, ry(.95, .012), .10, 'trim', 8))
    # mesh bars in band and intake
    for k in range(3): parts.append(strip(-.38, .38, .565 + k * .03, .573 + k * .03, fy(.6, .034), .012, 'paint_2', 6))
    for k in range(4): parts.append(strip(-.60 + k * .012, .60 - k * .012, .300 + k * .032, .309 + k * .032, fy(.36, .048), .014, 'paint_2', 6))
    # exhausts: one wide rectangular tip per side
    for s in (-1, 1):
        e = box((.20, .16, .085), (s * .50, -2.175, .325), 'rim')
        back = [f for f in e.faces if f.normal.y < -.9]
        e.normal_update(); back = [f for f in e.faces if f.normal.y < -.9]
        inset(e, back, .012, 0); inset(e, back, .001, -.06, 'trim', 'trim')
        parts.append(e)
        # door mirror, handle
        parts.append(box((.05, .05, .07), (s * .835, .43, .935), 'trim', Matrix.Rotation(s * .6, 3, 'Y')))
        parts.append(box((.165, .10, .10), (s * .925, .41, .985), 'paint_2', Matrix.Rotation(-s * .18, 3, 'Z'), (.86, .8)))
        parts.append(box((.012, .17, .024), (s * .908, -.50, .775), 'trim'))
    ob = finish(obj('details', merge(parts), mats, bevel=.006, seg=1, angle=40))
    # mirror glass faces back
    g = []
    for s in (-1, 1): g.append(box((.13, .006, .072), (s * .923, .357, .983), 'glass', Matrix.Rotation(-s * .18, 3, 'Z')))
    return [ob, finish(obj('mirror_glass', merge(g), mats))]


def lights(mats):
    out = []
    fy = lambda z, back: (lambda x: nose_tail(Vector((x, NOSE, z))).y - back)
    ry = lambda z, back: (lambda x: nose_tail(Vector((x, TAIL, z))).y + back)
    for s, n in ((-1, 'l'), (1, 'r')):
        a, b = sorted((s * .43, s * .755))
        out.append(('light_head_' + n, [strip(a, b, .588, .614, fy(.6, .036), .02, 'light_white', 5)]))
        a, b = sorted((s * .30, s * .762)); c, d = sorted((s * .54, s * .752))
        out.append(('light_tail_' + n, [strip(a, b, .742, .772, ry(.75, .021), -.02, 'light_red', 6)]))
        out.append(('light_brake_' + n, [strip(c, d, .672, .714, ry(.69, .021), -.02, 'light_red', 4)]))
    return [finish(obj(n, merge(b), mats, bevel=.003, seg=1, angle=50)) for n, b in out]


def wheel(name, mats, side):
    """Tyre, barrel, 5 twin spokes; hub centre at the object origin, spins around local X."""
    R, W = WHEEL_R, WHEEL_W
    parts = []

    def spin(prof, mat, n):
        bm = bmesh.new(); rows = []
        for k in range(n):
            a = 2 * math.pi * k / n
            rows.append([bm.verts.new((x, r * math.cos(a), r * math.sin(a))) for x, r in prof])
        for k in range(n):
            A, B = rows[k], rows[(k + 1) % n]
            for i in range(len(prof) - 1): bm.faces.new((A[i], B[i], B[i + 1], A[i + 1]))
        for f in bm.faces: f.material_index = MI[mat]
        return bm
    h = W / 2
    o = side
    tyre = spin([(o * h * .80, .262), (o * h, .285), (o * h, .325), (o * h * .82, R), (-o * h * .82, R), (-o * h, .325), (-o * h, .262)], 'tyre', 28)
    rim = spin([(o * h * .80, .264), (o * (h * .86), .256), (o * h * .70, .238), (-o * h * .6, .225), (-o * h * .9, .262)], 'rim', 28)
    disc = spin([(o * .03, .19), (o * .03, .02)], 'trim', 20)
    parts += [tyre, rim, disc]
    face = o * h * .62
    for k in range(5):
        for off in (-.15, .15):
            a = 2 * math.pi * k / 5
            p0 = Vector((face + o * .012, 0, 0)); bm = bmesh.new()
            a0, a1 = a + off * 1.9, a + off
            c0 = Vector((0, math.cos(a0) * .052, math.sin(a0) * .052)); c1 = Vector((0, math.cos(a1) * .246, math.sin(a1) * .246))
            d = (c1 - c0).normalized(); t = Vector((1, 0, 0)).cross(d) * 1.0
            vs = []
            for c, wd, xo in ((c0, .017, 0), (c1, .014, o * .012)):
                for sx, sw in ((0, 1), (0, -1), (-o * .034, -1.25), (-o * .034, 1.25)):
                    vs.append(bm.verts.new(c + t * wd * sw + Vector((face + sx + xo, 0, 0))))
            for i in range(4): bm.faces.new((vs[i], vs[(i + 1) % 4], vs[4 + (i + 1) % 4], vs[4 + i]))
            bm.faces.new(vs[:4]); bm.faces.new(vs[4:][::-1])
            for f in bm.faces: f.material_index = MI['rim']
            parts.append(bm)
    parts.append(spin([(face + o * .018, .0001), (face + o * .018, .040), (face + o * .006, .062), (face - o * .034, .066)], 'rim', 15))
    ob = obj(name, merge(parts), mats, sharp=34)
    return finish(ob)


def join_objects(name, obs):
    for o in bpy.context.view_layer.objects: o.select_set(False)
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    bpy.ops.object.join()
    obs[0].name = name; obs[0].data.name = name
    return obs[0]


def split_glass(ob):
    """Glass becomes its own node (rig spec)."""
    for o in bpy.context.view_layer.objects: o.select_set(False)
    ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='DESELECT'); bpy.ops.object.mode_set(mode='OBJECT')
    for p in ob.data.polygons: p.select = p.material_index == MI['glass']
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.separate(type='SELECTED'); bpy.ops.object.mode_set(mode='OBJECT')
    g = next(o for o in bpy.context.selected_objects if o != ob)
    g.name = g.data.name = 'glass'
    return g


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', required=True); ap.add_argument('--glb')
    a = ap.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:])
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mats = materials()
    body = join_objects('body', [body_shell(mats), glasshouse(mats), *details(mats)])
    glass = split_glass(body)
    ls = lights(mats)
    wh = []
    for n, x, y in (('wheel_fl', -1, 1), ('wheel_fr', 1, 1), ('wheel_rl', -1, -1), ('wheel_rr', 1, -1)):
        w = wheel(n, mats, x); w.location = (x * TRACK, y * AXLE, WHEEL_R); wh.append(w)
    root = bpy.data.objects.new('car_root', None); bpy.context.scene.collection.objects.link(root)
    sockets = []
    for n, p in (('socket_exhaust_l', (-.5, -2.27, .325)), ('socket_exhaust_r', (.5, -2.27, .325)), ('socket_headlight_l', (-.6, 2.24, .6)), ('socket_headlight_r', (.6, 2.24, .6)), ('socket_driver', (-.36, -.2, 1.12))):
        e = bpy.data.objects.new(n, None); e.location = p; bpy.context.scene.collection.objects.link(e); sockets.append(e)
    for o in [body, glass, *ls, *wh, *sockets]: o.parent = root
    # drop unused material slots so the file carries only what each mesh uses
    for o in [body, glass, *ls, *wh]:
        bpy.context.view_layer.objects.active = o
        for x in bpy.context.view_layer.objects: x.select_set(x == o)
        bpy.ops.object.material_slot_remove_unused()
    tris = {o.name: len(o.data.polygons) for o in [body, glass, *ls, *wh]}
    print('TRIS', sum(tris.values()), tris)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=a.out)
    if a.glb: bpy.ops.export_scene.gltf(filepath=a.glb, export_format='GLB', export_yup=True, export_apply=False, export_texcoords=False)


main()
