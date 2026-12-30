// World Drive street objects: benches, bins, lamps, recycling containers, road signs, traffic-light masts,
// site fences, playground. Own low-poly models (CC0), built in code, so there is nothing to download.
//
// Rules (docs/design-style.md "Props and street furniture"):
// - real size in metres, origin on the ground in the middle of the foot;
// - readable shape first: 60-400 triangles for things that stand in every street;
// - every part of every model uses ONE vertex-coloured material (the one the trees use), so a tile draws all of
//   them in one go. Only lamp lenses have a second material, because it lights up at dusk;
// - soft shapes: anything thicker than 6 cm gets rounded-looking edges (softBox), signs have round corners (plate);
// - slightly darker near the ground (paint()), a cheap contact shadow that costs nothing.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const C = {
  iron: 0x4b5259, steel: 0x868d94, zinc: 0xa9afb4, black: 0x1b1d20, white: 0xeceae4, wood: 0xa06f45, wood2: 0x8d5f3a,
  concrete: 0xa7a39a, soil: 0x4a3a2c, red: 0xb8242c, signRed: 0xc4122e, blue: 0x1f5fae, yellow: 0xe3b32c, orange: 0xe0701c, green: 0x2f7a4a, brown: 0x6b4a30
};
// Stores corner points that are equal (place, direction, colour) once. Our models are put together from loose triangles, so
// every point was there up to six times, and the graphics chip worked out each copy. The picture stays the same.
// skip: attributes that do not count, e.g. ['normal'] for flat-shaded far models.
export function weld(g, skip = []) {
  const names = Object.keys(g.attributes), key = names.filter((k) => !skip.includes(k)), src = g.index, m = src ? src.count : g.attributes.position.count, nv = g.attributes.position.count;
  if (names.some((k) => g.attributes[k].isInterleavedBufferAttribute)) return g;
  const size = key.reduce((a, k) => a + g.attributes[k].itemSize, 0), K = new Int32Array(nv * size);
  let o = 0;
  for (const k of key) { const a = g.attributes[k], q = k === 'position' ? 1e4 : 1e3; for (let i = 0; i < nv; i++) for (let c = 0; c < a.itemSize; c++) K[i * size + o + c] = Math.round(a.getComponent(i, c) * q); o += a.itemSize; }
  let cap = 16; while (cap < nv * 2) cap *= 2;
  const table = new Int32Array(cap).fill(-1), to = new Int32Array(nv), keep = [];
  for (let i = 0; i < nv; i++) {
    let h = 0; for (let c = 0; c < size; c++) h = Math.imul(h ^ K[i * size + c], 0x9E3779B1) ^ (h >>> 15);
    for (h &= cap - 1; ; h = (h + 1) & (cap - 1)) {
      const j = table[h];
      if (j < 0) { table[h] = i; to[i] = keep.length; keep.push(i); break; }
      let same = true; for (let c = 0; c < size && same; c++) same = K[i * size + c] === K[j * size + c];
      if (same) { to[i] = to[j]; break; }
    }
  }
  const out = new THREE.BufferGeometry(), ix = [];
  for (const k of names) {
    const a = g.attributes[k], z = a.itemSize, b = new a.array.constructor(keep.length * z);
    for (let i = 0; i < keep.length; i++) for (let c = 0; c < z; c++) b[i * z + c] = a.array[keep[i] * z + c];
    out.setAttribute(k, new THREE.BufferAttribute(b, z, a.normalized));
  }
  for (let i = 0; i + 2 < m; i += 3) { const a = to[src ? src.getX(i) : i], b = to[src ? src.getX(i + 1) : i + 1], c = to[src ? src.getX(i + 2) : i + 2]; if (a !== b && b !== c && a !== c) ix.push(a, b, c); }
  out.setIndex(ix); out.userData = g.userData; out.name = g.name;
  out.computeBoundingBox(); out.computeBoundingSphere();
  g.dispose();
  return out;
}
const _q = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0), _c = new THREE.Color();

function paint(g, hex, ao) {
  if (g.index) { const n = g.toNonIndexed(); g.dispose(); g = n; }
  g.deleteAttribute('uv');
  _c.setHex(hex);
  const p = g.attributes.position, a = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const k = ao === false ? 1 : 0.74 + 0.26 * Math.min(1, Math.max(0, p.getY(i) / 0.45));
    a[i * 3] = _c.r * k; a[i * 3 + 1] = _c.g * k; a[i * 3 + 2] = _c.b * k;
  }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}

