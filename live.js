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
//                    n: name, t: server time }                             4×/s while moving, every 3 s parked
//   cells/90002_0/{uid} = look of that player's car while driving (see "car looks" below)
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
  const SEND_MOVING_MS = 250, SEND_PARKED_MS = 3000, PRESENCE_MS = 60000;
  const CAR_STALE_MS = 20000, ONLINE_STALE_MS = 3 * 60000, INTERP_DELAY_MS = 300, EXTRAP_MAX_MS = 1200;
  const RETRY_MS = 60000;
  const START_DELAY_MS = 1500; // let the game boot first; the database SDK is ~70 KB gzipped

  const st = { mods: null, sdk: null, app: null, auth: null, db: null, uid: '', err: '', ready: null,
    cell: '', subs: new Map(), remotes: new Map(), online: new Map(), onlineOff: null, onlineCbs: new Set(),
    failAt: 0, offset: 0, lastSend: 0, lastSent: null, lastPres: 0, pres: null, connected: false };
  const now = () => Date.now() + st.offset; // server clock estimate (for stale checks only)
  const cellOf = (lat, lon) => Math.floor(lat / CELL) + '_' + Math.floor(lon / CELL);
  const near9 = (cell) => {
    const [a, b] = cell.split('_').map(Number), out = [];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) out.push((a + i) + '_' + (b + j));
    return out;
  };
  const r6 = (v) => Math.round(v * 1e6) / 1e6, r3 = (v) => Math.round(v * 1000) / 1000;

  function myName() {
    const C = window.WDCloud;
    if (C && C.user && C.board) { const n = C.board.name(); if (n) return String(n).slice(0, 20); }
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
        if (room.me) roomSend(true, true).catch(() => {});
        presence(st.pres || { p: 'Main menu', m: 'menu' }, true);
      });
      watchOnline();
      st.failAt = 0;
      return st.uid;
    })();
    st.ready.catch((e) => { st.err = String(e && (e.code || e.message) || e); st.ready = null; console.warn('[live] off:', st.err); });
    return st.ready;
  }

  // ---------------------------------------------------------------- presence (main menu count)
  function presence(p, force) {
    if (!st.db || !st.uid) return;
    const key = p.p + '|' + p.m + '|' + (p.c || '');
    const t = Date.now();
    if (!force && st.pres && st.pres._k === key && t - st.lastPres < PRESENCE_MS) return;
    st.pres = Object.assign({}, p, { _k: key }); st.lastPres = t;
    const { D } = st.mods;
    const row = { n: myName(), p: String(p.p || '').slice(0, 60), m: p.m || 'menu', t: D.serverTimestamp() };
    if (p.c) row.c = String(p.c).slice(0, 12);
    D.set(D.ref(st.db, 'online/' + st.uid), row).catch((e) => { st.err = String(e.code || e.message || e); });
  }
  function watchOnline() {
    const { D } = st.mods;
    const r = D.ref(st.db, 'online');
    const emit = () => { const list = onlineList(); for (const cb of st.onlineCbs) { try { cb(list); } catch (e) { /* ui */ } } menuLine(list); };
    const offs = [
      D.onChildAdded(r, (s) => { st.online.set(s.key, s.val()); emit(); }, () => {}),
      D.onChildChanged(r, (s) => { st.online.set(s.key, s.val()); emit(); }, () => {}),
      D.onChildRemoved(r, (s) => { st.online.delete(s.key); emit(); }, () => {})
    ];
    st.onlineOff = () => offs.forEach((f) => f());
    setInterval(emit, 30000); // drop stale rows from the count even when nothing changes
  }
  function onlineList() {
    const t = now(), out = [];
    for (const [id, v] of st.online) {
      if (!v || (+v.t && t - v.t > ONLINE_STALE_MS)) continue;
      out.push({ id, me: id === st.uid, name: String(v.n || 'Driver').slice(0, 20), place: String(v.p || '').slice(0, 60), mode: v.m || 'menu', car: v.c || '' });
    }
    return out;
  }
  // grouped for the main menu: [{place, n, names}], biggest first; menu players are counted but grouped last
  function onlineGroups(list) {
    const g = new Map();
    for (const p of list) {
      const k = p.mode === 'menu' || !p.place ? '' : p.place;
      const e = g.get(k) || { place: k, n: 0, names: [] };
      e.n++; if (e.names.length < 6) e.names.push(p.me ? 'you' : p.name);
      g.set(k, e);
    }
    return [...g.values()].sort((a, b) => (a.place ? 0 : 1) - (b.place ? 0 : 1) || b.n - a.n);
  }
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function menuLine(list) {
    const el = document.getElementById('live-online');
    if (!el) return;
    if (!list.length) { el.hidden = true; return; }
    const groups = onlineGroups(list);
    const n = list.length;
    let h = '<b><i class="live-dot"></i>' + n + (n === 1 ? ' driver' : ' drivers') + ' online</b>';
    const rows = groups.slice(0, 5).map((e) => '<span title="' + esc(e.names.join(', ')) + '">' + (e.place ? '📍 ' + esc(e.place) : '🏁 In the menu') + ' <em>' + e.n + '</em></span>');
    if (groups.length > 5) rows.push('<span>+' + groups.slice(5).reduce((s, e) => s + e.n, 0) + ' elsewhere</span>');
    h += '<small>' + rows.join('') + '</small>';
    if (el.innerHTML !== h) el.innerHTML = h;
    el.hidden = false;
  }

  // ---------------------------------------------------------------- my car → my cell
  // s = { lat, lon, h, v, a, p, r, car, mode, place }; call every frame while driving (throttled here)
  function update(s) {
    if (!FB) return;
    if (!st.ready) { start(); return; }
    if (!st.db || !st.uid || !Number.isFinite(s.lat) || !Number.isFinite(s.lon)) return;
    const { D } = st.mods;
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
    if (t - st.lastSend < (moving ? SEND_MOVING_MS : SEND_PARKED_MS)) return;
    st.lastSend = t;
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
    lookIdle();
    presence({ p: 'Main menu', m: 'menu' });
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
      if (st.subs.has(c)) continue;
      const ref = D.ref(st.db, 'cells/' + c);
      const put = (s) => { if (s.key !== st.uid) sample(s.key, c, s.val()); };
      const drop = (s) => { const r = st.remotes.get(s.key); if (r && r.cell === c) st.remotes.delete(s.key); };
      const offs = [D.onChildAdded(ref, put, () => {}), D.onChildChanged(ref, put, () => {}), D.onChildRemoved(ref, drop, () => {})];
      st.subs.set(c, () => offs.forEach((f) => f()));
    }
  }
  function sample(id, cell, v) {
    if (!v || !Number.isFinite(+v.x) || !Number.isFinite(+v.y)) return;
    if (+v.t && now() - v.t > CAR_STALE_MS) return;
    let r = st.remotes.get(id);
    if (!r) { r = { id, buf: [] }; st.remotes.set(id, r); }
    r.cell = cell; r.name = String(v.n || 'Driver').slice(0, 20); r.car = /^[a-z0-9]{1,12}$/.test(v.c || '') ? v.c : 'hop36'; // the game draws unknown cars as the smallest one
    const s = { rt: performance.now(), lat: +v.x, lon: +v.y, h: +v.h || 0, v: +v.v || 0, a: +v.a || 0, p: +v.p || 0, r: +v.r || 0 };
    const last = r.buf[r.buf.length - 1];
    // a jump of > 300 m (fast travel, respawn) snaps instead of sliding across the city
    if (last && Math.hypot((s.lat - last.lat) * 111320, (s.lon - last.lon) * 111320 * Math.cos(s.lat * Math.PI / 180)) > 300) r.buf.length = 0;
    r.buf.push(s);
    if (r.buf.length > 12) r.buf.shift();
    r.seen = Date.now();
  }
  const lerpA = (a, b, k) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * k; };
  // interpolated poses, drawn INTERP_DELAY_MS in the past so there are always two samples to blend
  function remotes() {
    const t = performance.now() - INTERP_DELAY_MS, out = [];
    for (const [id, r] of st.remotes) {
      if (Date.now() - r.seen > CAR_STALE_MS) { st.remotes.delete(id); continue; }
      const b = r.buf; if (!b.length) continue;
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
  const room = { n: 0, rows: new Map(), off: null, me: null, last: 0 };
  const roomPath = (n) => 'cells/' + ROOM_LAT + '_' + (n | 0);
  function roomRow(id, v) {
    if (!v || !Number.isFinite(+v.h) || !Number.isFinite(+v.t)) return null;
    const h = +v.h, state = ((h % 10) + 10) % 10;
    return { id, me: id === st.uid, joined: Math.floor(h / 10), state: state > 3 ? 3 : state, start: Math.max(0, +v.p || 0), val: Math.max(0, +v.r || 0),
      name: String(v.n || 'Driver').slice(0, 20), car: String(v.c || '').slice(0, 12), t: +v.t };
  }
  async function roomJoin(n, me) {
    if (!FB) return false;
    if (!(await start()) || !st.db) return false;
    roomLeave();
    const { D } = st.mods, ref = D.ref(st.db, roomPath(n));
    room.n = n | 0; room.me = Object.assign({ state: 0, start: 0, val: 0, joined: now() }, me); room.last = 0;
    const put = (s) => { const r = roomRow(s.key, s.val()); if (r) room.rows.set(s.key, r); };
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
      c: String(m.car || 'hop36').slice(0, 12), n: myName(), t: D.serverTimestamp() });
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
    room.off = null; room.me = null; room.n = 0; room.rows.clear();
  }
  // how many drivers wait or race on these courses: Map(n → {wait, race})
  async function roomPeek(ns) {
    const out = new Map();
    if (!FB || !(await start()) || !st.db) return out;
    const { D } = st.mods, t = now();
    await Promise.all(ns.map(async (n) => {
      const e = { wait: 0, race: 0 }, s = await D.get(D.ref(st.db, roomPath(n))).catch(() => null), v = (s && s.val()) || {};
      for (const id in v) { const r = roomRow(id, v[id]); if (r && t - r.t < ROOM_STALE_MS) { if (r.state === 0) e.wait++; else if (r.state === 1) e.race++; } }
      out.set(n, e);
    }));
    return out;
  }

  window.WDLive = {
    enabled: !!FB,
    start, update, idle, remotes, now,
    room: { join: roomJoin, set: roomSet, list: roomList, leave: roomLeave, peek: roomPeek, get on() { return !!room.me; }, get me() { return room.me; } },
    get uid() { return st.uid; },
    get state() { return { uid: st.uid, connected: st.connected, cell: st.cell, err: st.err, cells: [...st.subs.keys()], remotes: st.remotes.size, online: onlineList().length }; },
    online: onlineList, groups: () => onlineGroups(onlineList()),
    onOnline(cb) { st.onlineCbs.add(cb); try { cb(onlineList()); } catch (e) { /* ui */ } return () => st.onlineCbs.delete(cb); },
    // tests only: feed a fake remote sample without a database
    _inject(id, v, cell) { sample(id, cell || cellOf(+v.x, +v.y), Object.assign({ t: 0 }, v)); },
    _cellOf: cellOf
  };
  if (FB) {
    const go = () => setTimeout(() => start(), START_DELAY_MS);
    if (document.readyState === 'complete') go(); else addEventListener('load', go, { once: true });
  }
})();
