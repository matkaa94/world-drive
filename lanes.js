// Lane guidance: which lanes lead where the GPS route goes (the strip #lane-hud under the top bar).
// - laneFields() runs in both map workers (they get its source text): keeps the lane arrows OpenStreetMap has for a street.
// - lanePlan() walks along the route and finds the junctions where the lane matters. Pure: no page, no three.js.
// - laneSvg() draws the strip.
// Lane arrows are short strings, one letter per arrow, lanes from left to right as the driver sees them, e.g. "b|d|df":
//   a sharp left, b left, c slight left, d straight, e slight right, f right, g sharp right, u turn around, n not marked,
//   X a bus lane. Cycle lanes are left out.
// On a street row: _tl = along the way's own direction (one-way streets always), _tb = the other direction, _rb = 1 roundabout.

// Self-contained: copied into the map workers by source text.
export function laneFields(row, tags) {
  if (tags.junction === 'roundabout' || tags.junction === 'circular') row._rb = 1;
  var CODE = { sharp_left: 'a', left: 'b', slight_left: 'c', through: 'd', slight_right: 'e', right: 'f', sharp_right: 'g', reverse: 'u', merge_to_left: 'd', merge_to_right: 'd' };
  var read = function (ends) {
    var get = function (key, n) {
      for (var i = 0; i < ends.length; i++) {
        var v = tags[key + ':lanes' + ends[i]];
        if (v) { v = String(v).toLowerCase().split('|'); if (!n || v.length === n) return v; }
      }
      return null;
    };
    var turn = get('turn'); if (!turn) return '';
    var n = turn.length, car = get('motorcar', n) || get('motor_vehicle', n) || get('vehicle', n) || get('access', n);
    var bus = get('bus', n) || get('psv', n), bike = get('bicycle', n), out = [];
    for (var i = 0; i < n; i++) {
      var open = car && /^(yes|designated|permissive|destination)/.test(car[i]), only = /^designated/;
      if (!open && bus && only.test(bus[i])) { out.push('X'); continue; }
      if (!open && (car && /^(no|private)/.test(car[i]) || bike && only.test(bike[i]))) continue;
      var s = ''; turn[i].split(';').forEach(function (t) { var c = CODE[t.trim()] || ''; if (c && s.indexOf(c) < 0) s += c; });
      out.push(s || 'n');
    }
    return out.length > 1 && /[a-gu]/.test(out.join('')) ? out.join('|') : '';
  };
  var rev = tags.oneway === '-1' || tags._rev; // _rev: the points were turned round already (oneWayTags)
  var f = read(row[2] ? (rev ? [':backward', ''] : ['', ':forward']) : [':forward']), b = row[2] ? '' : read([':backward']);
  if (f) row._tl = f;
  if (b) row._tb = b;
}

const ANG = { a: -135, b: -90, c: -45, d: 0, e: 45, f: 90, g: 135 };
const CORNER = 32;     // degrees: from here on it is a turn, the same as on the turn sign
const SAME_M = 35;     // the crossing of a wide street is several map points: up to this far they are one junction
const HOLD_M = 40;     // the arrows may end a little before the junction itself (at the stop line)
const rad = 180 / Math.PI;
const head = (x0, z0, x1, z1) => Math.atan2(x1 - x0, -(z1 - z0)) * rad;
const norm = (d) => { d = ((d + 180) % 360 + 360) % 360 - 180; return d; };

// the point `m` metres along the route behind point i
function along(path, i, m) {
  let x = path[i].x, z = path[i].z;
  for (let k = i + 1; k < path.length; k++) {
    const l = Math.hypot(path[k].x - x, path[k].z - z);
    if (l >= m) return { x: x + (path[k].x - x) * m / l, z: z + (path[k].z - z) * m / l };
    m -= l; x = path[k].x; z = path[k].z;
  }
  return { x, z };
}
// direction of the last metres before point i
function inbound(path, i, m) {
  let k = i, l = 0;
  while (k > 0 && l < m) { l += Math.hypot(path[k].x - path[k - 1].x, path[k].z - path[k - 1].z); k--; }
  return head(path[k].x, path[k].z, path[i].x, path[i].z);
}

