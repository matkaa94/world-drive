// Load test of the worker on this machine: local D1 and R2 (wrangler dev), made-up OSM API and Nominatim. Nothing outside is asked.
// Run: npm run test:many [players]   (from cloud/tile-cache)
import { spawn } from 'node:child_process';
import http from 'node:http';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { QUERY_HASH } from '../src/query.js';

const N = +process.argv[2] || 200, UP = 9921, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const asked = { map: [], nomi: [], over: 0 };
let overOk = false;
// about the size of a dense city square: ~1.4 MB XML with hardly repeating numbers
const xml = (box) => { let s = '<?xml version="1.0"?><osm>'; for (let i = 0; i < 9000; i++) s += `<node id="${Math.floor(Math.random() * 1e10)}" lat="${(48 + Math.random()).toFixed(7)}" lon="${(16 + Math.random()).toFixed(7)}"><tag k="natural" v="tree"/></node>`; return s + `<!--${box}--></osm>`; };
const up = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x'), js = (o, ms) => setTimeout(() => r.end(JSON.stringify(o)), ms || 50);
  if (u.pathname === '/api/0.6/map') { asked.map.push(u.search); setTimeout(() => r.end(xml(u.search)), 700); return; }
  if (u.pathname === '/over') { asked.over++; if (!overOk) { r.statusCode = 504; r.end(); } else js({ elements: [{ type: 'way', id: 5, nodes: [1, 2], geometry: [{ lat: 1, lon: 2 }, { lat: 1, lon: 3 }] }] }); return; }
  asked.nomi.push(Date.now());
  if (u.pathname === '/reverse') return js({ osm_type: 'way', osm_id: 1, address: { road: 'Main Street' } });
  if (u.pathname === '/details') return js({ osm_type: 'W', address: [{ osm_type: 'R', osm_id: 77, type: 'administrative', admin_level: 9, localname: 'Mitte' }, { osm_type: 'R', osm_id: 7, type: 'administrative', admin_level: 4, localname: 'State' }] });
  if (u.pathname === '/lookup') return js(u.searchParams.get('osm_ids').split(',').filter((x) => x !== 'R404').map((x) => ({ osm_id: +x.slice(1), geojson: { type: 'Polygon', coordinates: [] } })));
  if (u.pathname === '/search') return js([{ display_name: 'Rome, Italy', name: 'Rome', lat: '41.9', lon: '12.5', extra: 1 }]);
  r.statusCode = 404; r.end();
}).listen(UP, '127.0.0.1');
const dir = mkdtempSync(join(tmpdir(), 'wd-many-')), kids = [];
async function worker(port, r2) {
  const conf = readFileSync('wrangler.toml', 'utf8').replace('main = "', `main = "${process.cwd()}/`) + (r2 ? '\n[[r2_buckets]]\nbinding = "TILES_R2"\nbucket_name = "world-drive-tiles"\n' : '');
  const file = join(dir, 'w' + port + '.toml'); writeFileSync(file, conf);
  const opt = ['-c', file, '--local', '--persist-to', join(dir, 'state')];
  const run = (args, rx) => new Promise((ok, no) => {
    const p = spawn('node_modules/.bin/wrangler', args, { stdio: ['ignore', 'pipe', 'pipe'], detached: true }); let log = ''; kids.push(p);
    const on = (d) => { log += d; if (rx && rx.test(log)) ok(p); }; p.stdout.on('data', on); p.stderr.on('data', on);
    p.on('exit', (c) => (c === 0 ? ok(p) : no(new Error(log))));
  });
  if (!r2) await run(['d1', 'execute', 'world-drive-tiles', '--file=schema.sql', '--yes', ...opt]);
  const vars = { OSM_API: `http://127.0.0.1:${UP}`, NOMINATIM: `http://127.0.0.1:${UP}`, OVERPASS_PLACES: `http://127.0.0.1:${UP}/over`, NOMI_WAIT_MS: 3000 };
  const p = await run(['dev', '--port', String(port), ...opt, ...Object.entries(vars).flatMap(([k, v]) => ['--var', k + ':' + v])], /Ready on/);
  return { base: `http://127.0.0.1:${port}`, stop: () => { try { process.kill(-p.pid); } catch { /* */ } } };
}
const unbundle = (buf) => { const n = buf.readUInt32BE(0), head = JSON.parse(buf.subarray(4, 4 + n)); let at = 4 + n; return { max: head.max, t: head.t.map(([k, st, enc, len]) => { const b = buf.subarray(at, at += len); return { k, enc, text: gunzipSync(enc === 'b64' ? Buffer.from(b.toString(), 'base64') : b).toString() }; }) }; };
try {
  let w = await worker(8791, false);
  const one = (k) => fetch(`${w.base}/v1/tile/16/${k}?h=${QUERY_HASH}`);
  const many = async (ks) => { const r = await fetch(`${w.base}/v1/tiles/16?h=${QUERY_HASH}&k=${ks.join(',')}`); return r.ok ? unbundle(Buffer.from(await r.arrayBuffer())) : r.status; };
  // 1. everybody in the same new place at once: each square is fetched from OpenStreetMap once
  const ks = ['100/200', '101/200', '100/201', '101/201'];
  assert.equal((await many(ks)).t.length, 0);
  let t = Date.now();
  const all = await Promise.all(Array.from({ length: N }, async (_, i) => { const r = await one(ks[i % 4]); return [r.status, (await r.text()).length]; }));
  assert.ok(all.every(([s, n]) => s === 200 && n > 500000), JSON.stringify(all.find(([s]) => s !== 200)));
  assert.equal(asked.map.length, 4, 'OSM API calls ' + asked.map.length);
  console.log(`${N} players ask for 4 new squares at once: ${asked.map.length} requests to the map server, all answered in ${Date.now() - t} ms`);
  // 2. bundles
  t = Date.now(); const b = await many([...ks, '5/5']);
  assert.equal(b.max, 4); assert.deepEqual(b.t.map((x) => x.k).sort(), [...ks].sort()); assert.ok(b.t.every((x) => x.enc === 'b64' && x.text.endsWith('</osm>')));
  console.log(`4 stored squares in one request: ${Date.now() - t} ms`);
  assert.equal(await many([]), 400); assert.equal((await fetch(`${w.base}/v1/tiles/16?h=beef&k=1/1`)).status, 409);
  // 3. places: 60 players in 3 new districts; every answer fetched once, never more than one request a second
  const get = async (p) => { const r = await fetch(`${w.base}/v1/place/${p}`); return { s: r.status, j: await r.json() }; };
  let busy = 0;
  const player = async (i) => { for (let k = 0; k < 20; k++) { const r = await get(`near/48.20${i % 3}/16.370`); if (r.s === 200) return r.j; busy++; assert.ok(r.j.busy); await sleep(1000); } throw new Error('no turn'); };
  t = Date.now(); const h = await Promise.all(Array.from({ length: 60 }, (_, i) => player(i)));
  assert.ok(h.every((x) => x.h.length === 2 && x.h[1].id === 'r77'));
  const calls = asked.nomi.length, gaps = asked.nomi.slice(1).map((x, i) => x - asked.nomi[i]);
  console.log(`60 players in 3 new places: ${calls} requests to the address server, shortest gap ${Math.min(...gaps)} ms, done in ${Date.now() - t} ms, told to wait ${busy} times`);
  assert.ok(Math.min(...gaps) >= 1000, 'gap'); assert.ok(calls <= 9, 'every answer fetched about once'); // reverse + details per place, a few asked again after a wait
  let n = asked.nomi.length; await Promise.all(Array.from({ length: N }, (_, i) => get(`near/48.20${i % 3}/16.370`))); assert.equal(asked.nomi.length, n);
  let r = await get('outline/0.0002/7,77,404'); assert.deepEqual(r.j.map((x) => x.osm_id), [7, 77]); n = asked.nomi.length;
  r = await get('outline/0.0002/7,404'); assert.equal(r.j.length, 1); assert.equal(asked.nomi.length, n);
  await sleep(1100); r = await get('search?q=ROME'); assert.deepEqual(r.j, [{ display_name: 'Rome, Italy', name: 'Rome', lat: '41.9', lon: '12.5' }]);
  r = await get('search?q=rome%20'); assert.equal(asked.nomi.length, n + 1);
  assert.equal((await get('roads/77')).s, 503); r = await get('roads/77'); assert.equal(r.s, 503); assert.equal(asked.over, 1); // not hammered after a failure
  overOk = true; r = await get('roads/78'); assert.equal(r.j.elements[0].geometry.length, 2); assert.equal(r.j.elements[0].id, undefined);
  assert.equal((await get('near/95.000/0.000')).s, 400); assert.equal((await get('what')).s, 400);
  console.log('places: outlines, search, streets ok');
  // 4. bigger storage switched on: the squares already stored move over, nothing is fetched again
  w.stop(); await sleep(500); w = await worker(8792, true); n = asked.map.length;
  let c = await many(ks); assert.equal(c.max, 9); assert.ok(c.t.length === 4 && c.t.every((x) => x.enc === 'gz' && x.text.endsWith('</osm>')));
  await sleep(1500); c = await many(ks); assert.equal(c.t.length, 4); assert.equal(asked.map.length, n);
  assert.equal((await one('300/300')).headers.get('x-wd-cache'), 'miss'); assert.equal((await one('300/300')).headers.get('x-wd-cache'), 'hit'); assert.equal((await many(['300/300'])).t.length, 1);
  console.log('switch to R2: old squares moved, new ones stored there');
  console.log('ALL OK');
} catch (e) { console.error(e); process.exitCode = 1; } finally {
  for (const k of kids) { try { process.kill(-k.pid); } catch { /* */ } }
  up.close(); await sleep(300); rmSync(dir, { recursive: true, force: true }); process.exit();
}
