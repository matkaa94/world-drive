// Load test of live.js in node: many clients, firebase web SDK against the emulators. needs: npm i firebase; emulators:start --only auth,database (cloud/firebase). Run: node load-live.mjs alone|pairs|crowd players seconds path/to/live.js
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import * as A from 'firebase/app'; import * as U from 'firebase/auth'; import * as D from 'firebase/database';
const [scen, N, SEC, FILE] = [process.argv[2], +process.argv[3], +process.argv[4], process.argv[5]];
let src = readFileSync(FILE, 'utf8').replace(/Promise\.all\(\[import\(SDK \+ 'firebase-app\.js'\)[^\]]*\]\)/, 'Promise.resolve([__A, __U, __D])');
const stat = { sets: 0, recv: 0, maxRecv: 0 };
const clients = [];
function client(i) {
  const c = { recv: 0 };
  const D2 = { ...D,
    set: (r, v) => { if (String(r).includes('/cells/') && v && v.v !== undefined) stat.sets++; return D.set(r, v); },
    onChildAdded: (q, f, e) => D.onChildAdded(q, (s) => { if (s.val() && s.val().v !== undefined) c.recv++; f(s); }, e), onChildChanged: (q, f, e) => D.onChildChanged(q, (s) => { if (s.val() && s.val().v !== undefined) c.recv++; f(s); }, e) };
  const A2 = { ...A, getApps: () => [], initializeApp: (cfg) => A.initializeApp(cfg, 'c' + i) };
  const U2 = { ...U, getAuth: (app) => U.initializeAuth(app, { persistence: U.inMemoryPersistence }) };
  const w = { WD_CONFIG: { firebase: { apiKey: 'demo-key', projectId: 'demo-world-drive', appId: '1:1:web:1', databaseURL: 'https://demo-world-drive-default-rtdb.firebaseio.com' }, firebaseEmulator: { auth: 'http://127.0.0.1:9099', host: '127.0.0.1', databasePort: 9000 } } };
  const ctx = { window: w, document: { visibilityState: 'visible', readyState: 'complete', getElementById: () => null, addEventListener() {} }, addEventListener() {}, console: { warn: console.warn, log() {} }, setTimeout, setInterval, clearTimeout, clearInterval, performance, Date, Math, Object, Promise, Map, Set, Number, String, JSON, __A: A2, __U: U2, __D: D2 };
  vm.runInNewContext(src, ctx); c.L = w.WDLive; clients.push(c); return c;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (let i = 0; i < N; i++) { client(i); if (i % 10 === 9) await sleep(250); }
for (let k = 0; k < 120 && clients.some((c) => !c.L.state.connected); k++) await sleep(250);
console.log(scen, 'connected', clients.filter((c) => c.L.state.connected).length, 'of', N);
const t0 = Date.now();
// alone: everyone in another city; crowd: everyone within ~600 m; pairs: two and two 60 m apart
const pos = (i, t) => { const m = 12 * t / 111320; // 43 km/h north
  if (scen === 'alone') return [30 + (i % 20), 2 + Math.floor(i / 20) + (m * 1.0)];
  if (scen === 'pairs') return [30 + ((i >> 1) % 20) + (i & 1) * 0.0005 + 0.003 + m % 0.005, 2 + Math.floor((i >> 1) / 20)];
  return [48.2005 + (i % 10) * 0.0005 + Math.sin(t / 10 + i) * 0.0005, 16.3701 + Math.floor(i / 10) * 0.0005]; };
const step = () => { const t = (Date.now() - t0) / 1000; clients.forEach((c, i) => { const [lat, lon] = pos(i, t); c.L.update({ lat, lon, h: 0, v: 12, a: 100, car: 'hop36', mode: 'career', place: 'X' }); c.L.remotes(); }); };
const iv = setInterval(step, 50);
await sleep(6000);
const s0 = stat.sets, r0 = clients.map((c) => c.recv);
await sleep(SEC * 1000);
const rec = clients.map((c, i) => (c.recv - r0[i]) / SEC);
console.log(JSON.stringify({ scen, n: N, writesPerSec: +((stat.sets - s0) / SEC).toFixed(1), perCar: +((stat.sets - s0) / SEC / N).toFixed(2), recvPerPlayerAvg: +(rec.reduce((a, b) => a + b, 0) / N).toFixed(1), recvMax: +Math.max(...rec).toFixed(1), remotesSeen: Math.max(...clients.map((c) => c.L.remotes().length)) }));
process.exit(0);