// Box with soft edges: narrow bevels whose light runs from one side into the next, so 44 triangles look rounded.
// top = [sx, sz] scales the upper side.
function softBox(w, h, d, b, top) {
  b = Math.min(b, w * 0.45, h * 0.45, d * 0.45);
  const H = [w / 2, h / 2, d / 2], pos = [], ix = [], at = (sx, sy, sz, a) => ((sx > 0 ? 4 : 0) + (sy > 0 ? 2 : 0) + (sz > 0 ? 1 : 0)) * 3 + a;
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) for (let a = 0; a < 3; a++) {
    const p = [sx, sy, sz].map((s, i) => s * (H[i] - (i === a ? 0 : b)));
    if (top) { const t = (p[1] + H[1]) / h; p[0] *= 1 + (top[0] - 1) * t; p[2] *= 1 + (top[1] - 1) * t; }
    pos.push(...p);
  }
  const P = (i) => new THREE.Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
  const tri = (i, j, k) => { const u = P(i), n = P(j).sub(u).cross(P(k).sub(u)); ix.push(...(n.dot(u) >= 0 ? [i, j, k] : [i, k, j])); };
  const S = [-1, 1], nor = new Float32Array(72);
  for (let a = 0; a < 3; a++) for (const s of S) { // six sides
    const [u, v] = [0, 1, 2].filter((i) => i !== a), c = (p, q) => { const e = [0, 0, 0]; e[a] = s; e[u] = p; e[v] = q; return at(e[0], e[1], e[2], a); };
    const q = [c(-1, -1), c(1, -1), c(1, 1), c(-1, 1)]; tri(q[0], q[1], q[2]); tri(q[0], q[2], q[3]);
    const n = P(q[1]).sub(P(q[0])).cross(P(q[2]).sub(P(q[0]))).normalize(); if (n.getComponent(a) * s < 0) n.negate();
    for (const i of q) n.toArray(nor, i * 3);
  }
  for (let a = 0; a < 3; a++) { const [u, v] = [0, 1, 2].filter((i) => i !== a); // twelve edges along a
    for (const p of S) for (const q of S) { const c = (t, f) => { const e = [0, 0, 0]; e[a] = t; e[u] = p; e[v] = q; return at(e[0], e[1], e[2], f); }; tri(c(-1, u), c(1, u), c(1, v)); tri(c(-1, u), c(1, v), c(-1, v)); } }
  for (const x of S) for (const y of S) for (const z of S) tri(at(x, y, z, 0), at(x, y, z, 1), at(x, y, z, 2)); // eight corners
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(48), 2)); g.setIndex(ix);
  return g;
}
// Outline [x, y, ...] of a rectangle / polygon with round corners
function roundPoly(pts, r, seg = 3) {
  const o = [], n = pts.length / 2;
  for (let i = 0; i < n; i++) {
    const P = (k) => new THREE.Vector2(pts[((k + n) % n) * 2], pts[((k + n) % n) * 2 + 1]), p = P(i), a = P(i - 1).sub(p).normalize(), b = P(i + 1).sub(p).normalize();
    const cut = r / Math.tan(Math.acos(Math.max(-1, Math.min(1, a.dot(b)))) / 2), A = p.clone().addScaledVector(a, cut), B = p.clone().addScaledVector(b, cut);
    for (let k = 0; k <= seg; k++) { const t = k / seg, u = (1 - t) ** 2, v = 2 * t * (1 - t) * 0.94 , w = t * t, s = u + v + w; o.push((A.x * u + p.x * v + B.x * w) / s, (A.y * u + p.y * v + B.y * w) / s); }
  }
  return o;
}
const roundRect = (w, h, r, seg) => roundPoly([-w / 2, -h / 2, w / 2, -h / 2, w / 2, h / 2, -w / 2, h / 2], r, seg);

