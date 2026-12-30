"""Body parts that bolt onto any car of the kit: each returns a function(car) -> [bmesh]. Sizes follow the car's own length, width and height."""
import math
import bmesh
from mathutils import Vector, Matrix
from orvan_kit import box, prism, paint, spin, pod, smooth


def tube(pts, r, mat, n=8):
    pts = [Vector(p) for p in pts]; bm = bmesh.new(); rows = []
    for i, p in enumerate(pts):
        a = pts[max(0, i - 1)]; b = pts[min(len(pts) - 1, i + 1)]; d = (b - a).normalized()
        up = Vector((0, 0, 1)) if abs(d.z) < .9 else Vector((0, 1, 0)); s = d.cross(up).normalized(); t = s.cross(d)
        rows.append([bm.verts.new(p + (s * math.cos(2 * math.pi * k / n) + t * math.sin(2 * math.pi * k / n)) * r) for k in range(n)])
    for A, B in zip(rows, rows[1:]):
        for k in range(n): bm.faces.new((A[k], A[(k + 1) % n], B[(k + 1) % n], B[k]))
    bm.faces.new(rows[0][::-1]); bm.faces.new(rows[-1]); paint(bm.faces, mat)
    return bm


def deck(c, x, u):   # height of bonnet or boot at half width x
    return c.zc(u) - c.cdrop(u) * (x / (c.plan(u) * c.s['crown'])) ** 2


# ---- 1 rear spoilers ----
def ducktail(half=.72, h=.05, mat='paint'): return lambda c: [c.ducktail(half, h, mat)]


def wing(u=.95, half=.88, up=.22, chord=.26, mat='paint_2', ends='paint', post=.45, plates=.13, roof=False):
    """Low wing (up ~ .12) or tall wing (up ~ .28): height above the boot."""
    def f(c):
        hw = c.hw; y = c.y(u); z0 = c.roof(u) if roof else c.zc(min(u, .97)); z = z0 + up; h = half * hw; out = []
        prof = [(y + chord * .5, z - .010), (y + chord * .25, z + .016), (y - chord * .5, z + .040), (y - chord * .5, z + .024), (y, z - .012)]
        out.append(prism(prof, -h, h, mat))
        for s in (-1, 1):
            if plates: out.append(prism([(y + chord * .55, z - plates * .55), (y + chord * .5, z + plates * .3), (y - chord * .6, z + plates * .5), (y - chord * .55, z - plates * .5)], s * h - .010, s * h + .010, ends))
            out.append(prism([(y + .13, z0 - .05), (y + .06, z), (y - .05, z), (y + .0, z0 - .05)], s * post * hw - .013, s * post * hw + .013, 'trim'))
        return out
    return f


def roof_spoiler(u, back=.16, mat='paint', k=.97):
    def f(c):
        z = c.roof(u); x = c.xr(u) * c.hw * k; y = c.y(u)
        return [prism([(y + .14, z - .004), (y - back, z - .012), (y - back + .012, z - .042), (y + .05, z - .06)], -x, x, mat)] + \
            [prism([(y + .02, z - .02), (y - back, z - .008), (y - back + .02, z - .12), (y + .02, z - .16)], s * x - .014, s * x + .014, mat) for s in (-1, 1)]
    return f


# ---- 2 front bumpers ----
def front_lip(out=.05, mat='trim', half=.88):
    def f(c):
        z = c.zb(0) / c.H + .004
        return [c.strip('f', -half, half, z - .014, z + .010, mat, out=out, depth=.25)]
    return f


def splitter(out=.10, mat='trim', canards=True, half=.90):
    def f(c):
        z = c.zb(0) / c.H; P = [c.strip('f', -half, half, z - .016, z + .004, mat, out=out, depth=.30)]
        for s in (-1, 1):
            x = s * .30 * c.hw; zz = c.zb(0); P.append(tube([(x, c.fy(x, zz + .16) - .01, zz + .17), (x, c.fy(x, zz) + out * .8, zz)], .007, 'metal', 6))
            P.append(c.strip('f', s * (half - .035), s * half, z, z + .085, mat, out=out * .75, depth=.12))
            if canards:
                for k, dz in enumerate((.13, .20)): P.append(c.strip('f', s * (.80 - k * .0), s * .915, z + dz, z + dz + .008, mat, out=.055, depth=.10, slant=.025))
        return P
    return f


