"""Faces and tails of the regional cars: grilles, lamps, badges and exhausts.

Every car blends details that several makers of its continent use, so the region is clear at a glance. No car carries the one sign that
belongs to a single maker (badge, split oval pair, single hexagon frame, star, crossed bow, three upright tail bars, shield brackets ...).
  Europe   wide framed grille with thin slats and one bright bar, slim dark lamps with two light hooks, corner intakes, L-shaped tail lamps, square twin exhausts
  Asia     bright bar between thin arrow lamps, big open mouth below with silver hooks in the corners, second lamp low down, light band across the tail
  America  tall upright grille with one heavy bar or the name in block letters, stacked square lamps in a light bracket, amber corners, big block tail lamps

A face is a list of pieces; each piece adds to: front / rear (openings), head / tail / brake (lamps), draw (functions drawn on the skin).
x = part of the half width, z = part of the height; line widths in metres."""
import math

FACES = {}
LISTS = ('front', 'rear', 'head', 'tail', 'brake', 'draw')


def face(cid, *pieces, **extras):
    f = {k: [] for k in LISTS}
    for p in pieces:
        for k, v in p.items(): f[k] += v
    f['extras'] = extras; FACES[cid] = f


def both(fn): return lambda c: [b for s in (-1, 1) for b in fn(c, s)]
def width(half, z):   # half width of an outline at height z
    x = 0; q = [(0, half[0][1]), *half, (0, half[-1][1])]
    for (xa, za), (xb, zb) in zip(q, q[1:]):
        if min(za, zb) <= z <= max(za, zb) and za != zb: x = max(x, xa + (xb - xa) * (z - za) / (zb - za))
    return x


# ---- pieces ----
def line(end, pts, w, mat, out=.008, depth=.03, closed=False):   # on both sides
    return dict(draw=[both(lambda c, s: [c.ribbon(end, [(s * x, z) for x, z in pts], w, mat, out, depth, closed)])])


def across(end, x, z, w, mat, out=.008, bow=0, depth=.03):   # one line over the middle; bow lifts its ends
    return dict(draw=[lambda c: [c.ribbon(end, [(-x, z + bow), (-x * .5, z + bow * .25), (0, z), (x * .5, z + bow * .25), (x, z + bow)], w, mat, out, depth)]])


def plate(end, pts, mat='trim', out=.010): return dict(draw=[both(lambda c, s: [c.patch(end, [(s * x, z) for x, z in pts], mat, out)])])
def panel(end, half, mat='trim', out=.010): return dict(draw=[lambda c: [c.patch(end, half + [(-x, z) for x, z in half[::-1]], mat, out)]])


def grille(half, n=5, frame='chrome', w=.020, slat='metal', style='h', depth=.035, end='f', thick=.010, back='trim', step=.14):
    """Opening with a frame around it and thin slats: h across, v upright, x lattice. half: right half of the outline from top to bottom."""
    zs = [z for _, z in half]; z1, z0 = max(zs), min(zs)
    def f(c):
        P = []; H, hw = c.H, c.hw
        if frame: P.append(c.ribbon(end, half + [(-x, z) for x, z in half[::-1]], w, frame, .010, .034, True, .10))
        if c.lite and not c.soft: return P
        k = n if not c.lite else min(n, 3); t = thick if not c.lite else thick * 1.8
        if style == 'h':
            for i in range(k):
                z = z0 + (z1 - z0) * (i + 1) / (k + 1); x = width(half, z) - .5 * w / hw; P.append(c.ribbon(end, [(-x, z), (0, z), (x, z)], t, slat, -.012, .012, step=step))
        else:
            xm = max(x for x, _ in half); m = w / 2 / H
            for i in range(k):
                x = -xm + 2 * xm * (i + 1) / (k + 1)
                ok = [z0 + (z1 - z0) * j / 24 for j in range(25) if width(half, z0 + (z1 - z0) * j / 24) >= abs(x) + .5 * w / hw]
                if len(ok) > 2: P.append(c.ribbon(end, [(x, ok[0] + m), (x, ok[-1] - m)], t, slat, -.012, .012, step=step))
        return P
    return {('front' if end == 'f' else 'rear'): [('mid', back, depth, half)], 'draw': [f]}


def intake(pts, mat=None, edge=(), w=.014, depth=.03, end='f'):   # opening on both sides, with a bright edge along some of its corners
    d = {('front' if end == 'f' else 'rear'): [('pair', 'trim', depth, pts)]}
    if edge: d.update(line(end, [pts[i] for i in edge], w, mat or 'metal', .010))
    return d


