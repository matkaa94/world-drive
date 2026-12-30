"""
Light traffic models of the regional Orvan cars (not the one-offs), a cab and a police car for each region, plus working vehicles, all in one file with the colours in the vertices:
  python traffic.py --glb traffic.raw.glb [--blend traffic.blend] [--only tram43,van]
  npx gltfpack -cc -ce ext -vp 13 -vn 8 -vc 8 -kn -ke -i traffic.raw.glb -o ../../../assets/cars/traffic.glb
Every vehicle is in the file twice: <id>.* with rounded shapes for the ones near you, <id>far.* plain and light for the rest.
The nose points to glTF +Z here (the game turns traffic that way). Wheel positions travel in the node extras.
"""
import argparse, json, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh
from mathutils import Matrix, Vector
import orvan_kit as K
from orvan_kit import box, prism
import specs as S
from regions import C

ap = argparse.ArgumentParser(); ap.add_argument('--glb', required=True); ap.add_argument('--blend'); ap.add_argument('--only'); a = ap.parse_args()
bpy.ops.wm.read_factory_settings(use_empty=True)


def variant(base, custom=(), **over):
    s = dict(base); e = dict(s.get('extras', {})); e['custom'] = list(e.get('custom', [])) + list(custom); s['extras'] = e; s.update(over); s['extras'] = e
    s.setdefault('colour', (.5, .5, .5)); return s


def light(cid, custom=(), **over):   # a regional car: its face, and up close its spoiler
    d = C[cid]; over.setdefault('stripe', None); far = list(d['face']); near = far + [p for p in d['parts'] if getattr(p, 'field', '') == 'e']
    return dict(spec=variant(d['spec'], custom, **over), over=d['over'], lift=d['lift'], track=d['track'], near=near, far=far)


V = {k: light(k) for k, d in C.items() if not d['unique']}
V['taxieu'] = light('prom50', [S.taxi_sign]); V['taxias'] = light('cross46', [S.taxi_sign]); V['taxius'] = light('road49', [S.taxi_sign], roof_mat=None)
V['poleu'] = light('via48', [S.lamps(.50), S.band(.36, .47, 'blue', .22, .74)]); V['polas'] = light('nmarket46', [S.lamps(.52)], roof_mat=None, two_tone=.38)
V['polus'] = light('upt52v8', [S.lamps(.50), S.band(.16, .60, 'white', .325, .735)])
V['van'] = variant(S.VAN)
V['ambul'] = variant(S.VAN, [S.lamps(.30), S.lamps(.93, .6), S.band(.33, .42, 'red', .24, .73)])


# ---- lorries: a cab, a frame and a load, from side profiles ----
def lorry(W, L, cab, r, axles, load, cab_mat='paint', cab_h=2.5):
    """Nose at y = L / 2. cab = cab length; load(add, y_front, y_back) builds what is behind it."""
    P = []; N, T, h = L / 2, -L / 2, W / 2; add = P.append; c1 = N - cab
    base = r + .18
    add(prism([(N - .06, .42), (N, .55), (N - .03, base + .75), (N - .28, cab_h - .22), (N - .50, cab_h), (c1, cab_h), (c1, .55)], -h, h, cab_mat))
    add(prism([(N - .02, base + .80), (N - .235, cab_h - .30), (N - .27, cab_h - .30), (N - .06, base + .80)], -h * .88, h * .88, 'glass'))   # windscreen
    for s in (-1, 1):
        add(prism([(N - .28, base + .78), (N - .42, cab_h - .34), (c1 + .18, cab_h - .34), (c1 + .18, base + .78)], s * (h - .02), s * (h + .008), 'glass'))
        add(box((.10, .14, .42), (s * (h + .16), N - .22, base + 1.15), 'trim'))
        add(box((.34, .04, .13), (s * (h - .28), N + .005, .74), 'light_white'))
        add(box((.24, .04, .12), (s * (h - .20), T - .005, .72), 'light_red'))
    add(box((W, .10, .30), (0, N - .02, .50), 'trim')); add(box((W * .66, .03, .16), (0, N + .0, base + .42), 'trim'))
    add(box((W * .62, L - .5, .22), (0, -.1, r + .12), 'trim')); add(box((W * .96, .10, .14), (0, T + .05, .52), 'trim'))
    for y in axles:
        for s in (-1, 1): add(box((.44, 2 * r + .30, .06), (s * (h - .25), y, 2 * r + .06), 'trim'))
    load(add, c1 - .06, T, h, 2 * r + .12)
    return P


