// World Drive car looks: paint, finish, second colour, stripes, wheels, window tint and number plate of one car
// (Career → Garage → Paint & style; fitted at a mechanic, drawn on the player's car and on other players' cars).
//
// How it stays light on phones:
// - paint, second colour and stripes are worked out inside the car's own two paint materials (a few lines of shader,
//   the same program for every look), so stripes cost no extra triangles or draw calls and follow dents by themselves;
// - rims are small meshes built here, shared by all cars with the same wheel size, and replace the rims of the model;
// - a number plate adds one draw call (both plates together), body parts (carparts.js) add two, lamps and chrome one more each.
//
// A look is a short code, one base-36 digit per field (FIELDS below, first digit = format version), so it fits the save
// and one database field. 0 = as the car left the factory. New choices go at the END of a list: the numbers are saved.
import * as THREE from 'three';
import { SPOILERS, FRONTS, REARS, SKIRTS, HOODS, ARCHES, ROOFS, HEIGHTS, RIDE, PART_COLOURS, NONE, hasParts, partGeometry, ownWing, isOwn, partFits, hideOwn } from './carparts.js';
export { SPOILERS, FRONTS, REARS, SKIRTS, HOODS, ARCHES, ROOFS, HEIGHTS, PART_COLOURS, NONE, hasParts, partFits };

export const COLOURS = [null,
  ['White', 0xf2f3f0], ['Silver', 0xb4bac1], ['Steel grey', 0x6d757e], ['Graphite', 0x33383f], ['Black', 0x0d0e11],
  ['Red', 0xc8101c], ['Burgundy', 0x5f0d1b], ['Coral', 0xf0624d], ['Orange', 0xf0700c], ['Amber', 0xf5a80d],
  ['Yellow', 0xf7d417], ['Lime', 0x9ccb1c], ['Green', 0x1f8a3c], ['Racing green', 0x0d3b26], ['Olive', 0x5f6a35],
  ['Mint', 0x93d6b8], ['Teal', 0x0b7f86], ['Turquoise', 0x1cc0c9], ['Sky blue', 0x67b3ec], ['Blue', 0x1257d6],
  ['Navy', 0x11214f], ['Violet', 0x6a2fc4], ['Plum', 0x43123f], ['Magenta', 0xcc1f86], ['Pink', 0xf5a3c0],
  ['Sand', 0xcdb68b], ['Bronze', 0x7d5732], ['Brown', 0x3e2517], ['Cream', 0xefe3c2]];
// metalness, roughness, pearl (0–1: how much the edges shift towards another tone)
export const FINISHES = [null, ['Metallic', 0.55, 0.27, 0], ['Pearl', 0.35, 0.22, 1], ['Satin', 0.25, 0.52, 0], ['Matte', 0, 0.86, 0], ['Chrome', 1, 0.07, 0]];
export const AREAS = [null, 'Mirrors', 'Roof', 'Bonnet', 'Roof and bonnet', 'Lower body'];
export const STRIPES = [null, 'No stripes', 'Twin racing', 'Centre band', 'Offset', 'Side line', 'Door slashes', 'Checkers', 'Fade'];
export const RIMS = [null, 'Five spoke', 'Twin spoke', 'Ten spoke', 'Blade', 'Mesh', 'Steel', 'Disc', 'Six spoke', 'Turbine', 'Wire'];
export const RIM_COLOURS = [null, ['Silver', 0xc4c9cf, 0.85, 0.28], ['Graphite', 0x3c4148, 0.7, 0.36], ['Black', 0x0f1013, 0.3, 0.4], ['White', 0xf0f1ee, 0.1, 0.4], ['Gold', 0xc79a3c, 0.85, 0.3],
  ['Bronze', 0x8a5a33, 0.8, 0.35], ['Red', 0xc21420, 0.3, 0.35], ['Blue', 0x1a5ad0, 0.4, 0.35], ['Lime', 0x9ccb1c, 0.2, 0.4], ['Chrome', 0xf4f6f8, 1, 0.08]];
export const TINTS = [null, ['Light', 0x5d7688, 0.25, 0.16], ['Smoke', 0x23282d, 0.25, 0.16], ['Black', 0x050607, 0.2, 0.2], ['Bronze', 0x4a2f16, 0.45, 0.14], ['Green', 0x123c2b, 0.4, 0.14],
  ['Blue mirror', 0x1c62c8, 0.85, 0.12], ['Gold mirror', 0xc98f2a, 0.9, 0.12], ['Violet mirror', 0x6c35c0, 0.85, 0.12]];
// background, letters, wide (520 × 112 mm) or tall (310 × 155 mm), blue band
export const PLATES = [['White', '#f4f4ef', '#15181c', 1, 1], ['Yellow', '#f3c61c', '#15181c', 1, 0], ['Black', '#121316', '#e9e9e4', 1, 0], ['Tall white', '#f4f4ef', '#1d3f8f', 0, 0], ['Tall blue', '#173a86', '#f6d44c', 0, 0]];
export const PLATE_MAX = 8;

// field → [list, first digit position]; c paint, f finish, a second colour where, s its colour, t stripe, u its colour,
// w rims, r rim colour, g glass, p plate style, then the body parts: e rear spoiler, b front bumper, d rear bumper, k side
// skirts, h bonnet, o arches, q roof, y ride height, v colour of the parts. The order is saved: new fields only at the end,
// a shorter code from an older save or player simply has none of them. Other players' codes may be 24 characters long.
const FIELDS = { c: COLOURS, f: FINISHES, a: AREAS, s: COLOURS, t: STRIPES, u: COLOURS, w: RIMS, r: RIM_COLOURS, g: TINTS, p: PLATES,
  e: SPOILERS, b: FRONTS, d: REARS, k: SKIRTS, h: HOODS, o: ARCHES, q: ROOFS, y: HEIGHTS, v: PART_COLOURS };