def mouth(half, depth=.04, end='f'): return {('front' if end == 'f' else 'rear'): [('mid', 'trim', depth, half)]}


def signs():
    """The sign of each brand as (outline, material), x and z in shares of the sign's width. The same shapes are BRAND_SIGN in index.html.
    Valdren (Europe): a short and a tall upright bar. Hoshira (Asia): half a sun over a flat line. Dakhorn (America): a keystone with a slot."""
    sun = [(.38 * math.cos(math.pi * k / 8), -.07 + .38 * math.sin(math.pi * k / 8)) for k in range(9)]
    return dict(europe=[([(-.34, -.36), (-.34, .04), (-.06, .16), (-.06, -.36)], 0), ([(.06, -.36), (.06, .26), (.34, .38), (.34, -.36)], 0)],
                asia=[(sun, 0), ([(-.5, -.26), (-.5, -.15), (.5, -.15), (.5, -.26)], 0)],
                america=[([(-.36, -.27), (-.5, .27), (.5, .27), (.36, -.27)], 0), ([(-.24, -.05), (-.27, .09), (.27, .09), (.24, -.05)], 1)])


SIGNS = signs(); NAMES = dict(europe='VALDREN', asia='HOSHIRA', america='DAKHORN')


def emblem(end, z, w=.105, out=.016, mat='chrome', x=0):
    """The sign of the car's brand, w = width in metres."""
    def f(c):
        if c.lite and not c.soft: return []
        d = 1 if end == 'r' else -1   # read from outside the car
        return [c.patch(end, [(x + d * p * w / c.hw, z + q * w / c.H) for p, q in o], 'trim' if dark else 'metal' if c.lite else mat, out + .003 * dark, .01 if dark else .03) for o, dark in SIGNS[c.s['brand']] if not (dark and c.lite)]
    return dict(draw=[f])


GLYPHS = {'O': [[(0, .12), (0, .88), (.2, 1), (.8, 1), (1, .88), (1, .12), (.8, 0), (.2, 0), (0, .12)]], 'R': [[(0, 0), (0, 1), (.85, 1), (1, .85), (1, .6), (.85, .46), (0, .46)], [(.5, .46), (1, 0)]],
          'V': [[(0, 1), (.5, 0), (1, 1)]], 'A': [[(0, 0), (.5, 1), (1, 0)], [(.24, .36), (.76, .36)]], 'N': [[(0, 0), (0, 1), (1, 0), (1, 1)]], 'L': [[(0, 1), (0, 0), (.9, 0)]], 'I': [[(.5, 0), (.5, 1)]],
          'D': [[(0, 0), (0, 1), (.7, 1), (1, .8), (1, .2), (.7, 0), (0, 0)]], 'E': [[(.95, 1), (0, 1), (0, 0), (.95, 0)], [(0, .5), (.8, .5)]], 'H': [[(0, 0), (0, 1)], [(1, 0), (1, 1)], [(0, .5), (1, .5)]],
          'K': [[(0, 0), (0, 1)], [(1, 1), (0, .42)], [(.34, .62), (1, 0)]], 'S': [[(1, .88), (.8, 1), (.2, 1), (0, .86), (0, .62), (.2, .5), (.8, .5), (1, .38), (1, .14), (.8, 0), (.2, 0), (0, .12)]]}


def letters(end, z, h, wide, mat='chrome', stroke=.018, out=.012):
    """The brand's name in block letters. h = height, wide = whole width, in metres."""
    def f(c):
        if c.lite: return []
        P = []; text = NAMES[c.s['brand']]; n = len(text); pitch = wide / n; g = pitch * .62; d = 1 if end == 'r' else -1   # read from outside the car
        for i, ch in enumerate(text):
            for s in GLYPHS[ch]: P.append(c.ribbon(end, [(d * (-wide / 2 + pitch * (i + .5) - g / 2 + x * g) / c.hw, z + (y - .5) * h / c.H) for x, y in s], stroke, mat, out, .02, step=.2))
        return P
    return dict(draw=[f])


# ---- lamps ----
def lamp_eu(x0, x1, z0, z1, rise=.012, hooks=2, w=.015, eye=True):
    """Europe: slim dark housing, pointed to the middle, with light hooks standing side by side."""
    h, W = z1 - z0, x1 - x0; up = lambda x: rise * (x - x0) / W; d = plate('f', [(x0, z0 + .42 * h), (x0 + .10 * W, z1 - .12 * h), (x1, z1 + rise), (x1, z0 + rise + .10 * h), (x0 + .45 * W, z0)]); L = []
    for i in range(hooks):
        a = x0 + W * (.14 + .82 * i / hooks); b = a + W * .66 / hooks; zb = z0 + .30 * h; zt = z1 - .20 * h
        L.append(('line', [(a, zb + up(a) + .10 * h), (b, zb + up(b)), (b + .035 * W, zt + up(b))], w, .015))
        if eye: q = (a + b) / 2; e = .10 * W; L.append(('poly', [(q - e, zt - .30 * h + up(q)), (q - e, zt + up(q)), (q + e, zt + up(q)), (q + e, zt - .30 * h + up(q))], .013))
    d['head'] = L; return d