// The street a piece of the route runs on. env.near(x, z, fn) hands out the street pieces around a place.
function rowOf(path, i, env) {
  const a = path[i - 1], b = path[i];
  if (b.wrong) return null; // against a one-way street: its arrows are not for us
  if (b._lr && b._lr.v === env.version) return b._lr.r;
  const l = Math.hypot(b.x - a.x, b.z - a.z); let best = null, bs = 13;
  if (l > 0.5) {
    const ux = (b.x - a.x) / l, uz = (b.z - a.z) / l, mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
    env.near(mx, mz, (row, x0, z0, x1, z1) => {
      const L = Math.hypot(x1 - x0, z1 - z0); if (L < 0.3 || !env.through(row)) return;
      const c = ((x1 - x0) * ux + (z1 - z0) * uz) / L;
      if (row[2] ? c < 0.75 : Math.abs(c) < 0.75) return;
      const t = Math.max(0, Math.min(1, ((mx - x0) * (x1 - x0) + (mz - z0) * (z1 - z0)) / (L * L)));
      const d = Math.hypot(x0 + (x1 - x0) * t - mx, z0 + (z1 - z0) * t - mz);
      if (d > 9) return;
      const s = d + (1 - Math.abs(c)) * 25 + (a.name && env.name(row) !== a.name ? 4 : 0);
      if (s < bs) { bs = s; best = { row, dir: c > 0 ? 1 : -1 }; }
    });
  }
  b._lr = { v: env.version, r: best };
  return best;
}
const tagOf = (r) => (r && (r.dir > 0 ? r.row._tl : r.row._tb)) || '';

// Other streets that leave the junction at point i, as degrees against `base`. The way back is not one of them.
function exits(path, i, inR, outR, base, env) {
  const P = path[i]; let ax = P.x, az = P.z, bd = 9;
  for (const r of [inR, outR]) if (r) for (let k = 5; k < r.row.length; k += 2) { // route points can be a few metres off, the street's own are exact
    const d = Math.hypot(r.row[k] - P.x, r.row[k + 1] - P.z); if (d < bd) { bd = d; ax = r.row[k]; az = r.row[k + 1]; }
  }
  const rows = new Set(), out = [];
  env.near(ax, az, (row, x0, z0, x1, z1) => { if ((Math.hypot(x0 - ax, z0 - az) < 2.2 || Math.hypot(x1 - ax, z1 - az) < 2.2) && env.through(row)) rows.add(row); });
  for (const row of rows) {
    let k = 5, kd = 9;
    for (let q = 5; q < row.length; q += 2) { const d = Math.hypot(row[q] - ax, row[q + 1] - az); if (d < kd) { kd = d; k = q; } }
    for (const dir of row[2] ? [1] : [1, -1]) {
      let x = row[k], z = row[k + 1], m = 0;
      for (let q = k + dir * 2; q >= 5 && q < row.length && m < 25; q += dir * 2) {
        const l = Math.hypot(row[q] - x, row[q + 1] - z), f = Math.min(1, (25 - m) / Math.max(l, 0.01));
        x += (row[q] - x) * f; z += (row[q + 1] - z) * f; m += l * f;
      }
      if (m < 4) continue;
      const h = head(row[k], row[k + 1], x, z), deg = norm(h - base), to = along(path, i, m), own = norm(head(P.x, P.z, to.x, to.z) - h);
      if (Math.abs(deg) > 150) continue;
      if (inR && row._id === inR.row._id && dir === -inR.dir && Math.abs(deg) > 120) continue;
      if (outR && (row === outR.row || row._id === outR.row._id && row._id !== undefined) && dir === outR.dir) continue; // the route itself
      if (Math.abs(own) < 3 && outR && row._id === outR.row._id) continue;
      if (out.some((e) => Math.abs(norm(e.deg - deg)) < 2 && e.id === row._id)) continue;
      out.push({ deg, right: own < 0, id: row._id, link: /_link$/.test(row._hw || '') }); // right = it leaves to the right of the route
    }
  }
  return out;
}

// What the route does at point i: degrees it turns by, and the streets it does not take.
function manoeuvre(path, i, env) {
  const inR = rowOf(path, i, env), outR = rowOf(path, i + 1, env), base = inbound(path, i, 15);
  if (outR && outR.row._rb) { // roundabout: what counts is where it is left
    let k = i + 1; while (k < path.length - 1) { const r = rowOf(path, k + 1, env); if (r && !r.row._rb) break; k++; }
    if (k >= path.length - 1) return null;
    const to = along(path, k, 20);
    return { deg: norm(head(path[k].x, path[k].z, to.x, to.z) - base), first: 0, alts: [], ring: true, end: k };
  }
  const alts = exits(path, i, inR, outR, base, env);
  let turn = 0, first = 0, end = i, m = 0, stop = SAME_M, prev = base;
  for (let k = i; k < path.length - 1; k++) {
    if (m > stop) break;
    const before = alts.length;
    if (k > i && !first) alts.push(...exits(path, k, rowOf(path, k, env), rowOf(path, k + 1, env), base, env));
    const h = head(path[k].x, path[k].z, path[k + 1].x, path[k + 1].z), l = Math.hypot(path[k + 1].x - path[k].x, path[k + 1].z - path[k].z);
    if (l < 1.5) { m += l; continue; }
    const d = norm(h - prev);
    if (first && d * first < 0 && Math.abs(d) > 12) break;
    if (Math.abs(d) >= CORNER && l > 5) {
      if (first && m > 6) { turn += d; end = k; break; } // two corners the same way: turning around
      // a street to the same side came first: the arrows are about that one, this corner is the next junction
      if (!first && k > i && alts.slice(0, before).some((e) => Math.abs(norm(e.deg - turn - d)) < 45)) { alts.length = before; break; }
      if (!first) stop = m + 25;
      turn += d; first = turn; end = k;
    } else if (!first || m < stop - 13) { turn += d; if (first) first = turn; }
    prev = h; m += l;
  }
  if (!first) { const to = along(path, i, 25); turn = norm(head(path[i].x, path[i].z, to.x, to.z) - base); }
  return { deg: turn, first: first || turn, corner: !!first, alts, end: Math.max(end, i), inR, outR };
}

