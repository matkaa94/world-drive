# World Drive car asset pipeline

How every player and NPC car is made, from a reference image to a game-ready GLB with stats and repaint. Planning document (Matej, 2026-12-16). **First car done 2026-12-23: Orvan Quartermile 48V8**, see the last section. The approach is agreed here first, the open choices are listed at the end, and the to-dos live in `docs/roadmap.md` and `docs/improvements.md`.

Goals: no legal risk (fully fictional cars), one standard so every car works the same in the world (wheels, lights, damage, repaint, stats), open-source tools wherever possible, and the perf rules from the asset passes (GLB + meshopt, real scale).

Related: art style and prompt templates in `docs/design-style.md`; current car code is `ARC`, `CAR_SPECS`, `CAR_ECON`, `buildModelCar`, `applyCarChoice` in `index.html`.

## Pipeline overview

| # | Stage | Output | Gate (must pass before the next stage) |
|---|---|---|---|
| 1 | Generate the 4-view reference sheet | `car-references/<working-folder>/<codename>-turnaround.png` | Same car in all 4 views, real class proportions |
| 2 | IP sanitising pass | `<codename>-turnaround-clean.png` + filled checklist | Checklist all green, signed off by Matej |
| 3 | 3D generation + Blender clean-up | `<codename>.blend`, raw mesh | Topology, scale and silhouette OK |
| 4 | Rig to the standard car spec | `assets/cars/<codename>.glb` (meshopt) | Validator passes (node names, scale, budget) |
| 5 | Stats | entry in the car table (`CAR_SPECS` + `CAR_ECON`) | Test drive feels right, numbers shown in UI |
| 6 | Repaint | paint slot works with every colour | Screenshot in 3 colours, day + night |

Only stage 1 and 2 use image AI. Nothing from a real brand may survive past stage 2.

## Stage 1: reference sheet

- Use the car prompt in `docs/design-style.md` (4-view turnaround: front, rear, left, right).
- **Never put a real brand or model name in the prompt** (not "Audi A4", not "like a BMW X5"). Describe only the class and real-world size, e.g. "mid-size four-door saloon, about 4.75 m long, 1.84 m wide, 1.43 m tall, 2.82 m wheelbase". Naming the real car is what pulls in the grille and light signatures seen in the current sheets.
- Use a class table (below) for the size numbers; the real car only gives the class average, never its look.
- Prompt add-on that helps: "grille: a [shape from the safe list below]; headlights: [shape]; tail lights: [shape]".

Safe, generic shapes to pick from (mix them, do not copy a brand):
- Grille: low wide slot, thin full-width bar, trapezoid mesh opening in the lower bumper only, closed panel (EV look), two small separate slots under a body-colour bar, horizontal stacked louvres inside a rounded rectangle.
- Headlights: simple rectangle with one LED strip, thin bar joining both lamps, round lamps, split lamps (thin upper DRL, main lamp lower), C-shape or dot-row DRLs of our own.
- Tail lights: full-width bar with our own pattern, vertical stacks at the corners, simple rectangles, a row of dots.

## Stage 2: IP sanitising pass

**Who checks:** Claude does a first pass and writes the per-car list (like the one below); **Matej signs off** each sheet. Before a commercial launch, an IP lawyer reviews the whole garage (already on the legal to-do list). Not legal advice.

**What must change (checklist, every car):**
- [ ] Grille: not a brand's signature shape (no single-frame octagon, no double kidney, no spindle, no tri-arrow etc.). Use one from the safe list.
- [ ] Headlight graphic: no brand's DRL signature (no Audi-style stepped/dotted LED rows, no BMW "angel eyes"/twin hockey-stick, no Volvo "Thor hammer").
- [ ] Tail-light graphic: no brand's signature pattern or full-width bar copied from a real model.
- [ ] Badges and logos: none; at most a simple abstract shape of our own. No four rings, roundel, star, letters, model numbers.
- [ ] Names: fictional name and fictional maker; no real, reversed, misspelled or sound-alike names.
- [ ] Body lines: no single real model's exact side profile; change at least two of: roof line / C-pillar shape, window graphic (DLO), shoulder line, bumper and side sill shapes.
- [ ] Other signature cues: BMW "Hofmeister kink" C-pillar and front-wing "air breather" vents, Audi "tornado line" and quattro wheel-arch blisters, brand-typical wheel designs, exhaust styles that copy a model (e.g. trapezoid twin tips of a specific trim).
- [ ] Silhouette test: show the sheet to someone without context; if they name a brand or model, it fails.
- [ ] Files: no brand names in shipped file names, node names, metadata or UI. Internal reference folders can keep real names, nothing ships from them.