def tail_eu(x0, x1, z, drop=.07, w=.022, fingers=3, link='chrome', slope=.0, end_x=None):
    """Europe: L-shaped lamp that turns down at the corner, short slanted brake lamps inside it, a bright strip between the two sides."""
    xe = end_x or x1; h = drop * .55; W = x1 - x0
    d = plate('r', [(x0 - .01, z - .55 * drop), (x0 - .01, z + .012), (x1 + .01, z + slope + .012), (xe + .012, z + slope - drop - .008), (x0 + .5 * W, z - drop * .95)])
    d['tail'] = [('line', [(x0, z), (x1, z + slope), (xe, z + slope - drop)], w, .015)]
    d['brake'] = [('poly', [(a, z - .022 - h), (a + .10 * W, z - .022), (a + .24 * W, z - .022), (a + .14 * W, z - .022 - h)], .014) for a in (x0 + W * (.06 + .27 * i) for i in range(fingers))]
    if link: d['draw'] = d['draw'] + across('r', x0 - .02, z, .012, link, .007)['draw']
    return d


def lamp_as(x0, x1, z, rise=.035, h=.030, low=None, w=.016):
    """Asia: arrow-shaped lamp, needle-thin at the badge, opening to the corner; low = (x0, x1, z0, z1) second lamp in the bumper."""
    d = plate('f', [(x0, z - .006), (x0, z + .008), (x1, z + rise + h * .7), (x1 + .01, z + rise - h * .8), (x0 + .55 * (x1 - x0), z + rise * .3 - h * .75)])
    m = x0 + .52 * (x1 - x0); d['head'] = [('line', [(x0 + .02, z + .002), (x1 - .015, z + rise + h * .35), (x1 - .01, z + rise - h * .45)], w, .015),
                                            ('poly', [(m, z + rise * .45 - h * .38), (m + .02, z + rise * .55 + .0), (x1 - .05, z + rise * .95 - .004), (x1 - .05, z + rise * .8 - h * .55)], .013)]
    if low:
        a, b, q0, q1 = low; h2 = q1 - q0; d['draw'] = d['draw'] + plate('f', [(a - .015, q0 + .55 * h2), (a + .02, q1 + .008), (b + .015, q1 + .018), (b + .01, q0 + .1 * h2), (a + .3 * (b - a), q0 - .01)])['draw']
        d['head'] += [('poly', [(a + .03, q0 + .62 * h2), (a + .05, q1 - .005), (b - .01, q1 + .003), (b - .012, q0 + .55 * h2)], .014), ('line', [(a + .03, q0 + .28 * h2), (b - .02, q0 + .30 * h2)], w * .8, .014)]
    return d


def tail_as(x1, z, hook=.09, w=.022, inner=.30, lift=.02, band='tail'):
    """Asia: one light band over the whole tail, turning into a C at the corners."""
    d = plate('r', [(x1 - inner, z - .016), (x1 - inner, z + .014 + lift * .6), (x1 + .012, z + lift + .016), (x1 + .014, z + lift - hook - .012), (x1 - inner * .75, z + lift - hook - .012)]); d['draw'] = d['draw'] + across('r', x1 - inner, z + lift * .3, .034, 'trim', .005, lift * .3)['draw']
    d[band] = [('line', [(0, z), (x1 - inner, z + lift * .6), (x1, z + lift), (x1 + .002, z + lift - hook), (x1 - inner * .62, z + lift - hook)], w, .015)]
    d['brake'] = [('poly', [(x1 - inner * .80, z + lift - hook * .62), (x1 - inner * .72, z + lift - hook * .32), (x1 - .035, z + lift - hook * .28), (x1 - .035, z + lift - hook * .62)], .014)]
    return d


