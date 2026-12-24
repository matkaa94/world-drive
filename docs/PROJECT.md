# World Drive — agent start

Hand this file to a new agent. Read `docs/improvements.md` next. Art and image prompts: `docs/design-style.md`. Car models (IP rules, 3D pipeline, rig spec, stats, repaint): `docs/car-pipeline.md`. **Release notes: `docs/release-notes.md`, every push adds a "## Next" section (rules at the top of the file).** Public progress list: `docs/roadmap.md` (tick items there when they ship). Whenever you change `docs/roadmap.md`, also refresh Matej's pinned copy `/mnt/project-files/world-drive-todo.md` (project files) with `tools/todo-copy.sh`. Do not dump secrets.

## What it is

World Drive is a browser driving game over real OpenStreetMap streets. You spawn in Vienna and can drive anywhere OSM + terrain tiles reach. One HTML file, no bundler.

## Live and remotes

| Role | URL |
| --- | --- |
| Play | https://matkaa94.github.io/world-drive/ |
| Website | https://matkaa94.github.io/world-drive/about/ |
| GitHub (only source) | https://github.com/matkaa94/world-drive |

A push to `main` or a `claude/*` branch goes live through `.github/workflows/pages.yml`. The deploy guard refuses a commit that does not contain the live one: merge that one first. This repository starts at version 1.52 (version = run number + 151). Start new work from the live commit, `version.txt` on the site names it.

## Spawn

Ringstraße, Vienna city centre.

- **48.2024 N, 16.3695 E** (`DEFAULT_START` in `index.html`)
- Heading 0 = north (−Z)
- **1 world unit = 1 metre**

Helpers in the page (not always on `window`): `__WD_GOTO_NAMED`, `__WD_DRIVE`, `__WD_STATE`, `__WD_REGION_BYTES`, `__WD_PROBE_OVERPASS`, `__WD_HITCH_WATCH`, `__WD_WATCH_JUNC`, `__WD_JUNCTION`.

## Stack

Single file: `index.html` (Three.js r187 + Cannon-es, CDN).

| Piece | What |
| --- | --- |
| OSM Overpass | Roads, buildings, tags. Endpoint rotation + OSM API 0.6 XML fallback |
| IndexedDB `wd-osm-v2` | Chunk cache |
| AWS Terrarium z15 | Height (`R*256 + G + B/256 - 32768` m) |
| ESRI World Imagery | Satellite **surface only** on the terrain mesh |
| Kenney kits | Instanced extras; uniform `setScalar` — never stretch |
| OSRM | GPS path |

Chunks: **200 m**. Load radius 600 m, drop 1200 m, cache max 64 chunks.

## Prefs (always)

- **OSM tags are the source of truth.** Kits decorate; they do not invent geometry that contradicts tags.
- **Uniform kit scale only.** Never non-uniform stretch to a footprint.
- **Satellite = ground texture.** Never a building or facade.
- **Mapillary removed** (2026-12-15, Matej: won't be used in game). Old code is in git history.

## Architecture (workers / stream / lookahead)

Main thread owns the car, Cannon, Three scene, NPCs, and HUD.

- **`ensureGeoWorker`** — web worker builds OSM mesh/job payloads off the main thread so Overpass JSON parse + triangulation does not hitch the drive loop as hard.
- **`streamTick`** — each tick: terrain around the car (700 m, skip-if-exists, max 3 create jobs), drop far terrain, then `lookaheadKeys()` for OSM chunks.
- **`lookaheadKeys`** — current 200 m cell + 3×3 neighbors + 2 cells ahead in heading (and shoulders) + first GPS path cells. Sorted by heading so the road in front loads first. D-pad uses the same lookahead.
- **`requestStreamChunk`** — Overpass bbox for that 200 m tile → cache → worker → instantiate. Placeholders until `ready`.
- **Road spatial grid** `ROAD_CELL = 80` — nearest-road / on-carriageway / NPC clip query nearby cells instead of scanning all `roadIndex`.
- **Clip cache** — keyed on `extraRoads` identity, not `roadIndex.length` (length-only keys went stale when extra roads were swapped in).
- **Buildings** — `bldArrays` (worker + main) → 2 meshes per chunk, real OSM footprints, no clipping. Kit swap off by default.
- **NPCs (2026-12-14)** — lane graph `tgBuild` + IDM; see improvements.md "Claude pass". Older notes: OSM way rails. `hopTraffic` at path ends onto a nearby arterial. Lights: kind 0 traffic_signals (N–S vs E–W, 24 s cycle), 1 stop, 2 give_way, 3 crossing. `npcMayEnter` yield + slot. `remainingOnPath` plus nearest control 12 m ahead (mid-block lights).
- **Live cap** — `trafficCount = 14 + 36 * vol` (~47 at Vienna morning peak). High mode 48. Far NPCs skip heavy work.

200 m tiles are a **payload / mesh / lookahead** budget, not an OSM accuracy claim. A 1000 m Overpass bbox was ~1.43 MB and ~38 s — do not make that the default. A 600 × 600 m window is ~25 KB packed OSM (gzip ~6 KB) plus ~1.1 MB sat + terrain; kits ~1.86 MB shared.

## Known problems

- **Overpass 429 / 504 / CORS** — rotate endpoints, fall back to OSM XML, rely on IndexedDB. A cold area can still stall.
- **Hitch ~1 s** — first stream into a new area. Software Swiftshader in Cloud Agents is ~20 FPS; pump is often 8–25 ms. Real GPU is smoother. Do not treat Cloud FPS as the live-user number.
- **Software ~20 FPS** — expected on Swiftshader; not a game-logic regression by itself.
- **Junction F/B history** — hop-fail used to U-turn; every face used to go on green together. Lights / yield / slot shipped; still watch junctions if cars bunch or reverse.
- **Kit AABB corners** (only relevant with `__WD_KITS_EVERY = true`) — street-clear clips the kit AABB against the **nearest** road. Corners can still sit on the carriageway because the footprint is not tested against every nearby segment.

## Do-not-do list

- Do not stretch kits (`setScalar` only).
- Do not use satellite as walls or facades.
- Do not override OSM tags with kit heuristics.
- Do not ship 1000 m tiles as the default chunk size.
- Do not dump secrets, Origin x-access-tokens, `MAPILLARY_CLIENT_TOKEN`, or other app-bind values into git or chat.
- Do not deploy production from GitHub; Origin is the deploy remote.
- Do not “fix” only one brown facade at a test street — if buildings sit on the road, find the general cause (last time: kit AABB + nearest-road clip).
- Do not rewrite git history on Origin `main`.
- No map data of a fixed place in the page or in `assets/`: the start area is live OSM like everywhere else.
- New kit GLBs: compress with `gltfpack -cc -ce ext -noq -tr -kn -km -ke` (GLTFLoader has the Meshopt decoder).

## Layout

```
index.html          game (almost everything)
docs/PROJECT.md     this file
docs/improvements.md live vs later vs leftovers
docs/roadmap.md     public Done / In progress / Planned list (shown on the website)
docs/design-style.md shared art style + AI image prompt templates (cars, later buildings/props)
site/               promo website, deployed to /world-drive/about/
README.md           short play + pointer here
```

## Verify

Play https://matkaa94.github.io/world-drive/. Local: static-serve `index.html` (this environment has used port 4174 when 4173 hung). Drive a city street, then a signalized junction. Check OSM roads, kit scale, sat on ground only, NPCs on rails and at lights.