// Collects the parts of one model. All sizes in metres, positions are part centres unless noted.
class Kit {
  constructor() { this.parts = []; this.names = []; }
  add(g, hex, name, ao) { this.parts.push(paint(g, hex, ao)); this.names.push(name || 'part' + this.parts.length); return this; }
  box(w, h, d, x, y, z, hex, o = {}) {
    const soft = o.r != null ? o.r : Math.min(w, h, d) >= 0.065 ? Math.min(0.022, Math.min(w, h, d) * 0.28) : 0;
    const g = soft ? softBox(w, h, d, soft, o.taper) : new THREE.BoxGeometry(w, h, d);
    if (o.taper && !soft) { // top face scaled: [sx, sz]
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setX(i, p.getX(i) * o.taper[0]); p.setZ(i, p.getZ(i) * o.taper[1]); }
      g.computeVertexNormals();
    }
    if (o.rx) g.rotateX(o.rx); if (o.rz) g.rotateZ(o.rz); if (o.ry) g.rotateY(o.ry);
    g.translate(x, y, z);
    return this.add(g, hex, o.name, o.ao);
  }
  // flat panel with round corners, facing z
  plate(w, h, d, r, x, y, z, hex, o = {}) {
    const s = new THREE.Shape(), p = roundRect(w, h, r, o.seg || 3); s.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) s.lineTo(p[i], p[i + 1]); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 1, steps: 1 }); g.translate(0, 0, -d / 2);
    if (o.ry) g.rotateY(o.ry); g.translate(x, y, z);
    return this.add(g, hex, o.name, o.ao);
  }
  // half ball standing on y (caps, hydrant heads)
  dome(r, h, x, y, z, hex, o = {}) {
    const g = new THREE.SphereGeometry(r, o.sides || 10, 3, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1, h / r, 1); g.translate(x, y, z);
    return this.add(g, hex, o.name, o.ao);
  }
  // round post standing on y; smooth sides, so 8-12 of them look round
  cyl(rBot, rTop, h, x, y, z, hex, o = {}) {
    const g = new THREE.CylinderGeometry(rTop, rBot, h, o.exact || Math.round((o.sides || 7) * 1.35), 1, !!o.open);
    if (o.ry) g.rotateY(o.ry); if (o.rx) g.rotateX(o.rx); if (o.rz) g.rotateZ(o.rz);
    g.translate(x, y + (o.rx || o.rz ? 0 : h / 2), z);
    return this.add(g, hex, o.name, o.ao);
  }
  // round bar between two points
  bar(a, b, r, hex, o = {}) {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length();
    const g = new THREE.CylinderGeometry(o.r1 || r, r, L, r < 0.03 ? o.sides || 5 : Math.round((o.sides || 5) * 1.4), 1, !o.caps);
    g.translate(0, L / 2, 0); g.applyQuaternion(_q.setFromUnitVectors(_up, d.normalize())); g.translate(a[0], a[1], a[2]);
    return this.add(g, hex, o.name, o.ao);
  }
  // block standing on y with well rounded edges (what makes a concrete or cast part look made, not like a crate)
  block(w, h, d, x, y, z, hex, b = 0.03, o = {}) {
    const g = softBox(w, h, d, b, o.top); g.translate(0, h / 2, 0);
    if (o.ry) g.rotateY(o.ry);
    g.translate(x, y, z);
    return this.add(g, hex, o.name, o.ao);
  }
  // flat polygon facing +z (sign faces); pts = [x, y, ...]
  flat(pts, z, hex, o = {}) {
    const s = new THREE.Shape(); s.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) s.lineTo(pts[i], pts[i + 1]); s.closePath();
    const g = new THREE.ShapeGeometry(s);
    if (o.back) g.rotateY(Math.PI);
    g.translate(o.x || 0, o.y || 0, z);
    return this.add(g, hex, o.name, false);
  }
  geo() { const g = mergeGeometries(this.parts, false); this.parts.forEach((p) => p.dispose()); return weld(g); }
}
const ngon = (n, r, rot = 0, sy = 1) => { const o = []; for (let i = 0; i < n; i++) { const a = rot + i / n * Math.PI * 2; o.push(Math.cos(a) * r, Math.sin(a) * r * sy); } return o; };