def offroad_front(bar=True, z0=.20, z1=.30, lamps=True, mat='trim', half=.90):
    def f(c):
        H, hw = c.H, c.hw; P = [c.strip('f', -half, half, z0, z1, mat, out=.075, depth=.16), c.strip('f', -.42, .42, z0 - .055, z0 + .005, 'metal', out=.05, depth=.10)]
        for s in (-1, 1):
            P.append(c.strip('f', s * .50, s * .56, z0 + .012, z0 + .045, 'red', out=.115, depth=.06))   # tow hooks
            if lamps: P.append(c.disc('f', s * .68, (z0 + z1) / 2, .045, 'light_white', out=.12, depth=.06))
        if bar:
            g = lambda x, z, o: (x * hw, c.fy(x * hw, z * H) + o, z * H)
            t = z1 + .17
            P.append(tube([g(-.50, z1 - .02, .10), g(-.50, z1 + .07, .13), g(-.44, t, .10), g(0, t + .005, .10), g(.44, t, .10), g(.50, z1 + .07, .13), g(.50, z1 - .02, .10)], .024, 'trim'))
            for x in (-.2, .2): P.append(tube([g(x, z1 - .02, .10), g(x, t, .10)], .018, 'trim'))
        return P
    return f


# ---- 3 rear bumpers ----
def diffuser(half=.60, h=.10, fins=5, mat='trim'):
    def f(c):
        z = c.zb(1) / c.H; P = [c.strip('r', -half, half, z - .01, z + h, mat, out=.012, depth=.10)]; zz = c.zb(1)
        for k in range(fins):
            x = (-1 + 2 * k / (fins - 1)) * half * .82 * c.hw; y = c.ry(x, zz + .05)
            P.append(prism([(y + .22, zz - .04), (y - .075, zz - .015), (y - .075, zz + h * c.H * .8), (y + .05, zz + h * c.H)], x - .009, x + .009, mat))
        return P
    return f


def offroad_rear(z0=.22, z1=.32, mat='trim', half=.90):
    return lambda c: [c.strip('r', -half, half, z0, z1, mat, out=.075, depth=.16), c.strip('r', -.14, .14, z0 - .03, z0 + .02, 'metal', out=.10, depth=.08)] + \
        [c.strip('r', s * .50, s * .56, z0 + .012, z0 + .045, 'red', out=.115, depth=.06) for s in (-1, 1)]


# ---- 4 sills ----
def skirts(mat='trim', out=.03, h=.075, kick=True):
    def f(c):
        a = c.A - c.arch_r - .02; P = []; z = c.s['clear'] - .025
        for s in (-1, 1):
            x = s * c.hw * .97
            P.append(box((.09 + out, 2 * a, .028), (x + s * out * .5, 0, z), mat)); P.append(box((.04, 2 * a, h), (x + s * .004, 0, z + h * .5), mat))
            if kick: P.append(prism([(-a + .30, z), (-a + .02, z), (-a + .02, z + h + .10), (-a + .07, z + h + .09)], x + s * .0, x + s * (out + .035), mat))
        return P
    return f


def side_steps(mat='trim', r=.038):
    def f(c):
        a = c.A - c.arch_r - .02; P = []; z = c.s['clear'] + .02
        for s in (-1, 1):
            x = s * (c.hw + .045); P.append(tube([(x - s * .14, a, z + .05), (x, a - .10, z), (x, -a + .10, z), (x - s * .14, -a, z + .05)], r, mat))
            for t in (-.45, .45): P.append(box((.16, .34, .02), (x - s * .02, t * a, z + .035), 'metal'))
        return P
    return f


