// World Drive body parts: spoilers, bumpers, skirts, scoops, wide arches, roof racks (Garage → Paint & style → Body parts).
//
// Nothing is downloaded: every part is built here from a few shapes and fitted to the car it goes on. The body of the
// model is cut into slices once (Shape below), so a lip follows the real nose and a wing stands on the real boot lid,
// also on cars that are added later. Car space: nose = -z, tail = +z, right = +x, ground = 0, metres.
//
// All parts of a car end up in at most four meshes: the painted ones, the black ones, the lamps and the chrome ones.
import * as THREE from 'three';

// 0 = nothing. New choices go at the END of a list: the numbers are saved (see carlook.js).
export const SPOILERS = [null, 'Lip', 'Ducktail', 'Low wing', 'Tall wing', 'Roof spoiler', 'Double wing', 'Swan-neck wing', 'Whale tail', 'Window louvres', 'Tail fins', 'None'];
export const FRONTS = [null, 'Lip', 'Splitter', 'Off-road', 'Canards', 'Chrome bumper', 'Rally lamps', 'None'];
export const REARS = [null, 'Diffuser', 'Off-road', 'Race diffuser', 'Chrome bumper', 'Tow hitch', 'None'];
export const SKIRTS = [null, 'Slim blade', 'Wide skirt', 'Side steps', 'Race skirt', 'Side pipes', 'None'];
export const HOODS = [null, 'Scoop', 'Twin vents', 'Power bulge', 'Big scoop', 'None'];
export const ARCHES = [null, 'Wide arches', 'Bolt-on arches', 'None'];
export const ROOFS = [null, 'Rails', 'Rack', 'Light bar', 'Roof box', 'Surfboards', 'Luggage', 'Roof scoop', 'None'];
export const HEIGHTS = [null, 'Lowered', 'Raised'];
export const RIDE = [0, -0.045, 0.08]; // metres the body moves on its springs
// colour, metalness, roughness; 1 = same paint as the car
export const PART_COLOURS = [['Black', 0x121316, 0, 0.82], ['Body colour'], ['Carbon', 0x24272c, 0.55, 0.3], ['Silver', 0xb4bac1, 0.6, 0.3], ['White', 0xf2f3f0, 0, 0.35], ['Red', 0xc8101c, 0, 0.35], ['Yellow', 0xf7d417, 0, 0.35], ['Blue', 0x1257d6, 0, 0.35], ['Chrome', 0xdfe3e7, 0.95, 0.12], ['Orange', 0xf0700c, 0, 0.35]];
// 'None' takes off what a car has from the factory; offered only on cars that have such a part (nodes own_e, own_b … in the model)
export const NONE = Object.fromEntries([['e', SPOILERS], ['b', FRONTS], ['d', REARS], ['k', SKIRTS], ['h', HOODS], ['o', ARCHES], ['q', ROOFS]].map(([k, l]) => [k, l.indexOf('None')]));
export const hasParts = (l) => Object.keys(NONE).some((k) => l[k] && l[k] !== NONE[k]);
const ownName = (o, group) => { for (let q = o; q && q !== group; q = q.parent) { const m = /^own_([a-z])/.exec(q.name); if (m) return m[1]; } return ''; };
export const isOwn = (o, group) => !!ownName(o, group);
// letters of the parts a car has from the factory: the own_ nodes of its model (tools/cars/kit/regions.py)
const OWN_PARTS = { over48s: 'e', quay40: 'bdeko', alley35: 'e', tram43: 'be', vine44t: 'eq', hair45s: 'bdek', cause47s: 'bdehk', via48: 'bdekq', prom50: 'be', cobble29x: 'q', pace41x: 'bdeko',
  errand34: 'eq', short40: 'bdehk', mon44t: 'ek', cross46: 'bek', nmarket46: 'bdehko', nline47s: 'bdehk', terr48t: 'bdkq', lay50: 'bek', side44x: 'behko', parade34x: 'o',
  board42t: 'kq', salt46s: 'bdk', home47t: 'ekq', main48v8: 'bdek', upt52v8: 'bdek', camp54t: 'ekq', tail57p: 'k', drivein56x: 'k', tumble52x: 'bdkoq' };
// parts with no place on a car: no bonnet to speak of, no rear window that slopes, no rear wing under the window
const NO_ROOM = { cobble29x: { h: 1, e: [10] }, errand34: { h: 1, e: [10] }, parade34x: { h: 1, e: [9, 10] } };
for (const k of 'hop36 wander39 trail44t outpost47t base51t over48s alley35 terr48t lay50 home47t camp54t board42t'.split(' ')) NO_ROOM[k] = { e: [10] }; // the side window reaches the tail: no fins
export function partFits(kind, f, v) {
  if (!(f in NONE) || !v) return true;
  if (v === NONE[f]) return (OWN_PARTS[kind] || '').includes(f);
  const no = NO_ROOM[kind]?.[f]; return !no || (no !== 1 && !no.includes(v));
}
// a fitted part (or 'None') takes the place of the factory one
export function hideOwn(group, look) { group.traverse((o) => { const m = /^own_([a-z])/.exec(o.name); if (m && m[1] in NONE && !isOwn(o.parent, group)) o.visible = !look[m[1]]; }); }

const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Cars that leave the factory with a wing: [from z, from y] (metres). It comes off when another spoiler is fitted.
const OWN_WING = { over48s: [1.85, 0.93] };
export function ownWing(group, kind, off) {
  const w = OWN_WING[kind]; if (!w) return;
  group.traverse((o) => {
    if (!o.isMesh || /^(part|plate|blur)$/.test(o.name) || /^(tyre|rim|glass)$/.test(o.material.name)) return;
    const g = o.geometry, full = g.userData.fullIndex || g.index; if (!full || (!off && !g.userData.fullIndex)) return;
    if (!off) { if (g.userData.dentOwn) { g.setIndex(full); delete g.userData.fullIndex; } else o.geometry = g.userData.fullGeo; return; }
    if (g.userData.fullIndex) return;
    const p = g.attributes.position, keep = [];
    for (let i = 0; i < full.count; i += 3) { let y = 0, z = 0; for (let k = 0; k < 3; k++) { const j = full.getX(i + k); y += p.getY(j) / 3; z += p.getZ(j) / 3; } if (!(y > w[1] && z > w[0])) keep.push(full.getX(i), full.getX(i + 1), full.getX(i + 2)); }
    if (keep.length === full.count) return;
    let t = g;
    if (!g.userData.dentOwn) { t = new THREE.BufferGeometry(); for (const n in g.attributes) t.setAttribute(n, g.attributes[n]); t.userData = { fullGeo: g }; o.geometry = t; } // a dented body has its own copy already
    t.setIndex(keep); t.userData.fullIndex = full;
  });
}

