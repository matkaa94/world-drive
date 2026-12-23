// World Drive shared OSM tile cache (Cloudflare Worker, free plan).
//
// The game asks for world-fixed map squares (slippy-map tiles at zoom 16, about 400 m wide in Vienna):
//   GET  /v1/tile/16/{x}/{y}?h={queryHash}  → the Overpass JSON for that square (gzip)
//   POST /v1/refresh/16/{x}/{y}            → "the map was fixed here": refetch on the next request
//   GET  /v1/stats                          → number of stored squares and their size
// On a hit the stored copy is returned at once (no Overpass call). On a miss the worker asks Overpass
// once, stores the answer for every later player and returns it. Squares older than REFRESH_DAYS are
// still served, and refreshed in the background, so OSM edits show up without anyone waiting.
// Data © OpenStreetMap contributors, ODbL 1.0 (https://www.openstreetmap.org/copyright).
//
// Storage: D1 (free, no card) holds the index and, by default, the gzipped tiles as base64 text
// (D1 hands BLOBs to JS as number arrays, which costs more CPU than atob). If an R2 bucket is bound as
// TILES_R2 the tile bodies go there instead and D1 only keeps the index.
import { QUERY, QUERY_HASH } from './query.js';

const Z = 16;
const DAY = 86400000;
const MAX_ROW_B64 = 1900000;          // D1 row limit is 2 MB
const HIT_TOUCH_MS = DAY;              // write the "last used" time at most once a day per tile
const REFRESH_LOCK_MS = 10 * 60000;    // one background refresh per tile per 10 min
const MANUAL_REFRESH_MIN_AGE = 3600000; // "map fixed" signal only for tiles older than 1 h
const PARTIAL_RX = /"remark"\s*:\s*"[^"]*(runtime error|timed out|timeout|out of memory|rate_limited)/i;
// Overpass first (exactly the game's query). Live test 2026-12-16: from Cloudflare overpass-api.de failed
// fast and the mirrors were too slow for a dense square (query timeout), so every miss ended in 503.
// Fallback: the OSM API 0.6 map call for the same square, stored as OSM XML (the game converts it with
// the same osmXmlToJson it already uses for its own OSM API fallback; body starts with '<').
const DEFAULT_OVERPASS = ['https://overpass-api.de/api/interpreter'];
const OSM_API_MAP = 'https://api.openstreetmap.org/api/0.6/map?bbox=';

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return cors(env, new Response(null, { status: 204 }));
    try {
      let m = url.pathname.match(/^\/v1\/tile\/(\d+)\/(\d+)\/(\d+)(?:\.json)?$/);
      if (m && req.method === 'GET') return cors(env, await getTile(env, ctx, +m[1], +m[2], +m[3], url.searchParams.get('h')));
      m = url.pathname.match(/^\/v1\/refresh\/(\d+)\/(\d+)\/(\d+)$/);
      if (m && req.method === 'POST') return cors(env, await markRefresh(env, +m[1], +m[2], +m[3]));
      if (url.pathname === '/v1/stats') return cors(env, await stats(env));
      if (url.pathname === '/' || url.pathname === '/v1') {
        return cors(env, json({ service: 'World Drive OSM tile cache', zoom: Z, queryHash: QUERY_HASH,
          attribution: '© OpenStreetMap contributors, ODbL 1.0 — https://www.openstreetmap.org/copyright' }));
      }
      return cors(env, json({ error: 'not found' }, 404));
    } catch (err) {
      return cors(env, json({ error: String(err && err.message || err) }, 500));
    }
  }
};

// ---------------------------------------------------------------- tiles
export function tileBBox(z, x, y) {
  const n = 2 ** z;
  const lon = (i) => i / n * 360 - 180;
  const lat = (j) => Math.atan(Math.sinh(Math.PI * (1 - 2 * j / n))) * 180 / Math.PI;
  return { s: lat(y + 1), w: lon(x), n: lat(y), e: lon(x + 1) };
}
export function tileQuery(z, x, y) {
  const b = tileBBox(z, x, y), f = (v) => v.toFixed(7);
  return QUERY.replace('{{s}}', f(b.s)).replace('{{w}}', f(b.w)).replace('{{n}}', f(b.n)).replace('{{e}}', f(b.e));
}

