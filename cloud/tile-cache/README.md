# World Drive shared OSM tile cache

A Cloudflare Worker between the game and Overpass. The world is cut into fixed squares (slippy-map
zoom 16, ~400 m in Vienna, ~600 m at the equator). The first player who needs a square makes the worker
ask Overpass once; the compressed answer is stored in D1 and every later player gets it from there in
milliseconds. Squares older than 45 days are still served and refreshed in the background, so OSM
edits show up. If the worker is down, over quota, or built for another query version, the game goes
straight to Overpass like before.

Data © OpenStreetMap contributors, ODbL 1.0. The stored tiles are a derivative database of OSM: keep the
attribution in the game and on the website; if the database is ever published it must be under ODbL.
The worker sends a User-Agent with a contact URL (Overpass usage policy) and asks each square only once.

## Setup (Matej, once, ~15 minutes; needs Node.js on your PC)
1. Create a free account at https://dash.cloudflare.com/sign-up (no credit card needed for Workers + D1).
2. On your PC: `git clone https://github.com/matkaa94/world-drive && cd world-drive/cloud/tile-cache && npm install`
3. `npx wrangler login` (opens the browser, allow access).
4. `npx wrangler d1 create world-drive-tiles` → copy the printed `database_id` into `wrangler.toml` (replace `PASTE-DATABASE-ID-HERE`).
5. `npx wrangler d1 execute world-drive-tiles --remote --file=schema.sql`
6. `npx wrangler deploy` → prints the URL, e.g. `https://world-drive-tiles.<name>.workers.dev`.
7. Send that URL (it is public). It goes into `config.js` as `tileCache`.

Open `<url>/v1/stats` any time to see how many squares are stored.
Nothing here is secret except your Cloudflare login; never share API tokens.

## Live (2026-12-16)
https://world-drive-tiles.world-drive.workers.dev (Matej's Cloudflare account, D1 `world-drive-tiles`, region EEUR).
Overpass does not answer the worker usefully from Cloudflare, so misses are filled from the OSM API
(`/api/0.6/map`, stored as OSM XML; the game converts it). A square with more than 50,000 nodes gets
HTTP 400 there → 503 → the game asks Overpass itself. Redeploy after a change: `git pull` + `npx wrangler deploy` in this folder.

## API
- `GET /v1/tiles/16?h={queryHash}&k=x/y,x/y` → several stored squares in one answer; `GET /v1/place/…` → see `src/places.js`
- `GET /v1/tile/16/{x}/{y}?h={queryHash}` → Overpass JSON (gzip). Header `X-WD-Cache: hit|miss|stale`.
- `POST /v1/refresh/16/{x}/{y}` → refetch on next request (only for squares older than 1 h); for a later "I fixed the map here" button.
- `GET /v1/stats`, `GET /` (attribution, query hash).
- 409 = the game's query differs from the worker's (run `node sync-query.mjs`, redeploy).

## Limits (free plan) and settings (`wrangler.toml` [vars])
- 100k requests/day; one request per square, and the game keeps squares in memory during a session.
- D1 database 500 MB: a dense Vienna square is ~250 KB compressed (~330 KB stored), a rural one a few KB.
  Above `MAX_DB_MB` (380) the least-used squares are dropped and fetched again when someone drives there.
  More room: see "Bigger storage".
- `REFRESH_DAYS` (45): age after which a square is refreshed in the background.
- `ALLOW_ORIGIN`: `*` or the game's address only.

## Bigger storage (R2: 10 GB free, needs a card on file)
1. Cloudflare dashboard → Storage & databases → R2 → switch it on.
2. In this folder: `npx wrangler r2 bucket create world-drive-tiles`
3. In `wrangler.toml` remove the `# ` in front of the three `[[r2_buckets]]` lines, then `npx wrangler deploy`.
Squares already stored in D1 move over when someone drives there. Going back: put the `# ` back and deploy; squares that live in R2 only are fetched again.

## Own map server later
Set `OVERPASS` to the address of an own (or paid) Overpass server: it is then asked first for squares, places and district streets, and the public OpenStreetMap servers only when it fails.

## Test
`npm run test:many`: load test on this machine with made-up servers (200 players at once, places, switch to R2).

`npm test` runs the worker locally (wrangler dev, local D1) against a stand-in Overpass that serves real
OSM data from the OSM API: miss → stored → hit without Overpass call, query mismatch 409, partial answers
not stored, stale served when Overpass is down, background refresh, stats.
After changing `overpassQ` in index.html: `node sync-query.mjs` (and `node sync-query.mjs --check` in CI).