# ---- 5 bonnet ----
def vents(u=.17, x=.34, w=.16, n=3, mat='trim', gap=.022):
    def f(c):
        P = []
        for s in (-1, 1):
            for k in range(n):
                uu = u + k * gap; X = s * x; z = deck(c, x, uu); sl = math.atan2(deck(c, x, uu + .02) - deck(c, x, uu - .02), -.04 * c.L)
                P.append(box((w * c.hw, .045, .012), (X * c.hw, c.y(uu), z + .004), mat, Matrix.Rotation(math.pi + sl + .12, 3, 'X')))
        return P
    return f


# ---- 6 wide arches ----
def wide_arches(out=.055, w=.085, mat='trim', bolts=True):
    def f(c):
        P = []; n = 16
        for ya in (c.A, -c.A):
            for s in (-1, 1):
                bm = bmesh.new(); rows = []; r0 = c.arch_r - .012; hx = c.hw * c.plan((c.N - ya) / c.L)
                for k in range(n + 1):
                    a = math.radians(-14 + 208 * k / n); q = lambda r, x: bm.verts.new((s * x, ya + r * math.cos(a), c.R + .01 + r * math.sin(a)))
                    rows.append([q(r0, hx - .10), q(r0, hx + out), q(r0 + .025, hx + out + .004), q(r0 + w, hx - .004), q(r0 + w, hx - .07)])
                for A, B in zip(rows, rows[1:]):
                    for i in range(5): bm.faces.new((A[i], A[(i + 1) % 5], B[(i + 1) % 5], B[i]))
                bm.faces.new(rows[0]); bm.faces.new(rows[-1][::-1]); paint(bm.faces, mat); P.append(bm)
                if bolts:
                    for k in range(5):
                        a = math.radians(18 + 36 * k); r = r0 + w * .62
                        P.append(box((.02, .022, .022), (s * (hx + out * .42), ya + r * math.cos(a), c.R + .01 + r * math.sin(a)), 'metal'))
        return P
    return f


# ---- 7 roof ----
def rack(a, b, x=.60, load=False, h=.07):
    def f(c):
        hw = c.hw; z = max(c.roof(a), c.roof(b), c.roof((a + b) / 2)) + h; P = []; ya, yb = c.y(a), c.y(b)
        for s in (-1, 1): P.append(tube([(s * x * hw, ya, z), (s * x * hw, yb, z)], .016, 'trim'))
        n = max(3, int((ya - yb) / .28))
        for k in range(n + 1):
            y = ya + (yb - ya) * k / n; P.append(box((2 * x * hw, .035, .02), (0, y, z), 'trim'))
        for y, u in ((ya - .08, a + .03), (yb + .08, b - .03)):
            for s in (-1, 1): P.append(box((.035, .05, h + .06), (s * x * hw, y, z - h * .5), 'trim'))
        if load:
            m = (ya + yb) / 2; P += [box((.62, .42, .20), (-.16, m + .20, z + .11), 'accent'), box((.50, .34, .17), (.12, m - .24, z + .095), 'warmbox' if 0 else 'yellow'), box((.05, .44, .21), (-.16, m + .20, z + .11), 'trim')]
        return P
    return f


def light_bar(u, x=.55, n=5, up=.05, mat='light_white', z=None):
    def f(c):
        zz = z * c.H if z else c.roof(u) + up; y = c.y(u); w = 2 * x * c.hw; P = [box((w, .07, .075), (0, y, zz), 'trim')]
        for k in range(n): P.append(box((w / n * .80, .02, .05), ((-.5 + (k + .5) / n) * w, y + .035, zz), mat))
        for s in (-1, 1): P.append(box((.03, .05, .10), (s * w * .42, y, zz - .06), 'trim'))
        return P
    return f


def roof_scoop(u, x=.20, h=.09, L=.45, mat='paint'):
    def f(c):
        y = c.y(u); z = c.roof(u); z2 = c.roof(u + L / c.L)
        return [prism([(y, z - .03), (y, z + h), (y - L * .45, z + h * .8), (y - L, z2 - .01)], -x * c.hw, x * c.hw, mat), box((x * c.hw * 1.8, .02, h * .7), (0, y + .006, z + h * .52), 'trim')]
    return f