async function getTile(env, ctx, z, x, y, h) {
  if (z !== Z) return json({ error: 'only zoom ' + Z }, 400);
  const n = 2 ** z;
  if (!(x >= 0 && x < n && y >= 0 && y < n)) return json({ error: 'bad tile' }, 400);
  // The game and the worker must use the same Overpass query, else stored tiles would miss data.
  if (h && h !== QUERY_HASH) return json({ error: 'query-mismatch', expected: QUERY_HASH }, 409);
  const k = z + '/' + x + '/' + y, now = Date.now();
  const refreshMs = (+env.REFRESH_DAYS || 21) * DAY;

  const row = await env.DB.prepare('SELECT fetched, hit, refreshing, size, body FROM tiles WHERE qh = ?1 AND k = ?2')
    .bind(QUERY_HASH, k).first();
  if (row) {
    const gz = await readBody(env, k, row);
    if (gz) {
      const age = now - row.fetched;
      let state = 'hit';
      if (age > refreshMs) {
        state = 'stale';
        if (!(now - (row.refreshing || 0) < REFRESH_LOCK_MS)) {
          await env.DB.prepare('UPDATE tiles SET refreshing = ?3 WHERE qh = ?1 AND k = ?2').bind(QUERY_HASH, k, now).run();
          ctx.waitUntil(fetchAndStore(env, z, x, y).catch(() => {}));
        }
      }
      if (now - (row.hit || 0) > HIT_TOUCH_MS) {
        ctx.waitUntil(env.DB.prepare('UPDATE tiles SET hit = ?3 WHERE qh = ?1 AND k = ?2').bind(QUERY_HASH, k, now).run().catch(() => {}));
      }
      return gzResponse(gz, state, row.fetched);
    }
  }
  const fresh = await fetchAndStore(env, z, x, y);
  if (!fresh) return json({ error: 'overpass unavailable' }, 503);
  return gzResponse(fresh.gz, 'miss', fresh.fetched);
}

async function readBody(env, k, row) {
  if (env.TILES_R2) {
    const obj = await env.TILES_R2.get(r2Key(k));
    return obj ? new Uint8Array(await obj.arrayBuffer()) : null;
  }
  return row.body ? b64ToBytes(row.body) : null;
}
const r2Key = (k) => 'osm/' + QUERY_HASH + '/' + k + '.json.gz';

async function fetchAndStore(env, z, x, y) {
  // Measured 2026-12-21 on the live worker: overpass-api.de often hangs from Cloudflare until the 30 s
  // timeout, so 7 of 12 new squares took 31 s instead of ~1.3 s (the OSM API answered every one). So the
  // OSM API goes first unless OVERPASS is set on purpose; Overpass stays as a short last try for squares
  // the OSM API refuses (more than 50,000 nodes).
  const q = tileQuery(z, x, y), b = tileBBox(z, x, y);
  const text = env.OVERPASS
    ? (await askOverpass(env, q)) || (await askOsmApi(env, b))
    : (await askOsmApi(env, b)) || (await askOverpass(env, q, 8000));
  if (!text) return null;
  const gz = await gzip(text);
  const k = z + '/' + x + '/' + y, now = Date.now();
  let body = null;
  if (env.TILES_R2) await env.TILES_R2.put(r2Key(k), gz, { httpMetadata: { contentType: 'application/json', contentEncoding: 'gzip' } });
  else {
    body = bytesToB64(gz);
    if (body.length > MAX_ROW_B64) return { gz, fetched: now }; // too big for one D1 row: serve, don't store
  }
  await env.DB.prepare(
    'INSERT INTO tiles (qh, k, fetched, hit, refreshing, size, body) VALUES (?1, ?2, ?3, ?3, 0, ?4, ?5) ' +
    'ON CONFLICT(qh, k) DO UPDATE SET fetched = ?3, refreshing = 0, size = ?4, body = ?5'
  ).bind(QUERY_HASH, k, now, gz.length, body).run();
  if (Math.random() < 0.02) await evictIfFull(env).catch(() => {});
  return { gz, fetched: now };
}

// Try the Overpass servers in turn. Overpass answers a timeout with HTTP 200 and only part of the data
// plus a "remark": that is a failure here too, or a square would be stored without its buildings.
async function askOverpass(env, q, timeoutMs) {
  const eps = env.OVERPASS ? String(env.OVERPASS).split(',').map((s) => s.trim()).filter(Boolean) : DEFAULT_OVERPASS;
  const ua = 'WorldDriveTileCache/1.0' + (env.CONTACT_URL ? ' (+' + env.CONTACT_URL + ')' : '');
  for (const ep of eps) {
    try {
      const res = await fetch(ep, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': ua, Accept: 'application/json' },
        body: 'data=' + encodeURIComponent(q),
        signal: AbortSignal.timeout(timeoutMs || +env.OVERPASS_TIMEOUT_MS || 30000)
      });
      if (!res.ok) continue;
      const text = await res.text();
      if (text.charCodeAt(0) !== 123 /* { */ || text.indexOf('"elements"') < 0 || PARTIAL_RX.test(text)) continue;
      return text;
    } catch { /* next server */ }
  }
  return null;
}

