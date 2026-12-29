// World Drive reports: bugs (with pictures) and other players, sent by players, read only by the people who fix the game.
// Classic script, loaded after live.js. Without a Firebase config it does nothing.
//
// Store (rules: cloud/firebase/firestore.rules): Firestore reports/{b|p}_{uid}_{day}_{n}, pictures in reports/{id}/pics/{0..2}.
// Create only, five a day per player and kind; nobody but the reader account can read. The login is the anonymous one of
// live.js, so guests can report too. A report that cannot go out now (offline, or `reports` in config.js still off) waits
// on the device (IndexedDB) and goes out later. Reading: docs/reports.md.
(function () {
  'use strict';
  const CONF = window.WD_CONFIG || {};
  const FB = CONF.firebase && CONF.firebase.apiKey && CONF.firebase.projectId ? CONF.firebase : null;
  const SDK = (CONF.firebaseSdk || 'https://www.gstatic.com/firebasejs/13.5.1/').replace(/\/?$/, '/');
  const PER_DAY = 5, MAX_PICS = 3, PIC_BYTES = 600000, PIC_SIDE = 1600, WAITING = 10, WAIT_DAYS = 30, RETRY_MS = 10 * 60000;
  const COUNT_KEY = 'wd-reports-v1';
  const cut = (s, n) => String(s == null ? '' : s).slice(0, n);
  const now = () => (window.WDLive && WDLive.now ? WDLive.now() : Date.now()); // the server checks the day, a wrong clock must not matter

  // the last few errors of this visit, sent along with a bug
  const errors = [];
  const note = (m) => { if (errors.length > 7) errors.shift(); errors.push(cut(m, 240)); };
  addEventListener('error', (e) => { if (e.message) note(e.message + ' (' + cut(e.filename, 200).split('/').pop() + ':' + e.lineno + ')'); });
  addEventListener('unhandledrejection', (e) => note(e.reason && e.reason.message || e.reason));

  // ---- pictures: smaller, and written anew, so place and camera data inside a photo are gone
  async function shrink(src) {
    const img = src instanceof HTMLCanvasElement ? src : await createImageBitmap(src), k0 = Math.min(1, PIC_SIDE / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    for (let k = k0, q = 0.82; k > 0.05; k *= 0.8, q = Math.max(0.6, q - 0.08)) {
      c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', q));
      if (b && b.size <= PIC_BYTES) { if (img.close) img.close(); return b; }
    }
    throw new Error('picture');
  }

  // ---- waiting on this device
  let idb = null;
  const db = () => idb || (idb = new Promise((res, rej) => {
    const r = indexedDB.open('wd-reports', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('q', { keyPath: 'k' });
    r.onsuccess = () => res(r.result); r.onerror = () => { idb = null; rej(r.error); };
  }));
  const store = async (how, fn) => { const d = await db(); return new Promise((res, rej) => { const t = d.transaction('q', how), r = fn(t.objectStore('q')); t.oncomplete = () => res(r.result); t.onerror = t.onabort = () => rej(t.error); }); };

  // ---- how many went out today (the rules count too)
  const day = () => Math.floor(now() / 864e5);
  function count(kind, set) {
    let c = {}; try { c = JSON.parse(localStorage.getItem(COUNT_KEY)) || {}; } catch (e) { /* */ }
    if (c.d !== day()) c = { d: day() };
    if (set != null) { c[kind] = set; try { localStorage.setItem(COUNT_KEY, JSON.stringify(c)); } catch (e) { /* */ } }
    return c[kind] | 0;
  }

  // ---- sending
  let fire = null;
  async function connect() {
    const uid = await WDLive.start(); if (!uid) throw new Error('offline');
    if (!fire) {
      const [A, F] = await Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-firestore-lite.js')]);
      const d = F.getFirestore(A.getApps().find((a) => a.name === 'wd-live')), em = CONF.firebaseEmulator;
      if (em) F.connectFirestoreEmulator(d, em.host || '127.0.0.1', em.firestorePort || 8080);
      fire = { F, d };
    }
    return uid;
  }
  // true = stored on the server, false = no free place today
  async function post(row) {
    const uid = await connect(), { F, d } = fire, short = row.kind === 'player' ? 'p' : 'b';
    const pics = await Promise.all((row.pics || []).map(async (b) => F.Bytes.fromUint8Array(new Uint8Array(await b.arrayBuffer()))));
    const o = { kind: row.kind, uid, at: F.serverTimestamp(), ver: row.ver, name: row.name, text: row.text, info: row.info, pics: pics.length, state: 'new' };
    if (row.kind === 'player') Object.assign(o, { who: row.who, whoName: row.whoName, why: row.why });
    for (let n = count(row.kind); n < PER_DAY; n++) {
      const ref = F.doc(d, 'reports', short + '_' + uid + '_' + day() + '_' + n), w = F.writeBatch(d);
      w.set(ref, o); pics.forEach((b, i) => w.set(F.doc(ref, 'pics', String(i)), { b }));
      try { await w.commit(); count(row.kind, n + 1); return true; }
      catch (e) {
        // denied = this place is taken (an answer that got lost): try the next one. Only one more, pictures cost data.
        if (e && e.code === 'permission-denied' && n === count(row.kind) && n + 1 < PER_DAY) continue;
        throw e;
      }
    }
    return false;
  }

  let busy = null;
  function flush() {
    if (!FB || !CONF.reports || !window.WDLive || !navigator.onLine) return Promise.resolve();
    return busy || (busy = (async () => {
      for (const row of await store('readonly', (s) => s.getAll())) {
        try { if (Date.now() - row.t > WAIT_DAYS * 864e5 || (await post(row))) await store('readwrite', (s) => s.delete(row.k)); }
        catch (e) { api.err = String(e && (e.code || e.message) || e); if (!e || e.code !== 'permission-denied') throw e; } // refused: the others may still go
      }
    })().catch((e) => { api.err = String(e && (e.code || e.message) || e); }).finally(() => { busy = null; }));
  }

  // send({kind: 'bug', text, info, pics: [Blob]}) or ({kind: 'player', who, whoName, why, text, info})
  // -> 'sent' or 'kept' (waits on this device). Fails with 'limit' (five today), 'full' (ten waiting) or 'off'.
  async function send(r) {
    if (!FB || !window.WDLive) throw new Error('off');
    const kind = r.kind === 'player' ? 'player' : 'bug', C = window.WDCloud, b = document.getElementById('build-info');
    const waiting = await store('readonly', (s) => s.getAll()).catch(() => []);
    if (count(kind) + waiting.filter((q) => q.kind === kind && Math.floor(q.t / 864e5) === day()).length >= PER_DAY) throw new Error('limit');
    if (waiting.length >= WAITING) throw new Error('full');
    const row = {
      k: Date.now() + '-' + Math.random().toString(36).slice(2, 8), t: Date.now(), kind,
      ver: cut(b && b.textContent, 80), name: cut(C && C.board && C.board.picked, 24), text: cut(r.text, 2000).trim(), info: cut(r.info, 4000),
      pics: (r.pics || []).slice(0, MAX_PICS)
    };
    if (kind === 'player') Object.assign(row, { who: cut(r.who, 128), whoName: cut(r.whoName, 24), why: cut(r.why, 40) });
    let kept = true;
    try { await store('readwrite', (s) => s.put(row)); } catch (e) { kept = false; } // private windows may have no store: send at once or fail
    if (!kept) { if (CONF.reports && await post(row)) return 'sent'; throw new Error('off'); }
    await flush(); await flush(); // the first one may have been under way without this report
    return (await store('readonly', (s) => s.get(row.k))) ? 'kept' : 'sent';
  }

  const api = window.WDReport = { on: !!FB, err: '', send, shrink, flush, errors, max: MAX_PICS, waiting: () => store('readonly', (s) => s.count()) };
  if (FB) {
    setTimeout(flush, 15000); setInterval(flush, RETRY_MS); // after the start, which is busy enough
    addEventListener('online', () => setTimeout(flush, 3000));
  }
})();
