// End-to-end test of the tile cache worker: local D1 (wrangler dev), mock Overpass (OSM API backed).
// Run: npm test   (from cloud/tile-cache). Needs network access to api.openstreetmap.org.
import { spawn, execSync } from 'node:child_process';
import { gunzipSync } from 'node:zlib';
import assert from 'node:assert/strict';
import { QUERY_HASH } from '../src/query.js';

const MOCK = 9911, PORT = 8788, base = `http://127.0.0.1:${PORT}`;
const kids = [];
function start(cmd, args, readyRx) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] }); kids.push(p);
    let log = '';
    const on = (d) => { log += d; if (readyRx.test(log)) resolve(p); };
    p.stdout.on('data', on); p.stderr.on('data', on);
    p.on('exit', (c) => reject(new Error(cmd + ' exited ' + c + '\n' + log)));
    setTimeout(() => reject(new Error('timeout starting ' + cmd + '\n' + log)), 60000);
  });
}
const T = (x, y) => `${base}/v1/tile/16/${x}/${y}?h=${QUERY_HASH}`;
// Vienna, Stephansplatz: lon 16.3725, lat 48.2085
const tx = Math.floor((16.3725 + 180) / 360 * 65536);
const ty = Math.floor((1 - Math.log(Math.tan(48.2085 * Math.PI / 180) + 1 / Math.cos(48.2085 * Math.PI / 180)) / Math.PI) / 2 * 65536);
const calls = async () => (await (await fetch(`http://127.0.0.1:${MOCK}/calls`)).json()).n;
const mode = (m) => fetch(`http://127.0.0.1:${MOCK}/mode?m=${m}`);

try {
  execSync('npx wrangler d1 execute world-drive-tiles --local --file=schema.sql', { stdio: 'ignore' });
  execSync(`npx wrangler d1 execute world-drive-tiles --local --command "DELETE FROM tiles"`, { stdio: 'ignore' });
  await start('node', ['test/mock-overpass.mjs', String(MOCK)], /mock overpass on/);
  await start('npx', ['wrangler', 'dev', '--local', '--port', String(PORT), '--var', `OVERPASS:http://127.0.0.1:${MOCK}/api/interpreter`, '--var', 'REFRESH_DAYS:21'], /Ready on/);

  // 1. info + attribution
  const info = await (await fetch(base + '/')).json();
  assert.equal(info.queryHash, QUERY_HASH); assert.match(info.attribution, /OpenStreetMap/);
  // 2. miss → Overpass once, gzip JSON with elements
  let t0 = Date.now(), r = await fetch(T(tx, ty));
  assert.equal(r.status, 200); assert.equal(r.headers.get('x-wd-cache'), 'miss');
  assert.equal(r.headers.get('access-control-allow-origin'), '*');
  const j = await r.json(); assert.ok(j.elements.length > 100, 'elements ' + j.elements.length);
  console.log(`miss: ${j.elements.length} elements in ${Date.now() - t0} ms, overpass calls ${await calls()}`);
  assert.equal(await calls(), 1);
  // 3. hit → no new Overpass call, same data
  t0 = Date.now(); r = await fetch(T(tx, ty));
  assert.equal(r.headers.get('x-wd-cache'), 'hit'); const j2 = await r.json();
  assert.equal(j2.elements.length, j.elements.length); assert.equal(await calls(), 1);
  console.log(`hit: ${Date.now() - t0} ms, overpass calls still ${await calls()}`);
  // 4. wrong query hash → 409 (game then goes straight to Overpass)
  r = await fetch(`${base}/v1/tile/16/${tx}/${ty}?h=deadbeef`); assert.equal(r.status, 409);
  // 5. bad input
  assert.equal((await fetch(`${base}/v1/tile/15/1/1`)).status, 400);
  assert.equal((await fetch(`${base}/v1/tile/16/99999999/1`)).status, 400);
  // 6. partial Overpass answer is NOT stored; Overpass down → the same square from the OSM API (XML)
  await mode('partial'); r = await fetch(T(tx + 1, ty)); assert.equal(r.status, 200);
  const xml = await r.text(); assert.ok(xml.startsWith('<?xml') && xml.includes('</osm>'), 'OSM API fallback');
  console.log(`Overpass partial → OSM API fallback stored: ${xml.length} bytes XML`);
  await mode('down');
  // 7. stale tile is still served while Overpass is down
  execSync(`npx wrangler d1 execute world-drive-tiles --local --command "UPDATE tiles SET fetched = 1"`, { stdio: 'ignore' });
  r = await fetch(T(tx, ty)); assert.equal(r.headers.get('x-wd-cache'), 'stale'); assert.equal((await r.json()).elements.length, j.elements.length);
  // 8. background refresh once Overpass is back
  await mode('ok');
  execSync(`npx wrangler d1 execute world-drive-tiles --local --command "UPDATE tiles SET fetched = 1, refreshing = 0"`, { stdio: 'ignore' });
  const before = await calls(); r = await fetch(T(tx, ty)); assert.equal(r.headers.get('x-wd-cache'), 'stale'); await r.arrayBuffer();
  for (let i = 0; i < 60 && (await calls()) === before; i++) await new Promise((s) => setTimeout(s, 500));
  await new Promise((s) => setTimeout(s, 1500));
  r = await fetch(T(tx, ty)); assert.equal(r.headers.get('x-wd-cache'), 'hit'); await r.arrayBuffer();
  // 9. "map fixed" signal only for tiles older than 1 h
  r = await (await fetch(`${base}/v1/refresh/16/${tx}/${ty}`, { method: 'POST' })).json(); assert.equal(r.queued, false);
  // 10. stats
  const st = await (await fetch(base + '/v1/stats')).json(); assert.equal(st.tiles, 2); assert.ok(st.gzipBytes > 1000);
  const ratio = JSON.stringify(j).length / st.gzipBytes;
  console.log(`stats: ${st.tiles} tiles, ${st.gzipBytes} gzip bytes (${ratio.toFixed(1)}x smaller than JSON)`);
  console.log('ALL TILE CACHE TESTS PASSED');
} finally {
  for (const k of kids) { try { k.kill('SIGTERM'); } catch { /* */ } }
  try { execSync(`pkill -f "wrangler dev --local --port ${PORT}"`); } catch { /* */ }
}