def lamp_us(x0, x1, z0, z1, rows=2, w=.022, amber=True, open_in=True):
    """America: upright block with stacked square lamps inside a light bracket, amber in the outer corner."""
    h, W = z1 - z0, x1 - x0; d = plate('f', [(x0, z0), (x0, z1), (x1, z1), (x1, z0)]); m = .08 * W; b = .016
    d['head'] = [('line', [(x0 + .30 * W, z1 - b * .7), (x1 - m * .6, z1 - b * .7), (x1 - m * .6, z0 + b * .7), (x0 + .30 * W, z0 + b * .7)], w, .015)]
    r = (h - 4.0 * b) / rows
    for i in range(rows):
        q = z0 + 2.0 * b + r * i; d['head'].append(('poly', [(x0 + m, q + .10 * r), (x0 + m, q + .90 * r), (x1 - 3.4 * m, q + .90 * r), (x1 - 3.4 * m, q + .10 * r)], .016))
    if amber: d['draw'] = d['draw'] + plate('f', [(x1 - 3.0 * m, z0 + 2 * b), (x1 - 3.0 * m, z1 - 2 * b), (x1 - 1.6 * m, z1 - 2 * b), (x1 - 1.6 * m, z0 + 2 * b)], 'amber', .014)['draw']
    return d


def tail_us(x0, x1, z0, z1, split=.45, w=.02):
    """America: big upright block, light frame outside, brake lamp filling the middle."""
    h = z1 - z0; W = x1 - x0; d = plate('r', [(x0, z0), (x0, z1), (x1, z1), (x1, z0)]); k = .012
    d['tail'] = [('line', [(x0 + .12 * W, z1 - k), (x1 - .10 * W, z1 - k), (x1 - .10 * W, z0 + k), (x0 + .12 * W, z0 + k)], w, .015)]
    q = z0 + h * split; d['brake'] = [('poly', [(x0 + .12 * W, q), (x0 + .12 * W, z1 - 2.6 * k), (x1 - .32 * W, z1 - 2.6 * k), (x1 - .32 * W, q)], .015)]
    d['draw'] = d['draw'] + plate('r', [(x0 + .12 * W, z0 + 2.6 * k), (x0 + .12 * W, q - k), (x1 - .32 * W, q - k), (x1 - .32 * W, z0 + 2.6 * k)], 'white', .014)['draw']
    return d


def rings(end, x, z, r):
    """Round lamp with a light ring on a dark plate (r in metres)."""
    def oct(c, s, q): return [(s * x + q * math.cos(math.pi / 6 * k) / c.hw, z + q * math.sin(math.pi / 6 * k) / c.H) for k in range(12)]
    return dict(draw=[both(lambda c, s: [c.patch(end, oct(c, s, r * 1.14), 'trim', .006), c.ribbon(end, oct(c, s, r * 1.16), .012, 'chrome', .012, .03, True)])], head=[('ring', x, z, r * .86, .024, .016), ('disc', x, z, r * .42)])


# =============================================== EUROPE
face('alley35', grille([(.34, .430), (.40, .405), (.44, .275), (.39, .250)], 4), across('f', .40, .345, .022, 'chrome', .002), emblem('f', .345, .12), rings('f', .70, .435, .115), mouth([(.52, .205), (.48, .160)], .02),
     tail_eu(.56, .88, .585, .12, .022, 2, None), emblem('r', .52, .10), mouth([(.52, .24), (.56, .16)], .02, 'r'))
face('quay40', grille([(.46, .490), (.52, .465), (.55, .300), (.49, .275)], 5, 'paint_2', .024, 'metal'), emblem('f', .415, .13), lamp_eu(.585, .92, .405, .495, .02),
     intake([(.62, .175), (.86, .185), (.86, .330), (.72, .270)], 'metal', (3, 2)), mouth([(.56, .235), (.60, .165)]), tail_eu(.52, .92, .640, .115, .024, 3, None), emblem('r', .60, .11), mouth([(.68, .32), (.78, .16)], .02, 'r'), exhaust=[(.55, .235, .19, .062)])
face('tram43', grille([(.36, .500), (.42, .480), (.46, .330), (.41, .305)], 6), across('f', .42, .405, .024, 'chrome', .002), emblem('f', .405, .13), lamp_eu(.50, .92, .425, .495, .015),
     intake([(.64, .185), (.86, .195), (.86, .285), (.74, .265)], 'chrome', (0, 1)), mouth([(.52, .250), (.58, .175)]), tail_eu(.44, .92, .632, .095), emblem('r', .632, .11), mouth([(.70, .25), (.80, .16)], .02, 'r'))
