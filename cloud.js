// World Drive cloud saves: Google sign-in (Firebase Auth) + progress synced across devices (Firestore).
// Classic script, loaded before the game module. Works purely on the game's localStorage saves, so the
// game code does not change; without a Firebase config, without login or offline it does nothing.
//
// How it fits the game:
//  - window.__WD_CLOUD_READY: the game module awaits it before it reads any save. Signed in → the cloud
//    copy is pulled and merged into localStorage first (max BOOT_WAIT_MS, then the game starts anyway).
//  - While playing: every SYNC_EVERY_MS (and when the tab is hidden) the saves that changed are merged
//    into the cloud. The running game is never overwritten; progress from another device that arrives
//    mid-session is offered with a "Reload" note and is loaded on the next start anyway.
//  - Merge rules (SAVE_KEYS below): fog OR, sets union, districts max progress, career = the record
//    with more total XP when two devices both played since the last sync, newest-wins for positions.
//  - Firestore layout: players/{uid} (name, last seen), players/{uid}/saves/{key} {rev, at, data},
//    players/{uid}/fog/{superblock} {b, at}. Rules: firestore.rules (only the owner can read/write).
// Details, setup and how other features add their keys: docs/cloud-saves.md.
(function () {
  'use strict';
  const CONF = window.WD_CONFIG || {};
  const FB = CONF.firebase && CONF.firebase.apiKey && CONF.firebase.projectId ? CONF.firebase : null;
  const SDK = (CONF.firebaseSdk || 'https://www.gstatic.com/firebasejs/13.5.1/').replace(/\/?$/, '/');
  const META_KEY = 'wd-cloud-v1';
  // Google Identity Services (GIS) client id = the "Web client (auto created by Google Service)" of the
  // Firebase project. With it, sign-in uses Google's own button / One Tap sheet on this page and hands
  // the Google ID token to Firebase (signInWithCredential): no firebaseapp.com popup page involved,
  // which failed on Chrome Android (popup result never came back to github.io, Matej 0.94/0.95).
  // Needs https://matkaa94.github.io in that client's "Authorized JavaScript origins" (Google Cloud console).
  const GIS_ID = CONF.googleClientId || '';
  const BOOT_WAIT_MS = 4000, SYNC_EVERY_MS = 90000, FOG_SHARD = 16;

  // ---------------------------------------------------------------- merge rules per save key
  const xpNeed = (l) => Math.round(180 + 110 * Math.pow(Math.max(0, l - 1), 1.35));
  function careerScore(c) {
    let t = 0;
    for (let l = 1; l < (c.lvl | 0); l++) t += xpNeed(l);
    return t + (+c.xp || 0) + ((c.stats && +c.stats.km) || 0) * 1e-3;
  }
  const parse = (s) => { try { return JSON.parse(s); } catch (e) { return null; } };
  const byT = (a, b) => ((b && +b.t) || 0) > ((a && +a.t) || 0) ? b : a;
  // Garage parts of the save that lost the comparison: a part bought on one device disappeared when the
  // other device had more XP. Every part keeps its highest stage per car. Returns win itself if nothing is missing.
  // Mileage: per car and device the higher counter (every device counts only its own km), per explorer the higher total
  // (both devices can have paid the same breaks, adding them up would count twice). Returns win itself if nothing is missing.
  function mergeOdo(win, lose) {
    const odo = Object.assign({}, win.odo), idle = Object.assign({}, win.idle && win.idle.odo); let more = false, moreIdle = false;
    for (const [car, o] of Object.entries((lose && lose.odo) || {})) for (const [dev, km] of Object.entries(o || {})) {
      if ((+km || 0) > (+(odo[car] || {})[dev] || 0)) { odo[car] = Object.assign({}, odo[car], { [dev]: +km }); more = true; }
    }
    for (const [n, km] of Object.entries((lose && lose.idle && lose.idle.odo) || {})) if ((+km || 0) > (+idle[n] || 0)) { idle[n] = +km; moreIdle = true; }
    if (more) win = Object.assign({}, win, { odo });
    // km per day: {day: {m: {device: km}, x: {explorer: km}}}, the same rule for every number
    let days = null;
    for (const [day, d] of Object.entries((lose && lose.days) || {})) for (const p of ['m', 'x']) for (const [id, km] of Object.entries((d && d[p]) || {})) {
      const own = ((days || win.days || {})[day]) || {};
      if ((+km || 0) > (+(own[p] || {})[id] || 0)) { days = days || Object.assign({}, win.days); days[day] = Object.assign({}, own, { [p]: Object.assign({}, own[p], { [id]: +km }) }); }
    }
    if (days) win = Object.assign({}, win, { days });
    if ((+(lose && lose.odo0) || 0) > (+win.odo0 || 0)) win = Object.assign({}, win, { odo0: +lose.odo0 }); // km from before the counters
    return moreIdle ? Object.assign({}, win, { idle: Object.assign({}, win.idle, { odo: idle }) }) : win;
  }
  function keepParts(win, lose) {
    if (!win) return win;
    const win0 = win; win = mergeOdo(win, lose);
    const up = Object.assign({}, win.up); let more = win !== win0;
    for (const car of Object.keys((lose && lose.up) || {})) {
      const o = Object.assign({}, up[car]);
      for (const id of Object.keys(lose.up[car] || {})) if ((lose.up[car][id] | 0) > (o[id] | 0)) { o[id] = lose.up[car][id] | 0; more = true; }
      up[car] = o;
    }
    // bought cars: owned on one device = owned everywhere. A save from before the car dealer has no list; the game
    // gives it the smallest and the fastest car (same rule as the career loader in index.html).
    const owned = (r) => (r && Array.isArray(r.cars) ? r.cars : r && r.v === 1 && careerScore(r) > 0 ? ['hop36', 'over48s'] : []);
    const cars = [...new Set([...owned(win), ...owned(lose)])];
    // paint and style: every car keeps the look that was fitted last, on whichever device
    const look = Object.assign({}, win && win.look); let newer = false;
    for (const [car, l] of Object.entries((lose && lose.look) || {})) if (l && (+l.t || 0) > ((look[car] && +look[car].t) || 0)) { look[car] = l; newer = true; }
    if (newer) { win = Object.assign({}, win, { look }); more = true; }
    if (win && Array.isArray(win.cars) && cars.length > win.cars.length) return Object.assign({}, win, { up, cars });
    if (win && !Array.isArray(win.cars) && lose && Array.isArray(lose.cars) && lose.cars.some((id) => id !== 'hop36' && id !== 'over48s')) return Object.assign({}, win, { up, cars });
    return more ? Object.assign({}, win, { up }) : win;
  }
  const SAVE_KEYS = {
    // whole record; if both devices changed it since the last sync, keep the one with more total XP
    // (keep: garage parts paid for on the losing device are not thrown away)
    'wd-career-v1': { kind: 'record', better: (a, b) => careerScore(b) > careerScore(a) ? b : a, keep: keepParts },
    // "continue driving" spot: the newest one
    'wd-last-spot-v1': { kind: 'record', better: byT },
    // uncovered streets: set union (newest kept when over the cap)
    'wd-streets-v1': { kind: 'merge', merge: (a, b) => {
      const s = new Set([...(Array.isArray(b) ? b : []), ...(Array.isArray(a) ? a : [])]);
      const all = [...s]; return all.length > 10000 ? all.slice(all.length - 10000) : all;
    } },
    // districts: union of ids, max progress, earliest finish
    'wd-districts-v1': { kind: 'merge', merge: mergeDistricts },
    // garages: union by id, newer t wins for the same id, removed ones stay removed
    'wd-garages-v1': { kind: 'merge', merge: mergeGarages },
    // found landmarks: union by id, earliest find kept
    'wd-landmarks-v1': { kind: 'merge', merge: (a, b) => {
      const f = Object.assign({}, (b && b.f) || {});
      for (const [id, x] of Object.entries((a && a.f) || {})) { const y = f[id]; if (!y || (+x[3] || 0) < (+y[3] || 0)) f[id] = x; }
      return { v: 1, f };
    } },
    // time trials: union of courses by id (removed ones stay removed), best medal, faster lap per car
    'wd-trials-v1': { kind: 'merge', merge: (a, b) => {
      const rm = Object.assign({}, (b && b.rm) || {}, (a && a.rm) || {}), m = new Map();
      for (const x of [...((b && b.list) || []), ...((a && a.list) || [])]) {
        if (!x || !x.id || rm[x.id]) continue;
        const y = m.get(x.id); if (!y) { m.set(x.id, x); continue; }
        const best = Object.assign({}, y.best); for (const [c, l] of Object.entries(x.best || {})) if (!best[c] || l.t < best[c].t) best[c] = l;
        m.set(x.id, Object.assign({}, y, x, { md: Math.max(x.md | 0, y.md | 0), best }));
      }
      // famous courses (their streets come with the game): only medal and best laps are saved
      const w = {};
      for (const src of [(b && b.w) || {}, (a && a.w) || {}]) for (const [id, x] of Object.entries(src)) {
        const y = w[id]; if (!y) { w[id] = x; continue; }
        const best = Object.assign({}, y.best); for (const [c, l] of Object.entries(x.best || {})) if (!best[c] || l.t < best[c].t) best[c] = l;
        w[id] = Object.assign({}, y, x, { md: Math.max(x.md | 0, y.md | 0), best });
      }
      return { v: 1, list: [...m.values()].sort((x, y) => x.t - y.t), rm, w };
    } },
    // travel tickets: union of the use log and of the tickets from cards (so two devices can't farm tickets)
    'wd-openroad-v1': { kind: 'merge', merge: (a, b) => {
      const join = (k) => [...new Set([...((a && a[k]) || []), ...((b && b[k]) || [])])].filter(Number.isFinite).sort((x, y) => x - y).slice(-500);
      return { v: 1, uses: join('uses'), adds: join('adds') };
    } },
    // hidden players: per player the newest change
    'wd-hidden-v1': { kind: 'merge', merge: (a, b) => {
      const h = Object.assign({}, b && b.h);
      for (const [c, x] of Object.entries((a && a.h) || {})) if (!h[c] || (+x.t || 0) >= (+h[c].t || 0)) h[c] = x;
      return { v: 1, h };
    } },
    // friends: the older friend code stays (friends know it), per friend the newest change
    'wd-friends-v1': { kind: 'merge', merge: (a, b) => {
      const old = !a || !a.code ? b : !b || !b.code ? a : (+b.ct || 0) <= (+a.ct || 0) ? b : a, f = Object.assign({}, b && b.f);
      for (const [c, x] of Object.entries((a && a.f) || {})) if (!f[c] || (+x.t || 0) >= (+f[c].t || 0)) f[c] = x;
      const nm = b && b.name && (!a || !a.name || (+b.nt || 0) > (+a.nt || 0)) ? b : a || {}; // the name typed last, on any device
      return Object.assign({}, b, a, { v: 1, code: (old && old.code) || '', ct: (old && old.ct) || 0, f, name: nm.name || '', nt: +nm.nt || 0 });
    } }
  };
  // {v:1, list:[{id, lat, lon, h, label, t: last change, c?: built (when t moved on), home?, hs?: chosen as home at}], rm?: {id: removed at}, mv?: last move or removal}
  function mergeGarages(a, b) {
    const la = (a && a.list) || [], lb = (b && b.list) || [], m = new Map(), born = (g) => +g.c || +g.t || 0;
    for (const g of [...lb, ...la]) if (g && g.id != null) m.set(g.id, byT(m.get(g.id), g));
    // a removed garage must not come back from a device that has not heard of it yet
    const rm = Object.assign({}, b && b.rm, a && a.rm);
    let list = [...m.values()].filter((g) => !rm[g.id]);
    // two devices each removed the garage the other one kept: the one removed last stays, a player always has a garage
    if (!list.length && m.size) { list = [[...m.values()].sort((x, y) => rm[y.id] - rm[x.id])[0]]; delete rm[list[0].id]; }
    // exactly one home garage: the one chosen last by the player, else the oldest (2026-12-16: a newer one replaced
    // Matej's original home). A second home that only one device knows and nobody chose is that device's first start
    // from before it was signed in: it is dropped, it would take a garage slot the player never paid for.
    const homes = list.filter((g) => g.home).sort((x, y) => (+y.hs || 0) - (+x.hs || 0) || born(x) - born(y));
    const both = (g) => la.some((q) => q && q.id === g.id) && lb.some((q) => q && q.id === g.id);
    if (homes.length > 1) list = list.filter((g) => !g.home || g === homes[0] || g.hs || both(g)).map((g) => { if (!g.home || g === homes[0]) return g; const o = Object.assign({}, g); delete o.home; delete o.hs; return o; });
    list.sort((x, y) => (y.home ? 1 : 0) - (x.home ? 1 : 0) || born(x) - born(y));
    if (list.length && !list[0].home) list[0] = Object.assign({}, list[0], { home: true });
    const out = Object.assign({}, b || {}, a || {}, { v: 1, list }), mv = Math.max(+(a && a.mv) || 0, +(b && b.mv) || 0);
    if (Object.keys(rm).length) out.rm = rm; else delete out.rm;
    if (mv) out.mv = mv;
    return out;
  }
  function mergeDistricts(a, b) {
    a = a && a.d ? a : { v: 1, start: '', d: {}, a: {} };
    b = b && b.d ? b : { v: 1, start: '', d: {}, a: {} };
    const out = { v: 1, start: a.start || b.start || '', d: {}, a: Object.assign({}, b.a || {}, a.a || {}) };
    for (const id of new Set([...Object.keys(a.d), ...Object.keys(b.d)])) {
      const x = a.d[id], y = b.d[id];
      if (!x || !y) { out.d[id] = Object.assign({}, x || y); continue; }
      const base = (+y.seen || 0) > (+x.seen || 0) ? y : x;
      const o = Object.assign({}, x, y, base);
      o.seen = Math.max(+x.seen || 0, +y.seen || 0); o.km = Math.max(+x.km || 0, +y.km || 0); o.tot = Math.max(+x.tot || 0, +y.tot || 0);
      o.done = x.done && y.done ? Math.min(x.done, y.done) : (x.done || y.done || 0);
      o.nb = x.nb && y.nb ? [...new Set([...x.nb, ...y.nb])] : (x.nb || y.nb || null);
      if (x.at && y.at) o.at = Math.min(x.at, y.at);
      out.d[id] = o;
    }
    return out;
  }
  // fog of war (wd-fog-v1 = {v:1, b:{"bc,br": base64 of 512 bytes}}): bitwise OR per 64x64 block
  function orBlock(p, q) {
    if (!p) return q; if (!q || p === q) return p;
    const x = atob(p), y = atob(q); let s = '';
    for (let i = 0; i < 512; i++) s += String.fromCharCode((x.charCodeAt(i) | y.charCodeAt(i)) & 255);
    return btoa(s);
  }
  const shardOf = (bk) => { const p = bk.split(','); return Math.floor(+p[0] / FOG_SHARD) + '_' + Math.floor(+p[1] / FOG_SHARD); };
  function fogShards(fogStr) {
    const f = parse(fogStr), out = {};
    if (!f || f.v !== 1 || !f.b) return out;
    for (const k of Object.keys(f.b).sort()) { const s = shardOf(k); (out[s] || (out[s] = {}))[k] = f.b[k]; }
    return out;
  }

  // ---------------------------------------------------------------- local meta
  function fnv(s) { let h = 0x811c9dc5; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16); }
  // raw access to the real localStorage (guest mode below redirects the game's own calls)
  const SP = window.Storage && Storage.prototype;
  const rawGet = SP ? SP.getItem : null, rawSet = SP ? SP.setItem : null, rawDel = SP ? SP.removeItem : null;
  const LS = {
    get(k) { try { return rawGet.call(localStorage, k); } catch (e) { return null; } },
    set(k, v) { try { rawSet.call(localStorage, k, v); return true; } catch (e) { return false; } },
    del(k) { try { rawDel.call(localStorage, k); } catch (e) { /* */ } }
  };
  let meta = parse(LS.get(META_KEY)) || {};
  if (!meta.keys) meta.keys = {};
  if (!meta.fog) meta.fog = {};
  const saveMeta = () => LS.set(META_KEY, JSON.stringify(meta));

  // ---------------------------------------------------------------- guest mode (Matej 2026-12-16)
  // CHANGED by Matej the same day: guests DO keep their progress, on this device only; Google sign-in
  // adds the same progress on every device. So GUEST_NO_SAVE is false and the redirect below is idle.
  // (Kept switchable in case the rule changes back.) Old notes:
  // Not signed in = guest: progress is NOT saved. The game keeps reading and writing its saves as usual,
  // but for these keys the writes land in memory only (lost on reload). Progress already on the device
  // (from before accounts) is still read, kept untouched, and goes into the account on the first sign-in,
  // together with what was driven in this guest session. Travel ticket use stays saved for guests,
  // or a reload would hand out new tickets.
  const GUEST_KEYS = ['wd-career-v1', 'wd-fog-v1', 'wd-streets-v1', 'wd-districts-v1', 'wd-garages-v1', 'wd-landmarks-v1', 'wd-trials-v1', 'wd-last-spot-v1'];
  const PROGRESS_KEYS = GUEST_KEYS.concat(['wd-openroad-v1', 'wd-friends-v1', 'wd-hidden-v1']);
  const shadow = new Map();
  const GUEST_NO_SAVE = false;
  let guest = !!(GUEST_NO_SAVE && FB && !meta.uid && SP);
  if (SP) {
    SP.getItem = function (k) { return guest && this === localStorage && GUEST_KEYS.includes(k) && shadow.has(k) ? shadow.get(k) : rawGet.call(this, k); };
    SP.setItem = function (k, v) { if (guest && this === localStorage && GUEST_KEYS.includes(k)) { shadow.set(k, String(v)); return; } rawSet.call(this, k, v); };
    // a guest "Reset career" really starts over, also for progress from before accounts
    SP.removeItem = function (k) { if (guest && this === localStorage && GUEST_KEYS.includes(k)) shadow.set(k, null); rawDel.call(this, k); };
  }
  // first sign-in: this guest session's progress becomes the device's save, then it is merged with the cloud
  function commitGuest() {
    for (const [k, v] of shadow) { if (v == null) LS.del(k); else LS.set(k, v); }
    shadow.clear(); guest = false;
  }
  function localLevel() { const c = parse(LS.get('wd-career-v1')); return c && c.lvl > 1 ? c.lvl : 0; }

  // ---------------------------------------------------------------- Firebase (loaded on demand)
  const st = { msg: '', mods: null, sdk: null, app: null, auth: null, db: null, user: null, busy: null, lastSync: 0, newer: false, err: '', bootLate: false, booted: false };
  function loadSdk() {
    if (st.sdk) return st.sdk;
    st.sdk = Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-auth.js'), import(SDK + 'firebase-firestore-lite.js')]).then(([A, U, F]) => {
      st.app = A.initializeApp(FB, 'world-drive');
      st.auth = U.getAuth(st.app);
      st.db = F.getFirestore(st.app);
      const em = CONF.firebaseEmulator;
      if (em) { U.connectAuthEmulator(st.auth, em.auth, { disableWarnings: true }); F.connectFirestoreEmulator(st.db, em.host || '127.0.0.1', em.firestorePort || 8080); }
      st.mods = { A, U, F };
      return st.mods;
    });
    st.sdk.catch(() => { st.sdk = null; });
    return st.sdk;
  }
  function firstUser(U) {
    return new Promise((res) => { const off = U.onAuthStateChanged(st.auth, (u) => { off(); res(u); }); });
  }
  function setUser(u) {
    st.user = u || null;
    if (u) {
      if (meta.uid && meta.uid !== u.uid) { meta.keys = {}; meta.fog = {}; } // another account: everything local counts as new
      meta.uid = u.uid; meta.name = u.displayName || u.email || 'Player'; meta.photo = u.photoURL || '';
    } else { meta.uid = ''; if (GUEST_NO_SAVE && FB && SP && !st.booted) guest = true; } // sign-in expired: guest from now on
    saveMeta(); ui();
  }

  // ---------------------------------------------------------------- sync
  // apply = may write merged data into localStorage (only before the game has read it, or before a reload).
  // full  = read every cloud doc (boot / sign-in); otherwise only keys that changed locally are sent.
  async function sync(opt) {
    if (st.busy) return st.busy.catch(() => {}).then(() => sync(opt)); // one at a time, never skip an asked sync
    st.busy = (async () => {
      const { F } = await loadSdk();
      if (!st.user) return { changed: false };
      const uid = st.user.uid, canApply = () => !!opt.apply; // read late: a boot sync that took too long must not write
      const saves = F.collection(st.db, 'players', uid, 'saves'), fogCol = F.collection(st.db, 'players', uid, 'fog');
      let changed = false, wrote = 0;
      // ---- plain keys
      const cloud = {};
      if (opt.full) { (await F.getDocs(saves)).forEach((d) => { cloud[d.id] = d.data(); }); }
      for (const key of Object.keys(SAVE_KEYS)) {
        const spec = SAVE_KEYS[key], local = LS.get(key), m = meta.keys[key] || {};
        const localChanged = local != null && fnv(local) !== m.h;
        if (!opt.full && !localChanged) continue;
        const ref = F.doc(saves, key);
        const res = await F.runTransaction(st.db, async (tx) => {
          const snap = await tx.get(ref), c = snap.exists() ? snap.data() : null;
          const cRev = c ? (c.rev | 0) : 0, cData = c ? c.data : null;
          const cloudChanged = cRev !== (m.rev | 0);
          let result = local, push = false;
          if (spec.kind === 'record') {
            if (cData == null) { push = local != null; }
            else if (local == null) result = cData;
            else if (localChanged && cloudChanged) {
              const pl = parse(local), pc = parse(cData);
              const win = spec.better(pl, pc), full = spec.keep ? spec.keep(win, win === pl ? pc : pl) : win;
              result = full !== win ? JSON.stringify(full) : win === pl ? local : cData;
              push = result !== cData;
            } else if (localChanged) push = local !== cData;
            else if (cloudChanged) result = cData;
          } else {
            const merged = cData == null ? local : local == null ? cData : JSON.stringify(spec.merge(parse(local), parse(cData)));
            result = merged; push = merged != null && merged !== cData;
          }
          const rev = push ? cRev + 1 : cRev;
          if (push) tx.set(ref, { rev, at: Date.now(), data: result });
          return { result, rev, push };
        });
        if (res.push) wrote++;
        if (res.result != null && res.result !== local) {
          if (canApply()) { LS.set(key, res.result); changed = true; meta.keys[key] = { rev: res.rev, h: fnv(res.result) }; }
          else { st.newer = true; meta.keys[key] = { rev: m.rev | 0, h: local != null ? fnv(local) : '' }; if (res.push && spec.kind !== 'record') meta.keys[key].rev = res.rev; } // record: keep the old rev, so the next start still takes the cloud copy
        } else meta.keys[key] = { rev: res.rev, h: local != null ? fnv(local) : '' };
      }
      // ---- fog of war, sharded
      const localFog = LS.get('wd-fog-v1'), shards = fogShards(localFog), cloudFog = {};
      if (opt.full) (await F.getDocs(fogCol)).forEach((d) => { cloudFog[d.id] = d.data().b || {}; });
      const ids = new Set(Object.keys(shards)); if (opt.full) Object.keys(cloudFog).forEach((s) => ids.add(s));
      const merged = {};
      for (const s of ids) {
        const mine = shards[s] || {}, h = fnv(JSON.stringify(mine));
        const mineChanged = !!shards[s] && h !== meta.fog[s];
        if (!opt.full && !mineChanged) continue;
        const ref = F.doc(fogCol, s);
        const out = mineChanged
          ? await F.runTransaction(st.db, async (tx) => {
            const snap = await tx.get(ref), c = snap.exists() ? (snap.data().b || {}) : {};
            const o = Object.assign({}, c);
            for (const k of Object.keys(mine)) o[k] = orBlock(o[k], mine[k]);
            if (JSON.stringify(o) !== JSON.stringify(c)) { tx.set(ref, { b: o, at: Date.now() }); wrote++; }
            return o;
          })
          : (() => { const o = Object.assign({}, cloudFog[s] || {}); for (const k of Object.keys(mine)) o[k] = orBlock(o[k], mine[k]); return o; })();
        merged[s] = out; meta.fog[s] = h;
      }
      if (Object.keys(merged).length) {
        const f = parse(localFog) || { v: 1, b: {} }; if (!f.b) f.b = {};
        let diff = false;
        for (const s of Object.keys(merged)) for (const k of Object.keys(merged[s])) if (f.b[k] !== merged[s][k]) { f.b[k] = merged[s][k]; diff = true; }
        if (diff) {
          if (canApply()) { const txt = JSON.stringify({ v: 1, b: f.b }); LS.set('wd-fog-v1', txt); changed = true; for (const [s, sh] of Object.entries(fogShards(txt))) meta.fog[s] = fnv(JSON.stringify(sh)); }
          else st.newer = true;
        }
      }
      if (opt.full) { try { await F.setDoc(F.doc(st.db, 'players', uid), { v: 1, name: meta.name || '', seen: Date.now() }, { merge: true }); } catch (e) { /* profile is optional */ } }
      st.lastSync = Date.now(); st.err = ''; meta.at = st.lastSync; saveMeta();
      return { changed, wrote };
    })().catch((e) => { st.err = String(e && (e.code || e.message) || e); throw e; }).finally(() => { st.busy = null; ui(); });
    return st.busy;
  }

  // ---------------------------------------------------------------- boot gate for the game module
  window.__WD_CLOUD_READY = (async () => {
    if (!FB || !meta.uid) { st.booted = true; return { cloud: false }; }
    const work = (async () => {
      const { U } = await loadSdk();
      const u = await firstUser(U);
      setUser(u);
      if (!u) return { cloud: false };
      const r = await sync({ full: true, get apply() { return !st.bootLate; } });
      await boardPull();
      return { cloud: true, changed: r.changed };
    })();
    work.catch(() => {});
    const t = new Promise((res) => setTimeout(() => res({ cloud: 'late' }), BOOT_WAIT_MS));
    const r = await Promise.race([work.catch((e) => ({ cloud: 'error', error: String(e) })), t]);
    if (r.cloud === 'late') { st.bootLate = true; work.then(() => ui()).catch(() => {}); }
    st.booted = true;
    return r;
  })();

  // ---------------------------------------------------------------- live sync while playing
  function liveSync() { if (st.user && st.booted && !st.busy) sync({ full: false, apply: false }).then(() => boardPush(false)).catch(() => {}); }
  setInterval(liveSync, SYNC_EVERY_MS);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') liveSync(); });

  // ---------------------------------------------------------------- sign in / out
  // The Google popup must open inside the tap itself, or the browser blocks it (phones are strict).
  // So the SDK is loaded ahead (st.mods, see preload below) and signInWithPopup is called without any
  // await before it. No redirect fallback: on github.io the redirect comes back from firebaseapp.com,
  // a different site, and browsers that partition storage (Chrome, Safari) lose the result, which
  // looked like "signed in but still the sign-in button" (Matej 0.94).
  function signIn() {
    if (!FB) return;
    st.err = '';
    if (GIS_ID && !gisReady) { ui('Preparing Google sign-in…'); loadGis().then(() => ui()).catch((e) => { st.err = String(e && e.message || e); ui(); }); return; }
    if (!st.mods) { ui('Preparing Google sign-in… tap again in a moment'); loadSdk().then(() => ui()).catch((e) => { st.err = 'could not load sign-in (' + (e && e.message || e) + ')'; ui(); }); return; }
    const U = st.mods.U;
    const p = new U.GoogleAuthProvider();
    p.setCustomParameters({ prompt: 'select_account' });
    let pr;
    try { pr = U.signInWithPopup(st.auth, p); } catch (e) { pr = Promise.reject(e); }
    ui('Waiting for Google sign-in…');
    pr.then((cred) => afterSignIn(cred.user)).catch((e) => {
      const c = (e && e.code) || '';
      st.err = c === 'auth/popup-blocked' ? 'the browser blocked the Google window: allow pop-ups for this site and tap again'
        : c === 'auth/popup-closed-by-user' || c === 'auth/cancelled-popup-request' ? 'sign-in window was closed before finishing, tap to try again'
          : c === 'auth/unauthorized-domain' ? 'this address is not authorised in Firebase (Authentication → Settings → Authorised domains)'
            : String(c || (e && e.message) || e);
      ui();
    });
  }
  async function afterSignIn(u) {
    commitGuest();
    setUser(u); ui('Syncing your progress…');
    // the game already read its saves: merge into localStorage, then restart so the game loads them
    const r = await sync({ full: true, apply: true });
    await boardPull();
    if (r.changed) { ui('Cloud progress loaded, restarting…'); setTimeout(() => location.reload(), 600); }
  }
  // Sign out: progress is safe in the account, so it leaves this device (the next guest, or another
  // Google account, must not get it). If the last sync fails, nothing is removed and sign-out waits.
  async function signOut() {
    if (!st.auth) return;
    ui('Saving before sign-out…');
    try { await sync({ full: false, apply: false }); }
    catch (e) { st.err = 'offline: progress not uploaded yet, sign-out cancelled'; ui(); return; }
    const { U } = await loadSdk();
    await U.signOut(st.auth);
    for (const k of PROGRESS_KEYS) LS.del(k);
    LS.del(BOARD_NAME_KEY); // the next player on this device types their own name
    meta.keys = {}; meta.fog = {}; setUser(null);
    location.reload();
  }
  const WIPE_KEYS = ['wd-career-v1', 'wd-streets-v1', 'wd-districts-v1', 'wd-garages-v1', 'wd-landmarks-v1', 'wd-trials-v1']; // what the game's Reset career removes
  // "Reset career": wipe the cloud copy too, or the merge would bring the old progress back
  async function wipe() {
    if (!st.user) { meta.keys = {}; meta.fog = {}; saveMeta(); return; }
    const { F } = await loadSdk();
    const uid = st.user.uid;
    for (const col of ['saves', 'fog']) {
      const snap = await F.getDocs(F.collection(st.db, 'players', uid, col));
      const b = F.writeBatch(st.db);
      snap.forEach((d) => { if (col === 'fog' || WIPE_KEYS.includes(d.id)) b.delete(d.ref); });
      await b.commit();
    }
    meta.keys = {}; meta.fog = {}; saveMeta();
  }

  // ---------------------------------------------------------------- Google Identity Services sign-in
  let gisP = null, gisReady = false;
  function loadGis() {
    if (!GIS_ID) return Promise.reject(new Error('no client id'));
    if (gisP) return gisP;
    gisP = new Promise((res, rej) => {
      const sc = document.createElement('script');
      sc.src = 'https://accounts.google.com/gsi/client'; sc.async = true;
      sc.onload = () => {
        try {
          google.accounts.id.initialize({ client_id: GIS_ID, callback: gisCredential, auto_select: false, cancel_on_tap_outside: true, use_fedcm_for_prompt: true, use_fedcm_for_button: true, context: 'signin', itp_support: true });
          gisReady = true; res();
        } catch (e) { rej(e); }
      };
      sc.onerror = () => rej(new Error('Google sign-in script did not load'));
      document.head.appendChild(sc);
    });
    gisP.catch(() => { gisP = null; });
    return gisP;
  }
  async function gisCredential(resp) {
    st.err = ''; st.msg = 'Signing in…'; ui();
    try {
      const { U } = await loadSdk();
      const r = await U.signInWithCredential(st.auth, U.GoogleAuthProvider.credential(resp.credential));
      st.msg = ''; await afterSignIn(r.user);
    } catch (e) { st.msg = ''; st.err = 'Google sign-in: ' + String((e && (e.code || e.message)) || e); ui(); }
  }
  function gisButton(el) {
    if (!gisReady || !el) return;
    const w = Math.max(200, Math.min(400, Math.floor(el.clientWidth || 270)));
    try { google.accounts.id.renderButton(el, { type: 'standard', theme: 'filled_black', size: 'large', text: 'signin_with', shape: 'pill', width: w, logo_alignment: 'center' }); } catch (e) { /* */ }
  }

  // ---------------------------------------------------------------- menu UI
  // A small chip on the main screen; tapping it opens the full account panel. It opens by itself when there is
  // something to decide or to fix (newer progress on another device, an error).
  let box = null, accOpen = false, accNews = '';
  function ui(msg) {
    if (!FB) return;
    st.note = msg || '';
    if (window.__WD_NAME_SYNC) window.__WD_NAME_SYNC(); // the name window offers sign-in too
    if (!box) {
      const card = document.querySelector('#menu .card');
      if (!card) return;
      box = document.createElement('div');
      box.id = 'wd-account';
      (document.getElementById('wd-account-slot') || card).appendChild(box);
      document.addEventListener('pointerdown', (e) => { if (accOpen && !box.contains(e.target)) { accOpen = false; ui(); } });
      box.addEventListener('keydown', (e) => { if (e.key === 'Escape' && accOpen) { e.stopPropagation(); accOpen = false; ui(); box.querySelector('.acc-chip').focus(); } });
      box.addEventListener('click', (e) => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.a === 'open') { accOpen = !accOpen; ui(); box.querySelector('.acc-chip').focus(); }
        else if (b.dataset.a === 'in') signIn();
        else if (b.dataset.a === 'out') signOut();
        else if (b.dataset.a === 'reload') location.reload();
        else if (b.dataset.a === 'sync') sync({ full: false, apply: false }).catch(() => {});
      });
    }
    const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    let h;
    if (st.user) {
      const when = st.lastSync ? new Date(st.lastSync).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
      h = '<div style="display:flex;align-items:center;justify-content:center;gap:8px">' +
        (meta.photo ? '<img src="' + esc(meta.photo) + '" alt="" width="22" height="22" referrerpolicy="no-referrer" style="border-radius:50%">' : '') +
        '<b>' + esc(meta.name || 'Signed in') + '</b></div>' +
        '<div style="opacity:.7;margin:4px 0 8px">' + esc(msg || (st.busy ? 'Syncing…' : when ? 'Progress saved to your Google account · ' + when : 'Progress saved to your Google account')) + '</div>' +
        (st.newer ? '<button type="button" data-a="reload" class="primary" style="margin-bottom:6px">Newer progress from another device: reload</button>' : '') +
        '<button type="button" data-a="out" style="min-height:32px;padding:4px 12px;font-size:12px">Sign out</button>';
    } else {
      const lv = localLevel();
      h = '<div style="font-weight:600;margin-bottom:6px">Playing as guest: progress saved on this device only</div>' +
        (gisReady ? '<div data-gsi style="display:flex;justify-content:center;min-height:44px"></div>'
          : '<button type="button" data-a="in" class="primary" style="width:100%">Sign in with Google</button>') +
        '<div style="opacity:.7;margin-top:6px">' + esc(msg || st.msg || (lv ? 'Sign in to keep your level ' + lv + ' progress on all your devices.' : 'Sign in to keep your progress on all your devices.')) + '</div>' +
        (gisReady ? '<button type="button" data-a="in" style="margin-top:6px;min-height:28px;padding:2px 10px;font-size:11px;opacity:.7">Other sign-in window</button>' : '');
    }
    if (st.err) h += '<div style="color:#e7a06a;margin-top:6px">Cloud save: ' + esc(st.err) + '</div>';
    const news = (st.newer ? 'n' : '') + (st.err || '');
    if (news !== accNews) { accNews = news; if (news) accOpen = true; }
    const icon = (n) => '<svg class="ic" aria-hidden="true"><use href="#i-' + n + '"/></svg>';
    box.innerHTML = '<button type="button" class="acc-chip" data-a="open" aria-expanded="' + accOpen + '">' +
      (st.user && meta.photo ? '<img src="' + esc(meta.photo) + '" alt="" width="28" height="28" referrerpolicy="no-referrer">' : icon('circle-user-round')) +
      '<span><b>' + esc(st.user ? meta.name || 'Signed in' : 'Sign in') + '</b><small>' + (st.err ? 'Cloud save problem' : st.newer ? 'Newer progress found' : st.user ? (st.busy ? 'Syncing…' : 'Progress saved online') : 'Guest: saved on this device only') + '</small></span></button>' +
      '<div class="acc-panel"' + (accOpen ? '' : ' hidden') + '>' + h + '</div>';
    if (!st.user && accOpen) gisButton(box.querySelector('[data-gsi]'));
    hudHint();
  }
  // small line under the street name while driving
  function hudHint() {
    const loc = document.getElementById('loc');
    if (!loc) return;
    let el = document.getElementById('wd-guest-hint');
    if (!el) {
      el = document.createElement('div'); el.id = 'wd-guest-hint';
      el.style.cssText = 'font-size:11px;letter-spacing:.04em;color:#e7c56a;opacity:.85;margin-top:2px';
      el.textContent = 'Guest · progress not saved · sign in from the menu'; // only when GUEST_NO_SAVE
      loc.appendChild(el);
    }
    el.hidden = !guest || !!st.user;
  }
  if (FB) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => ui()); else ui();
    // returning from a redirect sign-in (phones where the popup was blocked)
    // guests: load the sign-in code in the background, so a tap can open the Google window at once
    if (!meta.uid) setTimeout(() => { loadSdk().then(() => ui()).catch(() => {}); if (GIS_ID) loadGis().then(() => ui()).catch(() => {}); }, 1200);
  }

  // ---------------------------------------------------------------- leaderboards
  // leaderboard/{uid} = { name, km, districts, drift, earned, streets, at }: one public row per signed-in
  // player, written from the local career save (sync + when the board opens), readable by every signed-in
  // player. The name is the one the player typed at the first start (index.html "player name"; two players may have the
  // same one), never the Google name. "Driver XXXX" is only left for old saves that have not been asked yet.
  // Rules: firestore.rules (owner writes only their row, numbers checked).
  // Rude names (Matej 2026-12-29). Checked when a name is typed AND when a name from another player arrives, because a
  // changed game could send anything. Real names must pass (Dick, Hancock, Yoshitaka, Pornchai, Cassandra), so:
  // INSIDE = refused anywhere in a word, only words that no real name contains; ALONE = refused only as a whole word.
  // Number plates have their own, stricter filter (carlook.js). Test: world-drive-tests/name/rude.cjs.
  const RUDE_INSIDE = ('fuck fvck nigger nigga faggot cunt bitch whore asshole arsehole dickhead cocksuck blowjob handjob cumshot vagina dildo masturbat wanker wetback douchebag childporn pornhub paedophil pedophil ' +
    'bigdick smalldick suckmy mydick bullshit shithead shitface shitty bigcock mycock hitler himmler goebbels siegheil heilh neonazi whitepower holocaust auschwitz gaskammer gaschamber killjew killallj gasthej killyourself killurself nsdap ' +
    'assmunch jigaboo raghead shemale gangbang rimjob footjob deepthroat orgasm jailbait bukkake clitoris daterape apeshit ' +
    'arschloch hurensohn fotze wichser wixxer schlampe schwuchtel missgeburt schwanzlutsch ficker ficken fickdich scheisse pimmel kinderfick judensau drecksau votze ' +
    'kurwa kurva kurcina kurac jebem jebote pizda pizdec pierdol skurwysyn jebany dziwka kokotina zmrd zkurv orospu siktir yarrak gotveren aminakoy klootzak kankerhoer kankerlijer godverdomme ' +
    'hijodeputa hijaputa mierda pendejo gilipolla hijoputa putain enfoire bougnoule niquetamere connard connasse stronzo vaffanculo puttana stronza coglion mignotta caralho filhodaputa madarchod bhenchod behenchod chutiya bhosdi pidor pedercin ' +
    'пизд ебать ебаны ебанут ебал хуило хуин охуе бляд пидор пидар мудак шлюха гандон гитлер нигер').split(' ');
  const RUDE_ALONE = ('fuk fck fuc shit ass asses arse anal anus cum cock cocks tits boobs penis pussy pussies slut sluts twat fag fags jizz clit milf hentai incest porn porno sex rape raper rapist nazi nazis kkk kys pedo paedo retard retarded ' +
    'tranny chink gook paki spic nigra niga bastard wank arsch fick hure huren nutte nutten neger kanake spast spasti titten muschi puta puto putas maricon cabron joder follar salope salaud pute putes merde encule negre batard cazzo merda frocio ' +
    'foda foder buceta boceta viado porra chuj cipa jebac picka picke jebi supak govno ustasa ustase cetnik tschusch amcik kanker hoer neuken wichse spacko cyka blyat huj kokot kutas ' +
    'хуй хуи хер сука суки нахуй похуй жопа ебат ебля говно').split(' ');
  const RUDE_FINE = /scunthorpe|penistone|\bde cock\b/g;
  const nmPlain = (s) => s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[ßıłøđæ]/g, (c) => ({ ß: 'ss', ı: 'i', ł: 'l', ø: 'o', đ: 'd', æ: 'ae' }[c]));
  // doubled letters stay doubled (Niger is a country), more of them never help to get past
  // whole words are stricter about it, a doubled letter makes another word (Rapper, Hurree, Putte)
  const nmRx = (w, one) => nmPlain(w).replace(/(.)\1/g, '$1{2,}').replace(/([^\d{},+])(?!\{)/g, one ? '(?:$1{3,}|$1)' : '$1+');
  const RUDE_IN = new RegExp(RUDE_INSIDE.map((w) => nmRx(w)).join('|')), RUDE_ONE = new RegExp('^(?:' + RUDE_ALONE.map((w) => nmRx(w, true)).join('|') + ')$');
  const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', 9: 'g' }, ALIKE = { а: 'a', е: 'e', о: 'o', р: 'p', с: 'c', х: 'x', у: 'y', к: 'k', т: 't', м: 'm', н: 'h', в: 'b', і: 'i', ѕ: 's', ј: 'j' };
  const rudeSeen = new Map();
  function nameRude(name) {
    const raw = String(name || '').slice(0, 40);
    if (rudeSeen.has(raw)) return rudeSeen.get(raw);
    let bad = /(^|\D)(1488|8814)(\D|$)/.test(raw.replace(/[ ._'-]/g, ''));
    const views = [raw, raw.replace(/(\p{Ll})(?=\p{Lu})/gu, '$1 ')].map((s) => nmPlain(s).replace(RUDE_FINE, ''));
    for (const v of views) for (const x of [v, v.replace(/[авеіѕјкмнорстух]/g, (c) => ALIKE[c])]) for (const y of [x, x.replace(/\d/g, (c) => LEET[c] || c), x.replace(/1/g, 'l').replace(/\d/g, (c) => LEET[c] || c)]) {
      const parts = y.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
      // letters written one by one ("a s s") count as a word
      const words = parts.concat(parts.map((p) => p.replace(/^\d+|\d+$/g, '')));
      let run = '';
      for (const p of parts.concat('--')) { if ([...p].length === 1) run += p; else { if (run) words.push(run); run = ''; } }
      if (words.some((w) => RUDE_IN.test(w) || RUDE_ONE.test(w))) bad = true;
      // split in two ("fu ck you"): only from the start of a word to the end of a word
      for (let i = 0; i < parts.length && !bad; i++) for (let j = i + 2; j <= parts.length; j++) { const w = parts.slice(i, j).join(''), m = RUDE_IN.exec(w); if (m && (m[0] === w || m[0] + 's' === w)) bad = true; }
    }
    if (rudeSeen.size > 2000) rudeSeen.clear();
    rudeSeen.set(raw, bad);
    return bad;
  }
  const BOARD_FIELDS = ['km', 'districts', 'drift', 'earned', 'streets'];
  const BOARD_NAME_KEY = 'wd-board-name';
  function boardName() {
    const n = pickedName();
    return n || (st.user ? 'Driver ' + st.user.uid.slice(0, 4).toUpperCase() : 'Driver');
  }
  const NAME_MAX = 16;
  // a rude name from before the filter counts as none: the player is asked again
  const pickedName = () => { const n = (LS.get(BOARD_NAME_KEY) || '').trim(); return nameRude(n) ? '' : n; };
  // another device may have picked the name already
  async function boardPull() {
    if (!st.user || pickedName()) return;
    try {
      const { F } = await loadSdk();
      const d = await F.getDoc(F.doc(st.db, 'leaderboard', st.user.uid)), n = d.exists() && d.data().name;
      if (n && !/^Driver [0-9A-Z]{4}$/.test(n) && !pickedName()) { LS.set(BOARD_NAME_KEY, String(n).slice(0, 20)); ui(); }
    } catch (e) { /* offline, or rules not published yet */ }
  }
  function boardRow() {
    const c = parse(LS.get('wd-career-v1')), s = (c && c.stats) || {};
    const num = (v, max) => Math.max(0, Math.min(max, Math.round((+v || 0) * 10) / 10));
    return { name: boardName(), km: num(s.km, 1e7), districts: Math.round(num(s.districts, 1e6)), drift: num(s.bestDrift, 3600), earned: Math.round(num(s.earned, 1e10)), streets: Math.round(num(s.streets, 1e7)) };
  }
  let boardSent = '';
  async function boardPush(force) {
    if (!st.user) return false;
    const { F } = await loadSdk();
    if (!boardSent) await boardPull();
    const row = boardRow(), h = fnv(JSON.stringify(row));
    if (!force && h === boardSent) return true;
    await F.setDoc(F.doc(st.db, 'leaderboard', st.user.uid), Object.assign(row, { at: Date.now() }));
    boardSent = h;
    return true;
  }
  // top n players for one field, plus your own row (pushed first so you see your newest numbers)
  async function boardTop(field, n) {
    if (!BOARD_FIELDS.includes(field)) throw new Error('bad field');
    if (!st.user) return { signedIn: false, rows: [], me: boardRow() };
    const { F } = await loadSdk();
    let pushErr = null;
    try { await boardPush(false); } catch (e) { pushErr = e; }
    const q = F.query(F.collection(st.db, 'leaderboard'), F.orderBy(field, 'desc'), F.limit(n || 20));
    const rows = [];
    (await F.getDocs(q)).forEach((d) => { const v = d.data(); rows.push({ id: d.id, me: d.id === st.user.uid, name: nameRude(v.name) ? 'Driver' : String(v.name || 'Driver').slice(0, 20), v: +v[field] || 0 }); });
    return { signedIn: true, rows, me: boardRow(), pushErr: pushErr ? String(pushErr.code || pushErr.message || pushErr) : '' };
  }
  function boardSetName(name) {
    const n = String(name || '').normalize('NFC').replace(/[^\p{L}\p{M}\p{N} ._'-]/gu, '').replace(/ {2,}/g, ' ').trim().slice(0, NAME_MAX).trim();
    if ([...n].length < 2 || !/[\p{L}\p{N}]/u.test(n) || nameRude(n)) return false; // the published rules want 2 characters
    LS.set(BOARD_NAME_KEY, n);
    boardPush(true).catch(() => {});
    return n;
  }

  window.WDCloud = {
    enabled: !!FB,
    get guest() { return guest; },
    get user() { return st.user ? { uid: st.user.uid, name: meta.name } : null; },
    get state() { return { lastSync: st.lastSync, newer: st.newer, err: st.err, busy: !!st.busy, bootLate: st.bootLate, note: st.note || '' }; },
    signIn, signOut, wipe, rude: nameRude,
    sync: () => sync({ full: false, apply: false }),
    keys: SAVE_KEYS,
    board: { fields: BOARD_FIELDS, top: boardTop, push: boardPush, name: boardName, setName: boardSetName, get picked() { return pickedName(); } },
    // tests only (Firebase emulator): sign in with a fake Google account
    async _testSignIn(sub, name) {
      const { U } = await loadSdk();
      const cred = U.GoogleAuthProvider.credential(JSON.stringify({ sub, email: sub + '@example.com', email_verified: true, name: name || sub }));
      const r = await U.signInWithCredential(st.auth, cred);
      await afterSignIn(r.user);
      return st.user.uid;
    },
    _merge: { keepParts, mergeDistricts, orBlock, careerScore, fogShards }
  };
})();