const KEYS = Object.keys(FIELDS), VERSION = '1';
export const stock = () => Object.assign(Object.fromEntries(KEYS.map((k) => [k, 0])), { n: '' });
export function encode(l) { return VERSION + KEYS.map((k) => (l[k] | 0).toString(36)).join(''); }
// Reads anything (a save, another player's row) into a valid look; unknown values become factory
export function decode(code, plate) {
  const l = stock(), s = String(code || '');
  if (s[0] === VERSION) KEYS.forEach((k, i) => { const v = parseInt(s[i + 1], 36); if (v > 0 && v < FIELDS[k].length) l[k] = v; });
  l.n = plateText(plate).ok;
  return l;
}
export const isStock = (l) => !l || (!l.n && KEYS.every((k) => k === 'p' || k === 'v' || !l[k]));

// ---- number plate text: other players see it, so it is short, plain capitals and digits, and filtered on both ends
// (typed text here, received text in decode) ----
const BAD = ['FUCK', 'FUK', 'FCK', 'SHIT', 'CUNT', 'BITCH', 'NIGG', 'NIGA', 'NGGR', 'FAGG', 'FAGOT', 'RETARD', 'WHORE', 'SLUT', 'PUSSY', 'PENIS', 'VAGINA', 'DILDO', 'PORN', 'RAPIST', 'NAZI', 'HITLER', 'SIEGH',
  'KKK', 'ISIS', 'JIHAD', 'PEDO', 'PAEDO', 'KILLJEW', 'HOLOCAUST', 'COCKS', 'BASTARD', 'ASSHOLE', 'FICK', 'FOTZE', 'SCHEISS', 'WICHS', 'SCHLAMPE', 'MISSGEB', 'KANAK', 'NEGER', 'TSCHUSCH', 'SCHWUCH',
  'KURVA', 'KURAC', 'PICKA', 'JEBEM', 'JEBI', 'SIPTAR', 'USTASA', 'CETNIK', 'PUTAIN', 'MERDE', 'CAZZO', 'MIERDA', 'COJONE', 'ENCULE', 'SALOPE', 'STRONZ', 'PUTTANA'];
const BAD_WHOLE = ['ASS', 'SEX', 'CUM', 'TIT', 'TITS', 'COCK', 'DICK', 'FAG', 'GAY', 'JEW', 'SS', 'SA', 'NS', 'HH', 'AH', '88', '18', '14', '1488', '8814', '1888', '444', 'HJ', 'KZ', 'NSDAP', 'WAFFENSS', 'GAS', 'IS', 'NIG', 'KYS', 'SUCK', 'SPIC', 'PAKI', 'KIKE', 'COON', 'RAPE', 'HEIL', 'HURE', 'PUTA', 'TWAT', 'WANK', 'WANKER', 'TROIA', 'ARSCH', 'GOOK', 'TRANNY', 'DYKE'];
const plain = (s) => s.replace(/[ -]/g, '').replace(/0/g, 'O').replace(/1/g, 'I').replace(/3/g, 'E').replace(/4/g, 'A').replace(/5/g, 'S').replace(/7/g, 'T').replace(/8/g, 'B').replace(/9/g, 'G').replace(/2/g, 'Z').replace(/6/g, 'G');
// → { clean: what the field may show, ok: the text if it is allowed (else ''), bad: refused by the filter }
export function plateText(s) {
  const clean = String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'SS').toUpperCase().replace(/[^A-Z0-9 -]/g, '').replace(/ {2,}/g, ' ').replace(/^[ -]+/, '').slice(0, PLATE_MAX);
  const text = clean.replace(/[ -]+$/, ''), raw = text.replace(/[ -]/g, ''), p = plain(text), p2 = plain(text.replace(/1/g, 'L')), one = p.replace(/(.)\1+/g, '$1');
  const bad = BAD_WHOLE.some((w) => raw === w || (!/^\d+$/.test(raw) && p === w)) || BAD.some((w) => raw.includes(w) || p.includes(w) || p2.includes(w) || (!/(.)\1/.test(w) && one.includes(w)))
    || /(^|\D)(1?4?88|8814)($|\D)/.test(raw);
  return { clean, ok: bad || !raw ? '' : text, bad };
}