face('vine44t', grille([(.40, .555), (.47, .530), (.54, .380), (.49, .350)], 6, 'chrome', .024), across('f', .49, .460, .030, 'chrome', .004), emblem('f', .460, .15), lamp_eu(.55, .92, .490, .560, .015),
     intake([(.62, .315), (.86, .315), (.86, .420), (.72, .400)], 'metal', (3, 2)), tail_eu(.44, .92, .640, .090), emblem('r', .640, .12), mouth([(.50, .34), (.50, .28)], .02, 'r'), exhaust=[(.62, .245, .20, .06)])
face('hair45s', grille([(.44, .345), (.52, .325), (.60, .200), (.54, .170)], 4, 'paint_2', .022), emblem('f', .435, .12), lamp_eu(.52, .90, .420, .495, .022, 2, .013), intake([(.68, .185), (.88, .185), (.87, .310), (.78, .300)], 'metal', (0, 3, 2)),
     tail_eu(.32, .84, .610, .085, .020, 4, 'metal'), emblem('r', .655, .11), mouth([(.86, .50), (.80, .40)], .02, 'r'), mouth([(.62, .30), (.80, .15)], .03, 'r'), exhaust=[(.60, .245, .20, .07)])
face('cause47s', grille([(.44, .475), (.52, .445), (.60, .235), (.53, .195)], 6), across('f', .55, .345, .026, 'chrome', .002), emblem('f', .345, .16), lamp_eu(.60, .90, .435, .525, .018), intake([(.68, .185), (.86, .190), (.86, .300), (.76, .280)], 'chrome', (0, 1)),
     tail_eu(.36, .90, .605, .080, .020, 4), emblem('r', .605, .12), mouth([(.62, .27), (.80, .15)], .02, 'r'), exhaust=[(.60, .215, .22, .066)])
face('via48', grille([(.42, .510), (.50, .485), (.54, .285), (.48, .255)], 8, 'metal', .022, 'metal'), emblem('f', .435, .14), lamp_eu(.575, .925, .425, .505, .018), intake([(.64, .180), (.88, .190), (.88, .300), (.74, .270)], 'metal', (3, 0, 1)),
     tail_eu(.30, .92, .645, .085, .020, 4, None), line('r', [(0, .645), (.30, .645)], .014, 'red', .010), emblem('r', .600, .12), mouth([(.70, .26), (.82, .16)], .02, 'r'), exhaust=[(.62, .215, .22, .062)])
face('prom50', grille([(.40, .530), (.47, .505), (.50, .300), (.44, .275)], 7), across('f', .47, .415, .030, 'chrome', .002), emblem('f', .415, .15), lamp_eu(.555, .925, .435, .515), intake([(.62, .185), (.84, .195), (.84, .285), (.72, .265)], 'chrome', (0, 1)),
     mouth([(.52, .225), (.56, .175)]), tail_eu(.40, .90, .605, .085), emblem('r', .605, .11), mouth([(.80, .235), (.74, .165)], .015, 'r'), exhaust=[(.58, .225, .20, .062)])
# one-offs
face('cobble29x', dict(head=[('disc', .62, .44, .078)], tail=[('disc', .62, .44, .045)], brake=[('disc', .62, .345, .030)]), grille([(.20, .420), (.26, .400), (.24, .330), (.18, .310)], 3, 'chrome', .016), emblem('r', .44, .10))
face('pace41x', grille([(.42, .480), (.50, .465), (.50, .355), (.42, .340)], 5, 'paint_2', .020), emblem('f', .410, .13), dict(head=[(.60, .75, .42, .50, .012), (.79, .93, .42, .50, .012)]), mouth([(.70, .29), (.78, .17)]),
     mouth([(.60, .62), (.60, .52)], .02, 'r'), mouth([(.72, .36), (.84, .16)], .03, 'r'), dict(tail=[(.66, .78, .50, .60, .004)], brake=[(.80, .92, .50, .60, .004)]))

# =============================================== ASIA
def hook(pts, w=.024, mat='metal'): return line('f', pts, w, mat, .014)


face('errand34', panel('f', [(.62, .432), (.62, .392)], 'paint_2', .005), across('f', .60, .412, .016, 'chrome', .012), emblem('f', .412, .11, .020), plate('f', [(.60, .335), (.60, .440), (.93, .440), (.93, .335)]),
     dict(head=[('line', [(.66, .345), (.64, .425), (.90, .430), (.90, .360)], .018, .015), ('poly', [(.70, .355), (.70, .405), (.84, .405), (.84, .355)], .014)]), grille([(.44, .240), (.56, .205), (.52, .145)], 2, None), hook([(.86, .270), (.68, .230), (.72, .165)], .020),
     dict(tail=[('line', [(.80, .42), (.93, .42), (.93, .26), (.80, .26)], .022, .015)], brake=[('poly', [(.80, .315), (.80, .375), (.885, .375), (.885, .315)], .014)]), plate('r', [(.77, .24), (.77, .44), (.95, .44), (.95, .24)]), emblem('r', .47, .10))