def cargo(mat, H):
    def f(add, y0, y1, h, z): add(box((2 * h, y0 - y1, H - z), (0, (y0 + y1) / 2, (H + z) / 2), mat)); add(box((2 * h * .9, .02, H - z - .2), (0, y1 - .012, (H + z) / 2), 'metal'))
    return f


def flat(add, y0, y1, h, z):
    add(box((2 * h, y0 - y1, .14), (0, (y0 + y1) / 2, z + .07), 'metal'))
    for s in (-1, 1): add(box((.05, y0 - y1, .36), (s * (h - .025), (y0 + y1) / 2, z + .30), 'paint'))
    add(box((2 * h, .05, .36), (0, y1 + .025, z + .30), 'paint')); add(box((2 * h, .06, .80), (0, y0, z + .5), 'metal'))
    add(box((h * 1.2, 1.1, .55), (0, y0 - .9, z + .41), 'yellow'))


def waste(add, y0, y1, h, z):
    add(prism([(y0, z), (y0, 3.05), (y1 + 1.3, 3.15), (y1 + .1, 2.55), (y1, 1.9), (y1 + .35, z)], -h, h, 'paint'))
    add(prism([(y1 + .08, 1.0), (y1 - .02, 1.85), (y1 + .10, 2.35), (y1 + .3, 1.0)], -h * .8, h * .8, 'trim'))
    for k in range(4): y = y0 - .7 - k * (y0 - y1 - 1.9) / 3; [add(box((.05, .10, 2.0), (s * h, y, z + 1.05), 'white')) for s in (-1, 1)]
    [add(box((.22, .22, .13), (s * h * .6, y0 - .1, 3.13), 'yellow')) for s in (-1, 1)]


def fire(add, y0, y1, h, z):
    add(box((2 * h, y0 - y1, 1.75), (0, (y0 + y1) / 2, z + .875), 'red'))
    for s in (-1, 1):
        for k in range(3): add(box((.03, (y0 - y1) / 3 - .14, 1.05), (s * h, y0 - (k + .5) * (y0 - y1) / 3, z + .85), 'metal'))
        add(box((.02, y0 - y1 + 2.2, .14), (s * (h + .006), (y0 + y1) / 2 + 1.0, z + .10), 'white'))
        add(box((.07, y0 - y1 + 1.0, .09), (s * .28, (y0 + y1) / 2 + .3, z + 2.02), 'white'))
    for k in range(7): add(box((.56, .06, .05), (0, y1 + .3 + k * (y0 - y1 + .4) / 7, z + 2.02), 'white'))
    for s in (-1, 1): add(box((.55, .24, .15), (s * .62, y0 + .75, 2.66), 'bluelight'))


LORRIES = {  # width, length, height, cab length, wheel radius, axles (y), load, cab colour
    'boxtruck': (2.15, 6.4, 3.05, 1.65, .42, (2.25, -1.75), cargo('white', 3.05), 'paint'),
    'flatbed': (2.10, 6.0, 2.5, 1.60, .42, (2.10, -1.65), flat, 'paint'),
    'garbage': (2.45, 8.0, 3.15, 1.80, .50, (2.75, -1.35, -2.55), waste, 'paint'),
    'fire': (2.45, 7.8, 3.1, 2.10, .50, (2.45, -1.75), fire, 'red'),
}


def tractor():
    P = [prism([(1.75, .75), (1.80, 1.30), (1.55, 1.50), (.35, 1.58), (.35, .75)], -.36, .36, 'paint'), box((.62, 3.0, .35), (0, .3, .72), 'trim'), box((.06, .06, .75), (.26, 1.0, 1.85), 'trim'),
         prism([(.35, 1.10), (.20, 2.42), (-1.15, 2.42), (-1.25, 1.10)], -.60, .60, 'glass'), prism([(.30, 2.42), (.22, 2.54), (-1.20, 2.54), (-1.28, 2.42)], -.70, .70, 'paint'), box((.50, .04, .16), (0, 1.80, 1.15), 'trim')]
    for s in (-1, 1):
        P.append(prism([(.05, 1.05), (-.25, 1.62), (-1.35, 1.62), (-1.70, 1.10), (-1.35, 1.40), (-.30, 1.40)], s * .58, s * 1.0, 'paint'))
        P.append(box((.16, .04, .12), (s * .20, 1.81, 1.32), 'light_white')); P.append(box((.16, .04, .10), (s * .8, -1.62, 1.18), 'light_red'))
        for y in (.32, -1.2): P.append(box((.07, .07, 1.32), (s * .60, y - .02, 1.76), 'trim'))
    return P


