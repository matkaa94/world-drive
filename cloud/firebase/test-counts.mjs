import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
// Player counts of live.js with many players, on a bare page without the game.
// Run: firebase emulators:start --only auth,database (cloud/firebase), then SDKDIR=<node_modules/firebase/> node cloud/firebase/test-counts.mjs [players]
const SDKDIR = process.env.SDKDIR || './node_modules/firebase/', N = +process.argv[2] || 24;
const LIVE = readFileSync(new URL('../../live.js', import.meta.url), 'utf8');
const CFG = `window.WD_CONFIG = { firebase: { apiKey: 'demo-key', projectId: 'demo-world-drive', appId: '1:1:web:1', databaseURL: 'https://demo-world-drive-default-rtdb.firebaseio.com' }, firebaseEmulator: { auth: 'http://127.0.0.1:9099', host: '127.0.0.1', databasePort: 9000 } };`;
const HTML = `<!doctype html><p id="live-online" hidden></p><script>${CFG}</script><script src="live.js"></script>`;
const web = createServer((q, r) => { const js = q.url === '/live.js'; r.setHeader('content-type', js ? 'text/javascript' : 'text/html'); r.end(js ? LIVE : HTML); }).listen(8766, '127.0.0.1');
const browser = await chromium.launch();
let bad = 0;
const check = (what, got, ok) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', what, JSON.stringify(got)); };
const until = async (f, ms = 60000) => { const t = Date.now(); let v; do { v = await f(); if (v) return v; await new Promise((r) => setTimeout(r, 250)); } while (Date.now() - t < ms); return v; };
async function player() {
  const ctx = await browser.newContext(), page = await ctx.newPage(), p = { ctx, page, reads: 0, bytes: 0 };
  await page.route('**/firebasejs/**', (r) => r.fulfill({ contentType: 'text/javascript', body: readFileSync(SDKDIR + new URL(r.request().url()).pathname.split('/').pop()) }));
  page.on('websocket', (w) => { w.on('framereceived', (d) => { p.bytes += d.payload.length; }); w.on('framesent', (d) => { if (/"a":"[qg]"/.test(d.payload) && /"p":"\\?\/?online"/.test(d.payload)) p.reads++; }); });
  page.on('pageerror', (e) => { bad++; console.log('pageerror', e.message); });
  await page.goto('http://127.0.0.1:8766/');
  await page.waitForFunction(() => window.WDLive.state.connected, null, { timeout: 30000 });
  return p;
}
const state = (p) => p.page.evaluate(() => window.WDLive.state), line = (p) => p.page.textContent('#live-online');
const drive = (p, lat, lon, place) => p.page.evaluate(([lat, lon, place]) => window.WDLive.update({ lat, lon, h: 0, v: 0, a: 100, car: 'hop36', mode: 'career', place }), [lat, lon, place]);

const all = [await player()];
check('first player counts at once', await line(all[0]), !!await until(async () => (await state(all[0])).online === 1, 5000));
while (all.length < N) all.push(...await Promise.all(Array.from({ length: Math.min(6, N - all.length) }, player)));
const [me, ...rest] = all, last = rest[rest.length - 1];
check('everyone is counted', await line(me), await until(async () => (await state(me)).online === N && (await state(last)).online === N));

// 5 drive in Paris, 2 in Lyon; my car stands in Paris
await Promise.all([...rest.slice(0, 5).map((p, i) => drive(p, 48.85 + i * 0.03, 2.35, 'Paris')), ...rest.slice(5, 7).map((p) => drive(p, 45.76, 4.83, 'Lyon'))]);
await me.page.evaluate(() => window.WDLive.around({ lat: 48.86, lon: 2.34 }));
check('near me: 5 in Paris', (await until(async () => { const s = await state(me); return s.near !== null && s; })).near, (await state(me)).near === 5);
const s1 = await until(async () => { const s = await state(me); return s.driving === 7 && s.towns.length === 2 && s; });
check('towns', s1 && s1.towns, s1 && s1.towns[0].place === 'Paris' && s1.towns[0].n === 5 && s1.towns[1].n === 2);
check('drivers do not listen to the count', (await state(rest[0])).counter, !(await state(rest[0])).counter);

// cost: how often is the whole list read, over 45 s
const b0 = me.bytes, r0 = all.reduce((s, p) => s + p.reads, 0);
await new Promise((r) => setTimeout(r, 45000));
const reads = all.reduce((s, p) => s + p.reads, 0) - r0, writers = (await Promise.all(all.map(state))).filter((s) => s.counter).length;
check('whole list read by all players together in 45 s', reads, reads >= 1 && reads <= 5);
check('rows of counters left', writers, writers <= 2);
console.log('     my download in these 45 s:', me.bytes - b0, 'bytes');

// the counter leaves: someone else takes over, and those who left are gone
const c = []; for (const p of all) if ((await state(p)).counter) c.push(p);
await Promise.all([...new Set([...c.filter((p) => p !== me), ...rest.slice(0, 3)])].map((p) => { p.gone = true; return p.ctx.close(); }));
const left = all.filter((p) => !p.gone).length;
check('after ' + (N - left) + ' left', await line(me), await until(async () => (await state(me)).online === left));
await me.page.evaluate(() => { window.WDLive.around(null); window.WDLive.around({ lat: 48.86, lon: 2.34 }); });
await until(async () => (await state(me)).near !== null);
check('near me after they left', await line(me), (await state(me)).near < 5);
await browser.close();
console.log(bad ? bad + ' failed' : 'all ok'); process.exit(bad ? 1 : 0);