face('short40', lamp_as(.34, .90, .430, .050, .036, (.68, .88, .200, .270)), across('f', .34, .430, .022, 'paint_2', .010), across('f', .34, .431, .010, 'chrome', .014), emblem('f', .431, .12, .020), grille([(.44, .355), (.60, .220), (.52, .160)], 4, None, style='h'),
     hook([(.84, .350), (.64, .325), (.70, .235)]), tail_as(.92, .635, .100, .022, .34, .025), emblem('r', .580, .11), mouth([(.56, .32), (.80, .16)], .025, 'r'), pipes=[(.12, .215, .045)])
face('mon44t', lamp_as(.36, .92, .535, .030, .030, (.66, .90, .355, .455)), across('f', .36, .535, .026, 'paint_2', .010), across('f', .36, .536, .012, 'chrome', .014), emblem('f', .536, .13, .020), grille([(.42, .470), (.58, .340), (.52, .285)], 5, None),
     hook([(.62, .480), (.64, .345), (.88, .320)], .028), tail_as(.92, .645, .095, .024, .34, .015), emblem('r', .590, .12), mouth([(.50, .34), (.50, .27)], .02, 'r'))
face('cross46', lamp_as(.26, .92, .430, .045, .034), across('f', .30, .430, .014, 'chrome', .012), emblem('f', .431, .12, .020), grille([(.50, .350), (.64, .215), (.56, .160)], 5, None), hook([(.90, .315), (.70, .270), (.74, .175)], .022),
     mouth([(.90, .745), (.92, .675)], .010, 'r'), tail_as(.92, .695, .110, .020, .32, .000), emblem('r', .600, .11), mouth([(.60, .26), (.76, .16)], .02, 'r'))
face('nmarket46', lamp_as(.40, .92, .470, .035, .040, (.76, .92, .190, .265)), across('f', .40, .470, .020, 'paint_2', .010), grille([(.40, .445), (.48, .400), (.66, .220), (.58, .160)], 7, None, thick=.009), emblem('f', .400, .13, .016), hook([(.90, .380), (.72, .340), (.76, .275)], .024),
     tail_as(.92, .640, .110, .024, .36, .020), emblem('r', .585, .12), mouth([(.66, .32), (.82, .16)], .025, 'r'), pipes=[(.58, .215, .045), (.72, .215, .045)])
face('nline47s', lamp_as(.50, .90, .425, .060, .040), emblem('f', .440, .13, .014), grille([(.46, .370), (.60, .330), (.74, .200), (.68, .160)], 5, None, step=.2), hook([(.88, .345), (.72, .310), (.80, .185)], .020, 'metal'),
     mouth([(.90, .690), (.90, .560)], .016, 'r'), dict(tail=[('line', [(.44, .665), (.88, .670), (.88, .585), (.56, .585)], .024, .0)], brake=[('poly', [(.44, .600), (.44, .632), (.76, .636), (.76, .604)], .0)]), emblem('r', .625, .12, .0), mouth([(.62, .33), (.84, .15)], .03, 'r'), pipes=[(.56, .24, .055), (.74, .24, .055)])
face('terr48t', grille([(.60, .580), (.60, .430)], 2, 'paint_2', .030, 'metal', thick=.040), emblem('f', .505, .20, .020), plate('f', [(.63, .420), (.63, .590), (.90, .590), (.90, .420)]),
     dict(head=[('line', [(.68, .432), (.66, .578), (.87, .578), (.87, .432)], .020, .015), ('poly', [(.70, .455), (.70, .500), (.82, .500), (.82, .455)], .014), ('poly', [(.70, .515), (.70, .555), (.82, .555), (.82, .515)], .014)]),
     plate('r', [(.78, .39), (.78, .61), (.94, .61), (.94, .39)]), dict(tail=[('line', [(.80, .60), (.92, .60), (.92, .40), (.80, .40)], .024, .015)], brake=[('poly', [(.80, .47), (.80, .56), (.875, .56), (.875, .47)], .014)]), letters('r', .635, .055, .42, 'metal', .012))
face('lay50', lamp_as(.52, .94, .500, .020, .026, (.80, .94, .215, .290)), grille([(.46, .500), (.56, .470), (.70, .225), (.62, .195)], 8, 'chrome', .020, 'chrome', thick=.012, step=.22), emblem('f', .430, .17, .018), hook([(.92, .400), (.76, .330), (.80, .210)], .026, 'chrome'),
     tail_as(.93, .565, .130, .022, .20, .010), across('r', .72, .530, .012, 'chrome', .012), emblem('r', .490, .13))
