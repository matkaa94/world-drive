import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
// Run: emulators (see docs/cloud-saves.md), repo served on :8765, then: SDKDIR=<node_modules/firebase/> node cloud/firebase/test-cloud-saves.mjs
const SDKDIR = process.env.SDKDIR || './node_modules/firebase/';
const BASE = 'http://127.0.0.1:8765/';
const CFG = `window.WD_CONFIG = { tileCache: '', firebase: { apiKey: 'demo-key', authDomain: 'demo-world-drive.firebaseapp.com', projectId: 'demo-world-drive', appId: '1:1:web:1' }, firebaseEmulator: { auth: 'http://127.0.0.1:9099', host: '127.0.0.1', firestorePort: 8080 } };`;
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
async function device(name, seed, opt = {}) {
  const ctx = await browser.newContext();
  await ctx.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: CFG }));
  await ctx.route('https://www.gstatic.com/firebasejs/13.5.1/*', (r) => {
    const f = new URL(r.request().url()).pathname.split('/').pop();
    r.fulfill({ contentType: 'text/javascript', body: readFileSync(SDKDIR + f) });
  });
  if (opt.offline) await ctx.route('http://127.0.0.1:8080/**', (r) => r.abort());
  if (seed) await ctx.addInitScript((s) => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); } }, seed);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log(name, 'pageerror', e.message));
  await page.goto(BASE + 'index.html', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.WDCloud && document.querySelector('#wd-account')); await page.evaluate(() => window.__WD_CLOUD_READY);
  return { ctx, page };
}
const ls = (p, k) => p.evaluate((k) => localStorage.getItem(k), k);
const J = (o) => JSON.stringify(o);
const blk = (bytes) => Buffer.from(Uint8Array.from({ length: 512 }, (_, i) => bytes[i] || 0)).toString('base64');
const career = (lvl, xp, money) => J({ v: 1, money, xp, lvl, sp: 0, skills: {}, up: { starter: {}, super: {} }, fuel: {}, stats: { km: lvl * 10 } });

// ---- device A (PC): level 4 career, fog block 1, a district, a garage, one ticket used, one from a card
const A = await device('A', {
  'wd-career-v1': career(4, 50, 900), 'wd-fog-v1': J({ v: 1, b: { '100,-200': blk({ 0: 1 }) } }),
  'wd-streets-v1': J(['Gamma Str|1|2', 'Alpha Str|1|2']),
  'wd-districts-v1': J({ v: 1, start: 'r1', d: { r1: { n: 'Mitte', seen: 300, tot: 1000, km: 5, done: 0, nb: null, at: 10 } }, a: {} }),
  'wd-garages-v1': J({ v: 1, list: [{ id: 'g-home', lat: 48.2, lon: 16.37, h: 0, label: 'Home', t: 100, home: true }] }),
  'wd-openroad-v1': J({ v: 1, uses: [1000], adds: [1500] })
});
let t0 = Date.now();
await A.page.evaluate(() => window.WDCloud._testSignIn('matej-test', 'Matej Test'));
await A.page.waitForLoadState('load'); await A.page.waitForFunction(() => window.WDCloud && window.WDCloud.user); await A.page.evaluate(() => window.__WD_CLOUD_READY);
console.log('A signed in + first upload in', Date.now() - t0, 'ms; box:', (await A.page.textContent('#wd-account')).trim().slice(0, 80));