**Fictional identity:** every car gets a fictional maker + model name before modelling (e.g. maker "Vanta", model "Nomad"). Codename = file name (`vanta-nomad`). Names are checked against a quick web search and the EUIPO/WIPO databases so we do not hit another real brand by accident.

## Per-car change list (sheets of 2026-12-16)

Reference sheets in `/mnt/project-files/car-references/audi/` and `/bmw/` (Matej's project files, not in the repo). Findings from looking at all 19 sheets:

### Audi sheets

| Sheet | Status | Changes needed |
|---|---|---|
| A1 (`ref-01` hero + turnaround) | Generic, OK | Keep. Small check: twin-angled headlights with a thin bar are fine. No badge. Give it a fictional name. |
| A2 | Generic, OK | Keep (boxy city car, own lamps). The small rectangle on the hatch must stay an abstract shape, never a logo. |
| A3 | Mostly generic | Hexagonal mesh grille is borderline, make it lower and wider or a slot. Fine otherwise. |
| A4 | **Change** | Big single-frame grille with horizontal slats → replace with a low slot + lower-bumper mesh. Headlights with the stepped LED signature → our own lamp shape. Tail lights with Audi-style segments → own pattern. Side profile is very close to a real A4 saloon → change C-pillar and the sharp shoulder line. |
| A5 | **Change** | Single-frame grille, Audi LED headlight hook, full-width coupé tail bar with the segmented lamps, the A5 Sportback roofline. Change grille, both light graphics and the roof/tail shape. |
| A6 | **Change** | Same single-frame grille and light signatures as A4/A5; trapezoid twin exhausts. Change grille, lamps, exhausts; alter window graphic. |
| Q3 | **Change** | Octagonal single-frame grille, Audi Q headlights and tail lights, Q3 Sportback coupé-SUV roof. Change grille, lamps, rear roof. |
| Q5 | **Change** | Same Q-family grille and lamps; coupé-SUV tail close to Q5 Sportback. Change grille, lamps, tailgate. |
| Q7 | **Change** | Same Q-family grille, lamps, trapezoid exhausts. Change grille, lamps, exhausts; alter D-pillar. |

### BMW sheets

| Sheet | Status | Changes needed |
|---|---|---|
| 2 Series | **Wrong styling, regenerate** | Came out with the Audi single-frame grille and Audi lights (looks like the A5 sheet). Regenerate with the class prompt (compact coupé) and a safe grille. |
| 3 Series | **Wrong styling, regenerate** | Audi grille + lights (looks like the A4/A6). Regenerate as a generic compact saloon. |
| 4 Series | **Wrong styling, regenerate** | Audi grille + lights, A5-like coupé. Regenerate. |
| 5 Series | **Wrong styling, regenerate** | Audi grille + lights. Regenerate as generic executive saloon. |
| X1 | **Wrong styling, regenerate** | Audi octagonal grille + lights (looks like the Q3). Regenerate as generic compact SUV. |
| 7 Series | **Change** | Huge double kidney grille (one of BMW's most protected marks) → must go. Twin-element headlights, "air breather" vent behind the front wheel (blue vertical mark), Hofmeister-kink C-pillar → change all three. |
| X3 | **Change** | Double kidney grille, BMW-style twin LED headlights, L-shaped tail lights, Hofmeister kink. Change grille, both light graphics, C-pillar. |
| X5 | **Change** | Double kidney grille, twin headlights, X5 tail-light shape, front-wing air breather. Change grille, lamps, remove vent. |
| X7 | **Change** | Large double kidney grille, thin twin headlights, full-width tail bar of the X7, front-wing air breather. Change grille, lamps, tail bar, remove vent. |

Shared notes for all sheets:
- The neon-blue accents on bumpers and sills are our own style (from `design-style.md`) and are fine, but use them on 1–2 cars per class, not everywhere, or every car looks the same.
- The 5-twin-spoke rims on most sheets are generic enough; vary them per car (own wheel set, see rig spec).
- Many sheets share one body under different names (e.g. A5 ≈ 2 Series ≈ 4 Series). For the garage we want **clearly different silhouettes per class**, not 19 near-identical saloons.
- Real model names are in the file names only for Matej's internal sorting; rename to codenames when a sheet passes stage 2.

## Stage 3: 3D generation (open source first)

Image-to-3D tools checked 2026-12-16 (licences change, re-check before use):

| Tool | Licence | Input | Notes |
|---|---|---|---|
| **TRELLIS.2** (Microsoft, 4B) | MIT | 1 image (multi-image via its pipeline) | Best open-source quality today, PBR textures, GLB export. Needs an NVIDIA GPU with 24 GB+ VRAM (cloud GPU or HF Space). |
| **TRELLIS** (v1) | MIT | 1 or several images | Lighter, multi-image mode fits our 4-view sheet. |
| **InstantMesh** (TencentARC) | Apache 2.0 | 1 image → multi-view → mesh | Older, lower detail, runs on ~16 GB. |
| **TripoSR** (Stability + Tripo) | MIT | 1 image | Very fast, low detail; good for quick blockouts only. |
| Hunyuan3D 2.x (Tencent) | Tencent community licence | 1 or multi-view | **Not usable here**: the licence excludes the EU, UK and South Korea. |
| Stable Fast 3D / SPAR3D | Stability community licence | 1 image | Free under 1 M USD revenue, not open source. Fallback only. |
| Tripo (tripo3d.ai, web) | Commercial service | 1 or multi-view | Matej mentioned it. Not open source; commercial rights depend on the paid plan, check terms before use. Good quality, easy. |
| Blender (manual or AI blockout + manual) | GPL (outputs are ours) | the sheet as image planes | Always used for clean-up. Fully manual low-poly modelling from the 4-view sheet is the most controllable and the cleanest for our low-poly style. |

Recommended route (open for Matej's choice):
1. Split the clean sheet into 4 images (front, rear, left, right).
2. Generate a mesh with TRELLIS.2 (or TRELLIS multi-image) from the 3/4 hero or front + side.
3. **Blender clean-up is mandatory**: AI meshes are dense, melted and have baked-in wheels. Retopologise / decimate to the budget, rebuild wheels as separate standard wheels, cut out glass/lights as their own meshes, mirror for symmetry, flat-shade panels to match the low-poly look.
4. Bake or repaint textures into the material slots of the rig spec (paint mask, not baked colour).
5. A Blender Python script (to write later, `tools/car_rig_check.py`) checks the rig spec and exports the GLB.

### Low-poly fast route (Matej 2026-12-17; closed 2026-12-24: tested with a car, not used, buildings not tested separately)

A quicker, fully local alternative to step 2–3 above, for cars **and** buildings:

1. **Picture**: a photo or drawing of the car/building (for cars: an IP-cleaned sheet from Stage 2, never a real model).
2. **Image → 3D locally**: run InstantMesh (Apache 2.0) with Python on the local GPU (~16 GB VRAM). Output: a dense `.glb` (tens of thousands of polygons).
3. **Automatic low-poly**: a small Python script with Trimesh decimates the mesh in one go, e.g. 50 000 → ~400 polygons (`mesh.simplify_quadric_decimation(face_count=400)`, needs the `fast-simplification` package), then exports `.glb`.
4. **Result**: an angular, faceted low-poly model in our style that loads fast and keeps 60 FPS with many vehicles on the map.

Notes for the test:
- ~400 polygons fits NPC traffic, far LODs and background buildings; the player car budget above (≤ 15 k LOD0) allows much more detail, so try a few targets (400 / 1 500 / 5 000) and compare the look.
- Decimation keeps wheels baked into the body; for drivable cars the wheels still have to be split off as separate standard wheels (rig spec, Stage 4), the rest of the car can stay as decimated.
- Run the finished GLB through the same `gltfpack` compression and, once written, the rig validator.
- Script to keep in the repo later: `tools/lowpoly.py <in.glb> <out.glb> --faces 400`.

Honest expectation: AI gives a blockout in minutes, but turning it into a clean, rigged game car is still 1–3 h of Blender work per car. Simple low-poly cars may be faster to model directly from the sheet.

## Stage 4: standard car rig spec

Every car GLB follows this, so the game code can load any car without special cases.

**Units and axes**
- 1 unit = 1 metre, real dimensions of the class (length, width, height, wheelbase, track, wheel radius within ±3 % of the class table).
- glTF / three.js space: +Y up, **nose points to −Z** (game heading 0 = north = −Z), +X = car's right. In Blender before export: nose to +Y, Z up (the glTF exporter converts).
- Root origin: on the ground plane (y = 0), centred left-right, midway between the axles.
- Apply all transforms (scale 1, rotation 0) before export.

**Node tree (names are fixed)**
```
car_root                      (empty, origin as above)
├─ body                       (paint + trim + glass; may be split in damage parts below)
│  ├─ part_bumper_f, part_bumper_r, part_hood, part_trunk,
│  │  part_door_fl, part_door_fr, part_door_rl, part_door_rr,
│  │  part_mirror_l, part_mirror_r, part_fender_fl …   (damage-ready, optional per LOD)
├─ wheel_fl, wheel_fr, wheel_rl, wheel_rr
│     (each: own pivot at the hub centre, rotation axis = local X, tyre + rim, nothing else)
├─ spare                      (optional spare tyre, e.g. on an SUV tailgate: static, never spins/steers)
├─ light_head_l, light_head_r          (emissive, white)
├─ light_tail_l, light_tail_r          (emissive red, always on at night)
├─ light_brake_l, light_brake_r, light_brake_c   (emissive red, on when braking)
├─ light_reverse_l, light_reverse_r    (emissive white, on in reverse)
├─ light_ind_fl, light_ind_fr, light_ind_rl, light_ind_rr   (emissive amber, blink)
├─ glass                              (one mesh, own material)
├─ socket_exhaust_l, socket_exhaust_r (empties: smoke/flame position)
├─ socket_headlight_l, socket_headlight_r (empties: where the spot lights sit)
├─ socket_driver                      (empty: in-car camera)
└─ collider                           (optional simple box/hull, hidden; else game uses halfL/halfW)
```
- Wheels are found by name, so the code no longer needs per-car wheel positions (today `buildSupercar` hard-codes them). Front wheels steer around local Y, all four roll around local X. `spare` is excluded from both.
- Lights are separate meshes so the game can toggle them (brake, reverse, indicators, hazard) and so night mode needs no extra point lights.
- Damage-ready: `part_*` meshes can be dented (vertex offsets), knocked loose or swapped to a damaged variant. Minimum for the first cars: bumpers, hood, doors; more later.

**Materials (fixed names)**
- `paint` — the repaintable body colour (see stage 6).
- `paint_2` — optional second paint zone (roof, stripes, mirrors) for two-tone.
- `trim` (black/dark grey plastic), `chrome`, `glass`, `rim`, `tyre`, `light_white`, `light_red`, `light_amber`, `interior` (dark, simple).
- Maximum 8 materials per car, shared textures where possible.

**Budget (player car / NPC LOD)**
- Player car LOD0: ≤ 15 k triangles incl. wheels; LOD1 ≤ 5 k; NPC version ≤ 3 k (today's Kenney/KayKit NPCs are 1–2 k).
- Textures: one 1024² atlas (512² for NPC), or flat colours with no texture at all for the low-poly look; KTX2/WebP if textures are used.
- GLB compressed with meshopt, same rule as the kit assets: `gltfpack -cc -ce ext -noq -tr -kn -km -ke` (`-kn` keeps our node names, `-km` keeps material names). Target ≤ 300 KB per car GLB.
- Shadow casting on body + wheels only.

**Validator (to write):** a small script (Node or Blender) that loads the GLB and checks node names, wheel pivots, axes (nose −Z), size vs. class table, triangle count, material names and file size. A car only enters the game when it passes.

## Stage 5: stats

Physics stays in `CAR_SPECS` (today: `vmax, a0, aExp, brake, aLat, driftYaw, kick, steerHi, steerLo, fragile, gearScale, halfL, halfW, mass`) and economy in `CAR_ECON` (`tank, lpkm, repair, upMul`). Proposal: one car table entry per car that holds both plus identity:

```js
'vanta-nomad': {
  name: 'Vanta Nomad', class: 'compact-suv', model: 'assets/cars/vanta-nomad.glb', price: 24000,
  // physics (same meaning as CAR_SPECS today)
  vmax: 205 / 3.6, a0: 5.2, aExp: 1.8, brake: 11, aLat: 10.2, driftYaw: 1.4, kick: 0.85,
  steerHi: 0.47, steerLo: 0.11, fragile: 0.95, gearScale: 0.95, mass: 1550,
  // halfL, halfW: read from the GLB bounding box (no manual numbers)
  // economy (same meaning as CAR_ECON today)
  tank: 55, lpkm: 1.05, repair: 450, upMul: 1.2,
  paints: ['#d8dde3', '#1e2a3a', '#b3261e', …], defaultPaint: 0
}
```

**Shown in the UI** (garage, car picker, website later), all derived from the physics numbers so they can never disagree with the drive:
- Top speed in km/h (`vmax`).
- 0–100 km/h in s: measured once per car with the existing physics test hook (`__WD_STEP`) and stored, not guessed.
- Handling 0–10 (from `aLat`, `steerHi`, `driftYaw`).
- Braking 0–10 (from `brake`) or 100–0 km/h distance in m.
- Mass in kg, fuel use in l/100 km.
- Bars compare to the best car in the garage; upgrades (`careerMods`) show as a second, lighter bar segment.

## Stage 6: repaint

- The `paint` material is the only colour the player changes; the game sets `material.color` (and optionally metalness/roughness for matte / metallic / pearl finish).
- If the car has a texture, the paint area must be **white/greyscale with detail only in shading**, so tinting gives a clean colour (no baked colour in the paint texture). Logos and stickers, if any, go on a separate decal mesh, never in the paint texture.
- Each car clones its paint material on spawn so repainting one car (or NPC variation) never changes another.
- NPC traffic uses the same slot for random real-world car colours (mostly white, grey, black, silver, blue, some red).
- Paint shop (later): at garages, costs money, preset palette per car + free colour picker unlocked by Tycoon skill; saved per car in the career save (cloud-mergeable, like `wd-career-v1`).

## Class table (real-scale guide, generic class averages)

| Class | L × W × H (m) | Wheelbase | Wheel Ø | Mass |
|---|---|---|---|---|
| City car | 3.6 × 1.65 × 1.50 | 2.40 | 0.60 | 950 kg |
| Compact hatch | 4.1 × 1.75 × 1.45 | 2.55 | 0.63 | 1250 kg |
| Compact saloon | 4.7 × 1.82 × 1.44 | 2.80 | 0.66 | 1500 kg |
| Executive saloon | 5.0 × 1.90 × 1.48 | 3.00 | 0.70 | 1800 kg |
| Coupé | 4.7 × 1.85 × 1.38 | 2.80 | 0.68 | 1600 kg |
| Compact SUV | 4.4 × 1.85 × 1.62 | 2.67 | 0.70 | 1600 kg |
| Mid SUV | 4.7 × 1.92 × 1.67 | 2.86 | 0.74 | 1900 kg |
| Large SUV | 5.1 × 2.00 × 1.78 | 3.00 | 0.78 | 2300 kg |
| Supercar | 4.5 × 1.98 × 1.20 | 2.70 | 0.70 | 1450 kg |

## Choices for Matej

1. **3D route:** TRELLIS.2 (open source, needs a rented GPU or a free HF Space) vs. Tripo (paid, not open source, easiest) vs. manual low-poly in Blender from the sheet. Recommendation: try TRELLIS.2 on 1–2 cars and compare with a manual Blender model before committing.
2. **Where the GPU runs:** own PC with a 24 GB NVIDIA card, a rented cloud GPU (roughly a few € per hour), or public HF Spaces (free, queues, check terms).
3. **Regenerate or edit:** for the 13 sheets that need changes, regenerate with the class-only prompt (recommended, the 5 Audi-styled BMW sheets need it anyway) or paint over the grille/lights by hand.
4. **Garage size and classes:** which classes and how many cars for the first set (suggestion: 6 cars, one per class: city, hatch, saloon, coupé, SUV, supercar).
5. **Fictional maker names:** one fictional maker per "brand family" or one name per car.
6. **Damage depth:** dents only, or detachable parts (bumpers, doors, hood) from day one.
7. **Look:** flat colours without textures (lightest, matches the kits) or a small texture atlas.
8. **Paint:** presets only, or free colour picker; matte/metallic finishes yes/no.
9. **NPC traffic:** later replace the Kenney NPC cars with our own cars (lower LOD) or keep Kenney for traffic.

## First car: Orvan Quartermile 48V8 (2026-12-23)

- **Files:** `tools/cars/quartermile/build.py` (whole model as code) → `assets/cars/orvan-quartermile-48v8.glb`, menu picture `.webp` beside it.
- **Rebuild:** `pip install bpy` (Blender as a Python module, from PyPI), then
  `python tools/cars/quartermile/build.py --out q.blend --glb q.raw.glb` and
  `npx gltfpack -i q.raw.glb -o assets/cars/orvan-quartermile-48v8.glb -cc -ce ext -noq -tr -kn -km -ke`.
- **Size:** 4.80 m long, 1.92 m wide without mirrors, 1.39 m high, wheelbase 2.90 m. 13,870 triangles, 24 meshes, 210 KB, no textures.
- **Against the sheet:** outline overlap 0.86 front, 0.80 rear, 0.89 side (bounding boxes aligned). The sheet does not agree with its own prompt:
  its side view is 3.2 times as long as high, 4.80 × 1.38 m is 3.5 times. The real-size figures won.
- **Changed for IP** (ip-review.md): no vent behind the door, one offset stripe pair, slim light band with a big lower intake instead of the retro grille,
  one-piece side window, stepped tail lights, twin-spoke wheels. **Matej still signs off the look; a lawyer check comes before a commercial launch.**
- **Source record:** Matej's own generated sheet `orvan-quartermile-48v8-turnaround-01.png` + our Blender code. No third-party meshes or textures.
- **Rig used by the game** (`buildModelCar`): nodes `body`, `glass`, `wheel_fl/fr/rl/rr`, `light_head_*`, `light_tail_*`, `light_brake_*`, sockets. Not yet: indicators, reverse lights, loose parts, repaint.
- **Add the next car:** build the GLB with the same node names, add one `CAR_SPECS` entry with `model` + `img`, one `CAR_ECON` entry. Ids: at most 12 characters a–z/0–9 (multiplayer rule).

### Same car with InstantMesh (2026-12-23)

Ran on the CPU of the cloud container, about 11–13 minutes per car (`tools/cars/instantmesh/run_cpu.py`). Picture:
`/mnt/project-files/world-drive-assets/cars/orvan-quartermile-48v8/blender-vs-instantmesh.png`.

| | Blender (code) | InstantMesh, sheet side view | InstantMesh, three-quarter picture |
|---|---|---|---|
| Triangles | 13,870 | 222,542 | 236,810 |
| Shape | exact, real size | good silhouette | body good, rear roof line wrong |
| Surface | clean panels | wavy | wavy |
| Front / rear | as designed | invented; stripes and lights lost | light band and grille shape kept, stripes blurred |
| Wheels, lights, glass | separate parts | melted into the body | melted into the body |

Reduced side-view mesh: 5,000 triangles still reads as a car, 1,500 is lumpy, 400 collapses. It also copies the look of the picture,
so an un-cleaned sheet brings its IP problems along. **Conclusion:** Blender for every car the player drives; InstantMesh for quick shape
studies. For low-poly traffic, a reduced version of the Blender cars will look better than a reduced InstantMesh mesh.

## The whole range and our own traffic (2026-12-23)

- **Files:** `tools/cars/kit/orvan_kit.py` (shared builder), `specs.py` (figures and shape of every car), `build.py <id>` (one car to drive), `traffic.py` (all traffic).
- **Cars to drive:** 15 more, 7,600–10,100 triangles, 122–162 KB each, loaded only when somebody drives one. Command as for the first car.
- **Traffic:** `assets/cars/traffic.glb`, 25 vehicles in one file (37 since "Traffic by continent" below): a light version of every Orvan car plus taxi, police, van, ambulance, box lorry, flatbed, bin lorry, fire engine, tractor.
  Pack with `gltfpack -cc -ce ext -vp 13 -vn 8 -vc 8 -kn -ke` (small numbers instead of floats: 718 → 313 KB). No textures: colours sit in the corners, paint is its own white part that the game tints per car.
- **Sheet changes for IP:** no ring-shaped lamps, Milestone with a low wide slot, Getaway with a two-part tail light, Overdrive and Surge with plain dark lamp housings and own air intakes, Basecamp with pillars in body colour, Turnpike with a smoother roof and simple tail rectangles, Velocity without the wing vent. Matej still signs off the looks.
- **Light copy as stand-in:** until a full model has loaded, the light traffic version of the same car is shown (own car and other players).

| Traffic, measured in the same city street | Old (Kenney + KayKit) | New (own) |
|---|---|---|
| Download | 21 files, 662 KB + 2 textures | 1 file, 313 KB, no textures |
| Triangles per car (weighted by share) | 1,982 | 1,472 |
| Graphics memory for shapes | 1,234 KB | 984 KB |
| Draw calls for all traffic | 2 | 3 (body, glass, lamps) |
| 60 cars, drawing (software renderer) | 77 ms | 75 ms |
| 60 cars, main thread | 0.22 ms | 0.23 ms |

**Voxels?** Not a saving here: the cars already are plain low polygon models without textures. A voxel car needs more triangles for the same outline and would not fit the street around it.

**Car ids stay fixed** (saves, multiplayer): hop36 wander39 route43 trail44t way47 outpost47t getaway48 base51t mile49 land51 turn52v8 inter50v8 q48v8 surge44s velo46s over48s.

## Rounder cars on springs (2026-12-24)

- **Shape:** `fillet()` and `ROUND` in `orvan_kit.py` round the body along its length, sides and top; `fold` pulls the nose and tail in. The boolean cut tries EXACT, then MANIFOLD, then FLOAT: check that the shell is still there after a build. Lamps are cast onto the finished skin, so they follow the shape.
- **Size:** cars to drive 11,600-19,100 triangles, 150-255 KB each. `traffic.glb` 717 KB (was 313): every vehicle is in it twice, `<id>.*` near (about 2,550 triangles) and `<id>far.*` (about 1,450). The game switches at 48 m, phones at 32 m.
- **Springs:** `buildModelCar` puts everything except the wheels in `g.userData.sprung`; `suspTick` moves it. This is only a picture: `drive.roll/pitch` do not feed back into the driving. New parts on the body (plates, spoilers) must be attached to `sprung`, not to the car.
- **Height:** the drawn road lies 0.20 m above `groundY` (`ROAD_TOP`). `carLift()` / `onRoadTop()` put cars, skid marks and the race arch on it.
- **Wheels:** `turnWheels` rolls them, `CL.wheelStep` caps the shown turn at 0.3 of a spoke gap per picture (more looks like standing still or running backwards), `CL.wheelBlur` fades in a smooth disc. A new rim style needs its spoke count in `MODEL_SPOKES` / `LOOK_SPOKES`. `dentCar` must never touch wheel meshes (they wobble) and dents at most 5 cm around a wheel.
- **Menu pictures:** `tools/menu/gen.js` with `car.html` makes the large, hero and list pictures.

## Regional lines: Europe, Asia, America (2026-12-28)

- **What:** 30 cars, per region eight from small to big and two one-offs (`X`). `P` = pickup, the rest of the code as before. Names are places on a journey; all of them were only looked up on the web, no trademark search (class 12) yet. Look and names need Matej's sign-off, a lawyer before a commercial launch.
- **Rule for the look:** mix proportions and details that are typical for a region (narrow kei bodies, chrome bumpers and whitewalls, two-tone paint, rally lamps, plate shapes, side markers), never the face, lamps or a signature line of one real car.
- **Files:** `tools/cars/kit/regions.py` (30 specs), `parts.py` (factory parts and regional details), `orvan_kit.py` (load bed, two-tone paint, contrast roof). Build: `python3 tools/cars/kit/build.py <id> … --glb <folder>/{}.glb`, then `npx gltfpack -cc -ce ext -noq -tr -kn -km -ke`, then `node tools/menu/gen.js cars orvan-<id> …` for the pictures.
- **Factory parts** are own nodes `own_e` (spoiler), `own_b` (front), `own_d` (rear), `own_k` (sides), `own_h` (bonnet), `own_o` (arches), `own_q` (roof). The game hides one when the player fits another part in its place or picks "None". `own_x` = extras that always stay and do not count when the body is measured (aerial, spare wheel). List them in `OWN_PARTS` (carparts.js).
- **Second colour:** material `accent`. It takes the player's second colour.
- **New car =** row in `CAR_SPECS` with `region` (and `like` = traffic car shown while the model loads, only for cars that are not in `NPC_TYPES`), face in `faces.py`, voice in `VOICE_OF`, plate in `PLATE_AT` (printed by build.py), spokes in `MODEL_SPOKES`, parts in `OWN_PARTS`, list on the website.
- **Size:** 13,000 to 19,700 triangles, 7.2 MB for all 30, a car is only loaded when somebody drives it.

### Regional faces (2026-12-28)

- **Files:** `tools/cars/kit/faces.py` holds nose and tail of all 30 cars as a list of pieces (`grille`, `lamp_eu`, `tail_as`, `letters`, `emblem` ...); `regions.py` keeps body, windows, wheels and parts.
- **Europe:** wide framed grille with thin slats and one bright bar, slim dark lamps with two light hooks, corner intakes, L-shaped tail lamps with short slanted brake lamps, square twin exhausts.
- **Asia:** needle-thin lamps that open to the corner, joined by a bright line, big open mouth below, silver hooks and a second lamp low in the corners, light band across the tail with a C at each end.
- **America:** tall upright grille with one heavy bar or the name in block letters, stacked square lamps in a light bracket with amber inside, big block tail lamps, name on the tailgate.
- **Never:** badge, split oval pair, one-piece hexagon frame, star, crossed bow, three upright tail bars, shield brackets beside the mouth, wing-shaped line under the lamps, four round tail lamps on a coupé. The Orvan sign is a flat bright capsule.
- **How it is drawn:** `Car.ribbon` (line with mitred corners) and `Car.patch` (plate with any outline) lie on the finished skin, so they follow every curve. They go into `own_x`. Points are parts of the half width and the height, line widths in metres. Keep lamps inside x = 0.92, on wide rear wings 0.84, else the end folds round the corner.
- **Rebuild all:** build.py for the cars, traffic.py, gen.js for the pictures, then compare the printed `PLATE_AT` with carlook.js (front and rear plates of the cars with chrome bumpers are set by hand).

### Traffic by continent (2026-12-28)

- `traffic.glb`: 37 vehicles, 1.15 MB, about 2,650 triangles near and 1,570 far. `traffic.py` takes every regional car that is no one-off, with its face and up close its spoiler, plus `taxieu/taxias/taxius` and `poleu/polas/polus`.
- `regionAt(lat, lon)` in `sides.js` (source `tools/sides/sides.tpl.js`) gives europe, asia, america or ''. Test: 99 places in world-drive-tests/regional-cars/regions-test.mjs.
- `NPC_TYPES`: `r` = home of a private car, `at` = only drives there, neither = everywhere. `npcTable(region)` turns the shares into the mix (`NPC_HOME` 0.8, `NPC_PRIVATE` = weight of private cars next to working vehicles). A car keeps its type until it is placed anew on another continent.

### Brands (2026-12-29)

- Valdren = Europe, Hoshira = Asia, Dakhorn = America, Universal = the first 16 cars ("World"). "Orvan" is history: it is still in file names (`orvan-<id>.glb`), the kit's name and older notes, never in the game or on the website.
- `CAR_BRANDS` in index.html (label = brand + model, `short` = model), the same list as `BRAND` in site/index.html, `NAMES` in tools/cars/kit/faces.py for the letters on grilles and tailgates.
- Signs: `signs()` in faces.py, same outlines as `BRAND_SIGN` in index.html. Valdren two uneven bars, Hoshira half a sun over a line, Dakhorn a keystone with a slot. Universal has a U in the menus, nothing on the cars.
- Saves and online players use the car id, so a brand can be renamed: change the lists, rebuild the regional cars, traffic.glb and the menu pictures if the letters change.
- Names web-searched only (no car maker found), no trademark register checked. "Universal" is a common word and some parts and tyre firms use it, so it can hardly be protected.

### Bodies from a measured shape (2026-12-29)

- **What:** the 16 Universal cars. A rough 3D shape is made from the concept sheet with TRELLIS.2 (MIT licence, shape only, never shipped). `scan.py` measures it into four height maps (`scans/<id>.npz`: side, top, front, rear) and builds our own clean body from them. Wheels, arches, windows, lamps, grille and parts are ours; the shape only gives the skin. Never use a generator whose licence excludes the EU.
- **Settings:** `SCAN` in `specs.py`, on top of the old spec of the car. `size` (width `None` = measured), `axle_u` and `wheel_d` from the shape, `ws` / `rw` / `glass` windows, `masks` = boxes left out of a map (bonnet scoops, wings, exhaust housings), `rim` / `rim_r` smooth the nose / tail edge, `bumper_f` / `bumper_r` black bumper up to that height, `well` = how far the wing above a wheel is evened out (small for low bonnets).
- **Measure a new shape:** `python scan.py shape.npz scans/<id>.npz`, then `build.py <id> --glb raw.glb`, gltfpack as usual. Put nose, size and wheel radius into `add(...)` in index.html, the plate line into `PLATE_AT` in carlook.js, run gen.js for the pictures.
- **Traps:** wheel wells are cut with a boolean. If the cutters stay on the car (black drums over the wheels), scan.py tries the next solver and prints `WELLS`. A tail plate between low lamps needs a hand-set height. Look at every car with plates and parts, front and rear.
- **Quartermile:** now in `specs.py` like the others, `tools/cars/quartermile/build.py` is only history. Its file name stays `orvan-quartermile-48v8.glb`.
- `carparts.js`: a boot lid counts as one when it lies 0.3 m or a fifth of the car's height below the roof, else wings of low cars land on the rear window.