# ---- extras for the custom cars ----
def snorkel(u=.30):
    def f(c):
        x = c.hw * .93; z = c.zc(u) - .10; ux = c.s['ws'][0]; ut = c.s['ws'][1]; xr = c.xr(ut) * c.hw + .055
        return [tube([(x, c.y(u - .03), z), (x + .02, c.y(ux), z + .12), (xr, c.y(ut), c.roof(ut) - .01), (xr, c.y(ut), c.roof(ut) + .10)], .034, 'trim'), box((.10, .13, .10), (xr, c.y(ut) + .01, c.roof(ut) + .13), 'trim')]
    return f


def vbars(end, x0, x1, z0, z1, n, mat='chrome', out=.0, w=.010):
    return lambda c: [c.strip(end, x - w, x + w, z0, z1, mat, out=out, depth=.02, n=1) for x in (x0 + (x1 - x0) * k / (n - 1) for k in range(n))]


def tail_fins(a=.60, h=.17, x=.80, w=.055, mat='paint', lamp=True):
    def f(c):
        P = []; z0 = c.zc(a) - c.cdrop(a) * .9; zt = c.zc(.97); yt = c.T + .035
        for s in (-1, 1):
            X = s * x * c.hw; k = s * w
            bm = bmesh.new(); rows = []
            for t in (0, .25, .5, .72, .9, 1):
                y = c.y(a) + (yt - c.y(a)) * t; zb = min(c.zc(a + (1 - a) * t), zt + .2) - .09; z = zb + .06 + (h + .03) * t ** 1.3 - .05 * (1 - t) ** 2; q = w * (.35 + .65 * t)
                rows.append([bm.verts.new((X + s * d, y - (0.05 * t if top else 0), zz)) for d, zz, top in ((-q, zb, 0), (-q * .35, z, 1), (q * .35, z, 1), (q, zb, 0))])
            for A, B in zip(rows, rows[1:]):
                for i in range(4): bm.faces.new((A[i], A[(i + 1) % 4], B[(i + 1) % 4], B[i]))
            bm.faces.new(rows[0]); bm.faces.new(rows[-1][::-1]); paint(bm.faces, mat); P.append(bm)
            if lamp:
                zb = c.zc(1) - .03
                for i in range(2): P.append(box((w * .9, .05, .055), (X, yt - .035, zb + .02 + i * .075), 'light_red'))
        return P
    return f


def spare_in_bed(u, z, tilt=.9):
    def f(c):
        t = []
        for prof, mat in (([(.10, .20), (.12, .30), (.10, c.R - .02), (.06, c.R), (-.06, c.R), (-.10, c.R - .02), (-.12, .30), (-.10, .20)], 'tyre'), ([(.06, .20), (.05, .10), (.04, .001)], 'rim'), ([(-.06, .20), (-.05, .10), (-.04, .001)], 'rim')):
            b = spin(prof, mat, 28); bmesh.ops.transform(b, matrix=Matrix.Translation((0, c.y(u), z * c.H)) @ Matrix.Rotation(-tilt, 4, 'X') @ Matrix.Rotation(math.pi / 2, 4, 'Z'), verts=b.verts); t.append(b)
        return t
    return f


def side_band(z0, z1, u0, u1, mat='accent', slant=0, taper=False):
    """Coloured flash laid on both flanks, follows the plan of the body."""
    def f(c):
        P = []; n = 24
        for s in (-1, 1):
            bm = bmesh.new(); rows = []
            for k in range(n + 1):
                u = u0 + (u1 - u0) * k / n; d = min(abs(c.y(u) - c.A), abs(c.y(u) + c.A)); dz = slant * k / n
                X = lambda z: s * (_side(c, u, z * c.H) + .004)
                zz0 = z1 - (z1 - z0) * min(1, .05 + k / 4) if taper else z0
                rows.append([bm.verts.new((X(z), c.y(u), z * c.H)) for z in (zz0 + dz, (zz0 + z1) / 2 + dz, z1 + dz)])
            for A, B in zip(rows, rows[1:]):
                for i in range(2): bm.faces.new((A[i], A[i + 1], B[i + 1], B[i]))
            paint(bm.faces, mat); P.append(bm)
        return P
    return f


