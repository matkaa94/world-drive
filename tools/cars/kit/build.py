"""
python build.py <car id> --out car.blend --glb car.raw.glb     one car you can drive (ids: specs.py, regions.py)
Then compress: npx gltfpack -cc -ce ext -noq -tr -kn -km -ke -i car.raw.glb -o ../../../assets/cars/orvan-<id>.glb
"""
import argparse, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh
from orvan_kit import build_full
from specs import CARS
from regions import C as REGIONAL


def make(cid):
    if cid in CARS: return build_full(CARS[cid])
    d = REGIONAL[cid]; return build_full(d['spec'], d['over'], d['parts'], d['lift'], d['track'], True)


def plates(cid, c, obs):
    """Line for PLATE_AT in carlook.js: front y, z, slope, rear y, z, slope. At the holder of the car, else the flattest low spot."""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    bm = bmesh.new()
    for o in obs:
        if o.name.split('.')[0] in ('body', 'glass'): bm.from_mesh(o.data)
    t = BVHTree.FromBMesh(bm); q = REGIONAL[cid].get('cue', {}); wide = REGIONAL[cid]['region'] == 'europe'; W, h = (.24, .05) if wide else (.15, .072); lift = REGIONAL[cid]['lift']; out = []

    def at(d, z):   # skin over the area of a plate: [(height, y)]
        r = []
        for dz in (-h, 0, h):
            ys = [t.ray_cast(Vector((x * W, d * 5, z + dz)), Vector((0, -d, 0)))[0] for x in (-1, -.5, 0, .5, 1)]
            if any(y is None for y in ys): return None
            r.append(max(y.y * d for y in ys)); r.append(min(y.y * d for y in ys))
        return r
    for d, key in ((1, 'pf'), (-1, 'pr')):
        z = q.get(key); best = None
        for k in ([z * c.H + lift] if z else [.26 + .02 * i for i in range(20)]):
            r = at(d, k)
            if not r: continue
            slope = math.atan2(r[4] - r[0], 2 * h); mid = max(r[0::2]) if abs(slope) < .02 else max((r[0] + r[4]) / 2, r[2]); bad = max(r[0::2]) - min(r[1::2]) + (k - .26) * .06 + max(0, max(r[0::2]) - mid - abs(r[4] - r[0]) / 2)
            if best is None or bad < best[0]: best = (bad, k, mid, slope)
        _, k, y, sl = best; out += [round(k, 3), round(-d * (y + .004), 3), round(-sl, 2)]
    return f'{cid}: {out}'


if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('car', nargs='+'); ap.add_argument('--out', help='.blend file (one car)'); ap.add_argument('--glb', help='.glb file, {} = car id'); a = ap.parse_args()
    for cid in a.car:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        c, obs = make(cid)
        tris = {o.name: len(o.data.polygons) for o in obs}
        print('TRIS', cid, sum(tris.values()), 'pieces', sum(len(o.data.materials) for o in obs), tris, 'NOSE %.3f TAIL %.3f' % (c.N, c.T), flush=True)
        if cid in REGIONAL: print('PLATE_AT', plates(cid, c, obs), flush=True)
        bpy.context.preferences.filepaths.save_version = 0
        if a.out: bpy.ops.wm.save_as_mainfile(filepath=a.out)
        if a.glb: bpy.ops.export_scene.gltf(filepath=a.glb.replace('{}', cid), export_format='GLB', export_yup=True, export_apply=False, export_texcoords=False)