async function askOsmApi(env, b) {
  if (env.NO_OSM_API === '1') return null;
  const f = (v) => v.toFixed(7);
  try {
    const res = await fetch(OSM_API_MAP + f(b.w) + ',' + f(b.s) + ',' + f(b.e) + ',' + f(b.n), {
      headers: { 'User-Agent': 'WorldDriveTileCache/1.0' + (env.CONTACT_URL ? ' (+' + env.CONTACT_URL + ')' : ''), Accept: 'application/xml' },
      signal: AbortSignal.timeout(45000)
    });
    if (!res.ok) return null; // 400 = more than 50,000 nodes in the square: the game asks Overpass itself
    const text = await res.text();
    return text.indexOf('<osm') >= 0 && text.indexOf('</osm>') > 0 ? text : null;
  } catch { return null; }
}

async function markRefresh(env, z, x, y) {
  if (z !== Z) return json({ error: 'only zoom ' + Z }, 400);
  const k = z + '/' + x + '/' + y, now = Date.now();
  const r = await env.DB.prepare('UPDATE tiles SET fetched = 0 WHERE qh = ?1 AND k = ?2 AND fetched < ?3')
    .bind(QUERY_HASH, k, now - MANUAL_REFRESH_MIN_AGE).run();
  return json({ ok: true, queued: !!(r.meta && r.meta.changes) }, 202);
}

async function stats(env) {
  const r = await env.DB.prepare('SELECT COUNT(*) AS tiles, COALESCE(SUM(size), 0) AS bytes, MIN(fetched) AS oldest FROM tiles WHERE qh = ?1')
    .bind(QUERY_HASH).first();
  return json({ queryHash: QUERY_HASH, tiles: r.tiles, gzipBytes: r.bytes, oldest: r.oldest ? new Date(r.oldest).toISOString() : null, storage: env.TILES_R2 ? 'r2' : 'd1' });
}

// The free D1 database holds 500 MB. When the stored tiles pass MAX_DB_MB, drop the ones nobody has
// asked for the longest time (they are fetched again from Overpass if someone drives there later).
async function evictIfFull(env) {
  const maxBytes = (+env.MAX_DB_MB || 380) * 1e6;
  const r = await env.DB.prepare('SELECT COALESCE(SUM(LENGTH(body)), 0) + COUNT(*) * 200 AS b FROM tiles').first();
  if (env.TILES_R2 || r.b < maxBytes) return;
  await env.DB.prepare('DELETE FROM tiles WHERE rowid IN (SELECT rowid FROM tiles ORDER BY hit ASC LIMIT 300)').run();
}

// ---------------------------------------------------------------- helpers
async function gzip(text) {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
function b64ToBytes(s) {
  const bin = atob(s), out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function bytesToB64(a) {
  let s = '';
  for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000));
  return btoa(s);
}
function gzResponse(gz, state, fetched) {
  return new Response(gz, {
    encodeBody: 'manual', // body is already gzip: pass it through, the browser unpacks it
    headers: {
      'Content-Type': 'application/json; charset=utf-8', // or OSM XML when the body starts with '<'
      'Content-Encoding': 'gzip',
      'Cache-Control': 'public, max-age=86400',
      'X-WD-Cache': state,
      'X-WD-Fetched': new Date(fetched || 0).toISOString(),
      'X-License': 'ODbL-1.0; (c) OpenStreetMap contributors'
    }
  });
}
function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
}
function cors(env, res) {
  const h = new Headers(res.headers);
  h.set('Access-Control-Allow-Origin', env.ALLOW_ORIGIN || '*');
  h.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  h.set('Access-Control-Expose-Headers', 'X-WD-Cache, X-WD-Fetched, X-License');
  h.set('Access-Control-Max-Age', '86400');
  return new Response(res.body, { status: res.status, headers: h, encodeBody: res.headers.get('Content-Encoding') ? 'manual' : 'automatic' });
}