// ---- device B (phone): own guest progress — level 2, other fog block + same block other bit, district further, other garage, other token use
const B = await device('B', {
  'wd-career-v1': career(2, 10, 5000), 'wd-fog-v1': J({ v: 1, b: { '100,-200': blk({ 0: 2 }), '101,-200': blk({ 5: 255 }) } }),
  'wd-streets-v1': J(['Beta Str|1|2']),
  'wd-districts-v1': J({ v: 1, start: 'r9', d: { r1: { n: 'Mitte', seen: 500, tot: 1000, km: 7, done: 0, nb: ['r2'], at: 20 }, r9: { n: 'Nord', seen: 10, tot: 900, km: 1, done: 0, nb: null, at: 30 } }, a: {} }),
  'wd-garages-v1': J({ v: 1, list: [{ id: 'g-2', lat: 48.3, lon: 16.4, h: 1, label: 'Second', t: 200 }] }),
  'wd-openroad-v1': J({ v: 1, uses: [2000], spot: { lat: 3, lon: 4, t: 9 } })
});
const nav = B.page.waitForNavigation({ waitUntil: 'commit', timeout: 90000 });
await B.page.evaluate(() => window.WDCloud._testSignIn('matej-test', 'Matej Test'));
await nav; // merged into local, page restarts
await B.page.waitForFunction(() => window.WDCloud && window.WDCloud.user); await B.page.evaluate(() => window.__WD_CLOUD_READY);
const boot = await B.page.evaluate(() => window.__WD_CLOUD_READY);
console.log('B after reload: boot =', J(boot));
const bc = JSON.parse(await ls(B.page, 'wd-career-v1'));
assert.equal(bc.lvl, 4, 'career: higher total XP wins'); assert.equal(bc.money, 900);
const bf = JSON.parse(await ls(B.page, 'wd-fog-v1'));
assert.equal(Buffer.from(bf.b['100,-200'], 'base64')[0], 3, 'fog OR in same block'); assert.ok(bf.b['101,-200'], 'fog: other block kept');
assert.deepEqual(JSON.parse(await ls(B.page, 'wd-streets-v1')).sort(), ['Alpha Str|1|2', 'Beta Str|1|2', 'Gamma Str|1|2']);
const bd = JSON.parse(await ls(B.page, 'wd-districts-v1'));
assert.equal(bd.d.r1.seen, 500); assert.equal(bd.d.r1.at, 10); assert.deepEqual(bd.d.r1.nb, ['r2']); assert.ok(bd.d.r9); assert.equal(bd.start, 'r9');
const bg = JSON.parse(await ls(B.page, 'wd-garages-v1'));
assert.deepEqual(bg.list.map((g) => g.id), ['g-home', 'g-2'], 'garages union, home first');
const bo = JSON.parse(await ls(B.page, 'wd-openroad-v1'));
assert.deepEqual(bo.uses, [1000, 2000], 'ticket uses union'); assert.deepEqual(bo.adds, [1500], 'card tickets union');
console.log('B merged OK (career lvl 4, fog OR, streets/districts/garages/token-uses union)');

// ---- A restarts: gets B's fog + streets + garage, keeps its career
await A.page.reload({ waitUntil: 'domcontentloaded' }); await A.page.waitForFunction(() => window.WDCloud && window.WDCloud.user); await A.page.evaluate(() => window.__WD_CLOUD_READY);
console.log('A reload boot =', J(await A.page.evaluate(() => window.__WD_CLOUD_READY)));
assert.ok(JSON.parse(await ls(A.page, 'wd-fog-v1')).b['101,-200'], 'A got fog from B');
assert.equal(JSON.parse(await ls(A.page, 'wd-garages-v1')).list.length, 2);
assert.deepEqual(JSON.parse(await ls(A.page, 'wd-openroad-v1')).uses, [1000, 2000]);

// ---- A removes a garage; B has not heard of it, syncs, and must neither bring it back nor keep it
await A.page.evaluate(() => { const g = JSON.parse(localStorage.getItem('wd-garages-v1')); g.list = g.list.filter((q) => q.id !== 'g-2'); g.rm = { 'g-2': 5000 }; g.mv = 5000; localStorage.setItem('wd-garages-v1', JSON.stringify(g)); });
await A.page.evaluate(() => window.WDCloud.sync());
await B.page.evaluate(() => { const g = JSON.parse(localStorage.getItem('wd-garages-v1')); g.list.push({ id: 'g-3', lat: 48.4, lon: 16.5, h: 0, label: 'Third', t: 6000 }); localStorage.setItem('wd-garages-v1', JSON.stringify(g)); });
await B.page.evaluate(() => window.WDCloud.sync());
for (const D of [A, B]) {
  await D.page.reload({ waitUntil: 'domcontentloaded' }); await D.page.waitForFunction(() => window.WDCloud && window.WDCloud.user); await D.page.evaluate(() => window.__WD_CLOUD_READY);
  const g = JSON.parse(await ls(D.page, 'wd-garages-v1'));
  assert.deepEqual(g.list.map((q) => q.id), ['g-home', 'g-3'], 'removed garage stays removed, new one arrives'); assert.equal(g.mv, 5000);
}
console.log('Removed garage stays removed on both devices');