# one-offs
face('side44x', dict(front=[('mid', 'trim', .05, [(.60, .37), (.72, .27), (.80, .16)])]), plate('f', [(.50, .395), (.54, .490), (.91, .510), (.89, .420)]), dict(head=[('line', [(.58, .415), (.58, .465), (.88, .485)], .016, .015), ('line', [(.66, .418), (.66, .446), (.86, .458)], .014, .015)]), emblem('f', .430, .12),
     hook([(.90, .365), (.74, .325), (.84, .180)], .022, 'accent'), mouth([(.74, .42), (.88, .15)], .05, 'r'), tail_as(.91, .640, .080, .022, .40, .010), emblem('r', .585, .11), pipes=[(.30, .30, .055)])
face('parade34x', dict(front=[('mid', 'trim', .02, [(.5, .30), (.5, .24)])], head=[('disc', .72, .385, .075)], tail=[(.62, .90, .33, .40, .012)], brake=[(.40, .58, .33, .40, .012)]), emblem('f', .385, .13))

# =============================================== AMERICA
face('board42t', grille([(.60, .565), (.60, .385)], 5, 'chrome', .030, 'chrome', thick=.016), across('f', .58, .475, .050, 'chrome', .006), emblem('f', .475, .22, .018), rings('f', .765, .505, .105), plate('f', [(.70, .375), (.70, .405), (.83, .405), (.83, .375)], 'amber', .010),
     tail_us(.78, .93, .42, .62), letters('r', .60, .060, .46, 'chrome', .014))
face('salt46s', grille([(.46, .285), (.62, .245), (.66, .175), (.58, .150)], 3, 'paint_2', .020, step=.2), emblem('f', .400, .14), plate('f', [(.54, .390), (.66, .470), (.90, .490), (.885, .400), (.70, .378)]), dict(head=[('line', [(.62, .400), (.68, .455), (.885, .472)], .018, .015), ('poly', [(.70, .400), (.73, .438), (.80, .442), (.79, .404)], .014), ('poly', [(.82, .405), (.825, .444), (.87, .448), (.865, .408)], .014)]),
     intake([(.72, .185), (.88, .185), (.88, .305), (.77, .280)], 'accent', (0, 3, 2)), mouth([(.88, .700), (.90, .560)], .02, 'r'), mouth([(.62, .32), (.82, .15)], .03, 'r'), emblem('r', .635, .15, -.002),
     dict(tail=[('line', [(.36, .600), (.36, .668), (.58, .668), (.58, .600)], .022, -.002), ('line', [(.65, .600), (.65, .668), (.86, .668), (.86, .600)], .022, -.002)], brake=[('poly', [(.40, .600), (.40, .640), (.54, .640), (.54, .600)], -.002), ('poly', [(.69, .600), (.69, .640), (.82, .640), (.82, .600)], -.002)]), pipes=[(-.0, .25, .05), (.22, .25, .05)])
face('home47t', grille([(.50, .580), (.58, .555), (.58, .375), (.50, .350)], 6, 'chrome', .030, 'metal'), across('f', .56, .470, .055, 'chrome', .004), emblem('f', .470, .24, .018), lamp_us(.625, .900, .415, .575), intake([(.66, .285), (.86, .285), (.86, .355), (.70, .355)], 'metal', (0, 1)),
     tail_us(.72, .94, .45, .645), across('r', .70, .625, .020, 'chrome', .010), letters('r', .560, .060, .56, 'chrome', .014))
face('main48v8', dict(front=[('mid', 'trim', .045, [(.93, .54), (.90, .40)]), ('pair', 'trim', .03, [(.66, .20), (.86, .20), (.86, .30), (.72, .28)])]), mouth([(.54, .30), (.58, .18)], .03), across('f', .93, .548, .018, 'chrome', .012), across('f', .54, .435, .010, 'metal', -.010), across('f', .54, .465, .010, 'metal', -.010), across('f', .54, .495, .010, 'metal', -.010), emblem('f', .470, .20, .0),
     dict(head=[('line', [(.62, .518), (.90, .518), (.90, .418), (.62, .418)], .020, -.012), ('poly', [(.65, .440), (.65, .496), (.73, .496), (.73, .440)], -.012), ('poly', [(.76, .440), (.76, .496), (.84, .496), (.84, .440)], -.012)]),
     mouth([(.92, .69), (.92, .55)], .018, 'r'), emblem('r', .620, .17, .0), dict(tail=[('line', [(.32, .668), (.90, .668), (.90, .575), (.32, .575)], .020, -.002)], brake=[('poly', [(.36, .598), (.36, .645), (.58, .645), (.58, .598)], -.002), ('poly', [(.62, .598), (.62, .645), (.85, .645), (.85, .598)], -.002)]), pipes=[(.62, .20, .045), (.76, .20, .045)])