def _side(c, u, z):
    if c.tree:
        hit = c.tree.ray_cast(Vector((c.hw + 1, c.y(u), z)), Vector((-1, 0, 0)))[0]
        if hit: return hit.x
    return c.hw * c.plan(u)


# ---- what cars of a region have in common: function, law and climate, never the badge of a maker ----
def flank(c, u, z):
    """Half width of the finished car at (u, z in metres), body or cabin."""
    x = 0
    for t in (c.tree, c.ctree):
        hit = t.ray_cast(Vector((c.hw + 1, c.y(u), z)), Vector((-1, 0, 0)))[0] if t else None
        if hit: x = max(x, hit.x)
    return x or c.hw * c.plan(u)


def flank_line(pts, h, out, mat, n=18, keep=.02):
    """Thin raised strip on both sides through (u, z) points (z as a fraction of the height); h = its height in metres."""
    def f(c):
        P = []; us = [p[0] for p in pts]
        zz = lambda u: next((a[1] + (b[1] - a[1]) * (u - a[0]) / max(1e-6, b[0] - a[0]) for a, b in zip(pts, pts[1:]) if u <= b[0]), pts[-1][1]) * c.H
        for s in (-1, 1):
            bm = bmesh.new(); rows = []; X = [max(flank(c, us[0] + (us[-1] - us[0]) * k / n, zz(us[0] + (us[-1] - us[0]) * k / n) + d) for d in (-h / 2, h / 2)) for k in range(n + 1)]
            for _ in range(2): X = [(X[max(0, k - 1)] + 2 * X[k] + X[min(n, k + 1)]) / 4 for k in range(n + 1)]
            for k in range(n + 1):
                u = us[0] + (us[-1] - us[0]) * k / n; z = zz(u); x = X[k]
                rows.append([bm.verts.new((s * q, c.y(u), z + d)) for q, d in ((x - keep, -h / 2), (x + out, -h / 2), (x + out, h / 2), (x - keep, h / 2))])
            for A, B in zip(rows, rows[1:]):
                for i in range(4): bm.faces.new((A[i], A[(i + 1) % 4], B[(i + 1) % 4], B[i]))
            bm.faces.new(rows[0]); bm.faces.new(rows[-1][::-1]); paint(bm.faces, mat); P.append(bm)
        return P
    return f


def rub_strip(z=.33, h=.05, mat='trim', out=.014):   # moulding between the wheels
    def f(c):
        e = c.arch_r / c.L + .015; a = c.s['axle_u']
        return flank_line([(a + e, z), (a + c.wb / c.L - e, z)], h, out, mat)(c)
    return f


def marker(uf=.055, ur=.945, z=.42, h=.028, w=.13):   # America: amber lamp on the front wing, red one at the rear
    return lambda c: [b for u, m in ((uf, 'amber'), (ur, 'red')) for b in flank_line([(u - w / 2 / c.L, z), (u + w / 2 / c.L, z)], h, .008, m, 3)(c)]


def visors(c):   # Asia: smoked rain visors along the upper edge of the side windows
    g = c.s['glass']; top = max(z for u, z in g); lo = min(z for u, z in g); q = [(u, z) for u, z in g if z > lo + (top - lo) * .45]; q.sort()
    pts = [(u, z - .012) for u, z in q]
    if len(pts) < 2: return []
    return flank_line(pts, .034, .020, 'smoke', 14)(c)


def belt(mat='chrome', h=.014):   # bright strip under the side windows
    def f(c):
        g = c.s['glass']; lo = min(z for u, z in g); q = sorted((u, z) for u, z in g if z < lo + .09)
        return flank_line([(q[0][0], q[0][1] - .012), (q[-1][0], q[-1][1] - .012)], h, .006, mat, 16)(c)
    return f


def holder(end, z, wide, out=.004):   # place for the number plate: long and low in Europe, short and tall elsewhere
    def f(c):
        w, h = (.56, .135) if wide else (.35, .185); x = w / 2 / c.hw; k = h / 2 / c.H
        return [c.strip(end, -x, x, z - k, z + k, 'trim', out=out, depth=.03, n=2)]
    return f


