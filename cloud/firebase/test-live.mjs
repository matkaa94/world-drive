import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
// Run: firebase emulators:start --only auth,database (cloud/firebase), repo served on :8765, then SDKDIR=<node_modules/firebase/> node cloud/firebase/test-live.mjs
const SDKDIR = process.env.SDKDIR || './node_modules/firebase/';
const BASE = 'http://127.0.0.1:8765/';
const CFG = `window.WD_CONFIG = { tileCache: '', firebase: { apiKey: 'demo-key', authDomain: 'demo-world-drive.firebaseapp.com', projectId: 'demo-world-drive', appId: '1:1:web:1', databaseURL: 'https://demo-world-drive-default-rtdb.firebaseio.com' }, firebaseEmulator: { auth: 'http://127.0.0.1:9099', host: '127.0.0.1', firestorePort: 8080, databasePort: 9000 } };`;
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
async function device(name) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await ctx.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: CFG }));
  await ctx.route('https://www.gstatic.com/firebasejs/13.5.1/*', (r) => r.fulfill({ contentType: 'text/javascript', body: readFileSync(SDKDIR + new URL(r.request().url()).pathname.split('/').pop()) }));
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log(name, 'pageerror', e.message));
  page.on('console', (m) => { if (/live|error/i.test(m.text())) console.log(name, 'console', m.text().slice(0, 200)); });
  await page.goto(BASE + 'index.html', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.WDLive && window.WDLive.state.connected, null, { timeout: 30000 });
  return { ctx, page };
}
const A = await device('A'), B = await device('B');
await A.page.waitForFunction(() => window.WDLive.state.online === 2, null, { timeout: 60000 });
console.log('menu line A:', (await A.page.textContent('#live-online')).trim());
// B "drives" 40 m north of A's spot, A drives in the same cell
const ll = { lat: 48.2024, lon: 16.3695 };
await A.page.evaluate((ll) => window.WDLive.update({ ...ll, h: 0, v: 0, a: 230, car: 'hop36', mode: 'career', place: 'Mitte' }), ll);
for (let i = 0; i < 12; i++) {
  await B.page.evaluate(([ll, i]) => window.WDLive.update({ lat: ll.lat + 0.00036 + i * 0.00002, lon: ll.lon, h: 0, v: 8, a: 231, car: 'super', mode: 'open', place: 'Nord' }), [ll, i]);
  await B.page.waitForTimeout(260);
}
await A.page.waitForTimeout(800);
console.log('A remotes:', JSON.stringify(await A.page.evaluate(() => window.WDLive.remotes().map((r) => ({ name: r.name, car: r.car, lat: +r.lat.toFixed(6), v: r.v })))));
console.log('A state:', JSON.stringify(await A.page.evaluate(() => window.WDLive.state)));
await A.page.waitForTimeout(1500);
console.log('menu line A:', (await A.page.textContent('#live-online')).trim());
console.log('towns:', JSON.stringify(await A.page.evaluate(() => window.WDLive.state.towns)));
// rules: writing another player's row must fail
console.log('foreign write:', await B.page.evaluate(async () => { try { const m = await import('https://www.gstatic.com/firebasejs/13.5.1/firebase-database.js'); const app = (await import('https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js')).getApp('wd-live'); await m.set(m.ref(m.getDatabase(app, 'https://demo-world-drive-default-rtdb.firebaseio.com'), 'online/someoneelse'), { n: 'x', p: 'y', m: 'menu', t: 1 }); return 'ALLOWED (bad)'; } catch (e) { return 'denied: ' + (e.code || e.message); } }));
console.log('bad field:', await B.page.evaluate(async () => { const m = await import('https://www.gstatic.com/firebasejs/13.5.1/firebase-database.js'); const app = (await import('https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js')).getApp('wd-live'); try { await m.set(m.ref(m.getDatabase(app, 'https://demo-world-drive-default-rtdb.firebaseio.com'), 'cells/4821_1630/' + window.WDLive.uid), { x: 1, y: 2, h: 0, t: 1, evil: 'x' }); return 'ALLOWED (bad)'; } catch (e) { return 'denied: ' + (e.code || e.message); } }));
// B closes the tab → disappears from A (A goes back to the menu: only open menus follow the count)
await A.page.evaluate(() => window.WDLive.idle());
await B.ctx.close();
await A.page.waitForFunction(() => window.WDLive.state.online === 1, null, { timeout: 60000 });
await A.page.waitForTimeout(500);
console.log('after B left: online', await A.page.evaluate(() => window.WDLive.state.online), 'remotes', await A.page.evaluate(() => window.WDLive.remotes().length));
await browser.close();
