"""
python build.py <car id> --out car.blend --glb car.raw.glb     one car you can drive (ids: specs.py)
Then compress: npx gltfpack -cc -ce ext -noq -tr -kn -km -ke -i car.raw.glb -o ../../../assets/cars/orvan-<name>.glb
"""
import argparse, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from orvan_kit import build_full
from specs import CARS

ap = argparse.ArgumentParser(); ap.add_argument('car'); ap.add_argument('--out', required=True); ap.add_argument('--glb'); a = ap.parse_args()
bpy.ops.wm.read_factory_settings(use_empty=True)
c, obs = build_full(CARS[a.car])
tris = {o.name: len(o.data.polygons) for o in obs}
print('TRIS', a.car, sum(tris.values()), tris, 'NOSE %.3f TAIL %.3f' % (c.N, c.T))
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=a.out)
if a.glb: bpy.ops.export_scene.gltf(filepath=a.glb, export_format='GLB', export_yup=True, export_apply=False, export_texcoords=False)