face('road49', grille([(.56, .565), (.56, .365)], 7, 'chrome', .034, 'chrome', thick=.012), across('f', .54, .465, .036, 'chrome', .004), emblem('f', .465, .20, .018), lamp_us(.615, .900, .390, .555), mouth([(.72, .26), (.80, .16)], .015, 'r'),
     tail_us(.46, .93, .470, .640, .42), across('r', .44, .630, .022, 'chrome', .010), letters('r', .565, .055, .50, 'chrome', .012))
face('upt52v8', dict(front=[('mid', 'trim', .035, [(.93, .565), (.93, .465)])]), grille([(.58, .390), (.66, .340), (.70, .200), (.62, .165)], 5, 'paint_2', .024, step=.2), across('f', .60, .515, .026, 'metal', -.004), emblem('f', .515, .20, .004),
     dict(head=[('line', [(.62, .545), (.91, .545), (.91, .484), (.62, .484)], .018, -.008), ('poly', [(.65, .500), (.65, .530), (.75, .530), (.75, .500)], -.008), ('poly', [(.78, .500), (.78, .530), (.87, .530), (.87, .500)], -.008)]),
     mouth([(.92, .690), (.92, .560)], .018, 'r'), mouth([(.70, .30), (.82, .16)], .02, 'r'), dict(tail=[('line', [(.30, .668), (.90, .668), (.90, .580), (.30, .580)], .018, -.002)], brake=[('poly', [(a, .602), (a, .645), (a + .23, .645), (a + .23, .602)], -.002) for a in (.35, .62)]), letters('r', .625, .055, .40, 'chrome', .012, .0), exhaust=[(.62, .205, .20, .07)])
face('camp54t', grille([(.52, .590), (.60, .565), (.60, .365), (.52, .345)], 6, 'chrome', .038, 'chrome', thick=.018), across('f', .58, .470, .075, 'chrome', .006), emblem('f', .470, .28, .020), lamp_us(.645, .910, .400, .580, 3), plate('f', [(.68, .320), (.68, .365), (.90, .365), (.90, .320)]), dict(head=[('poly', [(.71, .332), (.71, .353), (.87, .353), (.87, .332)], .014)]),
     tail_us(.82, .95, .37, .645, .40), across('r', .78, .632, .030, 'chrome', .010), letters('r', .560, .075, .70, 'chrome', .016))
face('tail57p', grille([(.56, .600), (.66, .570), (.66, .370), (.58, .345)], 5, 'chrome', .036, 'metal', step=.2), panel('f', [(.63, .525), (.63, .425)], 'paint_2', .004), letters('f', .475, .105, .88, 'chrome', .024, .014), lamp_us(.695, .920, .395, .585, 3), plate('f', [(.70, .320), (.70, .362), (.90, .362), (.90, .320)]), dict(head=[('poly', [(.73, .331), (.73, .351), (.87, .351), (.87, .331)], .014)]),
     tail_us(.83, .965, .400, .655, .42), letters('r', .500, .150, 1.02, 'chrome', .030, .010))
# one-offs
face('drivein56x', grille([(.80, .46), (.74, .30)], 4, 'chrome', .026, 'chrome', thick=.014, step=.25), across('f', .76, .385, .034, 'chrome', .004), emblem('f', .385, .26, .018), dict(head=[('disc', .80, .545, .068)], tail=[(.90, .91, .40, .41, -.02)], brake=[('disc', .72, .42, .055), ('disc', .50, .42, .055)]), letters('r', .52, .055, .60, 'chrome', .012))
face('tumble52x', grille([(.56, .560), (.52, .455)], 2, 'paint_2', .030, 'metal', step=.25), letters('f', .508, .085, .74, 'accent', .020, .012), dict(head=[('line', [(.62, .490), (.62, .575), (.90, .590)], .022, .015), ('poly', [(.67, .500), (.67, .550), (.76, .555), (.76, .505)], .014), ('poly', [(.79, .508), (.79, .558), (.88, .564), (.88, .515)], .014)]), plate('f', [(.59, .480), (.59, .590), (.93, .605), (.93, .500)]),
     tail_us(.72, .93, .520, .675), letters('r', .600, .090, .70, 'accent', .020))