// ---- what a model looks like: where its glass, nose and mirrors are. Worked out once per model and kept on its scene ----
function measure(root) {
  if (root.userData.lookBox) return root.userData.lookBox;
  root.updateMatrixWorld(true);
  const box = (test) => { const b = new THREE.Box3(); root.traverse((o) => { if (o.isMesh && test(o) && !isOwn(o, root)) { o.geometry.computeBoundingBox(); b.union(o.geometry.boundingBox); } }); return b; };
  const g = box((o) => o.material.name === 'glass'), all = box((o) => o.material.name === 'paint');
  root.traverse((o) => { if (o.isMesh && /^paint(_2)?$/.test(o.material.name)) markMirrors(o.geometry, all.max.x); });
  return (root.userData.lookBox = { glass: g, body: all });
}
// Door mirrors are loose pieces outside the body: find them once and mark their corners (attribute lkMirror)
function markMirrors(geo, halfW) {
  if (geo.attributes.lkMirror) return;
  const pos = geo.attributes.position, ix = geo.index, n = pos.count, up = new Int32Array(n), first = new Map(), a = new Float32Array(n);
  const root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let i = 0; i < n; i++) { const k = Math.round(pos.getX(i) * 2e3) + ',' + Math.round(pos.getY(i) * 2e3) + ',' + Math.round(pos.getZ(i) * 2e3); up[i] = first.has(k) ? first.get(k) : (first.set(k, i), i); }
  for (let i = 0; i < ix.count; i += 3) { const p = root(ix.getX(i)); up[root(ix.getX(i + 1))] = p; up[root(ix.getX(i + 2))] = p; }
  const box = new Map(), v = new THREE.Vector3();
  for (let i = 0; i < n; i++) { const r = root(i); let b = box.get(r); if (!b) box.set(r, b = new THREE.Box3()); b.expandByPoint(v.fromBufferAttribute(pos, i)); }
  for (let i = 0; i < n; i++) {
    const b = box.get(root(i)), s = b.getSize(v), out = Math.max(Math.abs(b.min.x), Math.abs(b.max.x)), inn = Math.min(Math.abs(b.min.x), Math.abs(b.max.x));
    if (b.min.x * b.max.x > 0 && s.x > 0.08 && s.x < 0.4 && s.y > 0.06 && s.y < 0.3 && s.z < 0.35 && out > halfW * 0.93 && inn > halfW * 0.6 && b.min.y > 0.6) a[i] = 1;
  }
  geo.setAttribute('lkMirror', new THREE.BufferAttribute(a, 1));
}

// ---- paint shader ----
const VERT_HEAD = 'attribute float lkMirror;\nvarying vec3 vLkP;\nvarying vec3 vLkN;\nvarying float vLkM;\nvoid main() {\n  vLkP = position; vLkN = normal; vLkM = lkMirror;';
const FRAG_HEAD = `
varying vec3 vLkP; varying vec3 vLkN; varying float vLkM;
uniform vec3 lkBody, lkC2, lkSC, lkPearl; uniform vec4 lkGlass; uniform vec4 lkSize; uniform vec4 lkFin; uniform float lkArea, lkStripe, lkTrim;
float lkIn(float v, float a, float b) { float w = fwidth(v) * .7 + 1e-5; return smoothstep(a - w, a + w, v) * (1. - smoothstep(b - w, b + w, v)); }
void main() {`;
// lkGlass = lowest y, highest y, front z, rear z of the windows; lkSize = nose z, tail z, half width, sill y
// lkFin = metalness, roughness, pearl, trim follows the body (1 on the cars with factory stripes)
const FRAG_PAINT = `#include <color_fragment>
float lkOwn = 1. - lkTrim, lkMark = 0.;
{
  vec3 n = normalize(vLkN); float ax = abs(vLkP.x), y = vLkP.y, z = vLkP.z, L = lkSize.y - lkSize.x;
  float up = step(.3, n.y), side = step(.55, abs(n.x)), shell = 1. - vLkM;
  if (lkTrim > .5 && lkFin.w > .5 && up > .5 && shell > .5 && ax < .5 && y > .7) { diffuseColor.rgb = lkBody; lkOwn = 1.; }
  float g = 0.;
  if (lkArea > 0.) {
    g = vLkM;
    float roof = shell * lkIn(y, mix(lkGlass.x, lkGlass.y, .8), 9.) * lkIn(z, lkGlass.z, lkGlass.w + .25);
    float hood = shell * step(.45, n.y) * (1. - smoothstep(lkGlass.z - .06, lkGlass.z - .05, z)) * lkIn(ax, -1., lkSize.z * .8);
    if (lkArea > 1.5 && lkArea < 2.5) g = max(g, roof);
    else if (lkArea > 2.5 && lkArea < 3.5) g = max(g, hood);
    else if (lkArea > 3.5 && lkArea < 4.5) g = max(g, max(roof, hood));
    else if (lkArea > 4.5) g = max(g, shell * (1. - smoothstep(-.004, .004, y - mix(lkSize.w, lkGlass.x, .52))));
    g *= max(1. - lkTrim, max(vLkM, lkOwn));
    diffuseColor.rgb = mix(diffuseColor.rgb, lkC2, g);
  }
  float s = 0.;
  if (lkStripe > 7.5) s = smoothstep(lkSize.x + L * .38, lkSize.y - L * .12, z + (y - .7) * .5) * shell;
  else if (lkStripe > 6.5) { float back = step(.7, abs(n.z)); vec2 q = floor(vec2(back > .5 ? vLkP.x : z, side + back > .5 ? y : vLkP.x) / .115); s = mod(q.x + q.y, 2.) * shell * step(lkSize.y - L * .27, floor(z / .115) * .115) ; }
  else if (lkStripe > 5.5) { float t = z + y * .55; s = side * shell * lkIn(y, lkSize.w + .06, lkGlass.x - .05) * (lkIn(t, .02, .16) + lkIn(t, .24, .34) + lkIn(t, .42, .48)); }
  else if (lkStripe > 4.5) { float m = mix(lkSize.w, lkGlass.x, .30); s = side * shell * max(lkIn(y, m, m + .10), lkIn(y, m + .125, m + .145)); }
  else if (lkStripe > 3.5) s = shell * max(lkIn(vLkP.x, -.58, -.24), lkIn(vLkP.x, -.20, -.165));
  else if (lkStripe > 2.5) s = shell * max(lkIn(ax, -1., .20), lkIn(ax, .245, .275));
  else if (lkStripe > 1.5) s = shell * lkIn(ax, .07, .27);
  s *= lkOwn;
  diffuseColor.rgb = mix(diffuseColor.rgb, lkSC, s);
  lkMark = max(g, s); lkOwn = max(lkOwn, g);
}`;
const FRAG_FINISH = `#include <metalnessmap_fragment>
if (lkFin.x >= 0.) { metalnessFactor = mix(metalnessFactor, lkFin.x, lkOwn); roughnessFactor = mix(roughnessFactor, lkFin.y, lkOwn); }
else if (lkTrim > .5) { metalnessFactor = mix(metalnessFactor, .15, lkOwn); roughnessFactor = mix(roughnessFactor, .34, lkOwn); }`;
const FRAG_PEARL = `#include <normal_fragment_maps>
if (lkFin.z > 0.) { float f = 1. - abs(dot(normalize(vNormal), normalize(vViewPosition))); diffuseColor.rgb = mix(diffuseColor.rgb, lkPearl, lkOwn * (1. - lkMark) * lkFin.z * smoothstep(.3, 1., f) * .7); }`;
function paintMaterial(base, uni, trim) {
  const m = base.clone();
  m.userData.look = true;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uni, { lkTrim: { value: trim } });
    sh.vertexShader = sh.vertexShader.replace('void main() {', VERT_HEAD);
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', FRAG_HEAD).replace('#include <color_fragment>', FRAG_PAINT)
      .replace('#include <metalnessmap_fragment>', FRAG_FINISH).replace('#include <normal_fragment_maps>', FRAG_PEARL);
  };
  m.customProgramCacheKey = () => 'carlook1';
  return m;
}