export const PROP_BUILDERS = {
  // Park / street bench with a back, 1.8 m. Long side along x, you look toward -z when sitting.
  bench(k) {
    for (const x of [-0.68, 0.68]) {
      k.box(0.06, 0.426, 0.06, x, 0.213, -0.2, C.iron, { name: 'legF' });
      k.box(0.06, 0.88, 0.06, x, 0.43, 0.22, C.iron, { rx: 0.16, name: 'legB' });
      k.box(0.05, 0.05, 0.42, x, 0.407, 0.01, C.iron, { name: 'rail' });
      k.box(0.07, 0.04, 0.42, x, 0.64, 0.02, C.wood2, { name: 'arm' });
      k.box(0.044, 0.22, 0.044, x, 0.53, -0.16, C.iron, { name: 'armPost' });
    }
    for (let i = 0; i < 3; i++) k.box(1.8, 0.04, 0.125, 0, 0.45, -0.17 + i * 0.15, i & 1 ? C.wood2 : C.wood, { name: 'slat' });
    for (let i = 0; i < 2; i++) k.box(1.8, 0.13, 0.035, 0, 0.62 + i * 0.17, 0.205 + i * 0.028, i & 1 ? C.wood2 : C.wood, { rx: 0.16, name: 'back' });
  },
  // Bench without a back: concrete feet, wooden seat
  benchFlat(k) {
    for (const x of [-0.6, 0.6]) k.block(0.14, 0.41, 0.4, x, 0, 0, C.concrete, 0.03);
    for (let i = 0; i < 3; i++) k.box(1.8, 0.05, 0.14, 0, 0.44, -0.16 + i * 0.16, i & 1 ? C.wood2 : C.wood, { name: 'slat' });
  },
  // Bus / tram stop post: blue sign with a bus on both sides, timetable case below. Sign faces +z and -z.
  busStop(k) {
    k.cyl(0.04, 0.04, 2.85, 0, 0, 0, C.zinc, { sides: 7 });
    k.plate(0.56, 0.56, 0.03, 0.07, 0.3, 2.52, 0, C.blue, { ao: false, name: 'sign' });
    k.plate(0.36, 0.5, 0.05, 0.03, 0.2, 1.4, 0, C.iron, { ao: false, name: 'case' });
    for (const s of [1, -1]) {
      const f = (x0, y0, x1, y1, lift, col) => { const g = [x0, y0, x1, y0, x1, y1, x0, y1]; k.flat(g, s * lift, col, { back: s < 0, x: 0.3, y: 2.52 }); };
      f(-0.19, -0.13, 0.19, 0.16, 0.021, C.white);                                              // body
      f(-0.16, 0, -0.045, 0.11, 0.027, C.blue); f(-0.025, 0, 0.09, 0.11, 0.027, C.blue); f(0.11, -0.08, 0.165, 0.11, 0.027, C.blue); // windows, door
      for (const x of [-0.11, 0.07]) k.flat(ngon(8, 0.05), s * 0.027, C.black, { back: s < 0, x: 0.3 + x, y: 2.52 - 0.14 }); // wheels
      k.flat([-0.14, -0.2, 0.14, -0.2, 0.14, 0.2, -0.14, 0.2], s * 0.031, C.white, { back: s < 0, x: 0.2, y: 1.4 });
    }
  },
  // Stop shelter, 3.4 m along x, open toward -z (the street): steel frame, pale glass, roof, bench
  busShelter(k) {
    const glass = 0x9db8c2;
    for (const x of [-1.62, 1.62]) { k.box(0.07, 2.3, 0.07, x, 1.15, 0.62, C.iron, { name: 'post' }); k.box(0.07, 2.36, 0.07, x, 1.18, -0.42, C.iron, { name: 'postF' }); k.box(0.03, 1.75, 0.9, x, 1.2, 0.1, glass, { ao: false, name: 'side' }); }
    for (let i = 0; i < 3; i++) k.box(1.0, 1.75, 0.03, -1.05 + i * 1.05, 1.2, 0.62, glass, { ao: false, name: 'pane' });
    for (const x of [-0.525, 0.525]) k.box(0.05, 2.25, 0.05, x, 1.125, 0.62, C.iron, { name: 'mull' });
    k.box(3.6, 0.12, 1.6, 0, 2.42, 0.02, C.iron, { r: 0.05, rx: 0.03, ao: false, name: 'roof' });
    for (const x of [-1.05, 0.25]) k.box(0.06, 0.42, 0.32, x, 0.21, 0.34, C.iron, { name: 'foot' });
    k.box(1.7, 0.05, 0.38, -0.4, 0.45, 0.34, C.wood, { name: 'seat' });
  },
  // Litter bin on a post
  binPost(k) {
    k.cyl(0.035, 0.035, 1.12, 0, 0, 0.17, C.iron, { sides: 6 });
    k.cyl(0.15, 0.19, 0.58, 0, 0.42, -0.04, C.green, { sides: 9 });
    k.cyl(0.2, 0.2, 0.05, 0, 0.98, -0.04, C.iron, { sides: 9 });
    k.cyl(0.155, 0.155, 0.012, 0, 1.026, -0.04, C.black, { sides: 9, ao: false });
    k.box(0.17, 0.1, 0.012, 0, 0.8, -0.222, C.white, { name: 'label' });
  },
  // Free-standing bin with a roof and side openings
  binBox(k) {
    k.block(0.46, 0.86, 0.46, 0, 0, 0, C.iron, 0.07);
    k.plate(0.3, 0.52, 0.02, 0.05, 0, 0.42, -0.236, C.steel, { name: 'door' });
    for (const x of [-0.19, 0.19]) k.box(0.035, 0.24, 0.36, x, 0.96, 0, C.iron, { name: 'side' });
    k.box(0.33, 0.02, 0.33, 0, 0.87, 0, C.black, { ao: false, name: 'hole' });
    k.block(0.52, 0.1, 0.52, 0, 1.06, 0, C.steel, 0.045, { top: [0.86, 0.86] });
  },
  // Concrete trough; the caller adds the shrub on top
  planter(k) {
    k.block(1.15, 0.5, 0.62, 0, 0.05, 0, C.concrete, 0.08, { top: [1.05, 1.08] });
    k.box(0.95, 0.06, 0.44, 0, 0.03, 0, 0x5c5a55, { name: 'foot' });
    k.box(1.04, 0.02, 0.5, 0, 0.553, 0, C.soil, { ao: false, name: 'soil' });
  },
  // Pillar hydrant (most of the world); North America keeps the short red one
  hydrant(k) {
    k.cyl(0.13, 0.11, 0.07, 0, 0, 0, C.iron, { sides: 8 });
    k.cyl(0.075, 0.075, 0.78, 0, 0.07, 0, C.red, { sides: 8 });
    k.cyl(0.1, 0.1, 0.1, 0, 0.66, 0, C.red, { sides: 8 });
    k.dome(0.098, 0.11, 0, 0.85, 0, C.steel);
    for (const s of [-1, 1]) k.bar([s * 0.05, 0.71, 0], [s * 0.19, 0.71, 0], 0.045, C.steel, { sides: 7, caps: true });
    k.bar([0, 0.5, -0.04], [0, 0.5, -0.16], 0.055, C.steel, { sides: 7, caps: true });
  },
  // 1,100 litre wheeled containers, long side along z. The lid colour says what goes in.
  recyPaper(k) { container(k, 0xb23a34, 'slot'); },
  recyPlastic(k) { container(k, 0xe0b22e, 'round'); },
  recyGlass(k) { container(k, 0x3f7d57, 'round'); },
  recyMetal(k) { container(k, 0x2f62a0, 'slot'); },
  // Street lamps, 5.8 m, arm toward -z (the street). Lens = second mesh (see LENS).
  lampLed(k) {
    k.cyl(0.13, 0.1, 0.5, 0, 0, 0, C.iron, { sides: 8 });
    k.cyl(0.075, 0.05, 5.3, 0, 0.45, 0, C.iron, { sides: 7 });
    k.bar([0, 5.66, 0.03], [0, 5.74, -1.05], 0.035, C.iron, { sides: 5 });
    k.box(0.27, 0.075, 0.68, 0, 5.77, -1.3, C.iron, { r: 0.03, rx: 0.05, taper: [0.72, 0.9], ao: false, name: 'head' });
  },
  lampCurve(k) {
    k.cyl(0.13, 0.11, 0.75, 0, 0, 0, C.steel, { sides: 8 });
    k.cyl(0.075, 0.055, 4.4, 0, 0.7, 0, C.zinc, { sides: 7 });
    let a = [0, 5.05, 0];
    for (let i = 1; i <= 7; i++) { const t = i / 7 * Math.PI / 2, b = [0, 5.05 + Math.sin(t) * 0.75, -(1 - Math.cos(t)) * 1.05]; k.bar(a, b, 0.05, C.zinc, { sides: 6, r1: 0.046 }); a = b; }
    k.bar(a, [0, 5.8, -1.3], 0.045, C.zinc, { sides: 6 });
    k.box(0.25, 0.13, 0.62, 0, 5.8, -1.5, C.steel, { r: 0.045, taper: [0.6, 0.8], ao: false, name: 'head' });
  },
  // Lantern on a post, for old towns and parks
  lampLantern(k) {
    k.cyl(0.16, 0.12, 0.35, 0, 0, 0, C.iron, { sides: 8 });
    k.cyl(0.09, 0.075, 0.6, 0, 0.35, 0, C.iron, { sides: 8 });
    k.cyl(0.055, 0.042, 3.35, 0, 0.95, 0, C.iron, { sides: 7 });
    k.cyl(0.05, 0.15, 0.14, 0, 4.28, 0, C.iron, { sides: 6, ao: false });
    k.cyl(0.26, 0.05, 0.2, 0, 4.88, 0, C.iron, { sides: 6, ao: false });
    k.cyl(0.03, 0.01, 0.12, 0, 5.07, 0, C.iron, { sides: 5, ao: false });
    for (let i = 0; i < 6; i++) { const t = i / 6 * Math.PI * 2; k.bar([Math.sin(t) * 0.145, 4.41, Math.cos(t) * 0.145], [Math.sin(t) * 0.225, 4.89, Math.cos(t) * 0.225], 0.012, C.iron, { sides: 3, ao: false }); }
  },
  // Building-site fence panel, 2.55 m along z, 2 m high, on two feet
  siteFence(k) {
    for (const z of [-1.27, 1.27]) { k.bar([0, 0.06, z], [0, 2.0, z], 0.024, C.zinc, { sides: 4 }); k.block(0.62, 0.13, 0.22, 0, 0, z, C.concrete, 0.03); }
    for (const y of [0.22, 1.98]) k.bar([0, y, -1.27], [0, y, 1.27], 0.02, C.zinc, { sides: 4 });
    for (let i = 1; i < 12; i++) { const z = -1.27 + i * 0.2117; k.bar([0, 0.22, z], [0, 1.98, z], 0.007, C.zinc, { sides: 3, ao: false }); }
    for (const y of [0.8, 1.4]) k.bar([0.006, y, -1.27], [0.006, y, 1.27], 0.007, C.zinc, { sides: 3, ao: false });
    k.box(0.014, 0.42, 0.62, 0.03, 1.32, 0, C.yellow, { ao: false, name: 'board' });
    k.box(0.014, 0.1, 0.46, 0.036, 1.32, 0, C.black, { ao: false, name: 'boardText' });
  },
  // Red and white barrier board on two feet, 1.7 m along z
  siteBarrier(k) {
    for (const z of [-0.68, 0.68]) { k.block(0.62, 0.11, 0.2, 0, 0, z, C.iron, 0.03); k.box(0.05, 0.95, 0.06, 0, 0.55, z, C.steel, { name: 'post' }); }
    for (const [y, h] of [[0.88, 0.25], [0.36, 0.13]]) for (let i = 0; i < 6; i++) k.box(0.035, h, 1.7 / 6, 0, y, -0.85 + (i + 0.5) * 1.7 / 6, i & 1 ? C.white : C.signRed, { ao: false, name: 'stripe' });
  },
  // Striped beacon with a yellow warning lamp
  siteBeacon(k) {
    k.block(0.4, 0.1, 0.4, 0, 0, 0, C.black, 0.03);
    for (let i = 0; i < 5; i++) k.box(0.05, 0.19, 0.24, 0, 0.2 + i * 0.19, 0, i & 1 ? C.white : C.signRed, { ao: false, name: 'stripe' });
    k.cyl(0.05, 0.05, 0.06, 0, 1.055, 0, C.black, { sides: 7, ao: false });
    k.bar([-0.05, 1.2, 0], [0.05, 1.2, 0], 0.095, 0xf2b21a, { sides: 9, caps: true, ao: false });
  },
  // Swing + tower with slide, about 5 x 4 m
  playground(k) {
    const W = C.wood2;
    for (const x of [-2.5, 0]) { k.bar([x, 0, -1.9], [x, 2.35, -1.2], 0.06, W, { sides: 6 }); k.bar([x, 0, -0.5], [x, 2.35, -1.2], 0.06, W, { sides: 6 }); }
    k.bar([-2.62, 2.36, -1.2], [0.12, 2.36, -1.2], 0.06, C.red, { sides: 6, caps: true });
    for (const x of [-1.8, -0.7]) { for (const s of [-0.2, 0.2]) k.bar([x + s, 0.5, -1.2], [x + s, 2.34, -1.2], 0.012, C.steel, { sides: 3 }); k.box(0.46, 0.05, 0.2, x, 0.48, -1.2, C.black, { name: 'seat' }); }
    for (const x of [1.1, 2.1]) for (const z of [-1.1, -0.1]) k.box(0.1, 2.5, 0.1, x, 1.25, z, W, { name: 'post' });
    k.box(1.04, 0.08, 1.04, 1.6, 1.25, -0.6, C.wood, { name: 'deck' });
    for (const x of [1.1, 2.1]) k.box(0.05, 0.4, 0.9, x, 1.55, -0.6, x > 2 ? 0x2f7fb5 : 0xe0b22e, { name: 'panel' });
    k.cyl(0.98, 0.02, 0.75, 1.6, 2.45, -0.6, C.red, { sides: 4, ry: Math.PI / 4 });
    k.box(0.62, 0.05, 2.35, 1.6, 0.72, 0.95, 0xe0b22e, { rx: 0.52, name: 'slide' });
    for (const x of [1.27, 1.93]) k.box(0.05, 0.18, 2.35, x, 0.79, 0.95, 0xc99a20, { rx: 0.52, name: 'slideSide' });
    for (const x of [1.35, 1.85]) k.bar([x, 0, -1.75], [x, 1.3, -1.15], 0.03, C.steel, { sides: 5 });
    for (let i = 1; i < 5; i++) k.bar([1.35, i * 0.26, -1.75 + i * 0.12], [1.85, i * 0.26, -1.75 + i * 0.12], 0.022, C.steel, { sides: 4 });
  },
  // Road signs, face toward +z. The backs are grey metal (they used to be invisible from behind).
  signStop(k) {
    signPost(k, 2.55);
    const y = 2.5, r = Math.PI / 8;
    k.flat(ngon(8, 0.36, r), 0.05, C.white, { y }).flat(ngon(8, 0.33, r), 0.056, C.signRed, { y }).flat(ngon(8, 0.36, r), 0.046, C.steel, { y, back: true });
    // S T O P from strokes on a 3 x 5 grid
    const L = { S: [[0, 4, 3, 1], [0, 2, 3, 1], [0, 0, 3, 1], [0, 3, 1, 1], [2, 1, 1, 1]], T: [[0, 4, 3, 1], [1, 0, 1, 4]], O: [[0, 0, 1, 5], [2, 0, 1, 5], [1, 0, 1, 1], [1, 4, 1, 1]], P: [[0, 0, 1, 5], [1, 4, 1, 1], [1, 2, 1, 1], [2, 2, 1, 3]] };
    const u = 0.036;
    'STOP'.split('').forEach((c, i) => { for (const [x, yy, w, h] of L[c]) { const X = (i * 4 - 7.5 + x) * u, Y = (yy - 2.5) * u * 1.15; k.flat([X, Y, X + w * u, Y, X + w * u, Y + h * u * 1.15, X, Y + h * u * 1.15], 0.062, C.white, { y }); } });
  },
  signYield(k) { // point down
    signPost(k, 2.5);
    const y = 2.42, t = (s) => roundPoly([0, -0.44 * s, 0.44 * s, 0.32 * s, -0.44 * s, 0.32 * s], 0.05 * s);
    k.flat(t(1), 0.05, C.signRed, { y }).flat(t(0.7), 0.056, C.white, { y: y - 0.01 }).flat(t(1), 0.046, C.steel, { y, back: true });
  },
  signCrossing(k) { // blue square, white triangle, walking figure
    signPost(k, 2.45);
    const y = 2.4, q = (s) => roundRect(s * 2, s * 2, 0.05);
    k.flat(q(0.31), 0.05, C.white, { y }).flat(q(0.295), 0.056, C.blue, { y }).flat(q(0.31), 0.046, C.steel, { y, back: true });
    k.flat([-0.25, -0.2, 0.25, -0.2, 0, 0.24], 0.062, C.white, { y });
    const f = (p) => k.flat(p, 0.068, C.black, { y });
    f(ngon(6, 0.028).map((v, i) => (i & 1 ? v + 0.115 : v))); // head
    f([-0.03, -0.03, 0.03, -0.03, 0.025, 0.08, -0.025, 0.08]);
    f([-0.03, -0.03, 0.0, -0.03, -0.055, -0.17, -0.085, -0.17]); f([0.0, -0.03, 0.03, -0.03, 0.085, -0.17, 0.055, -0.17]);
  },
  signRound(k) { // speed limit: post, rim and grey back; the number is a textured disc in front
    signPost(k, 2.6);
    k.flat(ngon(24, 0.335), 0.034, C.steel, { y: 2.45, back: true });
  },
  // Speed camera: housing on a post, lens and flash window on both faces (it can watch both ways), 3.1 m high
  speedCam(k) {
    k.block(0.36, 0.14, 0.36, 0, 0, 0, C.concrete, 0.03);
    k.cyl(0.075, 0.065, 2.2, 0, 0.12, 0, C.iron, { sides: 7 });
    k.box(0.52, 0.78, 0.44, 0, 2.68, 0, C.yellow, { r: 0.05, ao: false, name: 'housing' });
    k.box(0.6, 0.07, 0.54, 0, 3.09, 0, C.iron, { r: 0.03, ao: false, name: 'lid' });
    for (const s of [-1, 1]) {
      const ry = s < 0 ? Math.PI : 0;
      k.plate(0.42, 0.66, 0.03, 0.05, 0, 2.68, s * 0.226, C.black, { ry, ao: false, name: 'face' });
      k.bar([0, 2.53, s * 0.2], [0, 2.53, s * 0.275], 0.115, C.steel, { sides: 10, caps: true, ao: false, name: 'ring' });
      k.bar([0, 2.53, s * 0.2], [0, 2.53, s * 0.29], 0.08, 0x23415e, { sides: 9, caps: true, ao: false, name: 'lens' });
      k.plate(0.31, 0.17, 0.03, 0.03, 0, 2.86, s * 0.245, C.white, { ry, ao: false, name: 'flash' });
    }
  },
  // Traffic-light mast with four slim heads. Lamp discs sit at SIGNAL_LAMPS, their colour is set by the game.
  signalMast(k) {
    k.cyl(0.2, 0.16, 0.35, 0, 0, 0, C.iron, { sides: 8 });
    k.cyl(0.1, 0.075, 5.2, 0, 0.3, 0, C.iron, { sides: 8 });
    k.cyl(0.085, 0.02, 0.1, 0, 5.5, 0, C.iron, { sides: 8, ao: false });
    for (let f = 0; f < 4; f++) {
      const a = f * Math.PI / 2, s = Math.sin(a), c = Math.cos(a), at = (lx, ly, lz) => [lx * c + lz * s, ly, -lx * s + lz * c];
      const b = (w, h, d, lx, ly, lz, col, o = {}) => { const p = at(lx, ly, lz); k.box(w, h, d, p[0], p[1], p[2], col, { ...o, ry: a, ao: false }); };
      const pl = (w, h, d, r, lz, col, name) => { const p = at(0, 4.45, lz); k.plate(w, h, d, r, p[0], p[1], p[2], col, { ry: a, ao: false, name, seg: 2 }); };
      pl(0.5, 1.78, 0.24, 0.14, 0.33, C.black, 'head'); pl(0.7, 1.98, 0.02, 0.18, 0.232, C.white, 'boardRim'); pl(0.64, 1.92, 0.03, 0.16, 0.25, C.black, 'board');
      for (const y of [3.8, 5.1]) b(0.05, 0.05, 0.2, 0, y, 0.14, C.iron, { name: 'bracket' });
      for (let i = 0; i < 3; i++) { // hood: half a tube around the lamp, seen from both sides
        const g = new THREE.CylinderGeometry(0.225, 0.235, 0.2, 6, 1, true, -Math.PI / 2, Math.PI), n = g.toNonIndexed(), u = n.clone(), p = u.attributes.position, q = u.attributes.normal;
        for (let j = 0; j < p.count; j += 3) { const s3 = new THREE.Vector3().fromBufferAttribute(p, j), e3 = new THREE.Vector3().fromBufferAttribute(p, j + 2); p.setXYZ(j, e3.x, e3.y, e3.z); p.setXYZ(j + 2, s3.x, s3.y, s3.z); }
        for (let j = 0; j < q.count; j++) q.setXYZ(j, -q.getX(j), 0, -q.getZ(j));
        g.dispose();
        for (const h of [n, u]) { h.rotateX(-Math.PI / 2 + 0.12); h.rotateY(0); h.translate(0, SIGNAL_LAMPS.y[i], 0.54); h.rotateY(a); k.add(h, C.black, 'visor', false); }
      }
    }
  }
};
function signPost(k, h) { k.cyl(0.032, 0.032, h, 0, 0, 0, C.zinc, { sides: 6 }); }
function container(k, lid, hole) {
  for (const x of [-0.42, 0.42]) for (const z of [-0.52, 0.52]) k.bar([x - 0.03, 0.09, z], [x + 0.03, 0.09, z], 0.09, C.black, { sides: 7, caps: true, name: 'wheel' });
  k.box(1.1, 0.92, 1.38, 0, 0.62, 0, 0x6e757b, { r: 0.07, taper: [1.035, 1.03], name: 'body' });
  for (const z of [-0.36, 0.36]) for (const x of [-0.575, 0.575]) k.box(0.03, 0.8, 0.07, x, 0.62, z, 0x5d646a, { name: 'rib' });
  k.box(1.2, 0.08, 1.48, 0, 1.11, 0, 0x565d63, { r: 0.034, name: 'rim' });
  k.box(1.18, 0.21, 1.46, 0, 1.245, 0, lid, { r: 0.09, taper: [0.72, 0.95], ao: false, name: 'lid' });
  for (const z of [-0.78, 0.78]) k.bar([-0.3, 1.02, z], [0.3, 1.02, z], 0.025, C.steel, { sides: 5, caps: true, name: 'grip' });
  for (const x of [-0.578, 0.578]) k.box(0.012, 0.3, 0.42, x, 0.72, 0, lid, { ao: false, name: 'label' });
  if (hole === 'slot') k.box(0.2, 0.012, 0.9, 0, 1.356, 0, C.black, { ao: false, name: 'slot' });
  else for (const z of [-0.36, 0.36]) k.cyl(0.13, 0.13, 0.014, 0, 1.35, z, C.black, { sides: 9, ao: false, name: 'hole' });
}
// Lamp lens per lamp model: glows from dusk on
const LENS = {
  lampLed: () => { const g = new THREE.BoxGeometry(0.22, 0.03, 0.56); g.rotateX(0.05); g.translate(0, 5.722, -1.3); return g; },
  lampCurve: () => { const g = new THREE.BoxGeometry(0.2, 0.05, 0.5); g.translate(0, 5.72, -1.5); return g; },
  lampLantern: () => { const g = new THREE.CylinderGeometry(0.2, 0.125, 0.46, 6, 1, true); g.translate(0, 4.65, 0); return g; }
};
export const LAMP_HEAD = { lampLed: [5.72, 1.3], lampCurve: [5.7, 1.5], lampLantern: [4.6, 0] }; // height, reach toward the street