// Which of the painted directions is the route's? All streets of the junction and all painted directions are put in order
// from left to right and matched, so at a fork of 8 degrees the right branch still gets the "slight right" lane.
function pick(dirs, m) {
  const near = (max) => { let b = null, bd = max; for (const u of dirs) { const d = Math.abs(ANG[u] - m.first); if (d < bd) { bd = d; b = u; } } return b; };
  if (m.ring) { const deg = Math.abs(m.deg) > 150 ? 180 * (m.left ? 1 : -1) : m.deg; let b = null, bd = 95; for (const u of dirs) { const d = Math.abs(ANG[u] - deg); if (d < bd) { bd = d; b = u; } } return b; }
  const L = [], R = [];
  for (const e of m.alts) (m.corner ? e.deg > m.first : e.right) ? R.push(e.deg) : L.push(e.deg);
  L.sort((a, b) => a - b); R.sort((a, b) => a - b);
  const E = [...L, m.first, ...R], k = L.length, U = [...dirs].sort();
  const far = !m.corner && m.alts.some((e) => Math.abs(e.deg - m.first) < 30) ? 100 : 80; // at a fork the arrows say left and straight for two nearly equal ways
  // best order-keeping match of min(E, U) pairs
  const memo = new Map();
  const best = (e, u) => {
    if (e === E.length || u === U.length) return { n: 0, c: 0, r: null };
    const key = e * 16 + u; if (memo.has(key)) return memo.get(key);
    const c = Math.abs(E[e] - ANG[U[u]]), q = best(e + 1, u + 1);
    let o = c < far ? { n: q.n + 1, c: q.c + c, r: e === k ? U[u] : q.r } : { n: -1, c: 0, r: null };
    for (const s of [best(e + 1, u), best(e, u + 1)]) if (s.n > o.n || (s.n === o.n && s.c < o.c)) o = s;
    memo.set(key, o); return o;
  };
  return best(0, 0).r || near(m.corner ? 50 : 30);
}

function fromTag(tag, m, left) {
  const lanes = tag.split('|'), real = new Set(lanes.join('').replace(/[Xnu]/g, '')), dirs = new Set(real);
  if (lanes.includes('n')) dirs.add('d');
  m.left = left;
  let u = null, only = -1;
  if (Math.abs(m.deg) > 150 && tag.includes('u')) u = 'u';
  else {
    u = pick([...dirs], m);
    // a turn no arrow shows, but the outer lane on that side has none: it is allowed from there
    const side = m.first < 0 ? 0 : lanes.length - 1;
    if (Math.abs(m.first) >= CORNER && (!u || Math.abs(ANG[u]) < 45) && lanes[side] === 'n' && ![...real].some((q) => ANG[q] * m.first > 0)) { u = m.first < 0 ? 'b' : 'f'; only = side; }
  }
  if (!u) return null;
  return lanes.map((s, i) => ({ s, on: only >= 0 ? (i === only ? u : '') : s.includes(u) ? u : s === 'n' && /[cde]/.test(u) ? 'd' : '' }));
}
// No arrows on the map: a street with several lanes has the turning lane on the side of the turn.
function guess(n, m, left) {
  if (n < 2 || !m.alts.length || m.ring) return null;
  const fork = !m.corner && m.outR && /_link$/.test(m.outR.row._hw || '') && !/_link$/.test((m.inR && m.inR.row._hw) || '') ? m.alts.find((e) => !e.link) : null;
  if (!m.corner && !fork) return null;
  const back = Math.abs(m.deg) > 150, right = fork ? !fork.right : back ? left : m.first > 0;
  const u = back ? 'u' : fork || Math.abs(m.first) < 60 ? (right ? 'e' : 'c') : right ? 'f' : 'b';
  const rest = fork || back || m.alts.some((e) => Math.abs(e.deg) < 35) ? 'd' : m.alts.some((e) => (e.deg < 0) === right) ? (right ? 'b' : 'f') : '';
  if (!rest) return null;
  return Array.from({ length: n }, (_, i) => (i === (right ? n - 1 : 0) ? { s: u, on: u } : { s: rest, on: '' }));
}