// ---- rims, built like the ones in tools/cars/kit (hub in the middle, spins around x, o = +1 right side, -1 left side) ----
class Tris {
  constructor() { this.p = []; this.n = []; }
  tri(a, b, c, na, nb, nc) { for (const [v, m] of [[a, na], [b, nb], [c, nc]]) { this.p.push(...v); this.n.push(...m); } }
  quad(a, b, c, d) { // flat, a-b-c-d around the edge
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; n[0] /= l; n[1] /= l; n[2] /= l;
    this.tri(a, b, c, n, n, n); this.tri(a, c, d, n, n, n);
  }
  // profile [(x, r)...] turned around x; smooth around, sharp between the steps. inner: the visible side faces the axle
  spin(prof, seg, o) {
    for (let i = 0; i + 1 < prof.length; i++) {
      const [x0, r0] = prof[i], [x1, r1] = prof[i + 1], l = Math.hypot(x1 - x0, r1 - r0) || 1, nx = (r1 - r0) / l * o, nr = (x0 - x1) / l * o;
      for (let k = 0; k < seg; k++) {
        const a = k / seg * Math.PI * 2, b = (k + 1) / seg * Math.PI * 2, P = (x, r, t) => [x, r * Math.cos(t), r * Math.sin(t)], N = (t) => [nx, nr * Math.cos(t), nr * Math.sin(t)];
        const A = P(x0, r0, a), B = P(x0, r0, b), C = P(x1, r1, b), D = P(x1, r1, a);
        if (o > 0) { this.tri(A, C, B, N(a), N(b), N(b)); this.tri(A, D, C, N(a), N(a), N(b)); } else { this.tri(A, B, C, N(a), N(b), N(b)); this.tri(A, C, D, N(a), N(b), N(a)); }
      }
    }
  }
  spoke(a0, r0, w0, a1, r1, w1, x0, x1, depth, o) {
    const c0 = [Math.cos(a0) * r0, Math.sin(a0) * r0], c1 = [Math.cos(a1) * r1, Math.sin(a1) * r1], d = [c1[0] - c0[0], c1[1] - c0[1]], l = Math.hypot(...d), t = [-d[1] / l, d[0] / l];
    const V = (c, x, w) => [x, c[0] + t[0] * w, c[1] + t[1] * w], q = (a, b, c, e) => (o > 0 ? this.quad(a, b, c, e) : this.quad(e, c, b, a));
    const A = V(c0, x0, -w0), B = V(c0, x0, w0), C = V(c1, x1, w1), D = V(c1, x1, -w1), k = 1.25, b0 = x0 - o * depth, b1 = x1 - o * depth;
    const a = V(c0, b0, -w0 * k), b = V(c0, b0, w0 * k), c = V(c1, b1, w1 * k), e = V(c1, b1, -w1 * k);
    q(A, D, C, B); q(B, C, c, b); q(D, A, a, e);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    return g;
  }
}
const rimCache = new Map();
// q = rim radius, h = half the width of the wheel, o = side
export function rimGeometry(style, q, h, o) {
  const key = [style, q.toFixed(3), h.toFixed(3), o].join();
  if (rimCache.has(key)) return rimCache.get(key);
  const T = new Tris(), face = o * h * 0.62, S = q / 0.262, end = q - 0.016;
  T.spin([[-o * h * 0.9, q], [-o * h * 0.6, q - 0.037], [o * h * 0.7, q - 0.024], [o * h * 0.86, q - 0.006], [o * h * 0.8, q + 0.004]], 28, o);
  const ring = (n, f) => { for (let k = 0; k < n; k++) f(k / n * Math.PI * 2); }, x1 = face + o * 0.012;
  if (style === 1) ring(5, (a) => T.spoke(a, 0.05, 0.044, a, end, 0.030 * S, face, x1, 0.034, o));
  else if (style === 2) ring(5, (a) => { for (const d of [-1, 1]) T.spoke(a + d * 0.30, 0.055, 0.016, a + d * 0.17, end, 0.015 * S, face, x1, 0.034, o); });
  else if (style === 3) ring(10, (a) => T.spoke(a, 0.05, 0.014, a, end, 0.013 * S, face, x1, 0.034, o));
  else if (style === 4) ring(7, (a) => T.spoke(a, 0.05, 0.020, a + 0.34, end, 0.036 * S, face, x1, 0.03, o));
  else if (style === 5) ring(9, (a) => { for (const d of [-1, 1]) T.spoke(a, 0.055, 0.009, a + d * 0.52, end, 0.008 * S, face + o * (d > 0 ? 0.004 : 0), x1, 0.026, o); });
  else if (style === 6) { ring(8, (a) => T.spoke(a, 0.06, 0.030, a, q - 0.05, 0.040 * S, face, face, 0.02, o)); T.spin([[face, q - 0.055], [face + o * 0.012, q - 0.045], [face + o * 0.012, end]], 28, o); }
  else if (style === 8) ring(6, (a) => { T.spoke(a, 0.05, 0.024, a, q * 0.62, 0.02 * S, face, x1, 0.034, o); for (const d of [-1, 1]) T.spoke(a, q * 0.58, 0.012, a + d * 0.2, end, 0.012 * S, x1, x1, 0.03, o); });
  else if (style === 9) ring(14, (a) => T.spoke(a, 0.055, 0.006, a + 0.42, end, 0.02 * S, face + o * 0.02, face, 0.02, o));
  else if (style === 10) ring(20, (a) => T.spoke(a, 0.05, 0.004, a + 0.35, end, 0.004, face + o * 0.03, face - o * 0.01, 0.008, o));
  else { T.spin([[face + o * 0.03, 0.03], [face + o * 0.022, q * 0.55], [face, end]], 28, o); ring(12, (a) => T.spoke(a, q * 0.62, 0.004, a, q * 0.86, 0.008, face + o * 0.024, face + o * 0.014, 0.012, o)); }
  const cap = style === 6 ? 0.07 : 0.042;
  T.spin([[face + o * 0.034, 0.0001], [face + o * 0.034, cap], [face + o * 0.01, cap + 0.018], [face - o * 0.03, cap + 0.022]], 16, o);
  const g = T.geometry(); rimCache.set(key, g);
  return g;
}