// Lamp discs of the signal mast: [face 0-3, row 0 = green .. 2 = red] -> local position; face turns by 90°
export const SIGNAL_LAMPS = { y: [3.88, 4.45, 5.02], z: 0.456, r: 0.2 };

// mat: the shared vertex-colour material, glow: the shared lens material
export function buildStreetProps(mat, glow) {
  const out = {};
  for (const n in PROP_BUILDERS) {
    const k = new Kit(); PROP_BUILDERS[n](k);
    const geometry = k.geo(), size = geometry.boundingBox.getSize(new THREE.Vector3());
    const meshes = [{ geometry, material: mat, name: n }];
    if (LENS[n]) { const g = LENS[n](); g.deleteAttribute('uv'); meshes.push({ geometry: weld(g), material: glow, name: n + '-lens' }); }
    for (const m of meshes) m.geometry.userData.keep = true; // shared by all tiles: never freed with one of them
    out[n] = { meshes, size, src: 'own', name: n };
  }
  return out;
}
// Named separate parts of one model, for the checker of the skill threejs-procedural-geometry (auditGeometry:
// `zfight` must stay empty, else two faces of a model flicker)
export function propParts(n) { const k = new Kit(); PROP_BUILDERS[n](k); return k.parts.map((g, i) => ({ name: k.names[i] + ':' + i, geometry: g })); }