def fog_reverse(z, x=.42, w=.07):   # Europe: one red fog lamp on the driver's side, one white reversing lamp on the other
    return lambda c: [c.strip('r', -x - w, -x + w, z - .014, z + .014, 'red', out=.006, n=2), c.strip('r', x - w, x + w, z - .014, z + .014, 'white', out=.006, n=2)]


def mirror_lamps(c):   # indicator in the mirror housing
    s = c.s; um = s['mirror_u'] or s['ws'][0] + .09; xm = c.xb(um) * c.hw; k = 1.18 if s['clad'] else 1
    return [box((.075, .012, .016), (g * (xm + .135), c.y(um) + .058, c.zc(um) + .085), 'amber', Matrix.Rotation(-g * .30, 3, 'Z')) for g in (-1, 1)]


def shark_fin(u, mat='trim'):
    return lambda c: [prism([(c.y(u) + .09, c.roof(u) - .02), (c.y(u) - .03, c.roof(u) + .055), (c.y(u) - .06, c.roof(u) + .05), (c.y(u) - .07, c.roof(u) - .02)], -.014, .014, mat)]


def whip(u=.26, x=.80, h=.62):   # America: long aerial on the front wing
    return lambda c: [tube([(x * c.hw, c.y(u), deck(c, x, u) - .03), (x * c.hw, c.y(u) - .10, deck(c, x, u) + h)], .0045, 'metal', 5), box((.03, .03, .02), (x * c.hw, c.y(u), deck(c, x, u) + .004), 'trim')]


def hitch(c):   # towing receiver under the rear bumper
    z = c.zb(1) + .02; y = c.ry(0, z + .05)
    return [box((.09, .22, .08), (0, y - .02, z), 'metal'), box((.055, .01, .045), (0, y - .132, z), 'trim'), box((.62, .06, .05), (0, y + .10, z), 'trim')]


def kei_mirror(c):   # small mirror on the rear corner of the roof, to see the kerb when parking
    u = c.s['roof'][-3][0] - .004; x = -c.xr(u) * c.hw * .86; z = c.roof(u); y = c.y(u)
    return [tube([(x, y + .05, z - .03), (x, y - .10, z + .03), (x, y - .17, z + .01)], .009, 'trim', 6), box((.17, .025, .10), (x, y - .185, z - .03), 'trim', Matrix.Rotation(.35, 3, 'X')), box((.145, .004, .08), (x, y - .171, z - .034), 'glass', Matrix.Rotation(.35, 3, 'X'))]


def spare(z=.50, x=.0, r=None):   # spare wheel on the tail door
    def f(c):
        R = (r or c.R * .94); y = c.ry(0, z * c.H) - .135; t = []
        for prof, mat in (([(.09, R * .62), (.10, R * .80), (.085, R - .02), (.05, R), (-.05, R), (-.085, R - .02), (-.10, R * .80), (-.09, R * .62)], 'tyre'), ([(.075, R * .64), (.085, R * .60), (.075, .10), (.085, .08), (.085, .001)], 'rim')):
            b = spin(prof, mat, 24); bmesh.ops.transform(b, matrix=Matrix.Translation((x * c.hw, y, z * c.H)) @ Matrix.Rotation(-math.pi / 2, 4, 'Z'), verts=b.verts); t.append(b)
        return t + [box((.16, .12, .16), (x * c.hw, y + .09, z * c.H), 'trim')]
    return f