// ---- wheels at speed ----
// A picture every 1/60 s cannot show a five-spoke wheel above about 45 km/h (20 km/h at 25 pictures a second): the spokes
// jump more than half a gap per picture and seem to stand still or run backwards. So the shown wheel never turns more
// than 0.3 of a gap per picture, and a smooth disc in the rim's colour fades in where the eye would see a blur.
const MODEL_SPOKES = { hop36: 8, inter50v8: 8, over48s: 10, land51: 7, getaway48: 6, outpost47t: 6,
  alley35: 8, quay40: 7, hair45s: 10, prom50: 7, cobble29x: 8, pace41x: 6, errand34: 8, short40: 10, cross46: 7, nmarket46: 6, terr48t: 6, lay50: 10, parade34x: 8, board42t: 8, salt46s: 8, road49: 8, camp54t: 6, drivein56x: 8, tumble52x: 8 }, LOOK_SPOKES = [0, 5, 5, 10, 7, 9, 8, 0, 6, 14, 0];
export const wheelStep = (step, spokes) => { const top = 0.3 * Math.PI * 2 / (spokes || 5); return Math.max(-top, Math.min(top, step)); };
const blurCache = new Map();
function blurGeometry(q, h, o) {
  const key = [q.toFixed(3), h.toFixed(3), o].join();
  if (blurCache.has(key)) return blurCache.get(key);
  const p = [], nm = [], col = [], ix = [], R = [0.05, 0.075, 0.11, 0.16, q - 0.012], N = 32, x = o * (h * 0.62 + 0.02);
  for (const r of R) for (let i = 0; i < N; i++) {
    const a = i / N * Math.PI * 2, c = 0.1 + 0.9 * Math.min(1, 0.36 * q / 0.262 / (Math.PI * 2 * r)); // share of the circle that is spoke
    p.push(x, Math.cos(a) * r, Math.sin(a) * r); nm.push(o, 0, 0); col.push(c, c, c);
  }
  for (let k = 0; k < R.length - 1; k++) for (let i = 0; i < N; i++) {
    const a = k * N + i, b = k * N + (i + 1) % N, c = a + N, d = b + N;
    if (o > 0) ix.push(a, c, b, b, c, d); else ix.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nm, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(ix); blurCache.set(key, g);
  return g;
}
function wheelOf(o) { while (o && !/^wheel_/.test(o.name)) o = o.parent; return o; }
const wheelSide = (w) => (/r$/.test(w.name.replace(/_\d+$/, '')) ? 1 : -1);
// Blur discs of one car, made once; the colour follows the rims it has now
function dressWheels(group, kind, look) {
  let b = group.userData.blur;
  const rims = []; group.traverse((o) => { if (o.isMesh && o.material.name === 'rim' && wheelOf(o)) rims.push(o); });
  if (!rims.length) return;
  if (!b) {
    b = group.userData.blur = { k: [0, 0], spokes: 5, discs: [], mats: [] };
    for (const r of rims) {
      r.geometry.computeBoundingBox(); const e = r.geometry.boundingBox, w = wheelOf(r);
      const d = new THREE.Mesh(blurGeometry(e.max.y, Math.max(Math.abs(e.min.x), Math.abs(e.max.x)) / 0.9, wheelSide(w)), undefined);
      d.name = 'blur'; d.visible = false; d.castShadow = false; d.userData.axle = /_f/.test(w.name) ? 1 : 0; w.add(d); b.discs.push(d);
    }
  }
  for (const m of b.mats) m.dispose();
  b.mats = b.k.map((k) => { const m = rims[0].material.clone(); m.name = 'blur'; m.vertexColors = true; m.transparent = true; m.depthWrite = false; m.opacity = k; return m; });
  for (const d of b.discs) d.material = b.mats[d.userData.axle];
  b.spokes = look && look.w ? LOOK_SPOKES[look.w] : MODEL_SPOKES[kind] || 5;
}
// rear, front = how far the wheels of that axle really turned since the last picture (radians); a locked wheel shows its spokes
export function wheelBlur(group, rear, front, dt) {
  const b = group && group.userData.blur; if (!b) return;
  [rear, front].forEach((step, i) => {
    const t = b.spokes ? Math.max(0, Math.min(1, (Math.abs(step) / (Math.PI * 2 / b.spokes) - 0.22) / 0.33)) : 0;
    b.k[i] += (t - b.k[i]) * (1 - Math.exp(-(step ? 9 : 25) * dt));
    b.mats[i].opacity = Math.min(1, b.k[i] * 1.03);
  });
  for (const d of b.discs) d.visible = b.k[d.userData.axle] > 0.02;
}

// ---- number plates: a thin box front and rear, one mesh, one small picture ----
// front y, z, slope, rear y, z, slope (car space, nose = -z; slope = lean of the body behind the plate). Measured on the
// models once (search for the flattest spot at x = 0); a car that is missing here gets its plates from the body box.
export const PLATE_AT = {
  hop36: [0.585, -1.86, 0.16, 0.826, 1.657, 0.2], wander39: [0.53, -1.934, 0.05, 0.818, 1.843, -0.09], route43: [0.6, -2.159, -0.11, 0.743, 2.052, 0.4], trail44t: [0.461, -2.246, -0.32, 0.81, 2.099, 0.35], way47: [0.547, -2.313, 0.08, 0.69, 2.373, 0.46], outpost47t: [0.854, -2.266, 0.24, 0.845, 2.237, -0.05], getaway48: [0.629, -2.282, 0.62, 0.601, 2.394, 0.52], base51t: [0.741, -2.372, 0.69, 0.798, 2.526, -0.13],
  mile49: [0.423, -2.313, 0.04, 0.613, 2.609, 0.14], land51: [0.464, -2.514, -0.18, 0.58, 2.522, 0.18], turn52v8: [0.577, -2.446, 0.46, 0.642, 2.707, 0.49], inter50v8: [0.348, -2.299, -0.52, 0.77, 2.437, -0.24], q48v8: [0.497, -2.306, 0.22, 0.511, 2.387, -0.45], surge44s: [0.396, -2.243, 0.16, 0.54, 2.087, -0.23], velo46s: [0.488, -2.308, 0.06, 0.55, 2.344, -0.25],
  over48s: [0.354, -2.38, 0.69, 0.667, 2.277, 0.24],
  // regional lines: printed by tools/cars/kit/build.py
  alley35: [0.365, -1.752, -0.15, 0.596, 1.729, 0.26], quay40: [0.342, -1.995, -0.21, 0.633, 1.994, 0.23], tram43: [0.35, -2.119, -0.25, 0.642, 2.174, 0.16], vine44t: [0.394, -2.146, -0.24, 0.708, 2.216, 0.22], hair45s: [0.286, -2.227, -0.22, 0.524, 2.247, -0.03], cause47s: [0.339, -2.228, -0.2, 0.532, 2.471, -0.18],
  via48: [0.462, -2.248, -0.15, 0.622, 2.549, 0.18], prom50: [0.404, -2.298, -0.13, 0.617, 2.709, 0.1], cobble29x: [0.48, -1.455, 0.1, 0.533, 1.444, 0.21], pace41x: [0.361, -2.03, -0.33, 0.637, 2.057, 0.08], errand34: [0.481, -1.665, 0.03, 0.641, 1.744, 0.06], short40: [0.377, -1.999, -0.05, 0.597, 1.988, 0.13],
  mon44t: [0.536, -2.178, 0.07, 0.736, 2.21, -0.15], cross46: [0.334, -2.22, -0.19, 0.625, 2.381, 0.04], nmarket46: [0.352, -2.215, -0.15, 0.652, 2.402, 0.12], nline47s: [0.28, -2.219, 0.03, 0.606, 2.447, 0.08], terr48t: [0.731, -2.27, 0.04, 0.52, 2.512, -0.08], lay50: [0.454, -2.319, -0.15, 0.772, 2.672, 0.06],
  side44x: [0.34, -2.074, 0.0, 0.56, 2.288, 0.04], parade34x: [0.58, -1.532, -0.09, 0.48, 1.868, 0], board42t: [0.54, -2.069, 0, 0.786, 2.228, 0.04], salt46s: [0.26, -2.152, 0.03, 0.558, 2.422, 0.01], home47t: [0.36, -2.269, -0.04, 0.77, 2.434, 0.14], main48v8: [0.52, -2.31, -0.09, 0.58, 2.484, -0.09],
  road49: [0.62, -2.279, 0.0, 0.609, 2.621, -0.01], upt52v8: [0.32, -2.352, 0.01, 0.617, 2.771, -0.14], camp54t: [0.54, -2.61, 0, 0.845, 2.875, 0.04], tail57p: [0.52, -2.803, 0, 0.56, 3.034, 0], drivein56x: [0.5, -2.521, -0.01, 0.532, 3.062, 0.02], tumble52x: [0.64, -2.462, -0.28, 0.64, 2.593, 0]
};
const plateTex = new Map(); // text|style -> { tex, used }
function plateTexture(text, style) {
  const key = text + '|' + style, have = plateTex.get(key);
  if (have) { have.used++; return have; }
  const [, bg, ink, wide, band] = PLATES[style] || PLATES[0], cv = document.createElement('canvas'); cv.width = 256; cv.height = wide ? 56 : 128;
  const c = cv.getContext('2d'), W = cv.width, H = cv.height, x0 = band ? 26 : 8;
  c.fillStyle = bg; c.fillRect(0, 0, W, H);
  if (band) { c.fillStyle = '#1d4fb0'; c.fillRect(0, 0, 22, H); c.fillStyle = '#fff'; c.font = '700 11px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText('WD', 11, H - 8); }
  c.strokeStyle = ink; c.globalAlpha = 0.55; c.lineWidth = 3; c.strokeRect(1.5, 1.5, W - 3, H - 3); c.globalAlpha = 1;
  c.fillStyle = ink; c.textAlign = 'center'; c.textBaseline = 'middle';
  let y = H / 2 + 2, size = 46;
  if (!wide) { c.font = '700 17px system-ui, sans-serif'; c.fillText('WORLD DRIVE', W / 2, 20); y = 76; size = 72; }
  c.font = '700 ' + size + 'px "Arial Narrow", system-ui, sans-serif';
  const room = W - x0 - 12, w = c.measureText(text).width, k = Math.min(1.15, room / w);
  c.save(); c.translate(x0 + (W - x0 - 6) / 2, y); c.scale(k, 1); c.fillText(text, 0, 0); c.restore();
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const e = { key, tex, used: 1 }; plateTex.set(key, e);
  return e;
}
function plateMesh(kind, look, body, move) {
  const wide = (PLATES[look.p] || PLATES[0])[3], w = wide ? 0.52 : 0.31, h = wide ? 0.112 : 0.155, d = 0.014;
  const at = (PLATE_AT[kind] || [0.42, body.min.z, 0, 0.62, body.max.z, 0]).slice(), p = [], uv = [], ix = [];
  if (move && move.f) at.splice(0, 3, ...move.f); // on the off-road bumper
  if (move && move.r && at[3] - h / 2 < move.r[0]) at.splice(3, 3, move.r[1], move.r[2], 0);
  const face = (y, z, lean, dir) => { // dir -1 nose, +1 tail; the plate leans with the body
    const c = Math.cos(lean), s = Math.sin(lean), put = (x, v, out, tu, tv) => { p.push(x * dir, y + v * c + out * s, z + dir * (out * c - v * s)); uv.push(tu, tv); };
    const b = p.length / 3, X = w / 2, Y = h / 2;
    put(-X, -Y, d, 0, 0); put(X, -Y, d, 1, 0); put(X, Y, d, 1, 1); put(-X, Y, d, 0, 1); ix.push(b, b + 1, b + 2, b, b + 2, b + 3);
    const E = [[-X, -Y], [X, -Y], [X, Y], [-X, Y]];
    for (let i = 0; i < 4; i++) { const [ax, ay] = E[i], [bx, by] = E[(i + 1) % 4], q = p.length / 3; put(ax, ay, d, 0.004, 0.5); put(ax, ay, -0.05, 0.004, 0.5); put(bx, by, -0.05, 0.004, 0.5); put(bx, by, d, 0.004, 0.5); ix.push(q, q + 1, q + 2, q, q + 2, q + 3); }
  };
  face(at[0], at[1], at[2], -1); face(at[3], at[4], at[5], 1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
  const t = plateTexture(look.n, look.p), m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t.tex, roughness: 0.45, metalness: 0 }));
  m.name = 'plate'; m.userData.tex = t; m.castShadow = false;
  return m;
}