// ---- the body of a car, measured by cutting it into slices ----
class Shape {
  constructor(group, wing) {
    const T = [], v = new THREE.Vector3(), rel = new THREE.Matrix4(), top = group.userData.sprung, inv = new THREE.Matrix4();
    group.updateMatrixWorld(true);
    inv.copy((top || group).matrixWorld).invert();
    const lift = top ? 0.45 : 0; // the body hangs 0.45 m up on the springs (buildModelCar)
    this.box = new THREE.Box3(); this.glass = new THREE.Box3(); this.wheels = [];
    group.traverse((o) => {
      if (/^wheel_/.test(o.name)) { const p = o.getWorldPosition(new THREE.Vector3()); group.worldToLocal(p); this.wheels.push(p); return; }
      if (!o.isMesh || !o.visible || o.name === 'part' || o.name === 'plate' || o.name === 'blur') return;
      for (let q = o; q && q !== group; q = q.parent) if (/^(wheel|own)_/.test(q.name)) return;
      rel.multiplyMatrices(inv, o.matrixWorld);
      const g = o.geometry, pos = g.userData.orig || g.attributes.position.array, at = (i, k) => (g.userData.orig ? pos[i * 3 + k] : g.attributes.position.getComponent(i, k));
      const ix = g.index, n = ix ? ix.count : g.attributes.position.count, mir = g.attributes.lkMirror;
      for (let i = 0; i < n; i += 3) {
        const t = [];
        for (let k = 0; k < 3; k++) {
          const j = ix ? ix.getX(i + k) : i + k;
          if (mir && mir.getX(j)) { t.length = 0; break; }
          v.set(at(j, 0), at(j, 1), at(j, 2)).applyMatrix4(rel); t.push(v.x, v.y + lift, v.z);
        }
        if (t.length < 9 || (wing && (t[2] + t[5] + t[8]) / 3 > wing[0] && (t[1] + t[4] + t[7]) / 3 > wing[1])) continue;
        T.push(t);
        for (let k = 0; k < 9; k += 3) { v.set(t[k], t[k + 1], t[k + 2]); this.box.expandByPoint(v); if (o.material.name === 'glass') this.glass.expandByPoint(v); }
      }
    });
    this.T = T; this.cache = new Map();
    const w = this.wheels, z = w.map((p) => p.z);
    this.zf = Math.min(...z); this.zr = Math.max(...z); this.wy = w.length ? w[0].y : 0.3;
    // chin = how low the bodywork is between the wheels, at the nose and at the tail
    const low = (z0, z1) => { let m = 9; for (const t of T) for (let k = 0; k < 9; k += 3) if (t[k + 2] > z0 && t[k + 2] < z1) m = Math.min(m, t[k + 1]); return m; };
    this.chin = low(this.box.min.z, this.box.min.z + 0.3); this.heel = low(this.box.max.z - 0.3, this.box.max.z);
    this.edges();
  }
  // cut at axis = value → line pieces [a0, b0, a1, b1]; axis 0 (x): (z, y), axis 1 (y): (x, z)
  cut(axis, value) {
    const key = axis + ':' + value.toFixed(3); let out = this.cache.get(key); if (out) return out;
    out = []; const A = axis ? 0 : 2, B = axis ? 2 : 1;
    for (const t of this.T) {
      const p = [];
      for (let k = 0; k < 9; k += 3) {
        const m = (k + 3) % 9, a = t[k + axis] - value, b = t[m + axis] - value;
        if ((a < 0) !== (b < 0)) { const f = a / (a - b); p.push(lerp(t[k + A], t[m + A], f), lerp(t[k + B], t[m + B], f)); }
      }
      if (p.length === 4) out.push(p);
    }
    this.cache.set(key, out); return out;
  }
  // highest point of the body at (x, z)
  top(x, z) {
    let y = -1; for (const [a, b, c, d] of this.cut(0, x || 1e-3)) if ((a - z) * (c - z) <= 0 && a !== c) y = Math.max(y, lerp(b, d, (z - a) / (c - a)));
    return y;
  }
  // right side of the body at height y, place z
  side(y, z) {
    let x = 0; for (const [a, b, c, d] of this.cut(1, y)) if ((b - z) * (d - z) <= 0 && b !== d) x = Math.max(x, lerp(a, c, (z - b) / (d - b)));
    return x;
  }
  // outline seen from above between two heights: points from the left side over the nose (dir -1) or tail (+1) to the right
  outline(dir, ys, n) {
    const zc = dir < 0 ? this.zf + 0.05 : this.zr - 0.05, out = [];
    for (let i = 0; i <= n; i++) {
      const a = lerp(-1.32, 1.32, i / n), dx = Math.sin(a), dz = Math.cos(a) * dir; let best = 0;
      for (const y of ys) for (const [x0, z0, x1, z1] of this.cut(1, y)) {
        const ex = x1 - x0, ez = z1 - z0, det = dx * -ez + dz * ex; if (Math.abs(det) < 1e-9) continue;
        const wx = x0, wz = z0 - zc, s = (wx * -ez + wz * ex) / det, t = (dx * wz - dz * wx) / det;
        if (t >= -1e-6 && t <= 1.000001 && s > best) best = s;
      }
      out.push([dx * best, zc + dz * best]);
    }
    // both sides alike, single gaps closed
    for (let i = 0; i <= n / 2; i++) { const p = out[i], q = out[n - i], x = Math.max(-p[0], q[0]), z = dir < 0 ? Math.min(p[1], q[1]) : Math.max(p[1], q[1]); out[i] = [-x, z]; out[n - i] = [x, z]; }
    return out.filter((p) => Math.abs(p[0]) > 0.02 || Math.abs(p[1] - zc) > 0.3);
  }
  // how far back the body reaches in the middle at height y
  back(y) { let z = -9; for (const [a, b, c, d] of this.cut(0, 1e-3)) if ((b - y) * (d - y) <= 0 && b !== d) z = Math.max(z, lerp(a, c, (y - b) / (d - b))); return z; }
  // where the roof and the boot lid end
  edges() {
    const b = this.box, g = this.glass, belt = g.min.y - 0.14, prof = [];
    for (let z = b.min.z + 0.01; z < b.max.z; z += 0.02) prof.push([z, this.top(0, z)]);
    this.prof = prof;
    let ym = 0; for (const p of prof) ym = Math.max(ym, p[1]); this.roofY = ym;
    const slope = (i, d) => { const j = clamp(i - d, 0, prof.length - 1); return (prof[j][1] - prof[i][1]) / ((i - j) * 0.02 || 1); };
    const last = (ok) => { for (let i = prof.length - 1; i > 8; i--) if (ok(i)) return i; return prof.length - 1; };
    const r = last((i) => prof[i][1] > ym - 0.16 && slope(i, 8) < 0.33); this.roofEnd = prof[r][0];
    const f = prof.findIndex((p) => p[1] > ym - 0.05); this.roofStart = prof[f][0];
    const d = last((i) => prof[i][1] > belt && slope(i, 7) < 0.75), k = prof[d][1] < ym - Math.min(0.3, ym * 0.2);
    this.deck = k; // false: hatchback, estate, SUV — a wing goes on the end of the roof
    this.deckEnd = k ? prof[d][0] : this.roofEnd;
    let hw = 0; for (let x = 0.2; x < b.max.x; x += 0.03) if (this.top(x, (this.roofStart + this.roofEnd) / 2) > ym - 0.09) hw = x; this.roofW = hw;
  }
  // rear edge of a surface at x: the last place that is still about as high as in the middle
  lipZ(x, zMid, drop) { const y0 = this.top(0, zMid - 0.01); for (let z = zMid + 0.06; z > zMid - 0.5; z -= 0.01) if (this.top(x, z) > y0 - drop) return z; return null; }
}

