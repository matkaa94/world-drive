// World Drive shared OSM tile cache (Cloudflare Worker, free plan).
//
// The game asks for world-fixed map squares (slippy-map tiles at zoom 16, about 400 m wide in Vienna):
//   GET  /v1/tile/16/{x}/{y}?h={queryHash}  → the Overpass JSON for that square (gzip)
//   GET  /v1/tiles/16?h={hash}&k=x/y,x/y    → several stored squares in one answer (not stored = left out)
//   GET  /v1/place/...                      → place names, outlines, searches: see places.js
//   POST /v1/refresh/16/{x}/{y}            → "the map was fixed here": refetch on the next request
//   GET  /v1/stats                          → number of stored squares and their size
// On a hit the stored copy is returned at once (no Overpass call). On a miss the worker asks Overpass
// once, stores the answer for every later player and returns it. Squares older than REFRESH_DAYS are
// still served, and refreshed in the background, so OSM edits show up without anyone waiting.
// Data © OpenStreetMap contributors, ODbL 1.0 (https://www.openstreetmap.org/copyright).
//
// Storage: D1 (free, no card) holds the index and, by default, the gzipped tiles as base64 text
// (D1 hands BLOBs to JS as number arrays, which costs more CPU than atob). If an R2 bucket is bound as
// TILES_R2 the tile bodies go there instead and D1 only keeps the index; squares already in D1 move over
// one by one when someone asks for them, so switching R2 on loses nothing.
import { QUERY, QUERY_HASH } from './query.js';
import { claim, release, ensureTables, place, trimPlaces } from './places.js';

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
const OSM_API_MAP = '/api/0.6/map?bbox=';

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return cors(env, new Response(null, { status: 204 }));
    try {
      let m = url.pathname.match(/^\/v1\/tile\/(\d+)\/(\d+)\/(\d+)(?:\.json)?$/);
      if (m && req.method === 'GET') return cors(env, await getTile(env, ctx, +m[1], +m[2], +m[3], url.searchParams.get('h')));
      if (url.pathname === '/v1/tiles/16' && req.method === 'GET') return cors(env, await getTiles(env, ctx, url.searchParams.get('k'), url.searchParams.get('h')));
      if (url.pathname.startsWith('/v1/place/') && req.method === 'GET') return cors(env, await place(env, ctx, url));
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

  const row = await readRow(env, k);
  if (row) {
    const gz = await readBody(env, ctx, k, row);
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
  // Many players in a new area ask for the same square at the same moment: one of them fetches it, the others wait.
  await ensureTables(env);
  if (!(await claim(env, 'tile:' + k, 60000))) {
    for (let i = 0; i < 20; i++) {
      await new Promise((r) => setTimeout(r, 1000));
      const got = await readRow(env, k), gz = got && await readBody(env, ctx, k, got);
      if (gz) return gzResponse(gz, 'hit', got.fetched);
      if (await claim(env, 'tile:' + k, 60000)) break; // the other one failed and gave it back
      if (i === 19) return json({ error: 'square is being fetched' }, 503);
    }
  }
  const fresh = await fetchAndStore(env, z, x, y).finally(() => release(env, 'tile:' + k));
  if (!fresh) return json({ error: 'overpass unavailable' }, 503);
  return gzResponse(fresh.gz, 'miss', fresh.fetched);
}
const readRow = (env, k) => env.DB.prepare('SELECT fetched, hit, refreshing, size, body FROM tiles WHERE qh = ?1 AND k = ?2').bind(QUERY_HASH, k).first();

// Several squares in one request. Only what is stored and not too old: everything else is left out, and the game
// asks for it on its own (/v1/tile), which fetches it. Body: 4 bytes length, JSON head, then the squares one after
// another, as stored (base64 from D1, gzip from R2), so this costs hardly any CPU time.
async function getTiles(env, ctx, list, h) {
  if (h && h !== QUERY_HASH) return json({ error: 'query-mismatch', expected: QUERY_HASH }, 409);
  const max = Math.min(16, +env.BUNDLE || (env.TILES_R2 ? 9 : 4)), now = Date.now(), old = now - (+env.REFRESH_DAYS || 21) * DAY;
  const ks = [...new Set(String(list || '').split(',').filter((k) => /^\d{1,5}\/\d{1,5}$/.test(k)))].slice(0, max);
  if (!ks.length) return json({ error: 'no squares' }, 400);
  const rows = (await env.DB.prepare('SELECT k, fetched, hit, size, body FROM tiles WHERE qh = ?1 AND k IN (' + ks.map((_, i) => '?' + (i + 2)).join(',') + ')')
    .bind(QUERY_HASH, ...ks.map((k) => Z + '/' + k)).all()).results.filter((r) => r.fetched > old);
  const parts = await Promise.all(rows.map(async (r) => {
    if (r.body && !env.TILES_R2) return { r, enc: 'b64', bytes: new TextEncoder().encode(r.body) };
    const gz = await readBody(env, ctx, r.k, r);
    return gz && { r, enc: 'gz', bytes: gz };
  }));
  const good = parts.filter(Boolean), touch = good.filter((p) => now - (p.r.hit || 0) > HIT_TOUCH_MS).map((p) => p.r.k);
  if (touch.length) ctx.waitUntil(env.DB.batch(touch.map((k) => env.DB.prepare('UPDATE tiles SET hit = ?3 WHERE qh = ?1 AND k = ?2').bind(QUERY_HASH, k, now))).catch(() => {}));
  const head = new TextEncoder().encode(JSON.stringify({ max, t: good.map((p) => [p.r.k.slice(3), 'hit', p.enc, p.bytes.length]) }));
  const out = new Uint8Array(4 + head.length + good.reduce((n, p) => n + p.bytes.length, 0));
  new DataView(out.buffer).setUint32(0, head.length); out.set(head, 4);
  let at = 4 + head.length;
  for (const p of good) { out.set(p.bytes, at); at += p.bytes.length; }
  return new Response(out, { headers: { 'Content-Type': 'application/octet-stream', 'Cache-Control': 'no-store', 'X-License': 'ODbL-1.0; (c) OpenStreetMap contributors' } });
}

async function readBody(env, ctx, k, row) {
  if (!env.TILES_R2) return row.body ? b64ToBytes(row.body) : null;
  if (row.body) { // stored before R2 was switched on: move it
    const gz = b64ToBytes(row.body);
    ctx.waitUntil(putR2(env, k, gz).then(() => env.DB.prepare('UPDATE tiles SET body = NULL WHERE qh = ?1 AND k = ?2').bind(QUERY_HASH, k).run()).catch(() => {}));
    return gz;
  }
  const obj = await env.TILES_R2.get(r2Key(k));
  return obj ? new Uint8Array(await obj.arrayBuffer()) : null;
}
const putR2 = (env, k, gz) => env.TILES_R2.put(r2Key(k), gz, { httpMetadata: { contentType: 'application/json', contentEncoding: 'gzip' } });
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
  if (env.TILES_R2) await putR2(env, k, gz);
  else {
    body = bytesToB64(gz);
    if (body.length > MAX_ROW_B64) return { gz, fetched: now }; // too big for one D1 row: serve, don't store
  }
  await env.DB.prepare(
    'INSERT INTO tiles (qh, k, fetched, hit, refreshing, size, body) VALUES (?1, ?2, ?3, ?3, 0, ?4, ?5) ' +
    'ON CONFLICT(qh, k) DO UPDATE SET fetched = ?3, refreshing = 0, size = ?4, body = ?5'
  ).bind(QUERY_HASH, k, now, gz.length, body).run();
  if (Math.random() < 0.02) { await evictIfFull(env).catch(() => {}); await trimPlaces(env).catch(() => {}); }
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
    const res = await fetch((env.OSM_API || 'https://api.openstreetmap.org') + OSM_API_MAP + f(b.w) + ',' + f(b.s) + ',' + f(b.e) + ',' + f(b.n), {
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
  if (env.TILES_R2) { // bodies in R2: stay below its free 10 GB
    const g = await env.DB.prepare('SELECT COALESCE(SUM(size), 0) AS b FROM tiles').first();
    if (g.b < (+env.MAX_R2_GB || 9) * 1e9) return;
    const old = (await env.DB.prepare('SELECT qh, k FROM tiles ORDER BY hit ASC LIMIT 300').all()).results;
    await env.TILES_R2.delete(old.map((o) => 'osm/' + o.qh + '/' + o.k + '.json.gz'));
    await env.DB.batch(old.map((o) => env.DB.prepare('DELETE FROM tiles WHERE qh = ?1 AND k = ?2').bind(o.qh, o.k)));
    return;
  }
  const maxBytes = (+env.MAX_DB_MB || 380) * 1e6;
  const r = await env.DB.prepare('SELECT COALESCE(SUM(LENGTH(body)), 0) + COUNT(*) * 200 AS b FROM tiles').first();
  if (r.b < maxBytes) return;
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
export function json(obj, status = 200) {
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
