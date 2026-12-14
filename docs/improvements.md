---
# World Drive — later work
# Live: https://world-drive.apps.grok.bot (public; anyone with the URL)
# Origin (deploy source of truth): https://origin.cursor.com/git/matej-njc/world-drive
# GitHub (mirror + agent handoff): https://github.com/matkaa94/world-drive
# OSM tags are the source of truth. Kits are extras only.
# Never stretch a kit. Satellite is a surface only — never a building.
# Mapillary is on hold. Do not ask for a Mapillary token.
---

## Live already (do not redo)

- OSM Overpass + OSM API 0.6 XML fallback + IndexedDB `wd-osm-v2`
- 200 m chunks, 1 world unit = 1 metre, heading 0 = north (−Z)
- Spawn: Wattgasse × Ottakringer Straße, Vienna, 48.2125 N 16.3075 E
- Camera: chase + 1st, F/B, mouse-look, D-pad, GPS (OSRM)
- Live-hours traffic: `14 + 36 * vol` (~47 NPCs at 08:20 Vienna)
- Terrain: AWS Terrarium z15, skip-if-exists, max 3 create jobs queued
- Satellite: ESRI World Imagery draped on terrain (surface only)
- Road widths from OSM `width` else `lanes × 3.25` (residential 2 lanes = 6.5 m)
- Visual pave `w + 1.8`; driving clip uses OSM width
- Kenney kits: instanced, uniform `setScalar` only — never stretch
- OSM-first placement: `building:levels` / `height` / `roof:shape` for walls
- Leisure / amenity / landuse / trees / street furniture as extras
- Worldwide kit buckets (not Vienna-only)
- Window planes on OSM wall boxes (not on kit meshes)
- D-pad lookahead streaming
- NPC rails: OSM way graph, hop at path ends, nearby-arterial hop, no U-turn when the junction is connected
- Street-clear: kit AABB vs nearest-road only was the cause of corners on the carriageway; clip uses extraRoads identity + ROAD_CELL 80 m grid
- Lag: clip cache keyed on extraRoads, road spatial grid, Live NPC cap, far NPC skip, mesh job batches, terrain create skip-if-exists
- Junction lights: N–S vs E–W cycle (24 s, 9 green / 3 amber / 12 red), yield, slot, remainingOnPath + nearestControl ahead 12 m
- Tile size kept at 200 m (1000 m Overpass was 1.43 MB / ~38 s — do not ship as default)
- 600 × 600 m packed OSM ~25 KB (gzip ~6 KB); sat + terrain ~1.1 MB; kits 1.86 MB shared

## Later (Matej asked; not started)

1. Multiplayer — other drivers in the same world
2. XP / progression
3. Transparent M (minimap / overlay)
4. Save-home-map — persist a local region so a revisit does not re-hit Overpass

## Older leftovers (still true)

- Overpass 429 / 504 / CORS — rotate endpoints, OSM XML fallback, IndexedDB
- Hitch ~1 s still possible on first stream into a new area (software Swiftshader ~20 FPS; pump often 8–25 ms)
- Prague HUD can still say Ottakring (leftover label)
- Software renderer ~20 FPS; a real GPU is much smoother
- Junction F/B history: hop-fail used to U-turn; all faces used to go at once — lights/yield/slot shipped; still watch junctions
- Kit AABB corners: buildings can still kiss the carriageway at corners because clip is nearest-road, not a full footprint vs every segment
- Mapillary: on hold. Do not ask for a token. Do not turn the proxy on.
- Security review (offered later, do not change unless asked): Mapillary proxy is unbounded if enabled; large inline Vienna kit blobs in `index.html`

## Do not

- Ask for a Mapillary token
- Stretch a kit to fit a footprint (`setScalar` only)
- Treat satellite as a building or facade
- Override OSM tags with kit guesses
- Change tile size to 1000 m as the default
- Dump secrets, Origin tokens, or app-bind values into git
- Deploy from GitHub — Origin remains the deploy source of truth