def export(cid, parts, info):
    g = Matrix.Rotation(math.pi, 4, 'Z'); info['wheels'] = [[-w[0], *w[1:]] for w in info['wheels']]   # nose to -Y in Blender = +Z in glTF
    for o in parts: o.data.transform(g) if not o.name.endswith('.wheel') else None
    info['wheels'] = [[round(x, 3), round(-y, 3), round(k, 3)] for x, y, k in info['wheels']]
    parts[0]['car'] = json.dumps({k: (round(v, 3) if isinstance(v, float) else v) for k, v in info.items()})
    t = sum(len(o.data.polygons) for o in parts if not o.name.endswith('.wheel')) + sum(len(o.data.polygons) for o in parts if o.name.endswith('.wheel')) * len(info['wheels'])
    print('LITE', cid, t, [(o.name.split('.')[-1], len(o.data.polygons)) for o in parts]); return t


def soften(parts, seg=2):
    """Round the edges of every block, as far as its thinnest side allows."""
    for b in parts:
        d = min(max(v.co[k] for v in b.verts) - min(v.co[k] for v in b.verts) for k in range(3))
        if d < .10: continue
        b.normal_update(); es = [e for e in b.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > .15]; w = min(.11, d * .28)
        bmesh.ops.bevel(b, geom=es, offset=w, offset_type='OFFSET', segments=seg if w > .05 else 1, profile=.5, affect='EDGES', clamp_overlap=True, material=-1)
    return parts


only = a.only.split(',') if a.only else None; tot = {True: [], False: []}; LEVELS = ((True, ''), (False, 'far'))
for near, sfx in LEVELS:
    for cid, spec in V.items():
        if only and cid not in only: continue
        if 'near' in spec: parts, info = K.build_lite(cid + sfx, spec['spec'], near, spec['over'], spec['near' if near else 'far'], spec['lift'], spec['track'])
        else: parts, info = K.build_lite(cid + sfx, spec, near)
        info['wheels'] = [[x, y, 1.0] for x, y in info['wheels']]; tot[near].append(export(cid + sfx, parts, info))
    work = {cid: (lorry(W, L, cab, r, ax, load, cm), r, .30, .60, False, dict(L=L, W=W, H=H, r=r, wheels=[[x * (W / 2 - .17), y, 1.0] for y in ax for x in (-1, 1)]))
            for cid, (W, L, H, cab, r, ax, load, cm) in LORRIES.items()}
    work['tractor'] = (tractor(), .78, .42, .55, True, dict(L=3.9, W=2.0, H=2.54, r=.78, wheels=[[-.80, -.80, 1.0], [.80, -.80, 1.0], [-.66, 1.25, .60], [.66, 1.25, .60]]))
    for cid, (parts, r, ww, rim, back, info) in work.items():
        if only and cid not in only: continue
        m = K.materials((.5, .5, .5)); ob = K.obj(cid + sfx, K.merge(soften(parts) if near else parts), m, sharp=50 if near else 38)
        w = K.wheel_lite(f'{cid}{sfx}.wheel', m, r, ww, 6, rim, back=back, near=near)
        tot[near].append(export(cid + sfx, K.export_lite(cid + sfx, [K.finish(ob)], w, m), info))
    print('AVERAGE', 'near' if near else 'far', sum(tot[near]) / len(tot[near]), 'of', len(tot[near]))
if a.blend: bpy.ops.wm.save_as_mainfile(filepath=a.blend)
bpy.ops.export_scene.gltf(filepath=a.glb, export_format='GLB', export_yup=True, export_apply=False, export_texcoords=False, export_extras=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_materials='NONE')
