// World Drive live multiplayer: other drivers near you, and who is online where (Firebase Realtime Database).
// Classic script, loaded before the game module. Without `databaseURL` in config.js, or offline, it does
// nothing and the game plays exactly as before.
//
// Why Realtime Database and not Firestore (which holds the saves): positions change several times a
// second, RTDB is made for that (no per-write billing, push to listeners within ~100 ms), and its
// onDisconnect() removes a player the moment their tab closes or loses the network, so "online" stays true.
//
// Layout (rules: cloud/firebase/database.rules.json):
//   online/{uid} = { n: name, p: town ("Vienna") or "Main menu", never the district or a position,
//                    m: 'career'|'open'|'menu', c: car, t: server time }    every 60 s + when the place changes
//   cells/{cell}/{uid} = { x: lat, y: lon, h: heading, v: m/s, a: height MSL, p: pitch, r: roll, c: car,
//                    n: name, t: server time }                             how often: see sendEvery()
//   cells/90003_{0..3}/{uid} = the shared player count, cells/{20000+}_{lon}/{uid} = drivers per area (see "player counts")
//   cells/90002_0/{uid} = look of that player's car while driving (see "car looks" below)
//   cells/{91000..99999}_{code}/{uid} = friend mailbox, same with a minus before the code = that player's own race lobby (see "friends")
//   cells/90001_{course}/{uid} = race room of a famous course (see "race rooms" below): the same row, other meaning
// A cell is a 0.01° × 0.01° square (~1.1 × 0.75 km in Vienna). You write only your own cell and listen to
// the 3 × 3 cells around you, so a driver ~1–1.5 km away appears, and traffic stays tiny however many
// players are online elsewhere. Every player (guests too) gets an anonymous Firebase login on a separate
// app instance ('wd-live'), so the Google sign-in / cloud saves in cloud.js are not touched.
(function () {
  'use strict';
  const CONF = window.WD_CONFIG || {};
  const FB = CONF.firebase && CONF.firebase.apiKey && CONF.firebase.databaseURL ? CONF.firebase : null;
  const SDK = (CONF.firebaseSdk || 'https://www.gstatic.com/firebasejs/13.5.1/').replace(/\/?$/, '/');
  const CELL = 0.01;
  const SEND_NEAR_MS = 250, SEND_FAR_MS = 1000, SEND_PARKED_MS = 3000, SEND_ALONE_MS = 5000, SEND_ALONE_PARKED_MS = 10000, PRESENCE_MS = 60000;
  const FAR_M = 400;       // nobody closer than this: one position a second is enough
  const CROWD_PER_S = 60;  // positions a player receives per second at most: in a crowd everyone sends less often
  const HEAR_OWN = 40, HEAR_NEXT = 12; // cars followed in my own cell and in each of the 8 around it
  const CAR_STALE_MS = 20000, ONLINE_STALE_MS = 3 * 60000, INTERP_DELAY_MS = 300, INTERP_DELAY_MAX_MS = 1500, EXTRAP_MAX_MS = 1200;
  const RETRY_MS = 60000;
  const START_DELAY_MS = 1500; // let the game boot first; the database SDK is ~70 KB gzipped

  const st = { mods: null, sdk: null, app: null, auth: null, db: null, uid: '', err: '', ready: null,
    cell: '', subs: new Map(), remotes: new Map(),
    failAt: 0, offset: 0, sends: 0, lastSend: 0, lastSent: null, lastPres: 0, pres: null, connected: false };
  const now = () => Date.now() + st.offset; // server clock estimate (for stale checks only)
  const cellOf = (lat, lon) => Math.floor(lat / CELL) + '_' + Math.floor(lon / CELL);
  const near9 = (cell) => {
    const [a, b] = cell.split('_').map(Number), out = [];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) out.push((a + i) + '_' + (b + j));
    return out;
  };
  const r6 = (v) => Math.round(v * 1e6) / 1e6, r3 = (v) => Math.round(v * 1000) / 1000;

  // what the game shows for another player's name: never a rude one, whatever was sent (filter in cloud.js)
  const shown = (n, max) => { n = String(n || 'Driver').slice(0, max); return window.WDCloud && WDCloud.rude && WDCloud.rude(n) ? 'Driver' : n; };
  const place = (n, max) => { n = String(n || '').slice(0, max); return shown(n, max) === n ? n : ''; };
  // players I do not want to see (index.html "report or hide a player"): no car, no name, no friend request
  let hidden = new Set();
  const unseen = (id) => hidden.has(id) && !(fr.rows.has(id) && fr.to.has(frNum(fr.rows.get(id).code)));
  function myName() {
    const C = window.WDCloud;
    const n = C && C.board && (C.board.picked || (C.user && C.board.name())); // typed at the first start, guests too
    if (n) return String(n).slice(0, 20);
    return 'Guest ' + (st.uid ? st.uid.slice(0, 4).toUpperCase() : '');
  }

  function loadSdk() {
    if (st.sdk) return st.sdk;
    st.sdk = Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-auth.js'), import(SDK + 'firebase-database.js')]).then(([A, U, D]) => {
      st.app = A.getApps().find((a) => a.name === 'wd-live') || A.initializeApp(FB, 'wd-live');
      st.auth = U.getAuth(st.app);
      st.db = D.getDatabase(st.app, FB.databaseURL);
      const em = CONF.firebaseEmulator;
      if (em) {
        U.connectAuthEmulator(st.auth, em.auth, { disableWarnings: true });
        if (em.databasePort) D.connectDatabaseEmulator(st.db, em.host || '127.0.0.1', em.databasePort);
      }
      st.mods = { A, U, D };
      return st.mods;
    });
    st.sdk.catch((e) => { st.sdk = null; st.err = String(e && e.message || e); });
    return st.sdk;
  }

  function start() {
    if (st.ready) return st.ready;
    if (Date.now() - st.failAt < RETRY_MS) return Promise.resolve('');
    st.failAt = Date.now(); // cleared on success; a failed start (no anonymous login, offline) waits RETRY_MS
    st.ready = (async () => {
      const { U, D } = await loadSdk();
      const user = await new Promise((res) => { const off = U.onAuthStateChanged(st.auth, (u) => { off(); res(u); }); });
      st.uid = (user || (await U.signInAnonymously(st.auth)).user).uid;
      D.onValue(D.ref(st.db, '.info/serverTimeOffset'), (s) => { st.offset = +s.val() || 0; });
      // (re)register presence on every (re)connect: onDisconnect handlers are dropped with the old socket
      D.onValue(D.ref(st.db, '.info/connected'), (s) => {
        st.connected = !!s.val();
        if (!st.connected) return;
        D.onDisconnect(D.ref(st.db, 'online/' + st.uid)).remove();
        st.lastPres = 0; st.lastSent = null; look.sent = ''; // resend presence + car at once
        if (st.cell) D.onDisconnect(D.ref(st.db, 'cells/' + st.cell + '/' + st.uid)).remove();
        area.at = 0;
        if (room.me) roomSend(true, true).catch(() => {});
        for (const e of fr.to.values()) { e.key = ''; e.hook = false; }
        presence(st.pres || { p: 'Main menu', m: 'menu' }, true);
      });
      st.failAt = 0;
      menuSync();
      frOpen();
      return st.uid;
    })();
    st.ready.catch((e) => { st.err = String(e && (e.code || e.message) || e); st.ready = null; console.warn('[live] off:', st.err); });
    return st.ready;
  }

  // ---------------------------------------------------------------- presence (I am online)
  function presence(p, force) {
    if (!st.db || !st.uid) return;
    const key = myName() + '|' + p.p + '|' + p.m + '|' + (p.c || '');
    const t = Date.now();
    if (!force && st.pres && st.pres._k === key && t - st.lastPres < PRESENCE_MS) return;
    st.pres = Object.assign({}, p, { _k: key }); st.lastPres = t;
    if (!st.connected) return; // sent when the connection is there
    const { D } = st.mods;
    const row = { n: myName(), p: String(p.p || '').slice(0, 60), m: p.m || 'menu', t: D.serverTimestamp() };
    if (p.c) row.c = String(p.c).slice(0, 12);
    D.set(D.ref(st.db, 'online/' + st.uid), row).catch((e) => { st.err = String(e.code || e.message || e); });
  }

  // ---------------------------------------------------------------- player counts (main menu; Matej 2026-12-24)
  // Everybody reading the whole online list would cost players × players. Instead one player in the menu counts for all:
  // when the shared count is older than countEvery(), one of them reads online/ once and writes the result to
  // cells/90003_0 (h = players, p = of these driving) and the biggest towns to cells/90003_1..3 (n = town, h = players).
  // Like the race rooms these are cells no place on Earth has, so the published rules cover them. Only open main menus
  // listen; drivers and hidden tabs do not. The more players, the longer the pause, so the reading stays below
  // ~1 KB/s in total however many are online.
  const SUM = 'cells/90003_', TOWNS = 3, COUNT_MAX = 1e6;
  const countEvery = (n) => Math.min(300000, Math.max(20000, n * 200));
  const cnt = { on: false, off: null, timer: 0, tick: 0, rows: [], sum: null, mine: false, driving: false };
  const visible = () => document.visibilityState !== 'hidden';
  function menuSync() {
    const on = !!(st.db && st.uid) && !cnt.driving && visible();
    if (on === cnt.on) return;
    cnt.on = on;
    if (!on) { if (cnt.off) cnt.off(); cnt.off = null; clearTimeout(cnt.timer); clearInterval(cnt.tick); return; }
    const { D } = st.mods, offs = [];
    for (let i = 0; i <= TOWNS; i++) offs.push(D.onValue(D.ref(st.db, SUM + i), (s) => { cnt.rows[i] = s.val() || {}; if (i === 0) countPlan(); menuLine(); }, () => {}));
    cnt.off = () => offs.forEach((f) => f());
    const tick = () => { if (st.pres) presence(st.pres); nearRead(); };
    cnt.tick = setInterval(tick, PRESENCE_MS); tick();
  }
  // newest shared count; the writer's row disappears when they leave, so the last one seen stays in cnt.sum
  function countPlan() {
    for (const [id, v] of Object.entries(cnt.rows[0] || {})) {
      const n = Math.floor(+v.h), t = +v.t;
      if (!(n >= 1 && n <= COUNT_MAX) || !(t <= now() + 60000)) continue;
      if (!cnt.sum || t >= cnt.sum.t) cnt.sum = { id, n, driving: Math.min(n, Math.max(0, Math.floor(+v.p) || 0)), t };
    }
    if (cnt.mine && cnt.sum && cnt.sum.id !== st.uid) countWrite(null); // someone else counted after me
    // Who counts next: everyone waits a random time, weighted so that about one player is far ahead of the rest.
    const n = cnt.sum ? cnt.sum.n : 0, every = countEvery(n);
    const wait = cnt.sum ? Math.max(0, cnt.sum.t + every - now()) + every / 4 * Math.max(0, 1 + Math.log(Math.random()) / Math.log(n + 2)) : 0;
    clearTimeout(cnt.timer);
    cnt.timer = setTimeout(count, wait);
  }
  async function count() {
    if (!cnt.on) return;
    const { D } = st.mods;
    clearTimeout(cnt.timer); cnt.timer = setTimeout(count, RETRY_MS); // replaced by countPlan() when a new count arrives
    try {
      const v = (await D.get(D.ref(st.db, 'online'))).val() || {}, t = now(), towns = new Map();
      let n = 0, driving = 0;
      for (const id in v) {
        const r = v[id];
        if (!r || (+r.t && t - r.t > ONLINE_STALE_MS)) continue;
        n++;
        if (r.m === 'menu') continue;
        driving++;
        const p = String(r.p || '').slice(0, 24);
        if (p && p !== 'Somewhere') towns.set(p, (towns.get(p) || 0) + 1);
      }
      if (cnt.on) await countWrite({ n: Math.max(1, n), driving, towns: [...towns].sort((a, b) => b[1] - a[1]).slice(0, TOWNS) });
    } catch (e) { st.err = String(e && (e.code || e.message) || e); }
  }
  function countWrite(c) {
    const { D } = st.mods, up = {}, t = D.serverTimestamp(), hook = !!c && !cnt.mine;
    for (let i = 0; i <= TOWNS; i++) {
      const w = c && c.towns[i - 1], path = SUM + i + '/' + st.uid;
      up[path] = !c || (i && !w) ? null : i ? { x: 0, y: 0, h: w[1], n: w[0], t } : { x: 0, y: 0, h: c.n, p: c.driving, t };
      if (hook) D.onDisconnect(D.ref(st.db, path)).remove();
    }
    cnt.mine = !!c;
    return D.update(D.ref(st.db), up).catch((e) => { st.err = String(e.code || e.message || e); });
  }
  function townList() {
    const out = [];
    for (let i = 1; cnt.sum && i <= TOWNS; i++) { const v = (cnt.rows[i] || {})[cnt.sum.id]; if (v && place(v.n, 24) && +v.h >= 1) out.push({ place: String(v.n).slice(0, 24), n: Math.floor(+v.h) }); }
    return out;
  }

  // Drivers per area: each driver keeps one tiny row in the 0.1° × 0.1° square around them (about 11 × 7 km in central
  // Europe; no position inside, only "here"). The menu asks for the 3 × 3 squares around your car once a minute.
  const AREA = 0.1, NEAR_MAX = 100; // reads stop at 100 rows per square: the menu then shows "99+"
  const area = { key: '', at: 0, spot: null, spotKey: '', near: null, seq: 0 };
  const areaOf = (lat, lon, i, j) => 'cells/' + (20900 + Math.floor(lat / AREA) + i) + '_' + ((Math.floor(lon / AREA) + j + 5400) % 3600 - 1800);
  function areaSync(lat, lon) {
    const key = areaOf(lat, lon, 0, 0), t = Date.now();
    if (key === area.key && area.at && t - area.at < PRESENCE_MS) return;
    const { D } = st.mods, mine = D.ref(st.db, key + '/' + st.uid), fresh = !area.at;
    if (key !== area.key) areaLeave();
    if (key !== area.key || fresh) D.onDisconnect(mine).remove();
    area.key = key; area.at = t;
    D.set(mine, { x: 0, y: 0, h: 0, t: D.serverTimestamp() }).catch((e) => { st.err = String(e.code || e.message || e); });
  }
  function areaLeave() {
    if (!area.key) return;
    const { D } = st.mods, r = D.ref(st.db, area.key + '/' + st.uid);
    D.onDisconnect(r).cancel(); D.remove(r).catch(() => {});
    area.key = ''; area.at = 0;
  }
  // the game tells where the player's car is (null = no car yet); stays on this device
  function around(spot) {
    const key = spot ? areaOf(spot.lat, spot.lon, 0, 0) : '';
    if (key === area.spotKey) return;
    area.spot = spot; area.spotKey = key; area.near = null;
    nearRead(); menuLine();
  }
  async function nearRead() {
    if (!cnt.on || !area.spot) return;
    const { D } = st.mods, { lat, lon } = area.spot, q = ++area.seq, t = now();
    const read = async (i, j) => {
      const v = (await D.get(D.query(D.ref(st.db, areaOf(lat, lon, i, j)), D.orderByKey(), D.limitToFirst(NEAR_MAX)))).val() || {};
      return Object.keys(v).filter((id) => id !== st.uid && !(t - v[id].t > ONLINE_STALE_MS)).length;
    };
    try {
      let n = await read(0, 0);
      if (n < NEAR_MAX - 1) {
        const rest = [];
        for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (i || j) rest.push(read(i, j));
        for (const k of await Promise.all(rest)) n += k;
      }
      if (q === area.seq) { area.near = n; menuLine(); }
    } catch (e) { st.err = String(e && (e.code || e.message) || e); }
  }
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function menuLine() {
    const el = document.getElementById('live-online');
    if (!el) return;
    if (!cnt.sum) { el.hidden = true; return; }
    const { n } = cnt.sum, near = area.near;
    let h = '<b><i class="live-dot"></i>' + n.toLocaleString('en') + (n === 1 ? ' player' : ' players') + ' online</b>';
    if (area.spot && near !== null) h += '<b class="near">' + (near > 99 ? '99+' : near || 'Nobody') + ' near you</b>';
    const towns = townList();
    if (towns.length) h += '<small>' + towns.map((e) => '<span>' + esc(e.place) + ' <em>' + e.n + '</em></span>').join('') + '</small>';
    if (el.innerHTML !== h) el.innerHTML = h;
    el.hidden = false;
  }

  // ---------------------------------------------------------------- my car → my cell
  // The database takes about 1,000 writes a second for all players together, and most of the time nobody is near who
  // could see a car move. So a lone car only says "still here"; the moment another one shows up in the 3 × 3 cells,
  // both send at once and keep the full rate while they are close.
  function sendEvery(s, moving) {
    let n = 0, near = Infinity;
    const kLon = 111320 * Math.cos(s.lat * Math.PI / 180), t = Date.now();
    for (const r of st.remotes.values()) {
      if (t - r.seen > CAR_STALE_MS) continue;
      const b = r.buf[r.buf.length - 1]; if (!b) continue;
      n++; near = Math.min(near, Math.hypot((b.lat - s.lat) * 111320, (b.lon - s.lon) * kLon));
    }
    if (!n) return moving ? SEND_ALONE_MS : SEND_ALONE_PARKED_MS;
    return Math.max(!moving ? SEND_PARKED_MS : near < FAR_M ? SEND_NEAR_MS : SEND_FAR_MS, n * 1000 / CROWD_PER_S);
  }
  // s = { lat, lon, h, v, a, p, r, car, mode, place }; call every frame while driving (throttled here)
  function update(s) {
    if (!FB) return;
    if (!st.ready) { start(); return; }
    if (!st.db || !st.uid || !Number.isFinite(s.lat) || !Number.isFinite(s.lon)) return;
    if (!st.connected) return; // no connection (or refused, the plan's limit is reached): the SDK would queue every write
    const { D } = st.mods;
    if (!cnt.driving) { cnt.driving = true; menuSync(); if (cnt.mine) countWrite(null); }
    areaSync(s.lat, s.lon);
    presence({ p: s.place || 'Somewhere', m: s.mode || 'career', c: s.car });
    lookSync(s.look || '', s.plate || '');
    const cell = cellOf(s.lat, s.lon);
    if (cell !== st.cell) {
      if (st.cell) { const old = D.ref(st.db, 'cells/' + st.cell + '/' + st.uid); D.onDisconnect(old).cancel(); D.remove(old).catch(() => {}); }
      st.cell = cell; st.lastSent = null;
      D.onDisconnect(D.ref(st.db, 'cells/' + cell + '/' + st.uid)).remove();
      listenCells(cell);
    }
    const t = Date.now();
    const moving = Math.abs(s.v || 0) > 0.3 || !st.lastSent || Math.abs((s.h || 0) - st.lastSent.h) > 0.02;
    if (t - st.lastSend < SEND_NEAR_MS) return;
    if (st.lastSent && t - st.lastSend < sendEvery(s, moving)) return;
    st.lastSend = t; st.sends++;
    const row = { x: r6(s.lat), y: r6(s.lon), h: r3(s.h || 0), v: Math.round((s.v || 0) * 10) / 10, a: Math.round((s.a || 0) * 10) / 10,
      p: r3(s.p || 0), r: r3(s.r || 0), c: String(s.car || 'hop36').slice(0, 12), n: myName(), t: D.serverTimestamp() };
    st.lastSent = row;
    D.set(D.ref(st.db, 'cells/' + cell + '/' + st.uid), row).catch((e) => { st.err = String(e.code || e.message || e); });
  }
  // back in a menu / map picker: car leaves the street, presence says "Main menu"
  function idle() {
    if (!st.db || !st.uid) return;
    const { D } = st.mods;
    if (st.cell) { const r = D.ref(st.db, 'cells/' + st.cell + '/' + st.uid); D.onDisconnect(r).cancel(); D.remove(r).catch(() => {}); st.cell = ''; }
    for (const off of st.subs.values()) off();
    st.subs.clear(); st.remotes.clear();
    lookIdle(); areaLeave();
    presence({ p: 'Main menu', m: 'menu' });
    cnt.driving = false; menuSync();
  }

  // ---------------------------------------------------------------- car looks (paint, stripes, wheels, plate; Matej 2026-12-23)
  // Kept apart from the position rows, which go out 4x a second: a look is written once when you start driving or change
  // it, and read once per driver near you. It lives in a cell no place on Earth has, like the race rooms, so the
  // published rules cover it: n = look code of carlook.js (max 24), c = plate text (max 12), only your own row.
  const LOOK_PATH = 'cells/90002_0/', LOOK_EVERY_MS = 1000;
  const look = { sent: '', at: 0, got: new Map() };
  function lookSync(code, plate) {
    const t = Date.now(); if (t - look.at < LOOK_EVERY_MS) return; look.at = t;
    const { D } = st.mods, key = code + '|' + plate, mine = D.ref(st.db, LOOK_PATH + st.uid);
    if (key !== look.sent) {
      const had = look.sent.length > 1; look.sent = key;
      if (code || plate) {
        D.onDisconnect(mine).remove();
        D.set(mine, { x: 0, y: 0, h: 0, n: String(code).slice(0, 24), c: String(plate).slice(0, 12), t: D.serverTimestamp() }).catch((e) => { st.err = String(e.code || e.message || e); });
      } else if (had) D.remove(mine).catch(() => {});
    }
    for (const id of st.remotes.keys()) if (!look.got.has(id)) {
      const e = { code: '', plate: '', off: null }; look.got.set(id, e);
      e.off = D.onValue(D.ref(st.db, LOOK_PATH + id), (s) => { const v = s.val() || {}; e.code = String(v.n || '').slice(0, 24); e.plate = String(v.c || '').slice(0, 12); }, () => {});
    }
    for (const [id, e] of look.got) if (!st.remotes.has(id)) { if (e.off) e.off(); look.got.delete(id); }
  }
  function lookIdle() {
    for (const e of look.got.values()) if (e.off) e.off();
    look.got.clear(); look.at = 0;
    if (look.sent.length > 1) { const mine = st.mods.D.ref(st.db, LOOK_PATH + st.uid); st.mods.D.onDisconnect(mine).cancel(); st.mods.D.remove(mine).catch(() => {}); }
    look.sent = '';
  }

  // ---------------------------------------------------------------- other cars around me
  function listenCells(cell) {
    const { D } = st.mods;
    const want = new Set(near9(cell));
    for (const [c, off] of st.subs) if (!want.has(c)) {
      off(); st.subs.delete(c);
      for (const [id, r] of st.remotes) if (r.cell === c) st.remotes.delete(id);
    }
    for (const c of want) {
      const max = c === cell ? HEAR_OWN : HEAR_NEXT, was = st.subs.get(c);
      if (was && was.max === max) continue;
      if (was) was();
      const ref = D.query(D.ref(st.db, 'cells/' + c), D.orderByKey(), D.limitToFirst(max));
      const put = (s) => { if (s.key !== st.uid) sample(s.key, c, s.val()); };
      const drop = (s) => { const r = st.remotes.get(s.key); if (r && r.cell === c) st.remotes.delete(s.key); };
      const offs = [D.onChildAdded(ref, put, () => {}), D.onChildChanged(ref, put, () => {}), D.onChildRemoved(ref, drop, () => {})];
      const off = () => offs.forEach((f) => f()); off.max = max;
      st.subs.set(c, off);
    }
  }
  function sample(id, cell, v) {
    if (!v || !Number.isFinite(+v.x) || !Number.isFinite(+v.y)) return;
    if (+v.t && now() - v.t > CAR_STALE_MS) return;
    let r = st.remotes.get(id);
    if (!r) { r = { id, buf: [], delay: INTERP_DELAY_MS }; st.remotes.set(id, r); }
    r.cell = cell; r.name = shown(v.n, 20); r.car = /^[a-z0-9]{1,12}$/.test(v.c || '') ? v.c : 'hop36'; // the game draws unknown cars as the smallest one
    const s = { rt: performance.now(), lat: +v.x, lon: +v.y, h: +v.h || 0, v: +v.v || 0, a: +v.a || 0, p: +v.p || 0, r: +v.r || 0 };
    const last = r.buf[r.buf.length - 1];
    // a jump of > 300 m (fast travel, respawn) snaps instead of sliding across the city
    if (last && Math.hypot((s.lat - last.lat) * 111320, (s.lon - last.lon) * 111320 * Math.cos(s.lat * Math.PI / 180)) > 300) r.buf.length = 0;
    // cars that send less often are drawn further in the past, so there are still two positions to blend
    const gap = last ? s.rt - last.rt : 0;
    if (gap > 0 && gap < 3000) r.delay += (Math.min(INTERP_DELAY_MAX_MS, Math.max(INTERP_DELAY_MS, gap * 1.15)) - r.delay) * 0.25;
    r.buf.push(s);
    if (r.buf.length > 12) r.buf.shift();
    r.seen = Date.now();
  }
  const lerpA = (a, b, k) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * k; };
  // interpolated poses, drawn a little in the past (r.delay) so there are always two samples to blend
  function remotes() {
    const now0 = performance.now(), out = [];
    for (const [id, r] of st.remotes) {
      const t = now0 - r.delay;
      if (Date.now() - r.seen > CAR_STALE_MS) { st.remotes.delete(id); continue; }
      const b = r.buf; if (!b.length || unseen(id)) continue;
      let pose;
      if (t <= b[0].rt) pose = b[0];
      else {
        let i = b.length - 1;
        while (i > 0 && b[i - 1].rt > t) i--;
        const A = b[Math.max(0, i - 1)], B = b[i];
        if (t >= B.rt) { // past the newest sample: dead-reckon along heading for a short while
          const dt = Math.min(EXTRAP_MAX_MS, t - B.rt) / 1000;
          const mLon = 111320 * Math.cos(B.lat * Math.PI / 180);
          pose = Object.assign({}, B, { lat: B.lat + Math.cos(B.h) * B.v * dt / 111320, lon: B.lon + Math.sin(B.h) * B.v * dt / mLon });
        } else {
          const k = (t - A.rt) / Math.max(1, B.rt - A.rt);
          pose = { lat: A.lat + (B.lat - A.lat) * k, lon: A.lon + (B.lon - A.lon) * k, h: lerpA(A.h, B.h, k), v: A.v + (B.v - A.v) * k, a: A.a + (B.a - A.a) * k, p: A.p + (B.p - A.p) * k, r: A.r + (B.r - A.r) * k };
        }
      }
      const lk = look.got.get(id);
      out.push(Object.assign({ id, name: r.name, car: r.car, look: lk ? lk.code : '', plate: lk ? lk.plate : '' }, pose));
    }
    return out;
  }

  // ---------------------------------------------------------------- race rooms (famous courses, Matej 2026-12-23)
  // A room is a cell that no place on Earth has (latitude index 90001), so the published rules already cover it:
  // everyone may read it, each player writes only their own row. Meaning of the fields in a room row:
  //   h = joined at (server ms) * 10 + state, p = agreed start time (server ms, 0 = none),
  //   r = metres driven, or the finish time in ms once finished; x / y = the course start, n, c, t as usual.
  // State: 0 in the lobby, 1 racing, 2 finished, 3 gave up. The game (index.html, "Races online") decides the rest.
  const ROOM_LAT = 90001, ROOM_BEAT_MS = 5000, ROOM_STALE_MS = 20000;
  const room = { n: 0, host: 0, rows: new Map(), off: null, me: null, last: 0 };
  // host = number of a friend code: the private lobby of that player, the course is told apart by its start (x / y)
  const roomPath = (n) => room.host ? frCell(room.host, true) : 'cells/' + ROOM_LAT + '_' + (n | 0);
  const sameCourse = (v) => !room.host || !room.me || (Math.abs(+v.x - room.me.lat) < 1e-4 && Math.abs(+v.y - room.me.lon) < 1e-4);
  function roomRow(id, v) {
    if (!v || !Number.isFinite(+v.h) || !Number.isFinite(+v.t)) return null;
    const h = +v.h, state = ((h % 10) + 10) % 10;
    return { id, me: id === st.uid, joined: Math.floor(h / 10), state: state > 3 ? 3 : state, start: Math.max(0, +v.p || 0), val: Math.max(0, +v.r || 0),
      name: unseen(id) ? 'Hidden player' : shown(v.n, 20), car: String(v.c || '').slice(0, 12), t: +v.t };
  }
  async function roomJoin(n, me, host) {
    if (!FB) return false;
    if (!(await start()) || !st.db) return false;
    roomLeave();
    room.host = host || 0;
    const { D } = st.mods, ref = D.ref(st.db, roomPath(n));
    room.n = n | 0; room.me = Object.assign({ state: 0, start: 0, val: 0, joined: now() }, me); room.last = 0;
    const put = (s) => { const v = s.val(), r = roomRow(s.key, v); if (r && sameCourse(v)) room.rows.set(s.key, r); else room.rows.delete(s.key); };
    const offs = [D.onChildAdded(ref, put, () => {}), D.onChildChanged(ref, put, () => {}), D.onChildRemoved(ref, (s) => room.rows.delete(s.key), () => {})];
    room.off = () => offs.forEach((f) => f());
    try { await roomSend(true, true); } catch (e) { st.err = String(e.code || e.message || e); roomLeave(); return false; }
    return true;
  }
  function roomSend(force, hook) {
    const m = room.me;
    if (!m || !st.db || !st.uid) return Promise.resolve();
    const t = Date.now();
    if (!force && t - room.last < ROOM_BEAT_MS) return Promise.resolve();
    room.last = t;
    const { D } = st.mods, ref = D.ref(st.db, roomPath(room.n) + '/' + st.uid);
    if (hook) D.onDisconnect(ref).remove();
    return D.set(ref, { x: r6(m.lat), y: r6(m.lon), h: Math.round(m.joined) * 10 + m.state, p: Math.round(m.start), r: Math.round(m.val), v: 0,
      c: String(m.car || 'hop36').slice(0, 12), n: (room.host && fr.me.name) || myName(), t: D.serverTimestamp() });
  }
  // change my row; sent at once when something other than the metres changed
  function roomSet(o, beat) {
    if (!room.me) return;
    Object.assign(room.me, o);
    roomSend(!beat).catch((e) => { st.err = String(e.code || e.message || e); });
  }
  function roomList() {
    const t = now();
    return [...room.rows.values()].filter((r) => r.me || t - r.t < ROOM_STALE_MS).sort((a, b) => a.joined - b.joined || (a.id < b.id ? -1 : 1));
  }
  function roomLeave() {
    if (room.off) room.off();
    if (room.me && st.db && st.uid) { const { D } = st.mods, ref = D.ref(st.db, roomPath(room.n) + '/' + st.uid); D.onDisconnect(ref).cancel(); D.remove(ref).catch(() => {}); }
    room.off = null; room.me = null; room.n = 0; room.host = 0; room.rows.clear();
  }
  // how many drivers wait or race on these courses: Map(n → {wait, race})
  async function roomPeek(ns) {
    const out = new Map();
    if (!FB || !(await start()) || !st.db) return out;
    const { D } = st.mods, t = now();
    await Promise.all(ns.map(async (n) => {
      const e = { wait: 0, race: 0 }, s = await D.get(D.ref(st.db, 'cells/' + ROOM_LAT + '_' + (n | 0))).catch(() => null), v = (s && s.val()) || {};
      for (const id in v) { const r = roomRow(id, v[id]); if (r && t - r.t < ROOM_STALE_MS) { if (r.state === 0) e.wait++; else if (r.state === 1) e.race++; } }
      out.set(n, e);
    }));
    return out;
  }

  // ---------------------------------------------------------------- friends (Matej 2026-12-28)
  // Every player has a mailbox: a cell that no place on Earth has, picked at random by their 6-character friend code.
  // Friends write one row into each other's mailbox, so a player only listens to their own one, and the published rules
  // (everyone writes only their own row) cover it. A row stays when its writer goes offline: it is the friend request that
  // waits, and later "last seen". Who may write is not checked by the server: the game shows only accepted friends.
  // Fields of a row, written by the friend:
  //   a = state (0 menu, 1 driving, 2 waiting at a race course, 3 at a course, 5 offline, 7 friend request, 8 no longer friends)
  //   h = the writer's own code as a number, x / y = place to about 100 m (menu: 1 km; 0 / 0 = unknown), r = XP earned today,
  //   p = course number + 1000 × code of the player whose own race lobby it is (0 = none or public),
  //   n + c = name, a line break, town (24 + 12 characters).
  // Cost: written when something changes, every 5 s while I drive and that friend is online, else once a minute.
  const FR_LAT = 91000, FR_LATS = 9000, FR_LON = 10000, FR_LONS = 90000, FR_MAX = 100;
  const FR_DRIVE_MS = 5000, FR_IDLE_MS = 60000, FR_STALE_MS = 150000;
  const fr = { num: 0, me: { name: '', town: '', lat: 0, lon: 0, state: 0, race: 0, xp: 0 }, to: new Map(), rows: new Map(), off: null, timer: 0, got: false };
  const frText = (n) => n.toString(36).toUpperCase().padStart(6, '0');
  function frMake() { const r = new Uint32Array(2); crypto.getRandomValues(r); return frText((r[0] % FR_LATS) * FR_LONS + r[1] % FR_LONS || 1); }
  function frNum(code) { // code → number, 0 when it is not a code
    const c = String(code || '').trim().toUpperCase(), n = /^[0-9A-Z]{6}$/.test(c) ? parseInt(c, 36) : 0;
    return n < FR_LATS * FR_LONS ? n : 0;
  }
  const frCell = (n, race) => 'cells/' + (FR_LAT + Math.floor(n / FR_LONS)) + '_' + (race ? '-' : '') + (FR_LON + n % FR_LONS);
  const frRef = (n) => st.mods.D.ref(st.db, frCell(n) + '/' + st.uid);
  function frOpen() {
    if (!fr.num || fr.off || !st.db || !st.uid) return;
    const { D } = st.mods, ref = D.query(D.ref(st.db, frCell(fr.num)), D.orderByKey(), D.limitToFirst(FR_MAX));
    const put = (s) => {
      const v = s.val(), num = v && Math.floor(+v.h);
      if (!v || s.key === st.uid || !(num > 0 && num < FR_LATS * FR_LONS) || num === fr.num || !Number.isFinite(+v.x) || !Number.isFinite(+v.y) || !Number.isFinite(+v.t)) return;
      const [name, town] = (String(v.n || '') + String(v.c || '')).split('\n'), state = Math.floor(+v.a) || 0, race = Math.max(0, Math.floor(+v.p) || 0);
      const was = frIsOn(fr.rows.get(s.key));
      const r = { id: s.key, code: frText(num), name: shown(name, 16), town: place(town, 24), lat: +v.x, lon: +v.y, known: !!(+v.x || +v.y), state: state >= 0 && state <= 8 ? state : 5,
        course: race % 1000, host: Math.floor(race / 1000), xp: Math.max(0, Math.floor(+v.r) || 0), t: +v.t };
      fr.rows.set(s.key, r);
      if (!was && frIsOn(r)) { const e = fr.to.get(num); if (e) e.last = 0; } // just came online: tell them where I am at once
    };
    const offs = [D.onChildAdded(ref, put, () => {}), D.onChildChanged(ref, put, () => {}), D.onChildRemoved(ref, (s) => fr.rows.delete(s.key), () => {})];
    D.get(ref).then(() => { fr.got = true; }).catch(() => {});
    fr.off = () => offs.forEach((f) => f());
    fr.timer = setInterval(frSend, 1000);
  }
  const frIsOn = (r) => !!r && r.state < 5 && now() - r.t < FR_STALE_MS;
  // one row per friend: a friend with two devices counts where they drive
  function frList() {
    const m = new Map();
    for (const r of fr.rows.values()) {
      if (r.state === 7 && unseen(r.id)) continue;
      const o = m.get(r.code), on = frIsOn(r), oo = frIsOn(o);
      if (!o || (on !== oo ? on : on && r.state !== o.state ? r.state > o.state : r.t > o.t)) m.set(r.code, r);
    }
    return [...m.values()].map((r) => Object.assign({}, r, { on: frIsOn(r) }));
  }
  function frRow(state) {
    const m = fr.me, s = (m.name || 'Driver').slice(0, 16) + '\n' + (m.town || '').slice(0, 19), away = state > 4;
    return { x: away ? 0 : r3(m.lat || 0), y: away ? 0 : r3(m.lon || 0), h: fr.num, v: 0, a: state, p: away ? 0 : m.race || 0, r: away ? 0 : Math.round(m.xp || 0), n: s.slice(0, 24), c: s.slice(24, 36), t: st.mods.D.serverTimestamp() };
  }
  const frErr = (e) => { st.err = String(e.code || e.message || e); };
  function frSend() {
    if (!fr.off || !st.connected) return;
    const { D } = st.mods, m = fr.me, t = Date.now(), key = [m.state, m.race, m.town, m.name].join('|'), on = new Set(), up = {};
    for (const r of fr.rows.values()) if (frIsOn(r)) on.add(frNum(r.code));
    let n = 0;
    for (const [num, e] of fr.to) {
      if (e.key === key && !(on.has(num) && t - e.last >= (m.state ? FR_DRIVE_MS : FR_IDLE_MS)) && e.last) continue;
      if (!e.last && e.key === key && !on.has(num)) { e.last = t; continue; }
      if (!e.hook) { e.hook = true; D.onDisconnect(frRef(num)).update({ a: 5, p: 0, t: D.serverTimestamp() }).catch(() => {}); }
      e.key = key; e.last = t; up[frCell(num) + '/' + st.uid] = frRow(m.state); n++;
    }
    if (n) D.update(D.ref(st.db), up).catch(frErr);
  }
  // who gets my status: exactly the accepted friends
  function frTo(codes) {
    const want = new Set(codes.map(frNum).filter((n) => n && n !== fr.num));
    for (const n of fr.to.keys()) if (!want.has(n)) { if (st.db && st.uid) st.mods.D.onDisconnect(frRef(n)).cancel(); fr.to.delete(n); }
    for (const n of want) if (!fr.to.has(n)) fr.to.set(n, { key: '', last: 0, hook: false });
  }
  // 7 = ask, 8 = decline, remove or take back
  async function frTell(code, state) {
    const n = frNum(code); if (!n || n === fr.num || !(await start()) || !st.db) return false;
    try { await Promise.race([st.mods.D.set(frRef(n), frRow(state)), new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 8000))]); return true; } catch (e) { frErr(e); return false; }
  }
  function frStart(code, me) { const n = frNum(code); if (!FB || !n) return false; fr.num = n; Object.assign(fr.me, me); frOpen(); return true; }

  window.WDLive = {
    hide(ids) { hidden = new Set(ids); },
    renamed() { if (st.pres) presence(st.pres); }, // the online list shows a new name at once
    enabled: !!FB,
    start, update, idle, remotes, now,
    room: { join: roomJoin, set: roomSet, list: roomList, leave: roomLeave, peek: roomPeek, get on() { return !!room.me; }, get host() { return room.host; }, get me() { return room.me; } },
    friends: { make: frMake, num: frNum, start: frStart, to: frTo, tell: frTell, list: frList, set(o) { Object.assign(fr.me, o); }, get(id) { const r = fr.rows.get(id); return r && fr.to.has(frNum(r.code)) ? r : null; }, get code() { return fr.num ? frText(fr.num) : ''; }, get ready() { return fr.got && st.connected; } },
    get uid() { return st.uid; },
    get state() { return { uid: st.uid, connected: st.connected, cell: st.cell, err: st.err, cells: [...st.subs.keys()], remotes: st.remotes.size, sends: st.sends, online: cnt.sum ? cnt.sum.n : 0, driving: cnt.sum ? cnt.sum.driving : 0, near: area.near, towns: townList(), area: area.key, counter: cnt.mine }; },
    around,
    // tests only: feed a fake remote sample without a database
    _inject(id, v, cell) { sample(id, cell || cellOf(+v.x, +v.y), Object.assign({ t: 0 }, v)); },
    _cellOf: cellOf
  };
  if (FB) {
    document.addEventListener('visibilitychange', menuSync);
    // A tab nobody looks at gives its connection back after a minute (the free plan has 100), except in an online race.
    let away = 0;
    document.addEventListener('visibilitychange', () => {
      clearTimeout(away);
      if (!st.db) return;
      if (visible()) { if (st.away) { st.away = false; st.mods.D.goOnline(st.db); } } else away = setTimeout(() => { if (!room.me && !visible()) { st.away = true; st.mods.D.goOffline(st.db); } }, 60000);
    });
    const go = () => setTimeout(() => start(), START_DELAY_MS);
    if (document.readyState === 'complete') go(); else addEventListener('load', go, { once: true });
  }
})();