// Junctions on the route where not every lane will do: [{ p: the route point, lanes: [{ s: arrows, on: the one to follow }] }].
// env: near(x, z, fn), through(row), name(row), lanes(row, dir), left(row) = traffic keeps left, version = changes with the loaded streets
export function lanePlan(path, reach, env) {
  const out = []; let m = 0, tag = '', tagAt = 0, tagR = null;
  for (let i = 1; i < path.length - 1 && m < reach; i++) {
    m += Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z);
    const a = rowOf(path, i, env); if (!a) { if (m - tagAt > HOLD_M) tag = ''; continue; }
    const t = tagOf(a);
    if (t) { tag = t; tagAt = m; tagR = a; } else if (m - tagAt > HOLD_M) tag = '';
    const b = rowOf(path, i + 1, env); if (!b || a.row._rb) continue;
    const bend = Math.abs(norm(head(path[i].x, path[i].z, path[i + 1].x, path[i + 1].z) - inbound(path, i, 8)));
    if (tag && tagOf(b) === tag && bend < 50) continue; // the same arrows go on: they belong to the next junction
    if (b.row === a.row) continue;
    const n = env.lanes(a.row, a.dir);
    if (!tag && n < 2) continue;
    const q = manoeuvre(path, i, env); if (!q || !q.ring && !q.alts.length && !(tag && q.corner)) continue;
    const left = env.left(a.row), lanes = tag ? fromTag(tag, q, left) : guess(n, q, left);
    if (tag) { tag = ''; if (!lanes) continue; }
    if (lanes && lanes.some((l) => l.on) && lanes.some((l) => !l.on && l.s !== 'X')) out.push({ p: path[i], m, lanes, tagged: !!tagR && lanes.length === (tagOf(tagR) || '').split('|').length && !!t, left, deg: q.deg });
    while (i < q.end && i < path.length - 2) { i++; m += Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z); }
  }
  // the next junction comes right after this one: of the lanes that are fine here, those on its side
  for (let i = out.length - 2; i >= 0; i--) {
    const a = out[i].lanes, b = out[i + 1].lanes, on = a.map((l, k) => (l.on ? k : -1)).filter((k) => k >= 0), nx = b.filter((l) => l.on).length;
    if (on.length < 2 || out[i + 1].m - out[i].m > 150) continue;
    const l = !!b[0].on, r = !!b[b.length - 1].on; if (l === r || nx >= on.length) continue;
    for (const k of l ? on.slice(nx) : on.slice(0, -nx)) a[k].on = '';
  }
  return out;
}

const STEM = {
  d: ['M14 30V9', 'M14 1l7 10H7z'],
  f: ['M14 30V19q0-7 6-7h1', 'M28 12l-9 7V5z'],
  e: ['M14 30v-9l6-9', 'M25 3l1 12-11-7z'],
  g: ['M12 30V12q0-6 5-3l3 5', 'M25 23l-11-5 10-8z'],
  u: ['M19 30V13q0-6-6-6t-6 6v4', 'M7 26L1 16h12z']
};
const MIRROR = { a: 'g', b: 'f', c: 'e' };
function arrow(c, col, flipU) {
  const [p, h] = STEM[MIRROR[c] || c], flip = MIRROR[c] || (c === 'u' && flipU);
  return '<g' + (flip ? ' transform="matrix(-1 0 0 1 28 0)"' : '') + '><path d="' + p + '" fill="none" stroke="' + col + '" stroke-width="4.6" stroke-linejoin="round"/><path d="' + h + '" fill="' + col + '"/></g>';
}
export function laneSvg(lanes, left) {
  return lanes.map((l) => {
    let g = '';
    if (l.s === 'X') g = '<text x="14" y="21" text-anchor="middle" font-size="11" font-weight="700" fill="#7f8ca3">BUS</text>';
    else {
      for (const c of l.s === 'n' ? (l.on ? '' : 'd') : l.s) if (c !== l.on) g += arrow(c, '#66738c', left);
      if (l.on) g += arrow(l.on, '#fff', left);
    }
    return '<span class="ln' + (l.on ? ' on' : '') + '"><svg viewBox="0 0 28 31" aria-hidden="true">' + g + '</svg></span>';
  }).join('');
}
const SAY = { a: 'sharp left', b: 'left', c: 'slight left', d: 'straight on', e: 'slight right', f: 'right', g: 'sharp right', u: 'turn around' };
export function laneSay(lanes) {
  const on = lanes.map((l, i) => (l.on ? i + 1 : 0)).filter(Boolean), l = lanes.find((q) => q.on);
  return 'Lane ' + on.join(' or ') + ' of ' + lanes.length + ', from the left: ' + SAY[l.on];
}