// ---- shapes ----
class Mesh3 {
  constructor() { this.p = []; }
  tri(a, b, c) { this.p.push(...a, ...b, ...c); }
  quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }
  // rows of points joined to a skin; ring: the last point of a row joins the first; ends closed with a fan
  skin(rows, ring, caps) {
    for (let i = 0; i + 1 < rows.length; i++) { const A = rows[i], B = rows[i + 1], n = A.length; for (let k = 0; k < (ring ? n : n - 1); k++) { const m = (k + 1) % n; this.quad(A[k], A[m], B[m], B[k]); } }
    if (caps) for (const R of [rows[0], rows[rows.length - 1]]) for (let k = 1; k + 1 < R.length; k++) this.tri(R[0], R[k], R[k + 1]);
  }
  box(x0, y0, z0, x1, y1, z1) { this.skin([[[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]], true, true); }
  tube(path, r, n) {
    const rows = [], N = n || 8, up = new THREE.Vector3(), d = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
    path.forEach((p, i) => {
      const q = path[Math.max(0, i - 1)], s = path[Math.min(path.length - 1, i + 1)]; d.set(s[0] - q[0], s[1] - q[1], s[2] - q[2]).normalize();
      up.set(0, 1, 0); if (Math.abs(d.y) > 0.8) up.set(0, 0, 1); a.crossVectors(d, up).normalize(); b.crossVectors(a, d).normalize();
      const row = []; for (let k = 0; k < N; k++) { const t = k / N * Math.PI * 2, c = Math.cos(t) * r, e = Math.sin(t) * r; row.push([p[0] + a.x * c + b.x * e, p[1] + a.y * c + b.y * e, p[2] + a.z * c + b.z * e]); }
      rows.push(row);
    });
    this.skin(rows, true, true);
  }
  mirror(from) { const n = this.p.length; for (let i = from; i < n; i += 3) this.p.push(-this.p[i], this.p[i + 1], this.p[i + 2]); }
  // normals: soft where faces meet at less than about 40 degrees, sharp elsewhere
  geometry(dy) {
    const p = this.p, n = p.length / 9, F = [], at = new Map(), nm = new Float32Array(p.length), key = (i) => Math.round(p[i] * 2e3) + ',' + Math.round(p[i + 1] * 2e3) + ',' + Math.round(p[i + 2] * 2e3);
    for (let t = 0; t < n; t++) {
      const i = t * 9, ux = p[i + 3] - p[i], uy = p[i + 4] - p[i + 1], uz = p[i + 5] - p[i + 2], vx = p[i + 6] - p[i], vy = p[i + 7] - p[i + 1], vz = p[i + 8] - p[i + 2];
      const f = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; f.l = Math.hypot(...f) || 1e-9; F.push(f);
      for (let k = 0; k < 9; k += 3) { const q = key(i + k); if (at.has(q)) at.get(q).push(t); else at.set(q, [t]); }
    }
    for (let t = 0; t < n; t++) for (let k = 0; k < 9; k += 3) {
      const f = F[t], s = [0, 0, 0];
      for (const o of at.get(key(t * 9 + k))) { const g = F[o], c = (f[0] * g[0] + f[1] * g[1] + f[2] * g[2]) / (f.l * g.l); if (Math.abs(c) > 0.77) { const w = c < 0 ? -1 : 1; s[0] += g[0] * w; s[1] += g[1] * w; s[2] += g[2] * w; } }
      const l = Math.hypot(...s) || 1; for (let j = 0; j < 3; j++) nm[t * 9 + k + j] = s[j] / l;
    }
    const g = new THREE.BufferGeometry(), q = new Float32Array(p); for (let i = 1; i < q.length; i += 3) q[i] += dy;
    g.setAttribute('position', new THREE.BufferAttribute(q, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nm, 3));
    return g;
  }
}
// moves an outline outwards by d (dir -1 nose, +1 tail) and back in by d2 → pairs of points for a blade
function offset(line, d) {
  return line.map((p, i) => {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)]; let nx = b[1] - a[1], nz = -(b[0] - a[0]); const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
    if (nx * p[0] + nz * (p[1] - line.mid) < 0) { nx = -nx; nz = -nz; }
    return [p[0] + nx * d, p[1] + nz * d];
  });
}
// evens out a row of numbers; up: never below the old ones, so the car does not poke through
const even = (a, n, up) => { let q = a; for (let k = 0; k < n; k++) q = q.map((v, i) => ((q[i - 1] ?? v) + v * 2 + (q[i + 1] ?? v)) / 4); return up ? q.map((v, i) => Math.max(v, a[i])) : q; };
const smooth = (line) => { const mid = line.mid; for (let r = 0; r < 2; r++) line = line.map((p, i) => (i && i < line.length - 1 ? [(line[i - 1][0] + p[0] * 2 + line[i + 1][0]) / 4, (line[i - 1][1] + p[1] * 2 + line[i + 1][1]) / 4] : p)); line.mid = mid; return line; };
function around(s, dir, y, reach) { // outline of the bumper without the parts beside the wheel
  const wheel = dir < 0 ? s.zf - s.R - 0.09 : s.zr + s.R + 0.09, l = s.outline(dir, [y, y + 0.05, y + 0.1], 36).filter((p) => (dir < 0 ? p[1] < wheel + (reach || 0) : p[1] > wheel - (reach || 0)));
  l.mid = dir < 0 ? s.zf : s.zr; return smooth(l);
}
// blade or beam along an outline: prof = [[out, y], ...] around the section, ends = how much thinner it gets at the ends
function along(M, line, prof, ends) {
  const n = line.length - 1, off = prof.map((q) => q[0]), rows = line.map(() => []);
  prof.forEach(([d, y], k) => { offset(line, 1).forEach((q, i) => { const p = line[i], t = Math.abs(i / n * 2 - 1), f = d > 0 ? lerp(1, ends == null ? 1 : ends, clamp((t - 0.7) / 0.3, 0, 1)) : 1; rows[i][k] = [p[0] + (q[0] - p[0]) * off[k] * f, y, p[1] + (q[1] - p[1]) * off[k] * f]; }); });
  M.skin(rows, true, true);
}

