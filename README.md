# World Drive

Browser 3D driving over real OpenStreetMap streets. Single HTML file (Three.js + Cannon-es). Spawn at **Ringstraße, Vienna city centre** — **48.2024 N, 16.3695 E**. **1 unit = 1 metre.** Heading 0 = north (−Z).

**Play live:** https://matkaa94.github.io/world-drive/ (GitHub Pages, newest push to `main` or a `claude/*` branch)

Agents: start here, then read **[docs/PROJECT.md](docs/PROJECT.md)** (stack, architecture, do-not-do) and **[docs/improvements.md](docs/improvements.md)** (what is already live vs later).

## Repository

https://github.com/matkaa94/world-drive is the only source. Every push to `main` or a `claude/*` branch goes live, as long as it contains the version that is live now (`.github/scripts/deploy-guard.sh`).

## Play locally

Mode in `index.html`:

- **Open Drive (stream)** — pre-load a 3×3 of 200 m chunks at the spawn, then stream OSM as you drive.

Open `index.html` in Chrome or Firefox, or any static file server.

## Stack (short)

200 m chunks. OSM Overpass (+ OSM API 0.6 XML fallback, IndexedDB `wd-osm-v2`). AWS Terrarium height. ESRI satellite as **ground surface only**. Kenney kits instanced, uniform scale. Mapillary is **on hold** — do not ask for a token.

## Prefs

OSM tags are the source of truth. Kits are extras only — never stretch. Satellite is not a building. Do not dump secrets.

## Known problems (short)

Overpass 429; hitch ~1 s on first stream; software renderer ~20 FPS; junction F/B was hop-fail / all-green (lights shipped, still watch); kit AABB corners can sit on the carriageway.