// ---- put a look on one car (a clone of a car model). Can be called again with another look; stock puts everything back ----
const _c = new THREE.Color();
const FACTORY_STRIPES = { q48v8: 1 };
export const hasFactoryStripes = (kind) => !!FACTORY_STRIPES[kind];
const linear = (hex) => _c.setHex(hex).clone();
export function applyLook(group, kind, look) {
  const st = group.userData.look || (group.userData.look = { code: '', own: [], parts: null });
  const code = isStock(look) ? '' : encode(look) + '|' + look.n;
  if (st.code === code) { if (!group.userData.blur) dressWheels(group, kind, look); return; }
  if (!st.parts) { // remember the model's own materials and rims
    st.parts = []; st.box = measure(group);
    group.traverse((o) => { if (o.isMesh && /^(paint|paint_2|accent|glass|rim)$/.test(o.material.name) && !/^light_/.test(o.name)) st.parts.push({ o, mat: o.material, geo: o.geometry, what: o.material.name }); });
  }
  const { glass, body } = st.box, old = st.own;
  st.code = code; st.own = [];
  if (st.plate) { st.plate.removeFromParent(); st.plate.geometry.dispose(); st.plate.material.dispose(); dropPlate(st.plate); st.plate = null; }
  const l = look || stock(), own = (m) => { st.own.push(m); return m; }, made = new Map();
  const base = (st.parts.find((q) => q.what === 'paint' && !isOwn(q.o, group)) || st.parts.find((q) => q.what === 'paint')).mat, col = l.c ? linear(COLOURS[l.c][1]) : base.color.clone(), fin = FINISHES[l.f];
  const custom = l.c || l.f || l.a || l.t;
  const c2 = linear((COLOURS[l.s] || COLOURS[5])[1]), sc = linear((COLOURS[l.u] || COLOURS[1])[1]);
  const pearl = col.clone(); { const h = {}; pearl.getHSL(h); pearl.setHSL((h.h + 0.09) % 1, Math.min(1, h.s * 0.9 + 0.15), Math.min(0.85, h.l * 0.6 + 0.35)); }
  const uni = custom && { lkBody: { value: col }, lkC2: { value: c2 }, lkSC: { value: sc }, lkPearl: { value: pearl }, lkGlass: { value: new THREE.Vector4(glass.min.y, glass.max.y, glass.min.z, glass.max.z) },
    lkSize: { value: new THREE.Vector4(body.min.z, body.max.z, body.max.x, body.min.y) }, lkFin: { value: new THREE.Vector4(fin ? fin[1] : -1, fin ? fin[2] : 0, fin ? fin[3] : 0, FACTORY_STRIPES[kind] && l.t ? 1 : 0) },
    lkArea: { value: l.a }, lkStripe: { value: l.t } };
  for (const q of st.parts) {
    let m = q.mat;
    if (made.has(q.mat)) m = made.get(q.mat);
    else {
      if (q.what === 'paint' && custom) { m = own(paintMaterial(q.mat, uni, 0)); m.color.copy(col); }
      else if (q.what === 'paint_2' && custom) m = own(paintMaterial(q.mat, uni, 1));
      else if (q.what === 'accent' && l.a) { m = own(q.mat.clone()); m.color.copy(c2); } // the second colour of a two-tone car
      else if (q.what === 'glass' && l.g) { const t = TINTS[l.g]; m = own(q.mat.clone()); m.color.setHex(t[1]); m.metalness = t[2]; m.roughness = t[3]; }
      else if (q.what === 'rim' && l.r) { const t = RIM_COLOURS[l.r]; m = own(q.mat.clone()); m.color.setHex(t[1]); m.metalness = t[2]; m.roughness = t[3]; }
      made.set(q.mat, m);
    }
    q.o.material = m;
    let wheel = q.o; while (wheel && !/^wheel_/.test(wheel.name)) wheel = wheel.parent;
    if (q.what === 'rim' && wheel) {
      const side = /r$/.test(wheel.name.replace(/_\d+$/, '')) ? 1 : -1;
      if (l.w) {
        q.geo.computeBoundingBox(); const b = q.geo.boundingBox;
        q.o.geometry = rimGeometry(l.w, b.max.y, Math.max(Math.abs(b.min.x), Math.abs(b.max.x)) / 0.9, side);
      } else q.o.geometry = q.geo;
    }
  }
  const s = group.userData.sprung;
  if (s) { group.userData.ride = RIDE[l.y] || 0; s.position.y = 0.45 + group.userData.ride; }
  if (st.bits) for (const m of st.bits) m.removeFromParent();
  st.bits = [];
  ownWing(group, kind, !!(l.e && l.e !== 5)); hideOwn(group, l);
  let plate = null;
  if (hasParts(l)) {
    const g = partGeometry(group, kind, l), pc = PART_COLOURS[l.v] || PART_COLOURS[0], add = (geo, mat) => { if (!geo) return; const m = new THREE.Mesh(geo, mat); m.name = 'part'; m.castShadow = true; (s || group).add(m); st.bits.push(m); };
    const like = (m, q) => { m.color.setHex(q[1]); m.metalness = q[2]; m.roughness = q[3]; return m; }, plain = () => new THREE.MeshStandardMaterial({ side: THREE.DoubleSide });
    let c; if (l.v === 1) { c = own(base.clone()); c.color.copy(col); c.side = THREE.DoubleSide; if (fin) { c.metalness = fin[1]; c.roughness = fin[2]; } } else c = own(like(plain(), pc));
    add(g.C, c); if (g.K) add(g.K, l.v ? own(like(plain(), PART_COLOURS[0])) : c);
    if (g.M) add(g.M, own(like(plain(), PART_COLOURS[8])));
    if (g.L) { let lamp = null; group.traverse((o) => { if (!lamp && o.isMesh && (/^light_head/.test(o.name) || (o.parent && /^light_head/.test(o.parent.name)))) lamp = o.material; }); add(g.L, lamp || c); } // shines with the headlights
    plate = g.plate;
  }
  if (l.n) { st.plate = plateMesh(kind, l, body, plate); if (s) { st.plate.position.y = -0.45; s.add(st.plate); } else group.add(st.plate); }
  dressWheels(group, kind, l);
  for (const m of old) m.dispose();
}
function dropPlate(mesh) { const t = mesh.userData.tex; if (--t.used <= 0) { t.tex.dispose(); plateTex.delete(t.key); } }
// A car that leaves the scene for good gives its own materials back
export function disposeLook(group) {
  const st = group.userData.look; if (!st) return;
  for (const m of st.own) m.dispose();
  if (st.plate) { st.plate.geometry.dispose(); st.plate.material.dispose(); dropPlate(st.plate); }
  if (st.bits) for (const m of st.bits) m.removeFromParent(); // their shapes are shared (carparts.js)
  if (group.userData.blur) { for (const m of group.userData.blur.mats) m.dispose(); for (const d of group.userData.blur.discs) d.removeFromParent(); delete group.userData.blur; }
  delete group.userData.look;
}