// ---- the parts. C = painted, K = always black, L = lamps, M = always chrome ----
const BUILD = {
  e(s, v, C, K) { // rear spoiler
    if (v === 9) { // slats over the rear window
      const z0 = s.deck ? s.roofEnd - 0.06 : s.roofEnd, z1 = s.deck ? Math.min(s.glass.max.z, s.deckEnd) - 0.04 : s.glass.max.z + 0.03, n = 6, W = s.roofW * 0.74;
      const at = (u) => { const t = s.deck ? u : 0.14 + 0.86 * u, z = lerp(z0, z1, t); return s.deck ? [s.top(0, z), z] : [lerp(s.top(0, z0 - 0.02), Math.max(s.glass.min.y + 0.12, s.wy), t), Math.max(z, s.back(lerp(s.top(0, z0 - 0.02), Math.max(s.glass.min.y + 0.12, s.wy), t)))]; };
      const A = at(0), B = at(1), l = Math.hypot(B[0] - A[0], B[1] - A[1]), uy = (B[0] - A[0]) / l, uz = (B[1] - A[1]) / l, ny = uz, nz = -uy; // along the window, away from it
      for (let i = 0; i < n; i++) {
        const [y, z] = at((i + 0.15) / n), d = l / n * 0.72, w = W * lerp(1, 1.06, i / n), P = (a, h) => [y + uy * a + ny * h, z + uz * a + nz * h], S = [P(0, 0.03), P(d, 0.062), P(d, 0.05), P(0, 0.018)];
        C.skin([-w, w].map((x) => S.map(([yy, zz]) => [x, yy, zz])), true, true);
      }
      for (const x of [-W * 0.86, W * 0.86]) C.tube([0, 0.33, 0.66, 1].map((t) => { const [y, z] = at(t); return [x, y + ny * 0.018, z + nz * 0.018]; }), 0.012, 6);
      return;
    }
    if (v === 10) { // tail fins on the rear wings
      const c0 = C.p.length, rows = [], belt = s.glass.min.y + 0.05;
      let z0 = s.zr - s.R * 1.3, x0 = s.box.max.x * 0.7; while (x0 < s.box.max.x * 0.9 && Math.max(s.top(x0, z0), s.top(x0, s.zr), s.top(x0, s.zr + 0.25)) > belt) x0 += 0.02; // on the wing, beside the window
      const yr = s.top(x0, s.zr - 0.05), z9 = z0;
      z0 = s.zr; while (z0 > z9 && s.top(x0 - 0.05, z0 - 0.05) < yr + 0.1) z0 -= 0.02; // starts behind the side window
      let z1 = s.box.max.z - 0.05; while (z1 > s.zr + 0.15 && s.top(x0, z1) < yr - 0.07) z1 -= 0.02; // ends where the wing starts to fall away
      for (let i = 0; i <= 8; i++) { const t = i / 8, z = lerp(z0, z1, t), van = yr > belt, x = van ? Math.max(0.3, s.side(belt - 0.1, z - 0.03)) - 0.01 : x0, b = van ? belt - 0.1 : s.top(x, z - 0.03), yi = s.top(x - 0.05, z - 0.03) - 0.06, y = van ? b : Math.min(yr + 0.06, Math.max(b, yi, s.wy)), h = 0.012 + 0.15 * Math.pow(t, 1.4), w = lerp(0.012, 0.032, t); rows.push([[x - w, y - 0.05, z], [x - w * 0.4, y + h, z - 0.02 + 0.07 * t], [x + w * 0.4, y + h, z - 0.02 + 0.07 * t], [x + w, y - 0.05, z]]); }
      C.skin(rows, true, true); C.mirror(c0); return;
    }
    if (v === 5) {
      const W = s.roofW + 0.02, N = 14, rows = [], z0 = s.roofEnd;
      const X = Array.from({ length: N + 1 }, (_, i) => (i / N * 2 - 1) * W), zs = even(X.map((x) => s.lipZ(x, z0, 0.1) ?? z0 - 0.1), 6), ys = even(X.map((x, i) => s.top(x, zs[i] - 0.03)), 3, 1);
      for (let i = 0; i <= N; i++) { const t = i / N * 2 - 1, x = t * W, z = zs[i], y = ys[i], e = 1 - Math.pow(Math.abs(t), 8) * 0.5; rows.push([[x, y + 0.004, z - 0.14], [x, y + 0.03, z - 0.02], [x, y + 0.012, z + 0.17 * e], [x, y - 0.012, z + 0.17 * e], [x, y - 0.05, z - 0.01], [x, y - 0.03, z - 0.14]]); }
      C.skin(rows, true, true); return;
    }
    const z0 = s.deckEnd, half = s.deck ? s.box.max.x * 0.8 : s.roofW, y0 = s.top(0, z0 - 0.03);
    if (v <= 2) {
      const drop = s.deck ? 0.12 : 0.05;
      const N = 18, rows = [], h = v === 1 ? 0.035 : 0.085, front = Math.min(v === 1 ? 0.12 : 0.24, s.deck ? Math.max(0.09, z0 - s.glass.max.z) : 9), back = v === 1 ? 0.02 : 0.055; let W = s.deck ? half : half * 0.88;
      while (W > 0.4 && z0 - (s.lipZ(W, z0, drop) ?? -9) > (s.deck ? 9 : 0.07)) W -= 0.02; // on a roof only the straight part of its edge
      const F = [1, 0.72, 0.45, 0.2], X = Array.from({ length: N + 1 }, (_, i) => (i / N * 2 - 1) * W), Z = even(X.map((x) => s.lipZ(x, z0, drop) ?? z0), 6), Y = [...F, 0].map((f) => even(X.map((x, i) => s.top(x, Z[i] - 0.02 - (front - 0.02) * f)), s.deck ? 2 : 5, 1));
      for (let i = 0; i <= N; i++) {
        const t = i / N * 2 - 1, x = t * W, z = Z[i], e = 1 - Math.pow(Math.abs(t), 6) * (s.deck ? 0.75 : 0.4), y = Y[4][i], row = [];
        F.forEach((f, k) => row.push([x, Y[k][i] + 0.003 + h * e * Math.pow(1 - f, 1.7), z - 0.02 - (front - 0.02) * f])); // lies on the lid, rises to the back
        row.push([x, y + h * e, z + back * e], [x, y + h * e - 0.018, z + back * e + 0.004], [x, y - 0.035, z + 0.004], [x, y - 0.04, z - front]);
        rows.push(row);
      }
      C.skin(rows, true, true); return;
    }
    if (v === 8) { // whale tail: a broad shelf that curls up at its edge
      const N = 14, W = half * 0.94, f = s.deck ? Math.min(0.34, Math.max(0.16, z0 - s.glass.max.z + 0.1)) : 0.16, rows = [];
      for (let i = 0; i <= N; i++) { const t = i / N * 2 - 1, x = t * W, e = 1 - Math.pow(Math.abs(t), 5) * 0.55, y = s.top(x * 0.96, z0 - f) + 0.004, yb = s.top(0, z0 - 0.03) + 0.02, b = z0 + 0.15 * e; rows.push([[x, y, z0 - f], [x, lerp(y, yb + 0.07, 0.75), z0 - 0.02], [x, yb + 0.085, b - 0.05], [x, yb + 0.14 * e, b], [x, yb + 0.13 * e, b + 0.012], [x, yb + 0.055, b - 0.03], [x, yb - 0.06, z0 - 0.02], [x, y - 0.04, z0 - f]]); }
      C.skin(rows, true, true); return;
    }
    // wing: section of an aeroplane wing upside down, two feet, end plates on the tall one
    const tall = v !== 3, neck = v === 7, W = s.deck ? s.box.max.x * (tall ? 0.93 : 0.82) : s.roofW + (tall ? 0.08 : 0.02), H = s.deck ? (tall ? 0.3 : 0.13) : tall ? 0.2 : 0.1, c = tall ? 0.27 : 0.24, zc = z0 - c * 0.35 + (tall ? 0.04 : 0), y = y0 + H;
    const sec = [[-0.5, 0.004], [-0.36, 0.022], [0, 0.03], [0.5, 0.052], [0.5, 0.04], [0, 0.004], [-0.36, -0.012]], rows = [];
    for (let i = 0; i <= 10; i++) { const x = lerp(-W, W, i / 10), dip = tall ? 0 : -0.025 * Math.pow(Math.abs(i / 5 - 1), 3); rows.push(sec.map(([a, b]) => [x, y + b + dip, zc + a * c])); }
    C.skin(rows, true, true);
    if (v === 6) C.skin(rows.map((q) => q.map(([x, yy, z]) => [x, yy - 0.12, z + 0.05])), true, true); // second blade below
    for (const o of [-1, 1]) {
      const x = o * W * (tall ? 0.55 : 0.68), za = zc - 0.05, base = s.top(x, clamp(za, -9, z0)) - 0.03, zb = za - (tall ? 0.03 : 0.01), P = (yy, zz, w) => [[x - 0.009, yy, zz - w], [x + 0.009, yy, zz - w], [x + 0.009, yy, zz + w], [x - 0.009, yy, zz + w]];
      if (neck) K.skin([P(base, zb - 0.12, 0.07), P(lerp(base, y, 0.55), za - 0.17, 0.045), P(y + 0.075, za - 0.12, 0.035), P(y + 0.085, za - 0.03, 0.03), P(y + 0.03, za + 0.03, 0.03)], true, true); // over the front edge, holds the wing from above
      else K.skin([P(base, zb, tall ? 0.075 : 0.065), P(lerp(base, y, 0.6), lerp(zb, za, 0.6), 0.045), P(y + 0.012, za + 0.02, 0.05)], true, true);
      if (tall) C.skin([[-0.56, v === 6 ? -0.17 : -0.05], [v === 6 ? 0.8 : 0.56, v === 6 ? -0.19 : -0.075], [0.6, 0.085], [-0.44, 0.05]].map(([a, b]) => [[o * W, y + b, zc + a * c], [o * (W + 0.012), y + b, zc + a * c]]).reduce((r, q) => { r[0].push(q[0]); r[1].push(q[1]); return r; }, [[], []]), true, true);
    }
  },
  b(s, v, C, K, L, M) { // front bumper
    const y = s.chin, l = around(s, -1, y + 0.04);
    if (v === 5) { const h = Math.max(y + 0.1, s.wy - 0.1), c = around(s, -1, h); along(M, c, [[-0.03, h], [0.05, h], [0.08, h + 0.03], [0.085, h + 0.075], [0.055, h + 0.115], [-0.03, h + 0.12]], 0.5); for (const f of [-0.42, 0.42]) { const x = s.box.max.x * f, z = Math.min(...c.map((p) => p[1])); M.skin([-0.03, 0.03].map((e) => [[x + e, h - 0.02, z + 0.02], [x + e, h - 0.02, z - 0.1], [x + e, h + 0.16, z - 0.1], [x + e, h + 0.17, z - 0.02]]), true, true); } return; }
    if (v === 6) { // four round lamps on a bar
      const zn = Math.min(...l.map((p) => p[1])), yb = Math.min(s.wy + 0.2, s.top(0, zn + 0.12) - 0.02), zz = zn - 0.055, W = s.box.max.x * 0.62;
      K.tube([[-W, yb - 0.09, zz + 0.06], [-W * 0.92, yb - 0.09, zz], [W * 0.92, yb - 0.09, zz], [W, yb - 0.09, zz + 0.06]], 0.016, 6);
      for (const f of [-0.78, -0.27, 0.27, 0.78]) { const x = W * f, ring = (R, z) => Array.from({ length: 14 }, (_, i) => { const a = i / 14 * Math.PI * 2; return [x + Math.cos(a) * R, yb + Math.sin(a) * R, z]; }); K.skin([ring(0.045, zz + 0.06), ring(0.082, zz + 0.02), ring(0.086, zz - 0.03)], true, true); L.skin([ring(0.072, zz - 0.028), ring(0.068, zz - 0.04)], true, true); K.tube([[x, yb - 0.09, zz], [x, yb - 0.06, zz + 0.01]], 0.014, 5); }
      along(C, l, [[-0.09, y + 0.03], [0.012, y + 0.05], [0.05, y + 0.008], [0.05, y - 0.012], [-0.09, y - 0.012]], 0.5); return;
    }
    if (v === 4) { // two small wings on each corner
      const o1 = offset(l, 1), n = l.length - 1;
      for (const [dy, w] of [[0.13, 1], [0.24, 0.8]]) for (const r of [1, -1]) { const rows = []; for (let k = 0; k <= 5; k++) { const i = Math.round(n * (r > 0 ? 0.03 + 0.035 * k : 0.97 - 0.035 * k)), p = l[i], q = o1[i], t = 1 - k / 5, d = 0.075 * w * Math.sin(Math.PI * (0.25 + 0.75 * t) * 0.9) + 0.01, yy = y + dy + 0.05 * t; rows.push([[p[0] - (q[0] - p[0]) * 0.05, yy - 0.004, p[1] - (q[1] - p[1]) * 0.05], [p[0] + (q[0] - p[0]) * d, yy - 0.004, p[1] + (q[1] - p[1]) * d], [p[0] + (q[0] - p[0]) * d, yy + 0.004, p[1] + (q[1] - p[1]) * d], [p[0] - (q[0] - p[0]) * 0.05, yy + 0.006, p[1] - (q[1] - p[1]) * 0.05]]); } C.skin(rows, true, true); }
      v = 1;
    }
    if (v === 1) along(C, l, [[-0.09, y + 0.03], [0.012, y + 0.05], [0.05, y + 0.008], [0.05, y - 0.012], [-0.09, y - 0.012]], 0.5);
    else if (v === 2) {
      along(C, l, [[-0.14, y + 0.014], [0.078, y + 0.008], [0.084, y - 0.004], [0.078, y - 0.018], [-0.14, y - 0.018]], 0.45);
      const o1 = offset(l, 1), n = l.length - 1; // upright blades at the corners and two thin stays
      for (const [f, h, d] of [[0.16, 0.12, 0.06], [0.84, 0.12, 0.06]]) { const i = Math.round(n * f), p = l[i], q = o1[i], a = [p[0], p[1]], b = [p[0] + (q[0] - p[0]) * d, p[1] + (q[1] - p[1]) * d], w = 0.006; C.skin([[[a[0] - w, y, a[1] + 0.05], [b[0] - w, y, b[1]], [b[0] - w, y + 0.03, b[1]], [a[0] - w, y + h, a[1] + 0.05]], [[a[0] + w, y, a[1] + 0.05], [b[0] + w, y, b[1]], [b[0] + w, y + 0.03, b[1]], [a[0] + w, y + h, a[1] + 0.05]]], true, true); }
      for (const f of [0.38, 0.62]) { const i = Math.round(n * f), p = l[i], q = o1[i]; K.tube([[p[0] + (q[0] - p[0]) * 0.065, y, p[1] + (q[1] - p[1]) * 0.065], [p[0], y + 0.15, p[1] + 0.005]], 0.006, 5); }
    } else {
      const h = 0.2, y1 = y + 0.05, X = s.box.max.x;
      along(C, l, [[-0.05, y1], [0.05, y1], [0.085, y1 + 0.035], [0.085, y1 + h - 0.03], [0.055, y1 + h], [-0.05, y1 + h]], 0.35);
      const zn = Math.min(...l.map((p) => p[1])), W = X * 0.42; // plate underneath, then the bar
      K.skin([[-W, W].map((x) => [x, y1 + 0.07, zn - 0.09]), [-W * 0.92, W * 0.92].map((x) => [x, y - 0.03, zn + 0.06]), [-W * 0.9, W * 0.9].map((x) => [x, y - 0.05, zn + 0.35])], false);
      const yt = Math.min(y1 + h + 0.32, s.top(0, zn + 0.35) + 0.02), zz = zn - 0.1, B = X * 0.44, path = [[-B, y1 + h * 0.4, zz + 0.03], [-B, lerp(y1 + h, yt, 0.55), zz], [-B * 0.93, yt - 0.05, zz + 0.015], [-B * 0.8, yt, zz + 0.02]];
      K.tube(path.concat(path.slice().reverse().map((p) => [-p[0], p[1], p[2]])), 0.026);
      K.tube([[-B, lerp(y1 + h, yt, 0.42), zz], [B, lerp(y1 + h, yt, 0.42), zz]], 0.02);
      for (const x of [-B * 0.42, B * 0.42]) K.tube([[x, y1 + h * 0.4, zz + 0.03], [x, yt, zz + 0.02]], 0.02);
    }
  },
  d(s, v, C, K, L, M) { // rear bumper
    const y = s.heel, l = around(s, 1, y + 0.05), ze = Math.max(...l.map((p) => p[1]));
    if (v === 4) { const h = Math.max(y + 0.06, s.wy - 0.08), c = around(s, 1, h); along(M, c, [[-0.03, h], [0.05, h], [0.08, h + 0.03], [0.085, h + 0.075], [0.055, h + 0.115], [-0.03, h + 0.12]], 0.5); return; }
    if (v === 5) { // square receiver, ball, two eyes for the chains
      const yy = y - 0.01; K.box(-0.36, yy, ze - 0.2, 0.36, yy + 0.05, ze - 0.14); K.box(-0.038, yy - 0.005, ze - 0.2, 0.038, yy + 0.07, ze + 0.02); M.box(-0.026, yy + 0.01, ze, 0.026, yy + 0.05, ze + 0.14); M.box(-0.045, yy + 0.05, ze + 0.06, 0.045, yy + 0.06, ze + 0.17);
      const ring = (r, h) => Array.from({ length: 10 }, (_, i) => [Math.cos(i / 5 * Math.PI) * r, yy + h, ze + 0.12 + Math.sin(i / 5 * Math.PI) * r]); M.skin([ring(0.012, 0.06), ring(0.012, 0.085), ring(0.026, 0.1), ring(0.026, 0.12), ring(0.012, 0.134)], true, true);
      for (const x of [-0.1, 0.1]) K.tube([0, 1, 2, 3, 4].map((i) => [x + Math.cos(i / 4 * Math.PI) * 0.024, yy + 0.03, ze + Math.sin(i / 4 * Math.PI) * 0.04 - 0.01]), 0.007, 5);
      return;
    }
    if (v === 3) { // long channels under the tail and a rain light
      const W = s.box.max.x * 0.72, z0 = Math.max(ze - 0.5, s.zr + s.R * 0.3), y0 = y - 0.03, z1 = ze + 0.13, y1 = y + 0.13;
      K.skin([[[-W, y0, z0], [W, y0, z0], [W, y0 + 0.015, z0], [-W, y0 + 0.015, z0]], [[-W, lerp(y0, y1, 0.3), lerp(z0, z1, 0.6)], [W, lerp(y0, y1, 0.3), lerp(z0, z1, 0.6)], [W, lerp(y0, y1, 0.45), lerp(z0, z1, 0.6)], [-W, lerp(y0, y1, 0.45), lerp(z0, z1, 0.6)]], [[-W, y1, z1], [W, y1, z1], [W, y1 + 0.012, z1], [-W, y1 + 0.012, z1]]], true, true);
      for (const f of [-1, -0.62, -0.24, 0.24, 0.62, 1]) { const x = f * (W - 0.01), e = Math.abs(f) === 1 ? 0.05 : 0; C.skin([-0.007, 0.007].map((q) => [[x + q, y0 + 0.012, z0 + 0.04], [x + q, y0 - 0.02, z0 + 0.16], [x + q, y0 - 0.015 + e, z1 + 0.01], [x + q, y1 + 0.02 + e, z1 + 0.012], [x + q, lerp(y0, y1, 0.5), lerp(z0, z1, 0.6)]]), true, true); }
      K.box(-0.05, y1 - 0.075, z1 - 0.04, 0.05, y1 + 0.005, z1 + 0.012); return;
    }
    if (v === 1) {
      const W = s.box.max.x * 0.56, z0 = Math.max(ze - 0.42, s.zr + s.R * 0.4), y0 = y - 0.005, y1 = y + 0.12, z1 = ze + 0.035;
      K.skin([[[-W, y0, z0], [W, y0, z0], [W, y0 + 0.02, z0], [-W, y0 + 0.02, z0]], [[-W, lerp(y0, y1, 0.25), lerp(z0, z1, 0.55)], [W, lerp(y0, y1, 0.25), lerp(z0, z1, 0.55)], [W, y1, lerp(z0, z1, 0.55)], [-W, y1, lerp(z0, z1, 0.55)]], [[-W, y1 - 0.012, z1], [W, y1 - 0.012, z1], [W, y1 + 0.03, z1 - 0.01], [-W, y1 + 0.03, z1 - 0.01]]], true, true);
      for (const f of [-1, -0.6, -0.2, 0.2, 0.6, 1]) { const x = f * (W - 0.012), w = 0.007; K.skin([-w, w].map((e) => [[x + e, y0 + 0.01, z0 + 0.05], [x + e, y0 - 0.012, z0 + 0.12], [x + e, y0 + 0.004, z1 + 0.005], [x + e, y1, z1 + 0.012]]), true, true); }
    } else {
      const y1 = y + 0.04, h = 0.17, X = s.box.max.x;
      along(C, l, [[-0.05, y1], [0.06, y1], [0.095, y1 + 0.03], [0.095, y1 + h - 0.02], [0.07, y1 + h], [-0.05, y1 + h]], 0.35);
      K.skin([[-X * 0.45, X * 0.45].map((x) => [x, y1 + h + 0.002, ze + 0.005]), [-X * 0.45, X * 0.45].map((x) => [x, y1 + h + 0.004, ze + 0.085])], false); // tread
      for (const x of [-X * 0.5, X * 0.5]) { K.box(x - 0.035, y1 + 0.03, ze + 0.08, x + 0.035, y1 + 0.12, ze + 0.112); K.tube([0, 1, 2, 3, 4, 5, 6].map((i) => { const a = i / 6 * Math.PI; return [x + Math.cos(a) * 0.036, y1 + 0.075, ze + 0.11 + Math.sin(a) * 0.055]; }), 0.011, 6); }
    }
  },
  k(s, v, C, K, L, M) { // side skirts
    const z0 = s.zf + s.R + 0.09, z1 = s.zr - s.R - 0.09, N = 12, c0 = C.p.length, k0 = K.p.length, m0 = M.p.length, low = s.sill, line = [];
    for (let i = 0; i <= N; i++) { const z = lerp(z0, z1, i / N); line.push([Math.max(s.side(low + 0.05, z), s.side(low + 0.09, z)), z]); }
    if (v === 5) { // two exhaust pipes along the sill, two brackets hold them
      const X = Math.max(...line.map((p) => p[0])), y = low + 0.02;
      for (const [d, h] of [[0.035, 0], [0.04, 0.075]]) M.tube([[X - 0.12, y + h + 0.05, z0 + 0.03], [X + d, y + h, z0 + 0.14], [X + d, y + h, z1 - 0.12], [X + d + 0.05, y + h - 0.01, z1 - 0.01]], 0.034, 10);
      for (const t of [0.2, 0.8]) { const z = lerp(z0, z1, t); K.box(X - 0.02, y - 0.036, z - 0.02, X + 0.076, y + 0.112, z + 0.02); }
    } else if (v === 3) {
      const X = Math.max(...line.map((p) => p[0])), y = low - 0.015, r = (z, w) => [[X - 0.04, y, z], [X + w, y, z], [X + w, y + 0.03, z], [X - 0.04, y + 0.03, z]];
      C.skin([r(z0 + 0.04, 0.03), r(z0 + 0.13, 0.14), r(z1 - 0.13, 0.14), r(z1 - 0.04, 0.03)], true, true);
      for (const f of [0.12, 0.5, 0.88]) { const z = lerp(z0, z1, f); K.tube([[X - 0.1, y + 0.07, z], [X + 0.02, y - 0.005, z], [X + 0.12, y - 0.005, z]], 0.014, 6); }
      K.skin([[[X + 0.02, y + 0.032, z0 + 0.16], [X + 0.125, y + 0.032, z0 + 0.16]], [[X + 0.02, y + 0.032, z1 - 0.16], [X + 0.125, y + 0.032, z1 - 0.16]]], false);
    } else {
      const race = v === 4, out = v === 1 ? 0.045 : race ? 0.11 : 0.06, high = v === 1 ? 0.018 : 0.13, rows = line.map(([x, z], i) => {
        const t = i / N, e = lerp(0.35, 1, clamp(Math.min(t, 1 - t) / 0.12, 0, 1)) * (v === 2 ? lerp(0.75, 1.15, t) : 1), o = x + out * e;
        return v !== 2 ? [[x - 0.05, low - 0.02, z], [o, low - 0.02, z], [o + 0.004, low - 0.006, z], [x - 0.05, low + high, z]]
          : [[x - 0.05, low - 0.03, z], [o, low - 0.03, z], [o + 0.006, low + 0.0, z], [o - 0.012, low + high * 0.62, z], [x - 0.004, low + high * (0.85 + 0.3 * t), z]];
      });
      C.skin(rows, true, true);
      if (v === 1) for (const f of [0.02, 0.98]) { const z = lerp(z0, z1, f), x = line[Math.round(f * N)][0]; C.box(x + 0.012, low - 0.018, z - 0.045, x + 0.024, low + 0.055, z + 0.045); }
      if (race) for (const f of [0.8, 0.9, 1]) { const i = Math.round(f * N), z = lerp(z0, z1, f), x = line[i][0], w = x + out * (f === 1 ? 0.45 : 0.9), h = 0.07 + 0.07 * f; C.skin([-0.006, 0.006].map((e) => [[w + e - 0.02, low - 0.012, z - 0.13], [w + e - 0.02, low - 0.012, z], [w + e - 0.05, low + h, z - 0.01], [w + e - 0.05, low + h * 0.8, z - 0.05]]), true, true); }
    }
    C.mirror(c0); K.mirror(k0); M.mirror(m0);
  },
  h(s, v, C, K) { // bonnet
    const zg = s.glass.min.z, nose = s.box.min.z, len = zg - nose, y = (x, z) => s.top(x, z);
    if (v === 3) { // long soft hump along the middle
      const z1 = zg - len * 0.08, z0 = nose + len * 0.3, rows = [], N = 9, X = [-1, -0.82, -0.55, -0.2, 0, 0.2, 0.55, 0.82, 1];
      for (let i = 0; i <= N; i++) { const t = i / N, z = lerp(z0, z1, t), w = lerp(0.24, 0.36, t), h = 0.045 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.8)), 0.6); rows.push(X.map((q) => [q * w, y(q * w, z) + (Math.abs(q) === 1 ? -0.004 : 0.004 + h * Math.pow(1 - q * q, 0.45)), z])); }
      C.skin(rows, false); K.skin([-0.13, 0.13].map((x) => { const z = lerp(z0, z1, 0.86); return [[x, y(0, z) + 0.05, z - 0.03], [x, y(0, z) + 0.056, z + 0.03]]; }), false); return;
    }
    if (v === 1 || v === 4) {
      const big = v === 4, L = big ? clamp(len * 0.55, 0.4, 0.75) : clamp(len * 0.42, 0.3, 0.55), z1 = zg - len * (big ? 0.06 : 0.13), z0 = z1 - L, W = big ? 0.26 : 0.21, H = big ? 0.15 : 0.07, rows = [], N = 6;
      for (let i = 0; i <= N; i++) { // open at the front, runs out into the bonnet at the back
        const t = i / N, z = lerp(z0, z1, t), h = H * Math.pow(1 - t, 0.8) + 0.002, w = W * lerp(1, 0.82, t);
        rows.push([[-w - 0.03, y(-w - 0.03, z) - 0.006, z], [-w, y(-w, z) + h * 0.7, z], [-w * 0.8, y(-w * 0.8, z) + h, z], [0, y(0, z) + h * 1.04, z], [w * 0.8, y(w * 0.8, z) + h, z], [w, y(w, z) + h * 0.7, z], [w + 0.03, y(w + 0.03, z) - 0.006, z]]);
      }
      C.skin(rows, false);
      const lip = rows[0].map((p) => [p[0], p[1], p[2]]), inn = rows[0].map((p) => [p[0] * 0.93, Math.max(p[1] - 0.012, y(0, z0) - 0.01), p[2] + 0.004]);
      C.skin([lip, inn], false); // rim around the mouth
      const back = inn.map((p) => [p[0], p[1], z0 + 0.012]), floor = inn.map((p) => [p[0], y(p[0], z0) - 0.006, z0 + 0.012]); K.skin([back, floor], false);
    } else {
      const c0 = C.p.length, k0 = K.p.length;
      // a smooth place on the bonnet, beside the scoop or the louvres some cars already have
      const L = clamp(len * 0.26, 0.2, 0.32); let xa = 0.2, z1 = zg - len * 0.3, best = 9;
      for (const f of [0.3, 0.42, 0.18]) for (let q = 0.18; q < 0.44; q += 0.04) {
        const e = zg - len * f; let bad = (q - 0.2) * 0.02 + Math.abs(f - 0.3) * 0.02;
        for (const t of [-0.1, 0.2, 0.5, 0.8, 1.1]) { const z = e - L + L * t, a = y(q - 0.05, z), c = y(q + 0.23, z); for (const u of [0.25, 0.5, 0.75]) bad += Math.max(0, Math.abs(y(q - 0.05 + 0.28 * u, z) - lerp(a, c, u)) - 0.008); }
        if (bad < best) { best = bad; xa = q; z1 = e; }
      }
      const z0 = z1 - L, xb = xa + 0.19;
      K.skin([0, 0.5, 1].map((t) => [xa, (xa + xb) / 2, xb].map((x) => [x - (1 - t) * 0.03, y(x, lerp(z0, z1, t)) + 0.01, lerp(z0, z1, t)])), false);
      for (let i = 0; i < 4; i++) { const z = lerp(z0, z1, (i + 0.35) / 4), d = L / 4 * 0.75, xs = [xa, (xa + xb) / 2, xb].map((x) => x - (1 - (i + 0.5) / 4) * 0.03); C.skin([xs.map((x) => [x, y(x, z) + 0.032, z]), xs.map((x) => [x, y(x, z + d) + 0.014, z + d])], false); C.skin([xs.map((x) => [x, y(x, z) + 0.032, z]), xs.map((x) => [x, y(x, z) + 0.018, z + 0.004])], false); }
      const F = [[xa - 0.045, z0 - 0.015], [xb - 0.015, z0 - 0.015], [xb + 0.015, z1 + 0.015], [xa - 0.015, z1 + 0.015]], I = [[xa - 0.03, z0], [xb - 0.03, z0], [xb, z1], [xa, z1]], up = (q, h) => q.map(([x, z]) => [x, y(x, z) + h, z]);
      C.skin([up(F, -0.004), up(F.map((f, i) => [lerp(f[0], I[i][0], 0.35), lerp(f[1], I[i][1], 0.35)]), 0.016), up(I, 0.018), up(I, 0)], true);
      C.mirror(c0); K.mirror(k0);
    }
  },
  o(s, v, C, K) { // wide arches
    const c0 = C.p.length, N = 22;
    for (const zw of [s.zf, s.zr]) {
      const bolt = v === 2, r0 = s.R + 0.045, r1 = r0 + (bolt ? 0.13 : 0.1), rows = [];
      for (let i = 0; i <= N; i++) {
        const a = lerp(-0.18, Math.PI + 0.18, i / N), c = Math.cos(a), n = Math.sin(a), P = (r) => [Math.max(s.wy + n * r, s.sill - 0.005), zw + c * r];
        const [ya, za] = P(r0), [yb, zb] = P(r1); let xb = s.side(yb, zb); for (const q of [0.03, 0.06]) { const [yc, zc] = P(r1 + q); xb = Math.max(xb, s.side(yc, zc)); }
        rows.push({ ya, za, yb, zb, xb });
      }
      // a low wing (sports car) ends just above the wheel: the arch follows its top edge instead of closing over the bonnet
      const xm = Math.max(...rows.map((q) => q.xb));
      for (const q of rows) if (q.xb < xm - 0.09) { q.yb = clamp(s.top(xm - 0.07, q.zb) - 0.004, q.ya + 0.03, q.yb); q.xb = xm - 0.07; }
      for (let r = 0; r < 2; r++) { const x = rows.map((q) => q.xb); rows.forEach((q, i) => { q.xb = Math.max(x[i], ((x[i - 1] ?? x[i]) + x[i] + (x[i + 1] ?? x[i])) / 3); }); }
      const wide = Math.max(...rows.map((q) => q.xb)) + (bolt ? 0.085 : 0.05);
      C.skin(rows.map((q) => { const x = Math.max(lerp(q.xb, wide, 0.75), q.xb + 0.035), m = 0.45; return [[q.xb - 0.03, q.yb, q.zb], [q.xb + 0.004, q.yb, q.zb], [x - 0.008, lerp(q.ya, q.yb, m), lerp(q.za, q.zb, m)], [x, q.ya, q.za], [x - 0.02, q.ya, q.za], [q.xb - 0.05, q.ya, q.za]]; }), true, true);
      if (bolt) for (const i of [3, 7, 11, 15, 19]) { const q = rows[i], yy = lerp(q.ya, q.yb, 0.82), zz = lerp(q.za, q.zb, 0.82), x = lerp(q.xb, wide, 0.3); for (const e of [1, -1]) K.box(Math.min(e * x, e * (x + 0.022)), yy - 0.011, zz - 0.011, Math.max(e * x, e * (x + 0.022)), yy + 0.011, zz + 0.011); }
    }
    C.mirror(c0);
  },
  q(s, v, C, K, L, M) { // roof
    const a = s.roofStart + 0.12, b = s.roofEnd - 0.12, W = Math.max(0.3, s.roofW - 0.05), N = 6;
    if (v === 7) { // air scoop at the front of the roof
      const z0 = s.roofStart + 0.12, L1 = Math.min(0.5, (b - a) * 0.7), rows = []; for (let i = 0; i <= 6; i++) { const t = i / 6, z = z0 + L1 * t, h = 0.1 * Math.pow(1 - t, 0.7) + 0.003, w = 0.2 * lerp(1, 0.7, t); rows.push([[-w - 0.03, -0.006], [-w, h * 0.75], [-w * 0.75, h], [w * 0.75, h], [w, h * 0.75], [w + 0.03, -0.006]].map(([x, d]) => [x, s.top(x, z) + d, z])); }
      C.skin(rows, false); K.skin([[-0.18, 0.18].map((x) => [x, s.top(x, z0) - 0.004, z0 + 0.012]), [-0.17, 0.17].map((x) => [x, s.top(x, z0) + 0.088, z0 + 0.012])], false); return;
    }
    if (v >= 4 && v <= 6) { // two bars across and something on them
      const zs = [lerp(a, b, 0.18), lerp(a, b, 0.82)], y = Math.max(s.top(0, zs[0]), s.top(0, zs[1]), s.top(0, (a + b) / 2)) + 0.055, cz = (a + b) / 2;
      for (const z of zs) { K.box(-W - 0.02, y - 0.012, z - 0.022, W + 0.02, y + 0.008, z + 0.022); for (const x of [-W, W]) K.box(x - 0.02, s.top(x, z) - 0.01, z - 0.025, x + 0.02, y, z + 0.025); }
      if (v === 4) { // long box, pointed at the front
        const l0 = clamp((b - a) * 0.62, 0.55, 1.05), w = Math.min(0.4, W * 0.72), x0 = W - w - 0.02, S = [[0, 0.02, 0.25, 0.12], [0.08, 0, 0.62, 0.2], [0.3, 0, 0.95, 0.3], [0.65, 0, 1, 0.33], [0.94, 0, 0.92, 0.3], [1, 0.03, 0.78, 0.22]];
        C.skin(S.map(([t, d, k, h]) => { const z = cz - l0 + 2 * l0 * t, q = w * k; return [[-q, d], [q, d], [q, h * 0.62], [q * 0.82, h], [-q * 0.82, h], [-q, h * 0.62]].map(([x, e]) => [x0 + x - (W - w) * 0.35, y + 0.008 + e, z]); }), true, true);
      } else if (v === 5) { // two boards, fin up
        const l0 = clamp((b - a) * 0.75, 0.75, 1.2);
        [[-0.29, 0, C], [0.27, 0.12, M]].forEach(([x0, dz, Q], j) => { const rows = []; for (let i = 0; i <= 12; i++) { const t = i / 12, z = cz + dz - l0 + 2 * l0 * t, q = Math.max(0.015, 0.24 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.8)), 0.6)), r = 0.05 * Math.pow(Math.abs(t - 0.5) * 2, 3); rows.push([[-q, 0.03], [-q * 0.7, 0.008], [q * 0.7, 0.008], [q, 0.03], [q * 0.7, 0.055], [-q * 0.7, 0.055]].map(([x, e]) => [Math.max(-W, Math.min(W, x0)) * Math.min(1, W / 0.5) + x * Math.min(1, W / 0.5), y + e + r + j * 0.004, z])); } Q.skin(rows, true, true); const xf = x0 * Math.min(1, W / 0.5), zf = cz + dz + l0 * 0.72; K.skin([-0.005, 0.005].map((e) => [[xf + e, y + 0.05, zf - 0.09], [xf + e, y + 0.19, zf + 0.04], [xf + e, y + 0.17, zf + 0.06], [xf + e, y + 0.05, zf + 0.05]]), true, true); });
        for (const z of zs) K.tube([[-W * 0.95, y, z], [-W * 0.8, y + 0.075, z], [W * 0.8, y + 0.085, z], [W * 0.95, y, z]], 0.01, 5);
      } else { // suitcases with straps
        for (const [x, z, w, h, d, Q] of [[-0.2, -0.24, 0.34, 0.2, 0.22, C], [0.26, -0.2, 0.2, 0.26, 0.17, K], [0.08, 0.24, 0.42, 0.16, 0.2, C]]) { const k = Math.min(1, W / 0.6), X = x * k, D = Math.min(d, (b - a) * 0.22), Z = cz + z * Math.min(1, (b - a) / 0.95), q = w * k; const r = 0.03, ring = (e, i) => [[-q + i, -D + i], [q - i, -D + i], [q - i, D - i], [-q + i, D - i]].map(([u, o]) => [X + u, y + 0.008 + e, Z + o]); Q.skin([ring(0, r), ring(r, 0), ring(h - r, 0), ring(h, r)], true, true); for (const u of [-0.5, 0.5]) M.box(X + u * q - 0.015, y + 0.004, Z - D - 0.006, X + u * q + 0.015, y + h + 0.014, Z + D + 0.006); }
      }
      return;
    }
    if (v === 3) {
      const z = s.roofStart + 0.1, w = Math.min(W * 0.86, 0.56), y = s.top(0, z) + 0.05, rows = [-1, -0.93, 0.93, 1].map((t, i) => { const h = i % 3 ? 0.036 : 0.026; return [[t * w, y - h, z - 0.03], [t * w, y - h, z + 0.03], [t * w, y + h, z + 0.03], [t * w, y + h, z - 0.03]]; });
      C.skin(rows, true, true);
      for (let i = 0; i < 6; i++) { const x = lerp(-w * 0.8, w * 0.8, i / 5), e = w * 0.13; L.box(x - e, y - 0.024, z - 0.038, x + e, y + 0.024, z - 0.028); }
      for (const x of [-w * 0.8, w * 0.8]) K.box(x - 0.02, s.top(x, z) - 0.01, z - 0.02, x + 0.02, y - 0.02, z + 0.02);
      return;
    }
    const c0 = C.p.length, k0 = K.p.length, h = 0.055, path = [];
    for (let i = 0; i <= N; i++) { const z = lerp(a, b, i / N); path.push([W, s.top(W, z) + (i && i < N ? h : 0.012), i === 0 ? z : i === N ? z : z]); }
    path.splice(1, 0, [W, s.top(W, a + 0.09) + h, a + 0.09]); path.splice(path.length - 1, 0, [W, s.top(W, b - 0.09) + h, b - 0.09]);
    C.tube(path, 0.015, 6); { const z = (a + b) / 2; K.box(W - 0.012, s.top(W, z) - 0.005, z - 0.04, W + 0.012, s.top(W, z) + h, z + 0.04); }
    C.mirror(c0); K.mirror(k0);
    if (v === 2) {
      const y = Math.max(s.top(0, (a + b) / 2) + 0.045, s.top(W, (a + b) / 2) + h + 0.02), X = W + 0.03, za = a + 0.12, zb = b - 0.1;
      for (let i = 0; i < 6; i++) { const z = lerp(za, zb, i / 5); K.box(-X, y - 0.008, z - 0.022, X, y + 0.008, z + 0.022); }
      for (const yy of [y, y + 0.09]) C.tube([[-X, yy, za], [-X, yy, zb], [X, yy, zb], [X, yy, za], [-X, yy, za]].flatMap((p, i, A) => (i + 1 < A.length ? [p, [lerp(p[0], A[i + 1][0], 0.02), yy, lerp(p[2], A[i + 1][2], 0.02)], [lerp(p[0], A[i + 1][0], 0.98), yy, lerp(p[2], A[i + 1][2], 0.98)]] : [p])), 0.012, 6);
      for (const x of [-X, 0, X]) for (const z of x ? [za, (za + zb) / 2, zb] : [za, zb]) C.tube([[x, y, z], [x, y + 0.09, z]], 0.01, 5);
      for (const x of [-X + 0.04, X - 0.04]) for (const z of [za + 0.08, zb - 0.08]) K.box(x - 0.015, s.top(Math.min(Math.abs(x), W) * Math.sign(x), z) - 0.01, z - 0.02, x + 0.015, y, z + 0.02);
    }
  }
};