// ---- A plays on (game saves career), live sync pushes it; B gets it on its next start
await A.page.evaluate((c) => localStorage.setItem('wd-career-v1', c), career(5, 1, 1200));
const r = await A.page.evaluate(() => window.WDCloud.sync());
console.log('A live sync wrote', r.wrote, 'docs');
await B.page.reload({ waitUntil: 'domcontentloaded' }); await B.page.waitForFunction(() => window.WDCloud && window.WDCloud.user); await B.page.evaluate(() => window.__WD_CLOUD_READY);
assert.equal(JSON.parse(await ls(B.page, 'wd-career-v1')).lvl, 5, 'B picks up A\'s newer career on start');
// ---- B plays further (unconflicted): B's record goes up, A gets it
await B.page.evaluate((c) => localStorage.setItem('wd-career-v1', c), career(5, 99, 1500));
await B.page.evaluate(() => window.WDCloud.sync());
await A.page.reload({ waitUntil: 'domcontentloaded' }); await A.page.waitForFunction(() => window.WDCloud && window.WDCloud.user); await A.page.evaluate(() => window.__WD_CLOUD_READY);
console.log('A after', await ls(A.page,'wd-career-v1'), J(await A.page.evaluate(() => window.__WD_CLOUD_READY)));
assert.equal(JSON.parse(await ls(A.page, 'wd-career-v1')).money, 1500, 'A picks up B\'s newer save even with less XP difference');
console.log('Live sync + next-start pickup OK both ways');

// ---- offline device: Firestore unreachable → game still boots within the time limit, local data untouched
const C = await device('C', { 'wd-cloud-v1': await ls(A.page, 'wd-cloud-v1'), 'wd-career-v1': career(1, 0, 200) }, { offline: true });
t0 = Date.now();
const cb = await C.page.evaluate(() => window.__WD_CLOUD_READY);
console.log('C offline boot =', J(cb), 'career lvl', JSON.parse(await ls(C.page, 'wd-career-v1')).lvl);
const gameUp = await C.page.waitForFunction(() => document.getElementById('btn-stream-drive') && typeof window.__WD_TILECACHE === 'function', null, { timeout: 30000 }).then(() => true, () => false);
assert.ok(gameUp, 'game module started while offline');

