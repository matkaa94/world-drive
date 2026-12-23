"""
InstantMesh without a graphics card: python run_cpu.py name image.png [steps]   -> out/name.ply (vertex colours)

Run it in a work folder that holds (all from huggingface.co):
  m/unet.bin, m/nerf_large.ckpt   TencentARC/InstantMesh (diffusion_pytorch_model.bin, instant_nerf_large.ckpt)
  z/                              sudo-ai/zero123plus-v1.2 (without the unet weights)
  dino/                           facebook/dino-vitb16 (config.json, preprocessor_config.json)
INSTANTMESH = path of a clone of github.com/TencentARC/InstantMesh. Python 3.11, torch 2.5.1, diffusers 0.30.3,
transformers 4.44.2. The picture needs a transparent background. About 10 minutes on 4 cores with AMX.
"""
import sys, types, time, os
REPO = os.environ.get('INSTANTMESH', 'InstantMesh')
sys.path.insert(0, REPO)
# nvdiffrast (GPU rasteriser) is only needed for rendering/texture maps, not for geometry + vertex colours
m = types.ModuleType('nvdiffrast'); mt = types.ModuleType('nvdiffrast.torch'); m.torch = mt
sys.modules['nvdiffrast'] = m; sys.modules['nvdiffrast.torch'] = mt
import torch, numpy as np
from PIL import Image
from einops import rearrange
from omegaconf import OmegaConf
from diffusers import DiffusionPipeline, UNet2DConditionModel, EulerAncestralDiscreteScheduler
torch.set_num_threads(4); torch.manual_seed(42)
name, img = sys.argv[1:3]; steps = int(sys.argv[3]) if len(sys.argv) > 3 else 75
os.makedirs('out', exist_ok=True); mv = f'out/{name}_views.png'
if not os.path.exists(mv):
    t = time.time(); dt = torch.bfloat16
    unet = UNet2DConditionModel.from_config(UNet2DConditionModel.load_config('z/unet')).to(dt)
    unet.load_state_dict(torch.load('m/unet.bin', map_location='cpu', weights_only=True), strict=True)
    p = DiffusionPipeline.from_pretrained('z', custom_pipeline=REPO + '/zero123plus', unet=unet, torch_dtype=dt, local_files_only=True)
    p.scheduler = EulerAncestralDiscreteScheduler.from_config(p.scheduler.config, timestep_spacing='trailing')
    im = Image.open(img).convert('RGBA'); im = im.crop(im.getchannel('A').getbbox())
    s = int(max(im.size) / .85); bg = Image.new('RGBA', (s, s)); bg.paste(im, ((s - im.width) // 2, (s - im.height) // 2)); bg.save(f'out/{name}_input.png')
    print('loaded', round(time.time() - t), 's', flush=True)
    out = p(bg, num_inference_steps=steps).images[0]; out.save(mv); print('views', round(time.time() - t), 's', flush=True); del p, unet
t = time.time()
from src.utils.train_util import instantiate_from_config
from src.utils.camera_util import get_zero123plus_input_cameras
c = OmegaConf.load(REPO + '/configs/instant-nerf-large.yaml'); c.model_config.params.encoder_model_name = os.path.abspath('dino')
import src.models.encoder.dino_wrapper as dw
from transformers import ViTImageProcessor
cls = dw.ViTModel
dw.DinoWrapper._build_dino = staticmethod(lambda n, *a, **k: (cls(cls.config_class.from_pretrained(n), add_pooling_layer=False), ViTImageProcessor.from_pretrained(n)))
model = instantiate_from_config(c.model_config)
sd = torch.load('m/nerf_large.ckpt', map_location='cpu', weights_only=False)['state_dict']
model.load_state_dict({k[14:]: v for k, v in sd.items() if k.startswith('lrm_generator.')}, strict=True); del sd
model = model.eval()
x = torch.from_numpy(np.asarray(Image.open(mv).convert('RGB'), dtype=np.float32) / 255).permute(2, 0, 1)
x = rearrange(x, 'c (n h) (m w) -> (n m) c h w', n=3, m=2).unsqueeze(0)
cam = get_zero123plus_input_cameras(batch_size=1, radius=4.0)
with torch.no_grad():
    planes = model.forward_planes(x, cam); print('planes', round(time.time() - t), 's', flush=True)
    v, f, col = model.extract_mesh(planes, use_texture_map=False, **c.infer_config)
import trimesh
trimesh.Trimesh(v, f, vertex_colors=col, process=False).export(f'out/{name}.ply')
print('MESH', len(v), 'verts', len(f), 'faces', round(time.time() - t), 's', flush=True)
