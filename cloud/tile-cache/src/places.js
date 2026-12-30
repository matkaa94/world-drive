// Place answers shared by all players (names, district outlines, neighbours, streets of a district, searches).
//   GET /v1/place/near/{lat}/{lon}       3 decimals  → { h: [{ id: 'r123', l: 9, n: 'Mitte' }, ...] } admin areas at a point
//   GET /v1/place/outline/{thr}/{ids}    relation numbers, sorted → [{ osm_id, geojson }]
//   GET /v1/place/beside/{id}            → Overpass JSON: admin areas that share a border way with it
//   GET /v1/place/roads/{id}             → Overpass JSON: the drivable streets inside it
//   GET /v1/place/addr/{lat}/{lon}       4 decimals  → Nominatim reverse answer
//   GET /v1/place/search?q=              → Nominatim search answer
// Nominatim allows one request a second for the whole game, however many people play (its usage policy). Without this,
// every player's browser asked on its own. Here each answer is fetched once, kept, and the questions take turns.
// 503 { busy: true } = wait and ask again later; any other 503 = not available here, the game asks directly.
// Data © OpenStreetMap contributors, ODbL 1.0.
import { json } from './index.js';

const DAY = 86400000;
const HW = '^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street)(_link)?$'; // = DIST_HW in index.html
const FAIL_MS = 6 * 3600000;   // Overpass often hangs from Cloudflare: after a failure do not try the same question for 6 h
const NOMI_GAP_MS = 1100, NOMI_WAIT_MS = 9000;
const MAX_TEXT = 1900000;      // D1 row limit is 2 MB

let ready = null;
export function ensureTables(env) {
  if (!ready) {
    ready = env.DB.batch([
      env.DB.prepare('CREATE TABLE IF NOT EXISTS places (k TEXT PRIMARY KEY, t INTEGER NOT NULL, v TEXT)'),
      env.DB.prepare('CREATE TABLE IF NOT EXISTS locks (k TEXT PRIMARY KEY, t INTEGER NOT NULL)')
    ]);
    ready.catch(() => { ready = null; });
  }
  return ready;
}
// One holder per name. true = it is yours until release() or until ttl ms have passed.
export async function claim(env, k, ttl) {
  const now = Date.now();
  const r = await env.DB.prepare('INSERT INTO locks (k, t) VALUES (?1, ?2) ON CONFLICT(k) DO UPDATE SET t = ?2 WHERE t < ?3').bind(k, now + ttl, now).run();
  return !!(r.meta && r.meta.changes);
}
export const release = (env, k) => env.DB.prepare('DELETE FROM locks WHERE k = ?1').bind(k).run().catch(() => {});

class Busy extends Error {}
const ua = (env) => 'WorldDriveTileCache/1.0' + (env.CONTACT_URL ? ' (+' + env.CONTACT_URL + ')' : '');
async function nomi(env, path) {
  const end = Date.now() + (+env.NOMI_WAIT_MS || NOMI_WAIT_MS);
  while (!(await claim(env, 'nominatim', NOMI_GAP_MS))) {
    if (Date.now() > end) throw new Busy('nominatim queue');
    await new Promise((r) => setTimeout(r, 300 + Math.random() * 500));
  }
  const r = await fetch((env.NOMINATIM || 'https://nominatim.openstreetmap.org') + '/' + path, { headers: { 'User-Agent': ua(env), Accept: 'application/json' }, signal: AbortSignal.timeout(20000) });
  if (r.status === 429) throw new Busy('nominatim 429');
  if (!r.ok) throw new Error('nominatim ' + r.status);
  return r.json();
}
async function overpass(env, q, ms) {
  const url = env.OVERPASS_PLACES || (env.OVERPASS ? String(env.OVERPASS).split(',')[0].trim() : '') || 'https://overpass-api.de/api/interpreter';
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': ua(env) }, body: 'data=' + encodeURIComponent(q), signal: AbortSignal.timeout(ms) });
  if (!r.ok) throw new Error('overpass ' + r.status);
  const j = await r.json();
  if (!j || !Array.isArray(j.elements) || !j.elements.length || j.remark) throw new Error('overpass: no full answer');
  return j;
}

const read = async (env, ks) => {
  const out = new Map();
  for (const r of (await env.DB.prepare('SELECT k, t, v FROM places WHERE k IN (' + ks.map((_, i) => '?' + (i + 1)).join(',') + ')').bind(...ks).all()).results) out.set(r.k, r);
  return out;
};
const write = (env, k, v) => env.DB.prepare('INSERT INTO places (k, t, v) VALUES (?1, ?2, ?3) ON CONFLICT(k) DO UPDATE SET t = ?2, v = ?3').bind(k, Date.now(), v).run();

// stored answer, or make() once; an old answer is better than none
async function cached(env, k, days, make, failMs) {
  const old = (await read(env, [k])).get(k), now = Date.now();
  if (old && old.v && now - old.t < days * DAY) return old.v;
  if (old && !old.v && now - old.t < (failMs || 0)) throw new Error('failed a short time ago');
  // several players with the same question: one asks, the others wait for that answer
  const lock = 'place:' + k;
  if (!(await claim(env, lock, 60000))) {
    if (old && old.v) return old.v;
    for (const end = now + (+env.NOMI_WAIT_MS || NOMI_WAIT_MS); Date.now() < end;) {
      await new Promise((r) => setTimeout(r, 700));
      const r = (await read(env, [k])).get(k);
      if (r && r.v) return r.v;
    }
    throw new Busy('asked by another player');
  }
  try {
    const v = JSON.stringify(await make());
    if (v.length <= MAX_TEXT) await write(env, k, v);
    return v;
  } catch (e) {
    if (old && old.v) return old.v;
    if (failMs) await write(env, k, null).catch(() => {});
    throw e;
  } finally { await release(env, lock); }
}