// ---- signed-in device whose Firestore is unreachable: boot waits at most ~4 s, then the game runs
await A.ctx.route('http://127.0.0.1:8080/**', (r) => r.abort());
await A.page.reload({ waitUntil: 'domcontentloaded' });
t0 = Date.now(); await A.page.waitForFunction(() => window.__WD_CLOUD_READY);
const ab = await A.page.evaluate(() => window.__WD_CLOUD_READY);
const up = await A.page.waitForFunction(() => typeof window.__WD_TILECACHE === 'function', null, { timeout: 30000 }).then(() => true, () => false);
console.log('A signed in but offline: boot =', J(ab), 'after', Date.now() - t0, 'ms; game module up:', up, '; career money', JSON.parse(await ls(A.page, 'wd-career-v1')).money);
assert.ok(up); await A.ctx.unroute('http://127.0.0.1:8080/**');
await A.page.reload({ waitUntil: 'domcontentloaded' }); await A.page.waitForFunction(() => window.WDCloud && window.WDCloud.user); await A.page.evaluate(() => window.__WD_CLOUD_READY);
// ---- reset career wipes the cloud copy
await A.page.evaluate(() => window.WDCloud.wipe());
const left = await (await fetch('http://127.0.0.1:8080/v1/projects/demo-world-drive/databases/(default)/documents/players/' + (JSON.parse(await ls(A.page, 'wd-cloud-v1')).uid) + '/saves', { headers: { Authorization: 'Bearer owner' } })).json();
console.log('cloud saves after wipe:', (left.documents || []).map((d) => d.name.split('/').pop()));
assert.ok(!(left.documents || []).some((d) => /career|streets|districts|garages/.test(d.name)));
// ---- guest: progress saved on this device only (Matej changed the rule 2026-12-16)
const G = await device('G', null);
assert.equal(await G.page.evaluate(() => window.WDCloud.guest), false, 'no in-memory-only guest mode');
await G.page.evaluate(() => localStorage.setItem('wd-career-v1', JSON.stringify({ v: 1, lvl: 7, xp: 0, money: 1 })));
assert.equal(JSON.parse(await G.page.evaluate(() => localStorage.getItem('wd-career-v1'))).lvl, 7, 'game sees its own save in the session');
await G.page.reload({ waitUntil: 'domcontentloaded' }); await G.page.waitForFunction(() => window.WDCloud);
assert.equal(JSON.parse(await ls(G.page, 'wd-career-v1')).lvl, 7, 'guest progress kept on this device after reload');
assert.match(await G.page.textContent('#wd-account'), /progress saved on this device only/);
assert.equal(await G.page.evaluate(() => document.getElementById('wd-guest-hint').hidden), true, 'no HUD guest warning');
console.log('Guest: progress saved on this device, menu says so');
// ---- device with progress from before accounts: read as guest, guest session progress + old progress go into the account on first sign-in
const L = await device('L', { 'wd-career-v1': career(3, 0, 300), 'wd-fog-v1': J({ v: 1, b: { '500,-500': blk({ 9: 9 }) } }) });
assert.equal(JSON.parse(await ls(L.page, 'wd-career-v1')).lvl, 3);
assert.match(await L.page.textContent('#wd-account'), /level 3 progress on all your devices/);
await L.page.evaluate((c) => localStorage.setItem('wd-career-v1', c), career(6, 0, 300));
assert.equal(JSON.parse(await L.page.evaluate(() => window.__rawCareer = Storage.prototype.getItem.call(localStorage, 'wd-career-v1'))).lvl, 6, 'session sees lvl 6');
// new account, empty cloud: everything on the device is uploaded, no restart needed
await L.page.evaluate(() => window.WDCloud._testSignIn('legacy-player', 'Legacy'));
assert.equal(JSON.parse(await ls(L.page, 'wd-career-v1')).lvl, 6, 'guest session progress kept on first sign-in');
assert.ok(JSON.parse(await ls(L.page, 'wd-fog-v1')).b['500,-500'], 'old fog uploaded');
assert.equal(await L.page.evaluate(() => window.WDCloud.guest), false);
// sign out: progress leaves the device, next start is a guest with nothing
const navO = L.page.waitForNavigation({ waitUntil: 'commit', timeout: 90000 });
await L.page.evaluate(() => window.WDCloud.signOut()); await navO; await L.page.waitForFunction(() => window.WDCloud);
assert.equal(await ls(L.page, 'wd-career-v1'), null);
// sign in again: everything comes back from the cloud
const navB = L.page.waitForNavigation({ waitUntil: 'commit', timeout: 90000 });
await L.page.evaluate(() => window.WDCloud._testSignIn('legacy-player', 'Legacy')); await navB;
await L.page.waitForFunction(() => window.WDCloud && window.WDCloud.user); await L.page.evaluate(() => window.__WD_CLOUD_READY);
assert.equal(JSON.parse(await ls(L.page, 'wd-career-v1')).lvl, 6, 'progress back after signing in again');
console.log('Old device progress + guest session uploaded on first sign-in; sign-out clears the device; sign-in restores');
console.log('ALL CLOUD SAVE TESTS PASSED');
await browser.close();