const shapes = new Map(), built = new Map(); // per car model; per car model and set of parts
function shapeOf(group, kind) {
  let s = shapes.get(kind); if (s) return s;
  s = new Shape(group, OWN_WING[kind]);
  let R = 0; group.traverse((o) => { if (o.isMesh && o.material.name === 'tyre' && /^wheel_/.test(o.parent.name + ' ' + o.name)) { // not the spare one
      o.geometry.computeBoundingBox(); R = Math.max(R, o.geometry.boundingBox.max.y); } });
  s.R = R || s.wy;
  let y = 9; for (const t of s.T) for (let k = 0; k < 9; k += 3) if (t[k + 2] > s.zf + s.R + 0.15 && t[k + 2] < s.zr - s.R - 0.15 && t[k] > s.box.max.x * 0.72) y = Math.min(y, t[k + 1]);
  s.sill = y < 9 ? y : s.wy - 0.08;
  s.cache.clear();
  shapes.set(kind, s); return s;
}
const KEYS = Object.keys(BUILD);
// → { C, K, L, M: geometry or null, plateF, plateR: how far a number plate has to move out for the bumper }
export function partGeometry(group, kind, look) {
  const key = kind + ':' + KEYS.map((k) => look[k] | 0).join(''); let g = built.get(key); if (g) return g;
  const s = shapeOf(group, kind), M = [new Mesh3(), new Mesh3(), new Mesh3(), new Mesh3()], dy = group.userData.sprung ? -0.45 : 0;
  for (const k of KEYS) if (look[k] && look[k] !== NONE[k] && partFits(kind, k, look[k])) BUILD[k](s, look[k], ...M);
  g = { plate: {} }; ['C', 'K', 'L', 'M'].forEach((n, i) => { g[n] = M[i].p.length ? M[i].geometry(dy) : null; });
  if (look.d === 2) { const y = s.heel + 0.04; g.plate.r = [y + 0.17, y + 0.085, Math.max(...around(s, 1, s.heel + 0.05).map((p) => p[1])) + 0.1]; } // top of the beam, plate y, plate z
  if (look.b === 3) { const y = s.chin + 0.15; g.plate.f = [y, Math.min(...around(s, -1, s.chin + 0.04).map((p) => p[1])) - 0.09, 0]; }
  s.cache.clear();
  if (built.size > 40) { const old = built.keys().next().value, o = built.get(old); built.delete(old); for (const n of ['C', 'K', 'L', 'M']) if (o[n]) o[n].dispose(); }
  built.set(key, g); return g;
}
// for tests: the measured body
export const partShape = (group, kind) => shapeOf(group, kind);