async function near(env, lat, lon) {
  const r = await nomi(env, 'reverse?format=jsonv2&zoom=18&lat=' + lat + '&lon=' + lon);
  if (!r || !r.osm_type) return { h: [] };
  const d = await nomi(env, 'details?format=json&addressdetails=1&osmtype=' + r.osm_type[0].toUpperCase() + '&osmid=' + r.osm_id);
  const h = [];
  if (d.osm_type === 'R' && d.category === 'boundary' && d.type === 'administrative' && d.admin_level) h.push({ id: 'r' + d.osm_id, l: +d.admin_level, n: d.localname || (d.names && d.names.name) || '?' });
  for (const a of d.address || []) {
    if (a.osm_type !== 'R' || a.type !== 'administrative' || !(a.admin_level > 0 && a.admin_level < 15)) continue;
    if (!h.some((x) => x.id === 'r' + a.osm_id)) h.push({ id: 'r' + a.osm_id, l: +a.admin_level, n: a.localname || '?' });
  }
  return { h: h.sort((a, b) => a.l - b.l) };
}

// each outline is kept on its own, so any mix of districts finds the ones already known
async function outlines(env, thr, ids) {
  const key = (id) => 'outline:' + thr + ':' + id, have = await read(env, ids.map(key)), now = Date.now();
  const ok = (r) => r && now - r.t < (r.v === 'null' ? 7 : 180) * DAY;
  const need = ids.filter((id) => !ok(have.get(key(id)))), out = new Map();
  for (const id of ids) { const r = have.get(key(id)); if (r && r.v) out.set(id, r.v); }
  if (need.length) {
    try {
      const j = await nomi(env, 'lookup?format=jsonv2&polygon_geojson=1&polygon_threshold=' + thr + '&osm_ids=' + need.map((id) => 'R' + id).join(','));
      const got = new Map((j || []).map((x) => [String(x.osm_id), JSON.stringify({ osm_id: x.osm_id, geojson: x.geojson })]));
      for (const id of need) { const v = got.get(id) || 'null'; out.set(id, v); if (v.length <= MAX_TEXT) await write(env, key(id), v); }
    } catch (e) { if (need.some((id) => !out.has(id))) throw e; }
  }
  return '[' + [...out.values()].filter((v) => v !== 'null').join(',') + ']';
}

export async function place(env, ctx, url) {
  await ensureTables(env);
  const p = url.pathname.slice('/v1/place/'.length);
  const num = '(-?\\d{1,3}(?:\\.\\d{1,4})?)';
  const send = (text, hours) => new Response(text, { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=' + hours * 3600, 'X-License': 'ODbL-1.0; (c) OpenStreetMap contributors' } });
  let m;
  try {
    if ((m = p.match(new RegExp('^(near|addr)/' + num + '/' + num + '$')))) {
      const near1 = m[1] === 'near', lat = (+m[2]).toFixed(near1 ? 3 : 4), lon = (+m[3]).toFixed(near1 ? 3 : 4);
      if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return json({ error: 'bad place' }, 400);
      return send(await cached(env, m[1] + ':' + lat + ',' + lon, 90, () => near1 ? near(env, lat, lon) : nomi(env, 'reverse?format=jsonv2&zoom=18&addressdetails=1&lat=' + lat + '&lon=' + lon)), 24);
    }
    if ((m = p.match(/^outline\/(0\.0002|0\.001|0\.005)\/(\d{1,12}(?:,\d{1,12}){0,39})$/))) return send(await outlines(env, m[1], [...new Set(m[2].split(','))]), 24);
    if ((m = p.match(/^beside\/(\d{1,12})$/))) return send(await cached(env, p, 180, () => overpass(env, '[out:json][timeout:20];rel(' + m[1] + ');way(r);rel(bw)[boundary=administrative][admin_level];out tags;', 20000), FAIL_MS), 24);
    if ((m = p.match(/^roads\/(\d{1,12})$/))) return send(await cached(env, p, 60, async () => {
      const j = await overpass(env, '[out:json][timeout:25];way(area:' + (3600000000 + +m[1]) + ')[highway~"' + HW + '"][access!~"^(private|no)$"][area!=yes];out skel geom qt;', 25000);
      // only what the game reads: the line of each street
      return { elements: j.elements.filter((e) => e.type === 'way' && e.geometry).map((e) => ({ type: 'way', geometry: e.geometry })) };
    }, FAIL_MS), 24);
    if (p === 'search') {
      const q = String(url.searchParams.get('q') || '').replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 100);
      if (q.length < 2) return json({ error: 'too short' }, 400);
      return send(await cached(env, 'search:' + q, 30, async () => (await nomi(env, 'search?format=jsonv2&limit=8&accept-language=en&q=' + encodeURIComponent(q))).map((h) => ({ display_name: h.display_name, name: h.name, lat: h.lat, lon: h.lon }))), 24);
    }
  } catch (e) {
    return json(e instanceof Busy ? { busy: true } : { error: String(e && e.message || e) }, 503);
  }
  return json({ error: 'bad request' }, 400);
}

// The place answers share the database with the squares: keep them below MAX_PLACES_MB, oldest go first.
export async function trimPlaces(env) {
  await ensureTables(env);
  await env.DB.prepare('DELETE FROM locks WHERE t < ?1').bind(Date.now() - DAY).run();
  const r = await env.DB.prepare('SELECT COALESCE(SUM(LENGTH(v)), 0) AS b FROM places').first();
  if (r.b > (+env.MAX_PLACES_MB || 60) * 1e6) await env.DB.prepare('DELETE FROM places WHERE k IN (SELECT k FROM places ORDER BY t ASC LIMIT 300)').run();
}