def spats(c):   # covers over the upper part of the rear wheels
    P = []; r = c.arch_r - .006; ya = -c.A; zc = c.R + .01; z0 = zc + .02
    u = (c.N - ya) / c.L; n = 18
    for s in (-1, 1):
        bm = bmesh.new(); F = []; B = []
        for k in range(n + 1):
            a = math.radians(4 + 172 * k / n); y, z = ya + r * math.cos(a), zc + r * math.sin(a)
            x = max(c.hw * c.plan((c.N - y) / c.L) * (.985 + .015 * min(1, (z - z0) / r)), c.hw * .9) + .004
            F.append([bm.verts.new((s * x, y, z)), bm.verts.new((s * x, y, z0))]); B.append([bm.verts.new((s * (x - .02), y, z)), bm.verts.new((s * (x - .02), y, z0))])
        for i in range(n):
            bm.faces.new((F[i][0], F[i][1], F[i + 1][1], F[i + 1][0])); bm.faces.new((B[i][0], B[i + 1][0], B[i + 1][1], B[i][1])); bm.faces.new((F[i][1], B[i][1], B[i + 1][1], F[i + 1][1]))
        paint(bm.faces, 'paint'); P.append(bm)
        P += [box((.012, .16, .016), (s * (c.hw * c.plan(u) + .006), ya, zc + r * .62), 'chrome')]
    return P


def dorsal(u0, u1, h=.13, mat='accent'):   # one fin along the middle of the tail
    def f(c):
        top = lambda u: max(c.roof(u) if u < c.gu[1] else 0, c.zc(min(u, 1)))
        us = [u0 + (u1 - u0) * k / 8 for k in range(9)]
        pts = [(c.y(u), top(u) - .02) for u in us] + [(c.y(u1) - .03, top(u1) + h)] + [(c.y(u), top(u) + h * smooth(k / 8) + .004) for k, u in list(enumerate(us))[::-1][1:]]
        return [prism(pts, -.012, .012, mat)]
    return f


def slats(a, b, x, n, mat='trim', lean=.16):   # louvres over the rear window
    def f(c):
        P = []
        for k in range(n):
            u = a + (b - a) * (k + .5) / n; sl = math.atan2(c.roof(u - .02) - c.roof(u + .02), .04 * c.L)
            P.append(box((2 * x * c.hw * (1 - .10 * k / n), .10, .016), (0, c.y(u), c.roof(u) + .022), mat, Matrix.Rotation(sl - lean, 3, 'X')))
        for s in (-1, 1): P.append(tube([(s * x * c.hw * .9, c.y(a + (b - a) * t), c.roof(a + (b - a) * t) + .012) for t in (0, .33, .66, 1)], .012, mat, 6))
        return P
    return f


def rails(a, b, x, mat='trim'):
    def f(c):
        z = lambda u: c.roof(u) - .012
        return [tube([(s * x * c.hw, c.y(a), z(a) - .02), (s * x * c.hw, c.y(a + .025), z(a + .025) + .055), *[(s * x * c.hw, c.y(a + (b - a) * t), z(a + (b - a) * t) + .06) for t in (.3, .5, .7)], (s * x * c.hw, c.y(b - .025), z(b - .025) + .055), (s * x * c.hw, c.y(b), z(b) - .02)], .017, mat) for s in (-1, 1)]
    return f


def capsule(x, z0, z1, r, hw):   # lamp shape: an upright pill (lamp list entries)
    return [('disc', x, z0, r), ('disc', x, z1, r), (x - r / hw * .98, x + r / hw * .98, z0, z1, .004)]


FIELD = {'roof_spoiler': 'e', 'ducktail': 'e', 'wing': 'e', 'tail_fins': '', 'front_lip': 'b', 'splitter': 'b', 'offroad_front': 'b', 'diffuser': 'd', 'offroad_rear': 'd', 'skirts': 'k', 'side_steps': 'k',
         'wide_arches': 'o', 'rack': 'q', 'rails': 'q', 'light_bar': 'q', 'roof_scoop': '', 'vents': 'h',
         'shark_fin': 'x', 'whip': 'x', 'dorsal': 'x', 'slats': 'x', 'spare': 'x'}   # x: always on the car, but no part of its measured body


def _tag(name):   # parts remember which garage choice takes their place (own_e, own_b ... in the model)
    fn = globals()[name]

    def g(*a, **k):
        f = fn(*a, **k); f.field = FIELD[name]; return f
    return g


for _n in FIELD: globals()[_n] = _tag(_n)
def extra(fn): fn.field = 'x'; return fn
kei_mirror = extra(kei_mirror); hitch = extra(hitch)
