// World Drive buildings: one scheme that draws every OpenStreetMap building in the world.
// Input per building: its real outline and height, plus the few OSM tags it may carry (row._bt, see bldTags in index.html).
// Output: one textured body per tile and one mesh of small details (cornices, balconies, dormers, chimneys), both with ONE shared
// material: a texture array with one window bay per layer. Everything is painted in code (CC0), nothing is downloaded.
//
// - bldMesher() is self-contained: the stream worker gets its source text and builds tiles in the background.
// - buildingTexture()/buildingMaterial() run on the page.
// Style per country: STYLE_GRID (made from Natural Earth, public domain; generator: tools/style-grid.py) -> RG below.

const L = {}; const LAYERS_DEF = [];
function def(name, fn) { L[name] = LAYERS_DEF.length; LAYERS_DEF.push(fn); }
// alpha code: 1 = wall (tinted by facade colour), .75 = trim on the surface, .38 = frame inside the opening, 0 = glass
const S = 256;
function P(x) { // painter helpers; colour + alpha are kept in two canvases
  const o = {
    r(c, a, X, Y, W, H) { x.c.fillStyle = c; x.c.fillRect(X, Y, W, H); if (a != null) { const v = Math.round(a * 255); x.a.fillStyle = `rgb(${v},${v},${v})`; x.a.fillRect(X, Y, W, H); } },
    path(c, a, f) { x.c.fillStyle = c; x.c.beginPath(); f(x.c); x.c.fill(); if (a != null) { const v = Math.round(a * 255); x.a.fillStyle = `rgb(${v},${v},${v})`; x.a.beginPath(); f(x.a); x.a.fill(); } },
    shade(k, X, Y, W, H) { x.c.fillStyle = k < 0 ? `rgba(0,0,0,${-k})` : `rgba(255,255,255,${k})`; x.c.fillRect(X, Y, W, H); }
  };
  return o;
}
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const base = {
  plaster(p) { p.r('#ffffff', 1, 0, 0, S, S); },
  rust(p) { p.r('#f4f4f4', 1, 0, 0, S, S); for (let y = 0; y < S; y += 32) { p.shade(-0.30, 0, y, S, 3); p.shade(0.5, 0, y + 3, S, 2); } },
  brick(p) { p.r('#f2eee8', 1, 0, 0, S, S); const h = 8, w = 32; for (let j = 0; j < S / h; j++) for (let i = -1; i < S / w; i++) { const g = Math.round(224 + rnd() * 31); p.r(`rgb(${g},${g - 3},${g - 6})`, null, i * w + (j & 1 ? w / 2 : 0) + 1, j * h + 1, w - 2, h - 2); } },
  tile(p) { p.r('#ffffff', 1, 0, 0, S, S); for (let j = 0; j < 32; j++) for (let i = 0; i < 16; i++) { const g = Math.round(236 + rnd() * 19); p.r(`rgb(${g},${g},${g})`, null, i * 16, j * 8, 15, 7); } },
  siding(p) { p.r('#ffffff', 1, 0, 0, S, S); for (let y = 0; y < S; y += 16) { p.shade(-0.22, 0, y, S, 2); p.shade(-0.06, 0, y + 2, S, 5); } },
  panel(p) { p.r('#ffffff', 1, 0, 0, S, S); p.shade(-0.22, 0, 0, S, 2); p.shade(-0.22, 0, 0, 2, S); p.shade(-0.10, 0, S / 2, S, 2); },
  corr(p) { p.r('#ffffff', 1, 0, 0, S, S); for (let x = 0; x < S; x += 16) { p.shade(-0.16, x, 0, 6, S); p.shade(-0.05, x + 6, 0, 4, S); } }
};
function glass(p, X, Y, W, H, o = {}) { // opening: frame, panes
  const f = o.f || 7, fc = o.fc || '#e9e6de', m = o.m ?? 1, tr = o.tr ?? 0.3;
  p.r(fc, 0.38, X, Y, W, H);
  const cw = (W - f * (m + 1)) / m, ty = tr ? H * tr : 0;
  for (let i = 0; i < m; i++) { const x = X + f + i * (cw + f);
    if (ty) { p.r('#46545f', 0, x, Y + f, cw, ty - f); p.r('#3a4751', 0, x, Y + ty + f, cw, H - ty - 2 * f); }
    else if (o.mid) { const h2 = (H - 3 * f) / 2; p.r('#46545f', 0, x, Y + f, cw, h2); p.r('#3a4751', 0, x, Y + 2 * f + h2, cw, h2); }
    else p.r('#3f4c57', 0, x, Y + f, cw, H - 2 * f); }
  p.shade(-0.34, X, Y, W, 7); // lintel shadow
}
const trimC = '#f1ece0';
function surround(p, X, Y, W, H, k = 10) { p.r(trimC, 0.75, X - k, Y - k, W + 2 * k, H + k); p.shade(-0.18, X + W + k, Y - k, 3, H + k); }
function sill(p, X, Y, W, d = 16) { p.r(trimC, 0.75, X - d, Y, W + 2 * d, 9); p.shade(-0.30, X - d, Y + 9, W + 2 * d, 6); }
function hood(p, X, Y, W) { p.r(trimC, 0.75, X - 20, Y - 34, W + 40, 12); p.shade(-0.28, X - 16, Y - 22, W + 32, 7); p.r(trimC, 0.75, X - 14, Y - 22, 9, 16); p.r(trimC, 0.75, X + W + 5, Y - 22, 9, 16); }
def('plaster', base.plaster); def('brick', base.brick); def('tile', base.tile); def('siding', base.siding); def('panel', base.panel); def('corr', base.corr);
def('rust', base.rust);
def('gA', (p) => { base.plaster(p); const X = 78, Y = 52, W = 100, H = 160; surround(p, X, Y, W, H); hood(p, X, Y, W); glass(p, X, Y, W, H, { m: 2 }); p.r(trimC, .75, X - 10, Y + H + 9, W + 20, 20); p.shade(-.08, X - 4, Y + H + 14, W + 8, 11); sill(p, X, Y + H, W); });
def('gP', (p) => { base.plaster(p); const X = 78, Y = 56, W = 100, H = 156; surround(p, X, Y, W, H); // piano nobile: triangular pediment
  p.path(trimC, .75, (c) => { c.moveTo(X - 24, Y - 14); c.lineTo(X + W / 2, Y - 52); c.lineTo(X + W + 24, Y - 14); }); p.shade(-.28, X - 20, Y - 14, W + 40, 6); glass(p, X, Y, W, H, { m: 2 }); p.r(trimC, .75, X - 10, Y + H + 9, W + 20, 22); p.shade(-.08, X - 4, Y + H + 14, W + 8, 12); sill(p, X, Y + H, W); });
def('gB', (p) => { base.plaster(p); const X = 82, Y = 58, W = 92, H = 138; surround(p, X, Y, W, H, 8); glass(p, X, Y, W, H, { m: 2 }); sill(p, X, Y + H, W, 12); });
def('gG', (p) => { base.rust(p); const X = 76, Y = 56, W = 104, H = 136; p.r(trimC, .75, X + W / 2 - 11, Y - 24, 22, 26); glass(p, X, Y, W, H, { m: 2 }); sill(p, X, Y + H, W, 8); });
def('gD', (p) => { base.rust(p); const X = 62, W = 132, r = W / 2, Y = 40; const arch = (k) => (c) => { c.moveTo(X - k, S); c.lineTo(X - k, Y + r); c.arc(X + r, Y + r, r + k, Math.PI, 0); c.lineTo(X + W + k, S); };
  p.path(trimC, .75, arch(14)); p.path('#4a3322', .38, arch(0)); p.path('#46545f', 0, (c) => { c.moveTo(X + 10, Y + r - 4); c.arc(X + r, Y + r - 4, r - 10, Math.PI, 0); }); p.r('#4a3322', .38, X + r - 4, Y, 8, r);
  for (const x of [X + 10, X + r + 6]) { p.r('#6b4a30', .38, x, Y + r + 12, r - 18, 46); p.r('#6b4a30', .38, x, Y + r + 68, r - 18, 66); p.shade(-.25, x, Y + r + 12, r - 18, 4); p.shade(-.25, x, Y + r + 68, r - 18, 4); } });
def('pw', (p) => { base.plaster(p); const X = 62, Y = 66, W = 132, H = 118; glass(p, X, Y, W, H, { m: 2, tr: 0, f: 8 }); sill(p, X, Y + H, W, 6); });
def('pwD', (p) => { base.plaster(p); const X = 70, Y = 50; p.r('#d9d6cf', .75, X - 22, Y - 16, 160, 14); p.shade(-.35, X - 18, Y - 2, 152, 10); glass(p, X, Y, 116, S - Y, { m: 2, tr: .22, f: 9, fc: '#5a5f63' }); });
def('mo', (p) => { base.plaster(p); glass(p, 44, 40, 168, 190, { m: 2, tr: 0, f: 7, fc: '#3b4046' }); p.r('#8f969b', .75, 44, 200, 168, 6); });
def('moB', (p) => { base.plaster(p); glass(p, 30, 34, 196, 222, { m: 3, tr: 0, f: 7, fc: '#3b4046' }); });
def('of', (p) => { base.panel(p); glass(p, 0, 58, S, 142, { m: 2, tr: 0, f: 6, fc: '#50575e' }); });
def('cw', (p) => { p.r('#6f7c86', .38, 0, 0, S, S); p.r('#40525f', 0, 3, 4, 122, 190); p.r('#40525f', 0, 131, 4, 122, 190); p.r('#566570', .38, 3, 198, 250, 54); });
def('ind', (p) => { base.corr(p); glass(p, 0, 40, S, 70, { m: 4, tr: 0, f: 6, fc: '#6a7076' }); });
def('indD', (p) => { base.corr(p); p.r('#8b939a', .38, 28, 50, 200, S - 50); for (let y = 58; y < S; y += 24) p.shade(-.2, 28, y, 200, 3); p.shade(-.35, 28, 50, 200, 7); });
def('shop', (p) => { p.r('#e8e4da', 1, 0, 0, S, S); p.r('#5d666d', .75, 0, 22, S, 40); p.shade(-.3, 0, 62, S, 8); glass(p, 10, 66, 236, 160, { m: 2, tr: 0, f: 8, fc: '#33383d' }); p.shade(-.18, 0, 226, S, 30); });
def('shut', (p) => { base.plaster(p); const X = 88, Y = 56, W = 80, H = 140; for (const x of [X - 46, X + W + 4]) { p.r('#5c7565', .75, x, Y, 42, H); for (let y = Y + 8; y < Y + H - 6; y += 9) p.shade(-.2, x + 5, y, 32, 4); p.shade(-.25, x + 42, Y + 3, 3, H); } glass(p, X, Y, W, H, { m: 2, tr: 0, f: 6 }); sill(p, X, Y + H, W, 6); });
def('shutD', (p) => { base.plaster(p); const X = 84, Y = 62, W = 88; p.r(trimC, .75, X - 12, Y - 12, W + 24, S); p.r('#6a4a33', .38, X, Y, W, S - Y); p.shade(-.3, X, Y, W, 7); p.shade(-.3, X + W / 2 - 1, Y, 3, S); for (const y of [80, 150]) { p.shade(.1, X + 9, y, 28, 50); p.shade(.1, X + 50, y, 28, 50); } });
const lint = (p, X, Y, W) => { p.r(trimC, .75, X - 12, Y - 20, W + 24, 20); p.shade(-.25, X - 12, Y - 2, W + 24, 3); };
def('sash', (p) => { base.brick(p); const X = 82, Y = 60, W = 92, H = 142; lint(p, X, Y, W); glass(p, X, Y, W, H, { m: 2, tr: 0, mid: 1, f: 6, fc: '#f3f1ea' }); sill(p, X, Y + H, W, 10); });
def('sashD', (p) => { base.brick(p); const X = 80, Y = 34, W = 96; p.r(trimC, .75, X - 14, Y - 12, W + 28, S); glass(p, X, Y, W, 44, { m: 2, tr: 0, f: 6, fc: '#f3f1ea' }); p.r('#2f4a5c', .38, X, Y + 44, W, S); for (const y of [92, 168]) for (const x of [X + 10, X + 52]) { p.shade(-.22, x, y, 34, 58); p.shade(.08, x + 3, y + 3, 28, 52); } });
def('ny', (p) => { base.brick(p); const X = 76, Y = 56, W = 104, H = 150; lint(p, X, Y, W); glass(p, X, Y, W, H, { m: 1, tr: 0, mid: 1, f: 8, fc: '#4b4a47' }); sill(p, X, Y + H, W, 8); });
def('jp', (p) => { base.tile(p); glass(p, 30, 50, 196, 206, { m: 2, tr: 0, f: 8, fc: '#a9afb4' }); });
def('jpB', (p) => { base.tile(p); glass(p, 74, 78, 108, 92, { m: 2, tr: 0, f: 7, fc: '#a9afb4' }); p.r('#c9cdd0', .75, 70, 170, 116, 6); });
def('jpD', (p) => { base.tile(p); p.r('#80868b', .75, 30, 34, 196, 16); p.shade(-.35, 30, 50, 196, 10); glass(p, 44, 60, 168, 196, { m: 2, tr: 0, f: 8, fc: '#8b9196' }); });
def('sid', (p) => { base.siding(p); const X = 82, Y = 66, W = 92, H = 122; surround(p, X, Y, W, H, 9); glass(p, X, Y, W, H, { m: 2, tr: 0, mid: 1, f: 6, fc: '#f3f1ea' }); sill(p, X, Y + H, W, 12); });
def('gar', (p) => { base.plaster(p); p.r('#cfd2d2', .38, 24, 62, 208, S - 62); for (let y = 62; y < S; y += 48) p.shade(-.18, 24, y, 208, 4); p.shade(-.35, 24, 62, 208, 7); });
def('arch', (p) => { base.plaster(p); const X = 86, W = 84, Y = 24, r = 42; const f = (k, b) => (c) => { c.moveTo(X - k, b); c.lineTo(X - k, Y + r); c.arc(X + r, Y + r, r + k, Math.PI, 0); c.lineTo(X + W + k, b); }; p.path(trimC, .75, f(10, 222)); p.path('#d8d2c4', .38, f(0, 214)); p.path('#3f4c57', 0, f(-6, 208)); p.r('#d8d2c4', .38, X + r - 3, Y, 6, 188); p.r('#d8d2c4', .38, X, 100, W, 5); });
def('rClay', (p) => { p.r('#ffffff', 1, 0, 0, S, S); for (let y = 0; y < S; y += 32) for (let i = 0; i < 16; i++) { const g = Math.round(205 + rnd() * 50); p.r(`rgb(${g},${g - 6},${g - 10})`, null, i * 16, y, 16, 32); p.shade(-.20, i * 16, y, 4, 32); p.shade(.14, i * 16 + 7, y, 5, 32); } for (let y = 0; y < S; y += 32) p.shade(-.32, 0, y + 27, S, 5); });
def('rSlate', (p) => { p.r('#ffffff', 1, 0, 0, S, S); for (let j = 0; j < 12; j++) for (let i = -1; i < 9; i++) { const g = Math.round(200 + rnd() * 55); const X = i * 32 + (j & 1 ? 16 : 0), Y = Math.round(j * S / 12), H = Math.round(S / 12); p.r(`rgb(${g},${g},${g + 0})`, null, X, Y, 31, H); p.shade(-.28, X, Y + H - 3, 31, 3); } });
def('rMetal', (p) => { p.r('#ffffff', 1, 0, 0, S, S); for (let x = 0; x < S; x += 64) { p.shade(-.28, x, 0, 4, S); p.shade(.3, x + 4, 0, 3, S); } });
def('rFlat', (p) => { p.r('#f0f0f0', 1, 0, 0, S, S); for (let i = 0; i < 900; i++) p.shade(rnd() > .5 ? -.07 : .08, rnd() * S, rnd() * S, 3, 3); p.shade(-.10, 0, 0, S, 3); p.shade(-.10, 0, 0, 3, S); });

export const BUILDING_LAYERS = Object.keys(L);

export function buildingTexture(THREE, size) {
  const n = LAYERS_DEF.length, out = new Uint8Array(size * size * 4 * n);
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c.getContext('2d', { willReadFrequently: true }); };
  const c = mk(), a = mk(), sc = mk(), sa = mk();
  sc.canvas.width = sc.canvas.height = sa.canvas.width = sa.canvas.height = size;
  LAYERS_DEF.forEach((f, i) => {
    f(P({ c, a }));
    sc.drawImage(c.canvas, 0, 0, size, size); sa.drawImage(a.canvas, 0, 0, size, size);
    const dc = sc.getImageData(0, 0, size, size).data, da = sa.getImageData(0, 0, size, size).data;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const s = (y * size + x) * 4, d = (i * size * size + (size - 1 - y) * size + x) * 4; out[d] = dc[s]; out[d + 1] = dc[s + 1]; out[d + 2] = dc[s + 2]; out[d + 3] = da[s]; }
  });
  const t = new THREE.DataArrayTexture(out, size, size, n);
  t.format = THREE.RGBAFormat; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}
export function buildingMaterial(THREE, tex, detail, lite) { // lite: phones, one ground-texture sample less per pixel
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.userData.u = { uArr: { value: tex }, uDet: { value: detail }, uNight: { value: 0 }, uBounce: { value: 1 }, uSky: { value: new THREE.Color(0x9fc0e6) } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, m.userData.u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 buv; attribute vec4 inf; varying vec2 vB; flat varying vec4 vI; varying vec3 vWp; flat varying vec3 vWn;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vB = buv; vI = inf; vWp = (modelMatrix * vec4(position, 1.0)).xyz; vWn = normalize(mat3(modelMatrix) * normal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
precision highp sampler2DArray; uniform sampler2DArray uArr; uniform sampler2D uDet; uniform float uNight; uniform float uBounce; uniform vec3 uSky;
varying vec2 vB; flat varying vec4 vI; varying vec3 vWp; flat varying vec3 vWn; float wdGlass; vec3 wdRefl; float wdLit; float h1;
float wdH(vec2 p){ p = fract(p * vec2(0.1031, 0.1130) + 0.071); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }`)
      .replace('#include <map_fragment>', `
  vec3 V = cameraPosition - vWp; float dist = length(V); V /= dist;
  vec3 wCol = vColor.rgb * vColor.rgb; float lay = floor(vI.x + 0.5);
  vec4 t0 = texture(uArr, vec3(vB, lay));
  vec3 T = normalize(cross(vec3(0.0, 1.0, 0.0), vWn) + vec3(1e-5, 0.0, 0.0));
  float vn = max(dot(V, vWn), 0.22);
  vec2 off = -vec2(dot(V, T), V.y) / vn * 0.20 * (1.0 - smoothstep(45.0, 90.0, dist)) / max(vI.yz * 0.05, vec2(0.5));
  float open = 1.0 - smoothstep(0.45, 0.62, t0.a);
  vec2 gx = dFdx(vB), gy = dFdy(vB); vec4 t1 = t0; if (open > 0.0 && dist < 90.0) t1 = textureGrad(uArr, vec3(vB + off, lay), gx, gy); // only window pixels nearby look a second time
  float inn = 1.0 - smoothstep(0.45, 0.62, t1.a);
  vec3 wall = t0.rgb * mix(vec3(1.0), wCol, smoothstep(0.76, 0.98, t0.a));
  vec3 rev = wCol * 0.5; // side of the recess
  vec4 tx = mix(t0, t1, open);
  vec3 cIn = mix(rev, t1.rgb, inn);
  vec3 col = mix(wall, cIn, open);
  wdGlass = open * inn * (1.0 - smoothstep(0.08, 0.34, t1.a));
  vec2 cell = floor(vB + off * open);
  h1 = wdH(cell + vI.w * 1.7); float h2 = wdH(cell.yx * 3.1 + vI.w);
  vec2 f = fract(vB + off);
  col = mix(col, vec3(0.74, 0.72, 0.67), wdGlass * step(h1, 0.42) * 0.55 * smoothstep(0.35 + h2 * 0.4, 0.40 + h2 * 0.4, f.y)); // blinds / curtains
  wdLit = step(0.52, h2) * step(0.02, vI.w);
  { vec2 dUv = abs(vWn.y) > 0.6 ? vWp.xz : (abs(vWn.x) > abs(vWn.z) ? vWp.zy : vWp.xy);
    float dk = 1.0 - smoothstep(90.0, 300.0, dist);
    vec3 dT = texture2D(uDet, dUv / 3.0).rgb * 2.0${lite ? '' : ' * mix(vec3(1.0), texture2D(uDet, dUv / 19.0 + 0.37).rgb * 2.0, 0.6)'};
    col *= mix(vec3(1.0), dT, 0.5 * dk * (1.0 - open)); }
  diffuseColor.rgb = col;
  vec3 R = reflect(-V, vWn);
  float sk = smoothstep(0.02, 0.22, R.y + (wdH(floor(vec2(atan(R.x, R.z) * 9.0, vI.w))) - 0.5) * 0.16);
  wdRefl = mix(vec3(0.16, 0.15, 0.14), mix(uSky, uSky * vec3(0.45, 0.62, 0.9), clamp(R.y, 0.0, 1.0)), sk) * (0.16 + 0.62 * pow(1.0 - max(dot(V, vWn), 0.0), 2.5));`)
      .replace('#include <color_fragment>', '')
      .replace('#include <opaque_fragment>', `outgoingLight += diffuseColor.rgb * vec3(0.30, 0.25, 0.19) * uBounce * (1.0 - wdGlass) * (1.0 - abs(vWn.y)); // light bounced off the street
 outgoingLight += wdGlass * (wdRefl * (1.0 - uNight) + uNight * wdLit * mix(vec3(0.75, 0.36, 0.11), vec3(0.72, 0.46, 0.22), fract(h1 * 7.3)) * (0.45 + 0.4 * h1));\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'wdbld6' + (lite ? 'l' : '');
  return m;
}

// lat/lon -> style letter, 0.25 degree cells, 72 N to 56 S. Rows separated by commas; a plain number repeats the row above it.
export const STYLE_GRID = 'e38u616n195e,e38u615n195e,e38u614n196e,e39u613n195e,e39u612n196e,e39u611n196e,e40u609n197e,e40u609n195e,e40u608n195e,e41u605n198e,e41u604n194e,e42u601n77b2n115e,e42u600n77b3n113e,e43u597n77b5n112e,e43u594n79b6n112e,e44u584n86b8n115e,e45u579n89b10n116e,e46u576n90b11n117e,e46u574n91b12n115e,e45u573n93b12n114e,e45u571n95b13n112e,e45u570n95b14n114e,e45u568n97b14n115e,e44u568n98b14n116e,e44u567n99b15n115e,e44u566n99b16n114e,1,e43u566n100b16n114e,e43u565n101b16n115e,e34u573n101b18n114e,e33u574n101b18n116e,e32u574n102b18n116e,e30u575n102b19n115e,e29u576n102b19n116e,e29u575n102b20n118e,e28u576n102b21n119e,e27u576n103b21n119e,e26u577n102b22n118e,e23u579n103b22n117e,e19u583n103b22n115e,e17u584n103b24n112e,e15u586n103b24n111e,e13u587n103b25n109e,e11u589n102b26n107e,e10u590n101b27n105e,e8u592n100b28n103e,e7u592n99b30n103e,e7u592n96b33n103e,e6u593n72b57n91e,e5u594n71b58n86e,e5u594n70b59n77e,e4u594n70b59n77e,e3u595n68b61n75e,e2u596n66b63n75e,u598n64b65n34d1n40e,u598n63b66n31d5n39e,u598n61b68n29d8n37e,u598n60b69n26d12n36e,u597n59b72n23d15n34e,u597n58b73n21d17n34e614u10e2u,u597n57b75n19d18n33e610u,u597n56b77n16d22n31e607u,u597n54b80n14d24n30e605u,u597n53b81d7n6d26n27e607u,u596n53b83d39n19a6e608u,u596n52b84d39n7d4n6a9e606u,u596n50b86d39n7d6n1a12e606u,u596n49b87d17a5d17n6d7a13e606u,u596n48b88d16a8d15a6d6a15e604u,u596n47b89d16a14d1a2d4a8d3a19e603u,u595n47b90d16a63e591u,u595n46b91d16a65e588u,u595n45b92d16a65e588u,u595n44b93d16a66e398k3e185u,u595n43b94d16a67e388k14e183u,u594m2n40b96d16a67e387k21e177u,u592m7n36b97d16a67e385k24e175u,u590m12n32b97d15a67e387k1e1k23e174u,u589m16n28b98d17a64e390k24e173u,u587m21n23b99d16a68e388k24e172u,u585m26n19b99d14a71e388k25e171u,u583m31n15b99f2d14a70e386k27e171u,u582m38n8b99f3d14a71e384k28e170u,u580m46n1b99f4d13a72e383k30e169u,u578m49b98f5d14a72e382k31e167u,u577m51b96f8d13a71e381k32e167u,u575m54b93f12d11a70e382k33e166u,u573m57b81f25d7a70e383k34e165u,u571m60b80f28d3a70e381k38e164u,u570m61b80f30d2a68e375k49e160u,u568m64b68f7b5f34a65e374k54e155u,u566m67b64f12b3f36a1f1a61e258k2e114k55e154u,u565m69b62f56a58e257k4e113k58e151u,u563m71b60f57a58e257k5e112k59e151u,u561m74b57f58a59e254k11e109k60e12k4e134u,u560m76b54f60a61e251k13e107k10e1k50e9k7e133u,u558m79b51f62a61e251k16e105k1e4k2e5k49e6k9e133u,u558m80b48f63a59e254k19e116k62e133u,u558m81b40m8f60a61e255k18e117k59e134u,u557m83b29m20f57a61e245k1e9k20e117k58e134u,u557m84b21m28f55a19m5a37e246k6e1k24e117k56e134u,u556m86b13m36f53a18m10a33e246k33e108k6e1k57e24j2e108u,u556m87b5m45f51a1f2a14m12a12m2a18e245k33e106k67e23j5e106u,u556m140f51a5m2a2m17a10m5a9e253k33e102k70e24j6e104u,u555m144f48m8a1m18a9m7a4m1e255k33e102k69e24j8e14j1e88u,u555m150f42m27a7m14e254k33e101k71e24j14e7j2e88u,u555m152f41m39e1m8e255k32e95k74e25j16e5j3e87u,u554m155f37m37e12m1e246k7e1k35e92k69e4k2e25j25e86u,u554m156f37m35e259k54e71k6e3k69e33j25e85u,u553m157f37m37e257k56e69k78e32j26e85u,u553m158f9m64e257k57e68k79e30j27e85u,u553m159f8m65e257k59e66k78e29j28e84u,u552m161f7m66e256k60e66k77e28j28e85u,u552m161f7m68e7m2e48m1e197k60e64k78e27j29e1j1e83u,u552m162f6m69e5m4e46m8e7m7e177k60e61k81e26j32e82u,u551m164f5m70e3m7e41m27e174k62e59k82e25j34e81u,u551m168f1m71e2m7e40m30e172k63e57k82e26j34e81u,u550m241e2m7e38m36e167k74e3k4e37k83e27j36e79u,u550m241e2m7e36m41e164k86e22k95e24j37e79u,u550m241e1m10e33m45e1m2e158k89e14k101e23j38e78u,u549m253e24m6e1m52e153k95e9k104e22j38e78u,u549m252e24m61e149k104e1k106e21j40e77u,u549m252e12m6e5m68e141k214e20j40e77u,u548m254e6m1e1m83e139k216e19j41e76u,u548m255e2m89e133k221e18j42e77u,u548m346e127k1e4k222e17j44e76u,u547m347e125k3e2k225e14j46e76u,u547m348e122k232e12j49e75u,u547m351e117k236e8j51e75u,u546m352w1e11w2e104k237e4j54e74u,u546m350w4e9w3e102k239j58e74u,u546m351w4e6w6e102k238j59e73u,u545m352w7e1w6e12w2e90k237j60e73u,u545m352w16e8w4e94k233j61e72u,u545m353w28e76w3e14k232j62e72u,u544m353w30e18w4e53w3e14k232j63e71u,u544m354w31e11w11e50w5e14k230j64e71u,u544m354w34e7w17e45w5e14k229j66e70u,u543m345w1m1w3m2w2m2w35e3w20e25w3e1w2e1w1e8w7e7w2e3w1e2k229j66e71u,u543m338w78e20w12e2w12e6w8k229j68e70u,u543m323w2m3w3m6w80e19w27e2w14k226j68e70u,u542m324w98e14w46k223j69e70u,u542m324w98e14w46k222j71e69u,u542m323w99e12w48k221j73e68u,u541m319w105e8w53k217j76e67u,u541m319w105e7w57k214j77e66u,u541m319w108e3w61k210j79e66u,u540m252w7m61w172k209j81e65u,u540m251w15m55w172k204j86e64u,u540m232w1m16w19m58w169k201j88e63u,u539m232w5m7w27m56w170k199j90e62u,u539m229w44m54w169k199j91e63u,u539m229w47m24w2m24w170k198j94e61u,u538m229w50m18w8m21w171k197j96e60u,u538m229w57m1w20m18w173k195j98e59u,u538m228w84m13w174k194j100e57u,u537m229w87m10w174k194j102e56u,u250l11u276m229w87m9w175k193j107e52u,u248l15u274m228w89m8w172k1w1k194j110e49u,u248l18u270m227w92m7w173k194j115e43w6u,u248l22u17l7u242m226w93m7w173k194j118e38w14u,u247l25u15l8u241m225w94m7w173k194j121e32w24u,u247l49u239m226w95m6w174k192j124e27w32u,u246l51u238m226w96m5w176k190j127e22w38u,u238l61u236m226w96m4w180k187j129e17w44u,u235l65u118l1u115m226w97m4w181k186j132e12w49u,u231l70u109l17u107m225w99m3w182k2w3k179j135e8w54u,u228l73u107l25u1l1u99m223w101m2w189k177j135w4e2w61u,u224l78u7l5u94l28u97m225w101m1w191k173j135w72u,u222l81u6l6u92l30u96m225w101m1w193k170j134w77u,u219l86u3l8u91l31u95m225w296k1w1k42w1k3w3k118j132w82u,u217l100u89l33u95m225w298k39w10k116j130w,u215l103u87l34u95m225w299k37w11k116j128w,u212l107u86l35u94m225w302k31w14k115j127w,u210l109u85l37u91l2m225w304k16w2k11w20k108j126w,u207l113u84l38u85l8m224w304k1w1k1w1k6w2k2w8k5w22k108j123w,u205l115u83l40u79l14m223w316k2w10k1w25k106j122w,u202l120u81l40w1u73l20m147w1m74w316k1w39k102j122w,u200l122u80l40w3u67l25m147w1m73w357k101j121w,u197l125u80l39w6u60l31m138w1m5w5m72w356k100j119w,u195l128u79l39w7u54l37m48w20m67w14m71w356k99j118w,u192l131u79l38w10u47l42m43w26m66w17m68w356k99j116w,u190l135u77l38w11u42l47m38w32m63w19m65w358k98j115w,u187l142u73l37w14u35l53m34w36m60w23m63w357k99j112w,u185l160u28l3u27l36w15u27w5l56m29w42m58w24m63w357k98j110w,u182l165u24l8u24l35w18u6w24l56m25w47m57w26m62w354k99j109w,u180l168u18l15u22l34w48l58m20w53m54w29m61w352k100j107w,u177l172u4l31u18l35w48l59m15w58m53w30m60w351k101j105w,u175l210u17l34w48l60m12w63m50w33m58w351k100j103w,u173l213u16l34w18l1w29l61m7w68m48w35m58w349k101j101w,u173l214u15l33w18l2w28l63m2w74m45w38m61w345k100j99w,u174l215u11l35w17l2u1w28l63w77m43w40m60w344k2w3k96j97w,u174l260w17l3u1w27l64w79m39w44m59w348k96j94w,u174l259w17l4u1w27l64w80m38w46m57w348k96j92w,u174l259w16l4u2w26l66w80m36w48m55w350k24w1k70j90w,u175l257w16l5u2w26l66w80m36w49m52w354k21w4k68j88w,u175l257w15l6u2w25l67w81m35w51m49w355k11w1k4w1k1w1k1w9k65j85w,u175l256w14l7u3w25l67w82m34w52m46w356k12w2k1w15k65j82w,u175l256w13l8u3w24l53f1l14w83m33w54m42w358k9w21k65w1j79w,u176l254w13l9u4w23l51f1l16w83m32w57m39w362k6w21k62w6j75w,u176l253w13l9u5w22l49f2l18w84m30w59m36w364k6w22k59w10j71w,u176l253w11l11u5w22l46f3l20w85m23w1m4w62m32w366k2w3k1w26k54w12j68w,u176l254w9l12u5w21l44f4l22w176m29w373k1w26k53w15j63w,u177l254w5l14u7w20l42f5l24w177m26w402k51w18j59w,u177l273u7w19l40f6l26w177m24w404k50w21j55w,u177l215w11l47u7w19l37f7l28w179m21w406k47w24j52w,u177l214w13l46u7w18l35f8l29f1w180m19w406k39w4k2w28j48w,u178l211w16l44u9w17l33f8l30f2w182m16w406k39w36j45w,u178l210w17l44u9w16l31f10l30f4w184m12w406k39w39j41w,u178l208w19l44u9w16l28f11l31f5w184m11w406k39w42j37w,u178l207w20l44u10w14l26f12l32f7w183m7w409k39w45j33w,u179l205w20l45u10w14l24f12l33f8w183m1w415k38w48j24w,u179l204w20l46u10w13l22f14l32f11w599k36w53j19w,u179l205w18l47u9w14l19f15l33f12w599k35w60j11w,u180l205w16l46u12w12l17f16l34f14w598k34w65j5w,u180l206w14l47u12w5d1w6l15f16l35f15w598k33w,u180l207w12l47u13w5d4w3l12f17l36f17w598k31w,u180l208w11l47u12w6d5l11f19l35f19w600k28w,u181l209w9l47u12w6d4l10f19l36f20w601k26w,u181l211w6l48u11w7d3l9f19l37f22w602k24w,u181l213w4l48u11w7d2l8f19l38f23w604k22w,u181l215w1l48u12w7d1l7f19l39f25w605k19w,u182l263u12w7d1l6f18l39f27w608k16w,u182l263u11w7d1l6f18l39f29w610k13w,w2u180l263u11w7l5f19l39f30w613k9w,w4u178l263u11w7l3f6l5f9l39f32w616k5w,w6u177l262u11w7l2f5l7f8l39f33w619k2w,w8u175l263d4u5w8f5l7f9l38f34l2w,w10u173l263d8u1w7f4l7f10l38f34l3w,w13u171l262d10w6f1l9f10l38f34l5w,w15u169l262d12l12f11l37f35l6w,w17u167l262d11l22f1l37f35l8w,w19u165l262d11l59f35l9w,w21u164l260d11l59f35l11w,w23u162l260d11l57f36l12w,w25u160l260d10l57f36l14w,w28u157l260d10l56f36l15w,w30u21w20u114w1l259d9l56f36l17w,w75u108w5l257d9l56f35l18w,w79u102w9l256d7l57f34l20w,w84u95w13l254d6l57f34l21w,w88u89w16l255d2l59f33l23w,w92u83w19l315f32l25w,w96u78w21l314f31l28w,w100u72w24l312f31l30w,w104u66w27l311f30l32w,w108u60w30l310f29l34w,w113u53w33l309f28l36w,w120u44w36l307f28l38w,w127u35w39l306f27l41w,w134u27w41l305f26l43w,w141u18w44l304f25l45w,w148u9w47l302f25l47w,w205l301f24l49w,w206l300f23l51w,w207l299f22l54w,w208l297f22l56w,w209l296f21l58w,w210l295f20l60w,w211l294f19l62w,w211l293f19l64w,w212l292f18l67w,w213l291f17l69w,w214l290f16l71w,w215l289f15l74w,w216l288f14l77w,w217l286f14l79w,w218l284f14l82w,w219l283f13l85w,w220l282f12l88w,w221l281f11l91w,w222l281f10l92w,w223l281f8l95w,w224l280f8l97w,w225l279f7l100w,w226l277f7l103w,w227l276f7l105w,w228l274f7l107w,w229l273f2l3f1l110w,w230l389w,w231l389w,w232l389w,w233l389w512k2w,w234l389w,w235l389w,w236l388w,w237l387w,w238l386w,w239l385w,w240l383w,w241l382w,w242l381w,w243l380w,w244l379w,w245l378w,w246l377w,w247l376w,w248l374w,w250l372w,w251l371w,w252l370w,w253l369w,w254l368w,w255l367w,w256l366w,w257l365w,w256l366w,5,w256l365w,w255l366w,w25o10w220l366w,w23o42w190l366w,w22o43w190l366w,w20o45w190l366w,w18o48w189l366w,w16o50w189l366w,w14o52w188l367w,w13o53w188l367w,w12o55w187l367w,w13o54w187l367w,w14o53w187l367w629o6w4o3w,w15o52w187l367w627o17w,w17o51w186l367w618o2w4o23w19o2w,w18o50w185l368w615o35w14o7w,w19o49w185l368w285m1w327o39w11o11w,w20o48w185l368w285m1w326o42w8o15w,w22o47w184l368w284m2w325o44w6o18w,w23o41w189l368w283m3w324o46w3o21w,w30o26w197l368w282m4w323o72w,w34o14w205l368w281m5w319o76w,w39o1w212l369w281m6w316o79w,w252l369w280m6w315o81w,w252l369w279m7w314o83w,w252l369w278m8w314o85w,w252l369w277m9w313o87w,w252l369w277m8w314o89w,w252l369w276m9w312o93w,w251l371w274m10w311o95w,w251l371w273m10w311o98w,w251l371w273m10w309o101w,w251l371w272m9w295o8w6o104w,w251l371w274m4w294o123w,w251l371w569o126w,w251l371w547o150w,w250l372w542o156w,w250l372w541o159w,w250l372w539o162w,w250l372w538o165w,w250l372w537o168w,w250l372w536o171w,w249l373w316m2w217o174w,w249l373w315m3w215o178w,w249l373w314m5w213o180w,w249l374w312m6w211o184w,w249l374w311m7w210o186w,w249l374w310m9w208o187w,w249l374w309m10w206o190w,w248l375w309m11w204o191w,w248l375w308m12w203o192w,w248l375w307m13w201o195w,w248l375w307m14w199o196w,w248l375w306m15w197o198w,w248l375w306m15w196o199w,w248l376w305m16w193o202w,w247l377w304m17w192o203w,w247l378w303m17w190o206w,w247l378w303m18w188o208w,w247l378w303m18w186o211w,w247l379w301m20w185o212w,w247l379w301m20w184o213w,w247l379w301m21w182o215w,w246l381w300m21w181o217w,w246l381w300m22w179o219w,w246l382w299m22w179o220w,w246l382w299m22w178o221w,w246l382w299m23w176o223w,w246l383w298m23w175o225w,w246l383w298m24w173o227w,w245l385w297m24w172o229w,w245l385w298m24w171o230w,w245l386w297m24w170o231w,w245l386w297m25w168o233w,w245l387w296m25w167o235w,w245l387w297m24w166o237w,w245l387w297m25w164o239w,w244l388w297m25w164o240w,w244l388w298m25w162o242w,w244l388w298m25w161o244w,w244l388w298m26w159o246w,w244l388w299m25w158o247w,w244l388w299m25w157o249w,w244l388w300m25w155o250w,w243l390w299m25w155o251w,w243l390w299m26w153o252w,w243l390w300m25w152o253w,w243l390w300m26w150o254w,w243l390w301m25w149o255w54o2w,w243l390w301m25w148o256w53o11w,w243l390w301m26w147o256w52o,w242l391w302m25w146o257w51o,w242l391w302m26w144o258w50o,w242l391w303m25w143o259w48o,w242l392w302m26w141o260w47o,w242l392w303m25w140o261w46o,w242l392w303m25w139o262w45o,w242l392w303m26w138o262w44o,w241l393w304m25w137o263w43o,w241l393w304m26w135o264w42o,w241l393w305m25w134o265w41o,w241l394w304m26w132o266w39o,w241l394w305m25w131o267w38o,w241l394w305m25w131o267w37o,w241l394w305m26w129o268w36o,o10w230l395w306m25w128o269w35o,o26w214l395w306m26w126o270w34o,o44w196l396w306m25w125o271w33o,o52w188l396w306m26w123o272w31o,o53w187l396w307m25w122o274w29o,o55w185l396w307m25w122o274w28o,o56w184l396w307m26w120o275w27o,o57w182l397w308m25w119o276w26o,o59w180l398w314m19w117o277w25o,o60w179l398w320m13w116o278w24o,o61w178l398w326m7w115o280w22o,o63w176l398w448o280w20o,o64w175l398w447o281w19o,o66w172l394w451o282w18o,o67w171l387w458o282w17o,o68w170l380w466o281w16o,o70w168l374w472o282w14o,o71w167l366w481o281w6o,o72w166l360w487o,o74w164l355w492o,o75w162l350w499o,o77w160l344w505o,o78w159l340w510o,o79w158l338w512o,o81w156l335w516o,o82w155l333w518o,o83w154l331w521o,o85w151l330w523o,o86w150l329w525o,o88w148l327w527o,o89w147l325w530o,o90w146l323w532o,o92w144l321w534o,o93w143l320w536o,o95w140l319w538o,o96w139l317w541o,o97w138l315w543o,o99w136l314w545o,o100w135l313w546o,o102w133l311w549o,o103w132l310w550o,o104w130l310w552o,o106w128l308w554o,o107w127l307w556o,o109w125l306w557o,o110w124l305w558o,o111w123l303w561o,o113w121l302w562o,o114w119l302w564o,o116w117l301w565o,o117w116l300w567o,o119w114l299w568o,o120w113l299w569o,o121w112l299w569o,o123w110l298w571o,o124w108l299w571o,o125w107l299w572o,o126w106l299w572o,1,o127w105l299w573o,1,o128w104l299w574o,o129w102l299w575o,o129w102l299w576o,o130w101l299w576o,o131w100l299w577o,1,o132w99l299w578o,o132w98l300w578o,o133w97l300w578o,o134w96l299w580o,1,o135w95l299w581o,o136w94l299w581o,o136w94l299w582o,o137w92l300w582o,o137w92l300w583o,o138w91l300w583o,o139w90l299w585o,1,o140w89l299w585o,o141w88l299w586o,o141w87l300w586o,o142w86l300w587o,1,o143w85l300w588o,o144w84l299w589o,o144w84l299w590o,1,o145w82l300w591o,1,o146w81l300w591o,o146w81l300w592o,1,o147w80l300w593o';

export function bldMesher(layerNames, grid, geo) {
  const L = {}; layerNames.forEach((n, i) => { L[n] = i; });
  const clipEar = geo.earClip, bridge = geo.bridge, inside = geo.inside, obbOf = geo.obb, CHURCH = 0xd4c4a8;
  const inHole = (b, h) => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < h.length; i += 2) { x0 = Math.min(x0, h[i]); x1 = Math.max(x1, h[i]); z0 = Math.min(z0, h[i + 1]); z1 = Math.max(z1, h[i + 1]); } return x0 >= b.x0 && x1 <= b.x1 && z0 >= b.z0 && z1 <= b.z1 && inside(b.p, h[0], h[1]); };
  const KEY = { a: 'at', b: 'uk', d: 'nl', f: 'fr', n: 'no', e: 'ee', m: 'med', u: 'us', j: 'jp', k: 'as', o: 'au', l: 'la', w: 'ww' };
  let gridRows = null;
  function region(lat, lon) {
    if (lat > 40.48 && lat < 40.93 && lon > -74.28 && lon < -73.68) return 'ny';
    if (!gridRows) { gridRows = []; for (const s of grid.split(',')) { if (/^\d+$/.test(s)) for (let k = +s; k > 0; k--) gridRows.push(gridRows[gridRows.length - 1]); else gridRows.push(s); } }
    const s = gridRows[Math.max(0, Math.min(gridRows.length - 1, Math.floor((72 - lat) * 4)))], x = (((lon + 180) % 360 + 360) % 360) * 4;
    let at = 0; for (const m of s.matchAll(/([a-z])(\d*)/g)) { at += m[2] ? +m[2] : 1e9; if (x < at) return KEY[m[1]] || 'ww'; }
    return 'ww';
  }
  // key: at Austria/Germany/Czechia/Switzerland/Poland/Hungary, uk Britain/Ireland, nl Low Countries/Denmark, fr France, no Nordics,
  // ee Eastern Europe, med Mediterranean, ny New York City, us USA/Canada, au Australia/New Zealand, jp Japan, as Korea/China/Taiwan,
  // la Latin America, ww everywhere else (neutral). `h...` fields are for detached houses where they differ from town buildings.
  const RG = {
    at: { wall: [0xecdcb8, 0xe3c486, 0xded0b8, 0xd6c9b0, 0xe8ccb8, 0xc9cfb6, 0xe0b48e, 0xf0e8d6, 0xc6c9c4, 0xe6d09c], roof: [0xa06e5a, 0x92604e, 0xa87c66, 0x85594a, 0x6e6863, 0x9a6a55], roofL: 'rClay', pitch: 38, old: 'g', oldShare: .72, house: 'shut0', chim: 1, dorm: .45 },
    uk: { wall: [0xc99e8b, 0xcfab95, 0xd9c5a4, 0xbd9282, 0xdecdb0, 0xc9a390], roof: [0x7b818b, 0x868a91, 0x72777f, 0x8f7264], roofL: 'rSlate', pitch: 40, old: 'sash', oldShare: .85, house: 'sash', chim: 2, dorm: .15, smallRow: 180, brick: 1 },
    nl: { wall: [0xbd8672, 0xc79680, 0xb07c6a, 0xd2b59c, 0xe0d8c8, 0xc08d78], roof: [0xa06e5a, 0x92604e, 0x72777f, 0x7b6a62], roofL: 'rClay', pitch: 42, old: 'sash', oldShare: .8, house: 'sash', chim: 1, dorm: .3, smallRow: 160, brick: 1 },
    fr: { wall: [0xeae0ca, 0xe4d8bf, 0xf0e9da, 0xddd0b8, 0xe8dcc8, 0xd8cfbe], roof: [0x7d858d, 0x878e95, 0x737a83, 0x8f7264], roofL: 'rSlate', pitch: 46, old: 'g', oldShare: .75, house: 'shut', chim: 2, dorm: .65 },
    no: { wall: [0xe3c98c, 0xe8d8b4, 0xd9a98c, 0xe6e2d8, 0xcdb99a, 0xc9cfc6], hWall: [0xa65a4c, 0xf0ece2, 0xe6d3a0, 0xb0685a, 0x9fb0b8, 0xd8c58e], roof: [0x5f6368, 0x6e6863, 0x92604e, 0x7a7f86], roofL: 'rClay', pitch: 34, old: 'g', oldShare: .45, house: 'sid', chim: 1, dorm: .2 },
    ee: { wall: [0xe2d3ae, 0xd9cdb6, 0xe8d9c0, 0xcfd0c8, 0xe0bf9a, 0xd4d8c4, 0xe6cdb8], roof: [0x8a8f92, 0x7d6a60, 0x9a6a55, 0x74857a], roofL: 'rMetal', pitch: 32, old: 'g', oldShare: .4, house: 'shut0', chim: 1, dorm: .1 },
    med: { wall: [0xf3efe6, 0xecd9a9, 0xe3b9a2, 0xf1e6d2, 0xd9ab6c, 0xdfe3df, 0xe9cdbd], roof: [0xb08066, 0xba8c70, 0xa5745a], roofL: 'rClay', pitch: 22, old: 'shut', oldShare: .8, house: 'shut', chim: 1, dorm: 0 },
    ny: { wall: [0xc68b77, 0xcc9e84, 0xac8875, 0xdcc8a6, 0xcba28a, 0xd2c2ac], roof: [0x9b9890, 0xaaa59a, 0x8d8b85], roofL: 'rFlat', pitch: 0, old: 'ny', oldShare: .85, house: 'ny', chim: 0, dorm: 0, tank: .35, cornCol: 0x8d8073, allOld: 1, hPitch: 32, hHouse: 'sid', hWall: [0xe9e5da, 0xd8d3c4, 0xb9c4c8, 0xd9cba6, 0xc4b8a6], hRoof: [0x6d6a68, 0x7a7470, 0x5f6268] },
    us: { wall: [0xc9a08c, 0xd8c8ae, 0xcbb49c, 0xe0d8c8, 0xb99a88, 0xcfcabf], roof: [0x9b9890, 0xaaa59a, 0x8d8b85], roofL: 'rFlat', pitch: 0, old: 'ny', oldShare: .45, house: 'sid', chim: 0, dorm: 0, cornCol: 0x8d8073, hPitch: 30, hHouse: 'sid', hWall: [0xe9e5da, 0xd8d3c4, 0xb9c4c8, 0xd9cba6, 0xc4b8a6, 0xa9b3a4], hRoof: [0x6d6a68, 0x7a7470, 0x5f6268, 0x7d6a60] },
    au: { wall: [0xd9c5a4, 0xe6dfd0, 0xc9a390, 0xcfc6b6, 0xddd3c0], roof: [0x9b9890, 0xaaa59a, 0x8d8b85], roofL: 'rFlat', pitch: 0, old: 'sash', oldShare: .3, house: 'shut0', chim: 0, dorm: 0, hPitch: 24, hHouse: 'shut0', hWall: [0xc9a08c, 0xe4dccb, 0xd6b79c, 0xeae6dc], hRoof: [0x9a6a55, 0x7d858d, 0x8a5f50, 0x9ea3a4], hRoofL: 'rClay' },
    jp: { smallRow: 140, wall: [0xe6e2d9, 0xd2cdc3, 0xbdb6aa, 0xdad3c6, 0xa99f91, 0xf0eee8, 0xb4aea4, 0xd2c3ae], roof: [0x787f8a, 0x868a90, 0x6d727c, 0x8c7d72], roofL: 'rSlate', pitch: 26, old: 'jp', oldShare: 0, house: 'jpH', chim: 0, dorm: 0, tiled: 1 },
    as: { wall: [0xe4e0d8, 0xd8d2c6, 0xccc8c0, 0xe0cdb6, 0xd2c0ae, 0xc6ccd0], roof: [0x787f8a, 0x6d727c, 0x7c7468], roofL: 'rFlat', pitch: 0, old: 'jp', oldShare: 0, house: 'jpH', chim: 0, dorm: 0, hPitch: 22, hHouse: 'jpH' },
    la: { wall: [0xf0e6d2, 0xe6c894, 0xdfae92, 0xc8d4cc, 0xe9d6c4, 0xb9cbd6, 0xe3bd9c], roof: [0xb08066, 0xa5745a, 0x9c9a94], roofL: 'rFlat', pitch: 0, old: 'shut', oldShare: .35, house: 'shut0', chim: 0, dorm: 0, hPitch: 18, hHouse: 'shut0', hRoofL: 'rClay' },
    ww: { wall: [0xe8dcc4, 0xdccbab, 0xf0eadd, 0xd6c6ae, 0xe2d2bc, 0xcfc8bb], roof: [0x9c9a94, 0xaaa69c], roofL: 'rFlat', pitch: 0, old: 'shut0', oldShare: .3, house: 'shut0', chim: 0, dorm: 0 }
  };
const SETS = { // layers: ground, door, first upper, middle, top, rear, blank ; bay width, ground + upper storey
  g: { g: 'gG', d: 'gD', u: 'gP', m: 'gA', t: 'gB', r: 'pw', b: 'plaster', bw: 2.9, corn: 1, course: 1, base: 'rust' },
  pw: { g: 'pw', d: 'pwD', u: 'pw', m: 'pw', t: 'pw', r: 'pw', b: 'plaster', bw: 3.2 },
  mo: { g: 'mo', d: 'pwD', u: 'mo', m: 'mo', t: 'mo', r: 'mo', b: 'plaster', bw: 3.3, balc: 'col', bal: 'moB' },
  of: { g: 'cw', d: 'pwD', u: 'of', m: 'of', t: 'of', r: 'of', b: 'panel', bw: 3.4 },
  cw: { g: 'cw', d: 'pwD', u: 'cw', m: 'cw', t: 'cw', r: 'cw', b: 'panel', bw: 3.0 },
  ind: { g: 'corr', d: 'indD', u: 'ind', m: 'ind', t: 'ind', r: 'ind', b: 'corr', bw: 5 },
  shut: { g: 'shut', d: 'shutD', u: 'shut', m: 'shut', t: 'shut', r: 'shut', b: 'plaster', bw: 3.1, corn: .6 },
  shut0: { g: 'gB', d: 'shutD', u: 'gB', m: 'gB', t: 'gB', r: 'gB', b: 'plaster', bw: 3.2 },
  sash: { g: 'sash', d: 'sashD', u: 'sash', m: 'sash', t: 'sash', r: 'sash', b: 'brick', bw: 2.6, corn: .4 },
  ny: { g: 'ny', d: 'sashD', u: 'ny', m: 'ny', t: 'ny', r: 'ny', b: 'brick', bw: 2.7, corn: 1.3, course: 1 },
  jp: { g: 'jpB', d: 'jpD', u: 'jp', m: 'jp', t: 'jp', r: 'jpB', b: 'tile', bw: 3.4, balc: 'run' },
  jpH: { g: 'jpB', d: 'jpD', u: 'jpB', m: 'jpB', t: 'jpB', r: 'jpB', b: 'siding', bw: 3.2 },
  sid: { g: 'sid', d: 'sashD', u: 'sid', m: 'sid', t: 'sid', r: 'sid', b: 'siding', bw: 3.0 },
  gar: { g: 'plaster', d: 'gar', u: 'plaster', m: 'plaster', t: 'plaster', r: 'plaster', b: 'plaster', bw: 3 },
  arch: { g: 'arch', d: 'gD', u: 'arch', m: 'arch', t: 'arch', r: 'arch', b: 'plaster', bw: 3.6, corn: .8 }
};
const T_HOUSE = /^(house|detached|semidetached_house|terrace|bungalow|farm|cabin|static_caravan|allotment_house|villa)$/, T_GAR = /^(garage|garages|shed|hut|carport|farm_auxiliary|barn|roof|service)$/,
  T_IND = /^(industrial|warehouse|manufacture|hangar|depot)$/, T_COM = /^(office|commercial|retail|supermarket|hotel)$/, T_PUB = /^(school|hospital|public|civic|university|government|college|train_station|kindergarten)$/, T_CH = /^(church|chapel|cathedral|monastery|temple|mosque|synagogue)$/;
const H3 = (s, k) => { const v = Math.sin(s * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); }; // same numbers for every piece of one OSM building
const lin = (c) => { const f = (v) => { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return [f((c >> 16) & 255), f((c >> 8) & 255), f(c & 255)]; };
const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
function calm(c) { // tagged colours keep their hue but lose the neon: saturation <= .42, value .34-.94
  let r = (c >> 16 & 255) / 255, g = (c >> 8 & 255) / 255, b = (c & 255) / 255; const M = Math.max(r, g, b), m = Math.min(r, g, b), s = M ? (M - m) / M : 0, V2 = Math.min(.94, Math.max(.34, M)), k = s > .42 ? .42 / s : 1;
  const f = (v) => Math.round(255 * V2 * (1 - (1 - (M ? v / M : 1)) * k)); return f(r) << 16 | f(g) << 8 | f(b);
}
// rows: this tile's OSM rows; ctx: rows of the neighbouring tiles (looked at, not drawn); ov: raised pieces [y0, y1, colour, outline]
  // (upper parts of towers, the piece of a house above a passage); holes: courtyards.
  // vertices go straight into typed buffers that are kept between tiles (the plain-array version took twice as long)
  const mkA = () => ({ n: 0, m: 0, cap: 0, icap: 0 }), bufs = [mkA(), mkA()], AT = { pos: [Float32Array, 3], nor: [Int8Array, 4], col: [Uint8Array, 4], uv: [Float32Array, 2], inf: [Uint8Array, 4], bid: [Uint32Array, 1] };
  const grow = (A) => { A.cap = Math.max(8192, A.cap * 2); for (const k in AT) { const o = A[k], a = A[k] = new AT[k][0](A.cap * AT[k][1]); if (o) a.set(o); } };
  const growI = (A) => { A.icap = Math.max(16384, A.icap * 2); const o = A.idx; A.idx = new Uint32Array(A.icap); if (o) A.idx.set(o); };
  const fin = (A) => { const o = {}; for (const k in AT) o[k] = A[k] ? A[k].slice(0, A.n * AT[k][1]) : new AT[k][0](0); o.idx = A.idx ? A.idx.slice(0, A.m) : new Uint32Array(0); return o; };
  const c8 = (v) => (v >= 1 ? 255 : v <= 0 ? 0 : Math.round(Math.sqrt(v) * 255));
  function build(rows, ctx, ov, regionId, roads, holesAll) {
  const rg = RG[regionId] || RG.ww;
  const [B, D] = bufs; B.n = B.m = D.n = D.m = 0; let A = B; const foot = [], tops = [], deck = [], footOf = new Map(); // tops: wall height per footprint, keeps low houses out of the hill (drapeBuildingGeometry)
  let sd = 0, bw_ = 3, fh_ = 3, bid = -1;
  const V = (p, nx, ny, nz, c, u, v, l) => { if (A.n >= A.cap) grow(A); const i = A.n++, a = i * 3, q = i * 4; const P = A.pos, N = A.nor, C = A.col, I = A.inf;
    P[a] = p[0]; P[a + 1] = p[1]; P[a + 2] = p[2]; N[q] = nx; N[q + 1] = ny; N[q + 2] = nz; C[q] = c8(c[0]); C[q + 1] = c8(c[1]); C[q + 2] = c8(c[2]); C[q + 3] = 255; A.uv[i * 2] = u; A.uv[i * 2 + 1] = v;
    I[q] = l; I[q + 1] = Math.min(255, Math.round(bw_ * 20)); I[q + 2] = Math.min(255, Math.round(fh_ * 20)); I[q + 3] = sd; A.bid[i] = bid; };
  const T3 = (a, b, c) => { if (A.m + 3 > A.icap) growI(A); A.idx[A.m++] = a; A.idx[A.m++] = b; A.idx[A.m++] = c; };
  // quad a(b.left) b(b.right) c(t.right) d(t.left) as seen from outside
  const quad = (a, b, c, d, cb, ct, u0, v0, u1, v1, l) => {
    const px = b[0] - a[0], py = b[1] - a[1], pz = b[2] - a[2], qx = d[0] - a[0], qy = d[1] - a[1], qz = d[2] - a[2], rx = c[0] - a[0], ry = c[1] - a[1], rz = c[2] - a[2];
    let nx = py * qz - pz * qy, ny = pz * qx - px * qz, nz = px * qy - py * qx, k = Math.sqrt(nx * nx + ny * ny + nz * nz);
    if (k < 1e-5) { nx = py * rz - pz * ry; ny = pz * rx - px * rz; nz = px * ry - py * rx; k = Math.sqrt(nx * nx + ny * ny + nz * nz); }
    if (k < 1e-5) { nx = ry * qz - rz * qy; ny = rz * qx - rx * qz; nz = rx * qy - ry * qx; k = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; }
    k = 127 / k; nx = Math.round(nx * k); ny = Math.round(ny * k); nz = Math.round(nz * k);
    const q0 = A.n; V(a, nx, ny, nz, cb, u0, v0, l); V(b, nx, ny, nz, cb, u1, v0, l); V(c, nx, ny, nz, ct, u1, v1, l); if (c === d) { T3(q0, q0 + 1, q0 + 2); return; } V(d, nx, ny, nz, ct, u0, v1, l); if (a !== b) T3(q0, q0 + 1, q0 + 2); T3(q0, q0 + 2, q0 + 3);
  };
  const box = (cx, cz, ux, uz, a, b, y0, y1, c, l, top) => { const q = [[-a, -b], [a, -b], [a, b], [-a, b]].map(([s, t]) => [cx + ux * s - uz * t, cz + uz * s + ux * t]);
    for (let i = 0; i < 4; i++) { const p = q[i], r = q[(i + 1) % 4]; quad([r[0], y0, r[1]], [p[0], y0, p[1]], [p[0], y1, p[1]], [r[0], y1, r[1]], c, c, 0, 0, i & 1 ? b * .6 : a * .6, (y1 - y0) / 3, l); }
    quad([q[3][0], y1, q[3][1]], [q[2][0], y1, q[2][1]], [q[1][0], y1, q[1][1]], [q[0][0], y1, q[0][1]], top || c, top || c, 0, 0, a, b, L.plaster); };
  const area = (p) => { let s = 0; for (let i = 0, n = p.length / 2; i < n; i++) { const j = (i + 1) % n; s += p[i * 2] * p[j * 2 + 1] - p[j * 2] * p[i * 2 + 1]; } return s / 2; };
  const offset = (p, d) => { // per-edge outward offsets, mitred
    const n = p.length / 2, o = []; const e = []; for (let i = 0; i < n; i++) { const j = (i + 1) % n, dx = p[j * 2] - p[i * 2], dz = p[j * 2 + 1] - p[i * 2 + 1], l = Math.hypot(dx, dz) || 1; e.push([dx / l, dz / l]); }
    for (let i = 0; i < n; i++) { const h = (i + n - 1) % n, a = e[h], b = e[i], da = d[h], db = d[i], x = p[i * 2], z = p[i * 2 + 1], cr = a[0] * b[1] - a[1] * b[0];
      if (Math.abs(cr) < .12) { const k = (da + db) / 2; o.push(x + (a[1] + b[1]) / 2 * k, z - (a[0] + b[0]) / 2 * k); }
      else { let t = (db - da * (a[0] * b[0] + a[1] * b[1])) / cr; t = -t; // point = x + na*da + a*t with n_b·(…) = db
        const na = [a[1], -a[0]], nb = [b[1], -b[0]]; const den = a[0] * nb[0] + a[1] * nb[1]; t = (db - da * (na[0] * nb[0] + na[1] * nb[1])) / den; const m = 3 * Math.max(Math.abs(da), Math.abs(db)) + .01; t = Math.max(-m, Math.min(m, t)); o.push(x + na[0] * da + a[0] * t, z + na[1] * da + a[1] * t); } }
    return o; };
  const segX = (a, b, c, d, e, f, g, h) => { const o = (x1, y1, x2, y2, x3, y3) => (x2 - x1) * (y3 - y1) - (y2 - y1) * (x3 - x1); return o(a, b, c, d, e, f) * o(a, b, c, d, g, h) < -1e-9 && o(e, f, g, h, a, b) * o(e, f, g, h, c, d) < -1e-9; };
  const okRings = (src, ins) => { const S2 = []; for (let r = 0; r < ins.length; r++) { const p = src[r], q = ins[r], n = p.length / 2; if (area(p) * area(q) <= 0 || (r === 0 && Math.abs(area(q)) < 1)) return false; for (let i = 0; i < n; i++) { const j = (i + 1) % n; const dx = p[j * 2] - p[i * 2], dz = p[j * 2 + 1] - p[i * 2 + 1]; if ((q[j * 2] - q[i * 2]) * dx + (q[j * 2 + 1] - q[i * 2 + 1]) * dz < -.02) return false; S2.push([q[i * 2], q[i * 2 + 1], q[j * 2], q[j * 2 + 1]]); } } for (let i = 0; i < S2.length; i++) for (let j = i + 1; j < S2.length; j++) if (segX(...S2[i], ...S2[j])) return false; return true; };
  // clean outlines + grid for neighbour lookup
  const bl = [];
    const addRow = (row, base, skip, only) => {
      if (!row || row.length < 9) return; let p = row.slice(3); const q = [];
      for (let i = 0; i < p.length; i += 2) { const m = q.length; if (m && Math.hypot(q[m - 2] - p[i], q[m - 1] - p[i + 1]) < .06) continue; q.push(p[i], p[i + 1]); }
      while (q.length > 6 && Math.hypot(q[0] - q[q.length - 2], q[1] - q[q.length - 1]) < .06) q.length -= 2;
      if (q.length < 6 || Math.abs(area(q)) < 4) return;
      if (area(q) < 0) { const r = []; for (let i = q.length - 2; i >= 0; i -= 2) r.push(q[i], q[i + 1]); p = r; } else p = q;
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]); }
      if (only && (x0 > only[1] || x1 < only[0] || z0 > only[3] || z1 < only[2])) return;
      const t = row._bt || {}; const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      bl.push({ row, p, x0, x1, z0, z1, cx, cz, t, area: Math.abs(area(p)), skip, base: base || 0, H: base ? +row[1] : row[0], pt: t.pt || row._hasParts ? 1 : 0, low: row._hasParts && !row._body ? 1 : 0, whole: row._body === 2, // _body (houseBodies): 2 = nothing cut out or standing on it, it keeps its roof

        s: t.s != null ? t.s : Math.abs(Math.round(cx * 7.3) * 31 + Math.round(cz * 7.3)) % 99991 });
    };
    for (const row of rows) addRow(row, 0, false); for (const row of ov) addRow(row, +row[0], false);
    let bx0 = 1e9, bx1 = -1e9, bz0 = 1e9, bz1 = -1e9; for (const b of bl) { bx0 = Math.min(bx0, b.x0); bx1 = Math.max(bx1, b.x1); bz0 = Math.min(bz0, b.z0); bz1 = Math.max(bz1, b.z1); }
    const box0 = [bx0 - 2, bx1 + 2, bz0 - 2, bz1 + 2], box1 = [bx0 - 30, bx1 + 30, bz0 - 30, bz1 + 30];
    for (const row of ctx) addRow(row, 0, true, box0);
  const G = new Map(), gk = (x, z) => Math.floor(x / 40) + ',' + Math.floor(z / 40); for (const b of bl) for (let x = Math.floor(b.x0 / 40); x <= Math.floor(b.x1 / 40); x++) for (let z = Math.floor(b.z0 / 40); z <= Math.floor(b.z1 / 40); z++) { const k = x + ',' + z; (G.get(k) || G.set(k, []).get(k)).push(b); }
  const kin = (a, b) => a.s === b.s || (a.pt && b.pt); // pieces of one building
    const at = (x, z, me, own) => { let h = null; for (const b of G.get(gk(x, z)) || []) if (b !== me && (own ? kin(me, b) && (b.t.dk !== 1 || me.t.dk) : !b.base && !(me.pt && b.pt) && b.s !== me.s) && x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && (!h || b.H > h.H) && inside(b.p, x, z)) h = b; return h; };
    const hAt = (x, z, me) => { const o = at(x, z, me, false); return o && !inside(o.p, me.cx, me.cz) ? o.H : 0; }; // a tower standing in its podium's outline is no neighbour
    const nKin = new Map(); for (const b of bl) nKin.set(b.s, (nKin.get(b.s) || 0) + 1); // only pieces with company look for kin
  // Walls in the same place. OSM draws a tower as pieces that share outer edges (podium 20 m, shaft 180 m, both up to the pavement), and
  // some houses twice. Both walls were drawn in one plane, each with its own windows, and flickered. The highest piece keeps its
  // wall; every other one moves that edge in by steps of INSET until no wall is there, and `spans` then finds it hidden and leaves
  // it out. Equal roofs: the lower ranked piece ends SINK lower.
  { const INSET = .15, SINK = .12, ord = bl.filter((b) => b.t.dk !== 1).sort((a, b) => b.H - a.H || b.area - a.area || a.cx - b.cx || a.cz - b.cz);
    const hit = (p, q, c) => { for (let i = 0; i < p.length; i += 2) if (inside(q, p[i] + (c.cx - p[i]) * .05, p[i + 1] + (c.cz - p[i + 1]) * .05)) return true; return inside(q, c.cx, c.cz); };
    ord.forEach((b) => { const p0 = b.p, n = p0.length / 2, near = new Set(); b.done = true;
      for (let x = Math.floor((b.x0 - .1) / 40); x <= Math.floor((b.x1 + .1) / 40); x++) for (let z = Math.floor((b.z0 - .1) / 40); z <= Math.floor((b.z1 + .1) / 40); z++) for (const o of G.get(x + ',' + z) || []) if (o !== b && o.done && o.x0 < b.x1 + .1 && o.x1 > b.x0 - .1 && o.z0 < b.z1 + .1 && o.z1 > b.z0 - .1 && o.base < b.H - .2 && b.base < o.H - .2) near.add(o);
      const hs = holesAll.length ? holesAll.filter((h) => inHole(b, h)) : []; // courtyards, clockwise
      if (hs.length) b.hr = hs.map((h) => { if (area(h) < 0) return h.slice(); const r = []; for (let i = h.length - 2; i >= 0; i -= 2) r.push(h[i], h[i + 1]); return r; });
      if (!near.size) return;
      const free = (x, z, l, ux, uz) => { const at = []; // how far a wall must move in to have its plane for itself
        for (const o of near) for (const q of o.hr ? [o.p, ...o.hr] : [o.p]) { const m = q.length;
          for (let c = 0; c < m; c += 2) { const e = (c + 2) % m, ax = q[c] - x, az = q[c + 1] - z, gx = q[e] - q[c], gz = q[e + 1] - q[c + 1], g = gx * ux + gz * uz; if (g <= .05) continue;
            const s0 = ax * ux + az * uz, lo = Math.max(0, s0), hi = Math.min(l, s0 + g); if (hi - lo < .25) continue;
            const h0 = ax * uz - az * ux, sl = (gx * uz - gz * ux) / g; if (Math.abs(sl) > .06) continue; const a = h0 + sl * (lo - s0), c2 = h0 + sl * (hi - s0); // how far out the other wall is
            if (Math.min(a, c2) < .1 && Math.max(a, c2) > -1.5) at.push(Math.min(a, c2), Math.max(a, c2)); } }
        let t = 0; for (let k = 0; k < 10 && at.length; k++) { let ok = true; for (let q = 0; q < at.length; q += 2) if (at[q] < .08 - t && at[q + 1] > -.08 - t) { ok = false; break; } if (ok) break; t += INSET; }
        return t; };
      const d = []; let any = 0;
      if (b.hr) b.hr = b.hr.map((r) => { let t = 0; for (let i = 0, m = r.length; i < m; i += 2) { const j = (i + 2) % m, dx = r[j] - r[i], dz = r[j + 1] - r[i + 1], l = Math.hypot(dx, dz) || 1e-6; t = Math.max(t, free(r[i], r[i + 1], l, dx / l, dz / l)); } if (!t) return r; const q = offset(r, new Array(r.length / 2).fill(-t)); return Math.abs(area(q)) > Math.abs(area(r)) ? q : r; });
      for (let i = 0; i < n; i++) { const j = (i + 1) % n, x = p0[i * 2], z = p0[i * 2 + 1], dx = p0[j * 2] - x, dz = p0[j * 2 + 1] - z, l = Math.hypot(dx, dz) || 1e-6, t = free(x, z, l, dx / l, dz / l);
        d.push(-t); if (t) any = 1; }
      let sink = 0; for (const o of near) if (Math.abs(o.H - (o.sink || 0) - b.H + sink) < .1 && sink < .4 && (hit(p0, o.p, b) || hit(o.p, p0, o))) sink += SINK;
      b.sink = sink;
      if (!any) return;
      // the moved edges as lines; an edge that would turn round (a short one between two moved ones) is left out
      let E = []; for (let i = 0; i < n; i++) { const j = (i + 1) % n, dx = p0[j * 2] - p0[i * 2], dz = p0[j * 2 + 1] - p0[i * 2 + 1], l = Math.hypot(dx, dz) || 1e-6, ux = dx / l, uz = dz / l; E.push([p0[i * 2] + uz * d[i], p0[i * 2 + 1] - ux * d[i], ux, uz, l]); }
      let per = 0, put = false; for (const e of E) per += e[4];
      for (let turn = 0; turn < 8 && E.length > 2; turn++) { const p = [], m = E.length;
        for (let i = 0; i < m; i++) { const a = E[(i + m - 1) % m], c = E[i], cr = a[2] * c[3] - a[3] * c[2], wx = c[0] - a[0], wz = c[1] - a[1], t = (wx * c[3] - wz * c[2]) / cr;
          if (Math.abs(cr) < .03 || Math.abs(t - a[4]) > 6) p.push((a[0] + a[2] * a[4] + c[0]) / 2, (a[1] + a[3] * a[4] + c[1]) / 2); else p.push(a[0] + a[2] * t, a[1] + a[3] * t); }
        let bad = -1, worst = -1e-3; for (let i = 0; i < m; i++) { const j = (i + 1) % m, g = (p[j * 2] - p[i * 2]) * E[i][2] + (p[j * 2 + 1] - p[i * 2 + 1]) * E[i][3]; if (g < worst) { worst = g; bad = i; } }
        if (bad < 0) { if (area(p) > Math.min(2, b.area * .3)) { b.p = p; put = true; } break; }
        E.splice(bad, 1); }
      if (!put && 2 * b.area < 1.4 * per) b.skip = true; }); } // a splinter thinner than that beside a higher wall
  const RGd = new Map(); for (const r of roads) for (let i = 5; i + 3 < r.length; i += 2) { const n = Math.ceil(Math.hypot(r[i + 2] - r[i], r[i + 3] - r[i + 1]) / 6); for (let k = 0; k <= n; k++) { const x = r[i] + (r[i + 2] - r[i]) * k / n, z = r[i + 1] + (r[i + 3] - r[i + 1]) * k / n, g = gk(x, z); if (x < box1[0] || x > box1[1] || z < box1[2] || z > box1[3]) continue; (RGd.get(g) || RGd.set(g, []).get(g)).push([x, z]); } }
  const street = (x, z, nx, nz) => { let best = 99; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const q of RGd.get(gk(x + a * 40, z + b * 40)) || []) { const dx = q[0] - x, dz = q[1] - z, d = Math.hypot(dx, dz); if (d < best && d < 26 && (dx * nx + dz * nz) > .72 * d) best = d; } return best; };
  // 1) class + height
  for (const b of bl) { const t = b.t; b.levels = b.base || b.low ? 0 : t.l || 0; b.hTag = b.base || b.pt && !b.whole ? 0 : t.h || 0; b.ty = t.ty || 'yes'; }
  for (const b of bl) { const n = b.p.length / 2; let tot = 0, touch = 0; b.e = []; for (let i = 0; i < n; i++) { const j = (i + 1) % n, x = b.p[i * 2], z = b.p[i * 2 + 1], dx = b.p[j * 2] - x, dz = b.p[j * 2 + 1] - z, l = Math.hypot(dx, dz) || 1e-6, nx = dz / l, nz = -dx / l; const e = { l, nx, nz, ux: dx / l, uz: dz / l, party: false, rp: false, st: 99, fromT: 0 }; b.e.push(e); tot += l;
      if (b.pt || nKin.get(b.s) > 1) { // same building next door: plain wall, a darker passage wall below a raised piece
        const o = [.2, .5, .8].map((k) => at(x + dx * k + nx * .5, z + dz * k + nz * .5, b, true)).filter(Boolean);
        if (o.length >= 2) { o.sort((p, q) => p.H - q.H); const nb = o[0]; e.kin = 1; e.rp = !b.pt && Math.abs(nb.H - b.H) < 1.2; if (nb.base > b.base + .3 && nb.H >= b.H - 1.2) e.capY = nb.base; continue; } }
      if (b.base) continue;
      const hs = [.2, .5, .8].map((k) => hAt(x + dx * k + nx * .7, z + dz * k + nz * .7, b)); const c = hs.filter((q) => q > 0).length; if (c >= 2) { e.party = e.rp = true; touch += l; } }
    b.touch = touch / tot;
    const r = H3(b.s, 1), known = b.levels || b.hTag || b.pt || b.base; let c;
    const small = b.area < 260 && b.touch < .12 || b.area < (rg.smallRow || 0);
    if (T_CH.test(b.ty) || b.row._ch) c = 'church'; else if (b.t.k && b.area < 60) c = 'kiosk'; else if (T_GAR.test(b.ty) || (b.area < 45 && !known)) c = 'gar'; else if (T_IND.test(b.ty)) c = 'ind'; else if (!b.pt && T_HOUSE.test(b.ty) || !b.pt && (/^(yes|residential)$/.test(b.ty) && small && (!known || b.levels <= 3 && b.hTag < 12))) c = 'house';
    else if (T_COM.test(b.ty)) c = 'com'; else if (T_PUB.test(b.ty)) c = 'pub'; else c = 'flat';
    b.c = c; // no height in OSM: guess from the class instead of one fixed 10.5 m for everything
    if (!known) b.H = c === 'kiosk' ? b.row[0] : c === 'gar' ? 2.9 : c === 'house' ? (b.area < 70 ? 4.2 : 6.2) : c === 'ind' ? 7.5 : b.row[0]; }
  for (const b of bl) for (let i = 0; i < b.e.length; i++) { const e = b.e[i], x = b.p[i * 2], z = b.p[i * 2 + 1]; if (b.skip) continue; if (e.party) { e.fromT = Math.max(0, Math.min(...[.3, .7].map((k) => hAt(x + e.ux * e.l * k + e.nx * .7, z + e.uz * e.l * k + e.nz * .7, b)))); if (b.H - e.fromT > 4 && (e.l > 26 || b.H > 26 && b.H - e.fromT > 9)) { e.party = false; e.rp = e.l <= 26; } /* high-rises and very long walls have windows above low neighbours */ } else if (!e.kin && e.l > 1) e.st = street(x + e.ux * e.l / 2, z + e.uz * e.l / 2, e.nx, e.nz); }
  // Which stretches of edge i does a neighbour really cover? Exact cuts of the line just outside the wall with the outlines next to it.
  // Three sample points used to decide for the whole edge, and a lower, shorter or downhill neighbour left a hole in the wall.
  // solid: only pieces that hide the wall for certain (same landmark, same ground height, at least as high).
  // Returns [from, to, covered] with 0 = left, 1 = right, seen from outside.
  const spans = (b, i, d, solid) => { const e = b.e[i], ox = b.p[i * 2] + e.nx * d, oz = b.p[i * 2 + 1] + e.nz * d, gx = e.ux * e.l, gz = e.uz * e.l, near = new Set(), cuts = [0, 1];
    for (let s = 0, n = Math.ceil(e.l / 20); s <= n; s++) for (const o of G.get(gk(ox + gx * s / n, oz + gz * s / n)) || []) if (o !== b && (solid ? b.pt && o.pt && !o.t.dk && o.s === b.s && !o.skip && o.base <= b.base + .01 && o.H >= b.H : !o.base)) near.add(o);
    for (const o of near) for (let k = 0, m = o.p.length; k < m; k += 2) { const j = (k + 2) % m, ax = o.p[k] - ox, az = o.p[k + 1] - oz, bx = o.p[j] - ox, bz = o.p[j + 1] - oz, sa = ax * gz - az * gx, sb = bx * gz - bz * gx; if (sa > 0 === sb > 0) continue; const f = sa / (sa - sb), q = ((ax + (bx - ax) * f) * gx + (az + (bz - az) * f) * gz) / (e.l * e.l); if (q > 0 && q < 1) cuts.push(q); }
    cuts.sort((p, q) => p - q); const out = []; for (let k = cuts.length - 1; k > 0; k--) { if (cuts[k] - cuts[k - 1] < 1e-4) continue; const m = (cuts[k] + cuts[k - 1]) / 2, x = ox + gx * m, z = oz + gz * m; let c = false; for (const o of near) if (inside(o.p, x, z)) { c = true; break; } const w = out[out.length - 1]; if (w && w[2] === c) w[1] = 1 - cuts[k - 1]; else out.push([w ? w[1] : 0, 1 - cuts[k - 1], c]); }
    return out; };
  // 2) mesh
  for (const b of bl) { if (b.skip) continue;
    if (b.t.dk) { bid = foot.length; foot.push(b.p); deck.push([bid, b.t.dk, b.base, b.H]); } // follows the deck of a bridge (drapeToDeck)
    else if (b.pt) { bid = footOf.get(b.s) ?? -1; if (bid < 0) { bid = foot.length; footOf.set(b.s, bid); foot.push(b.p.slice()); } else for (const v of b.p) foot[bid].push(v); } // parts of one landmark stand on one ground height
    else { bid = foot.length; foot.push(b.p); }
    const t = b.t, r1 = H3(b.s, 1), r2 = H3(b.s, 2), r3 = H3(b.s, 3), r4 = H3(b.s, 4); sd = Math.floor(1 + r4 * 250);
    let H = b.H; const lev = b.levels || Math.max(1, Math.round(H / 3.5)); const yr = t.y || 0; const y00 = b.base; let sk; const old = yr ? yr < 1935 : (r1 < rg.oldShare && lev <= 6 && b.touch > .1);
    if (b.c === 'gar') sk = 'gar'; else if (b.c === 'ind') sk = 'ind'; else if (b.c === 'church') sk = 'arch'; else if (b.c === 'kiosk') sk = 'pw'; else if (b.c === 'house') sk = rg.hHouse && b.touch < .2 ? rg.hHouse : rg.house; else if (b.c === 'com') sk = lev > 7 ? 'cw' : (old && lev > 2 ? rg.old : 'of'); else if (b.c === 'pub') sk = old || (r1 < .5 && lev <= 5) ? rg.old : 'pw';
    else sk = old ? rg.old : (yr > 1985 || (!yr && r2 < .35) || lev > 9 ? 'mo' : 'pw');
    if (rg.tiled && b.c !== 'kiosk' && (sk === 'pw' || sk === 'mo')) sk = 'jp'; if (rg.tiled && sk === 'jp' && b.c === 'flat' && lev <= 2) sk = 'jpH';
    if (rg.brick && sk === 'pw' && lev <= 5 && b.c !== 'kiosk') sk = 'sash'; if (rg.allOld && sk === 'pw' && b.c !== 'kiosk') sk = 'ny';
    const mat = t.m || ''; if (/glass/.test(mat)) sk = 'cw'; if (/brick/.test(mat) && (sk === 'pw' || sk === 'g')) sk = 'sash'; if (/wood|timber/.test(mat) && b.c === 'house') sk = 'sid';
    const X = b.low ? { ...SETS[sk], corn: 0, course: 0, balc: 0 } : b.pt || b.base ? { ...SETS[sk], balc: 0, course: 0 } : SETS[sk]; const house = b.c === 'house' && sk === rg.hHouse;
    const tc = t.c; const pal = house && rg.hWall ? rg.hWall : b.c === 'church' ? [CHURCH] : sk === 'sash' && !rg.brick ? RG.uk.wall : sk === 'ind' ? [0xaab1b6, 0xbfc3c2, 0x9aa5ab, 0xc7c2b6] : rg.wall;
    const wc = lin(tc ? calm(b.base ? b.row[2] : b.row[1]) : sk === 'cw' ? 0xaebcc6 : pal[Math.floor(r3 * pal.length)]);
    const trim = rg.cornCol && X.corn ? lin(rg.cornCol) : wc.map((v) => Math.min(.9, v * .55 + .36));
    // roof
    const shp = t.rs || ''; const pit = house ? rg.hPitch || rg.pitch : rg.pitch; const roofs = house && rg.hRoof || rg.roof, roofLay = house && (rg.hRoofL || rg.hPitch && 'rSlate') || rg.roofL; let rk; const bigFlat = lev > 7 || sk === 'cw' || sk === 'of' || sk === 'ind' || (sk === 'mo') || (sk === 'jp');
    if (b.low || b.row._body === 1) rk = 'flat'; else if (shp && !(b.base && !b.pt)) rk = /pyramid|cone|conical|spire|dome|onion|helm/.test(shp) && b.p.length <= 72 ? 'pyr' : /flat/.test(shp) ? 'flat' : /gabled|saltbox|gambrel|round/.test(shp) ? 'gable' : /skillion/.test(shp) ? 'flat' : 'hip'; else rk = b.c === 'gar' ? (r2 < .5 && b.area > 60 ? 'gable' : 'flat') : b.pt && !b.whole || b.c === 'kiosk' || bigFlat && !house || !pit ? 'flat' : b.c === 'house' ? (r2 < .65 ? 'gable' : 'hip') : (sk === 'pw' && r2 < .25 ? 'flat' : 'hip');
    const rcT = t.rc; const rMatT = t.rm || ''; const rl = rk === 'flat' ? 'rFlat' : /slate/.test(rMatT) ? 'rSlate' : /metal|copper/.test(rMatT) ? 'rMetal' : roofLay === 'rFlat' ? 'rSlate' : roofLay;
    const hexc = (s) => { s = String(s).trim(); if (/^#[0-9a-f]{6}$/i.test(s)) return parseInt(s.slice(1), 16); return ({ red: 0xa8503c, grey: 0x77797c, gray: 0x77797c, black: 0x3a3c40, brown: 0x7a5240, white: 0xe6e6e2, green: 0x5f7a66 })[s] ?? null; };
    const rcH = rcT != null ? hexc(rcT) : null; const rc = lin(rcH != null ? calm(rcH) : rk === 'flat' ? [0x9c9a94, 0xaaa69c, 0x8e8c88][Math.floor(r2 * 3)] : roofs[Math.floor(r2 * roofs.length)]);
    const holes = b.hr || []; const rings = [b.p, ...holes];
    const edges = [b.e, ...holes.map((h) => { const n = h.length / 2, e = []; for (let i = 0; i < n; i++) { const j = (i + 1) % n, dx = h[j * 2] - h[i * 2], dz = h[j * 2 + 1] - h[i * 2 + 1], l = Math.hypot(dx, dz) || 1e-6; e.push({ l, ux: dx / l, uz: dz / l, nx: dz / l, nz: -dx / l, party: false, rp: false, st: 99, fromT: 0 }); } return e; })];
    // pitched roof on the real outline: slope every free edge inwards, leave party walls upright
    let ins = null, dR = 0; const pitch = Math.tan((pit || 30) * Math.PI / 180); const eo = rk === 'flat' ? 0 : b.c === 'gar' ? .2 : X.corn ? .5 * Math.min(1, X.corn) + .1 : .45;
    let gableO = null; if (rk === 'gable' && !holes.length && b.p.length <= 24) { const o = obbOf(b.p); if (o && b.area / (4 * o.ha * o.hb) > .93 && Math.min(o.ha, o.hb) > 1.4 && b.touch < .45) gableO = o; }
    if (rk === 'pyr' && (holes.length || Math.abs(b.area) < 2)) rk = 'hip'; const pyr = rk === 'pyr'; if (rk !== 'flat' && !gableO && !pyr) for (const d of [7, 6, 5.2, 4.5, 3.8, 3.2, 2.6, 2, 1.5, 1]) { const q = rings.map((p, k) => offset(p, edges[k].map((e) => e.rp ? 0 : -d))); if (okRings(rings, q)) { ins = q; dR = d; break; } }
    if (rk !== 'flat' && !gableO && !ins && !pyr) rk = 'flat';
    const riseMax = b.c === 'church' ? 9 : b.c === 'house' ? 4 : 4.6; let rise = gableO ? Math.min(riseMax, Math.min(gableO.ha, gableO.hb) * pitch) : ins ? Math.min(riseMax, dR * pitch) : 0; const half = Math.min(b.x1 - b.x0, b.z1 - b.z0) / 2; if (pyr) rise = t.rh || (/dome/.test(shp) ? half : /onion/.test(shp) ? half * 1.7 : Math.min(9, half * 1.1)); else if (t.rh && gableO) rise = Math.min(t.rh, half * 3); else if (t.rh && ins) rise = Math.min(t.rh, dR * 2.2);
    if (b.hTag && rk !== 'flat') { rise = Math.min(rise, b.hTag * (pyr ? .7 : .4)); H = b.hTag - rise; } // `height` includes the roof, `building:levels` does not
    if (b.sink) H -= b.sink;
    H = Math.max(y00 + 1, 2.4, H); tops[bid] = y00 ? tops[bid] || 0 : Math.max(tops[bid] || 0, H);
    // storeys fitted to the real height
    let gf = b.c === 'house' || b.c === 'gar' ? Math.min(H, 3) : sk === 'ind' ? Math.min(H, 4.2) : Math.min(H, X.corn ? 4.1 : 3.6); if (y00) gf = y00; const up = H - gf; let nf = b.levels > 1 ? Math.round(b.levels) - 1 : Math.round(up / 3.2); if (up < 1.6) { nf = 0; if (!y00) gf = H; } else nf = Math.max(1, nf); let fh = nf ? up / nf : 0; if (nf && fh < 2.4) { nf = Math.max(1, Math.floor(up / 2.7)); fh = up / nf; } if (nf && fh > 4.6) { nf = Math.round(up / 3.4); fh = up / nf; }
    // main door on the longest street edge
    let dE = -1, dL = 0; b.e.forEach((e, i) => { const s = e.party || e.kin || y00 || b.low ? 0 : e.l * (e.st < 26 ? 3 : 1); if (s > dL) { dL = s; dE = i; } });
    const shopE = (sk !== 'gar' && (b.c === 'com' && b.ty === 'retail' || t.sh)) ? 1 : 0;
    const hT = gableO || rk === 'flat' ? H : X.corn ? H + .04 : H + .06; // edges without eaves: the wall goes up to where the roof starts
    rings.forEach((p, rk2) => { const n = p.length / 2; for (let i = 0; i < n; i++) { const e = edges[rk2][i], j = (i + 1) % n; if (e.l < .05) continue; const x0 = p[i * 2], z0 = p[i * 2 + 1], x1 = p[j * 2], z1 = p[j * 2 + 1]; A = B;
      let kA = 0, kL = 1; // the stretch being drawn
      const at2 = (k, y) => { const q = kA + kL * k; return [x1 + (x0 - x1) * q, y, z1 + (z0 - z1) * q]; }; // k = 0 left … 1 right, seen from outside
      const st = (k0, k1, y0, y1, l, u0, v0, u1, v1, c0, c1) => { if (e.rp && y1 > H - .001) y1 = hT; if (y0 <= 0) { y0 = .02; quad(at2(k0, 0), at2(k1, 0), at2(k1, .02), at2(k0, .02), c0, c0, 0, 0, 1, .8, L[X.b]); } /* the skirt sinks into the slope, the windows stay whole */ quad(at2(k0, y0), at2(k1, y0), at2(k1, y1), at2(k0, y1), c0, c1, u0, v0, u1, v1, L[l]); };
      // next to a neighbour: always a plain wall from the ground to the eaves, so no height or ground difference can open a hole;
      // wide free stretches get a normal facade, pieces inside the same landmark stay out
      let parts = [[0, 1]]; if (e.party || e.kin) { const wide = Math.max(3, X.bw * 1.2), low = y00 ? y00 : 0, uv0 = y00 ? y00 / 3 : -.83; parts = [];
        const plain = (k0, k1) => { bw_ = fh_ = 3; const w = e.l * (k1 - k0) / 3, cap = e.capY > y00 && e.capY < H ? e.capY : 0, dk = e.kin ? .92 : 1, wall = (y0, y1, v0, c, c9) => { quad(at2(k0, y0), at2(k1, y0), at2(k1, y1), at2(k0, y1), c, c9, 0, v0, w, y1 / 3, L[X.b]); };
          if (cap) wall(low, cap, uv0, mul(wc, .7), mul(wc, .74)); wall(cap || low, hT, cap ? cap / 3 : uv0, mul(wc, .82 * dk), mul(wc, .86 * dk)); };
        let from = 0; if (e.kin && b.pt) { for (const [k0, k1, c] of spans(b, i, .1, true)) if (!c) { if ((k1 - k0) * e.l > wide) parts.push([k0, k1]); else plain(k0, k1); } }
        else { for (const [k0, k1, c] of spans(b, i, e.kin ? .5 : .7, false)) if (!c && (k1 - k0) * e.l > wide) { if (k0 > from) plain(from, k0); parts.push([k0, k1]); from = k1; } if (from < 1) plain(from, 1); } }
      for (const [k0, k1] of parts) { A = B; kA = k0; kL = k1 - k0; const el = e.l * kL, eSt = parts.length === 1 && kL === 1 && !e.party && !e.kin ? e.st : street(at2(.5, 0)[0], at2(.5, 0)[2], e.nx, e.nz);
      const front = eSt < 26 && rk2 === 0, nb = Math.max(1, Math.round(el / X.bw)); const win = el > X.bw * .62; bw_ = el / nb; fh_ = gf;
      const c0 = mul(wc, .74), c1 = mul(wc, .97), c2 = mul(wc, 1), c3 = mul(wc, .86);
      const gl = !win ? (X.base && front ? X.base : X.b) : front ? (shopE ? 'shop' : X.g) : X.r === 'plaster' ? 'plaster' : X.r;
      if (y00) { if (!nf) st(0, 1, y00, H, X.b, 0, y00 / 3, el / 3, H / 3, c1, c2); } else if (rk2 === 0 && i === dE && win) { const db = Math.floor(nb / 2); if (db > 0) st(0, db / nb, 0, gf, gl, 0, 0, db, 1, c0, c1); st(db / nb, (db + 1) / nb, 0, gf, X.d, 0, 0, 1, 1, c0, c1); if (db + 1 < nb) st((db + 1) / nb, 1, 0, gf, gl, 0, 0, nb - db - 1, 1, c0, c1); }
      else st(0, 1, 0, gf, gl, 0, 0, win ? nb : el / 3, 1, c0, c1);
      if (nf) { fh_ = fh; const lay = (k) => !win ? X.b : !front && X.r !== 'plaster' ? X.r : k === 0 ? X.u : k === nf - 1 ? X.t : X.m; let k = 0; while (k < nf) { let m = k; while (m + 1 < nf && lay(m + 1) === lay(k)) m++; const y0 = gf + k * fh, y1 = gf + (m + 1) * fh; st(0, 1, y0, y1, lay(k), 0, k + 1, win ? nb : el / 3, m + 2, k === 0 ? c1 : c2, m === nf - 1 ? c3 : c2); k = m + 1; } }
      // relief: string course, balconies
      A = D; if (front && X.course && nf && el > 1.2) { const o = .14, Q = (k, y, d) => { const q = at2(k, y); return [q[0] + e.nx * d, y, q[2] + e.nz * d]; }; quad(Q(0, gf - .16, 0), Q(1, gf - .16, 0), Q(1, gf - .02, o), Q(0, gf - .02, o), mul(trim, .75), trim, 0, 0, 1, .1, L.plaster); quad(Q(0, gf - .02, o), Q(1, gf - .02, o), Q(1, gf + .16, o), Q(0, gf + .16, o), trim, trim, 0, 0, 1, .1, L.plaster); quad(Q(0, gf + .16, o), Q(1, gf + .16, o), Q(1, gf + .16, 0), Q(0, gf + .16, 0), trim, trim, 0, 0, 1, .1, L.plaster); }
      if (X.balc && nf && win && nb >= 2 && (X.balc === 'run' ? (front ? r4 < .75 : r4 < .3) : r4 < .8)) { const o = 1.15, Q = (k, y, d) => { const q = at2(k, y); return [q[0] + e.nx * d, y, q[2] + e.nz * d]; }; const spans = []; if (X.balc === 'run') spans.push([.02, .98]); else for (let k = Math.floor(r1 * 2); k < nb; k += 3) spans.push([(k + .06) / nb, (k + .94) / nb]);
        const rail = X.balc === 'run' ? mul(wc, .93) : lin(0xb9c4cb); const all = nf * spans.length > 60 ? [] : spans; for (const [a, c] of all) for (let f = 0; f < nf; f++) { const y = gf + f * fh; bw_ = fh_ = 3; quad(Q(a, y - .16, 0), Q(c, y - .16, 0), Q(c, y - .16, o), Q(a, y - .16, o), mul(wc, .5), mul(wc, .5), 0, 0, 1, 1, L.plaster); quad(Q(a, y - .16, o), Q(c, y - .16, o), Q(c, y + 1.0, o), Q(a, y + 1.0, o), mul(rail, .85), rail, 0, 0, 1, .4, L.plaster); quad(Q(c, y - .16, o), Q(c, y - .16, 0), Q(c, y + 1.0, 0), Q(c, y + 1.0, o), mul(rail, .8), rail, 0, 0, .4, .4, L.plaster); quad(Q(a, y - .16, 0), Q(a, y - .16, o), Q(a, y + 1.0, o), Q(a, y + 1.0, 0), mul(rail, .8), rail, 0, 0, .4, .4, L.plaster); quad(Q(c, y + 1.0, o), Q(c, y + 1.0, 0), Q(a, y + .1, 0), Q(a, y + .1, o), rail, rail, 0, 0, .1, .1, L.plaster); } }
      }
    } });
    // eaves / cornice ring
    bw_ = fh_ = 3; const cor = X.corn ? X.corn : 0, wP = mul(wc, .86); const strip = (r0, y0, r1a, y1, c0, c1, l, uvk, skipP, fire) => rings.forEach((_, k) => { const a = r0[k], c = r1a[k], n = a.length / 2; for (let i = 0; i < n; i++) { const e = edges[k][i]; if (skipP && e.rp) continue; const j = (i + 1) % n; const w = e.l / (uvk || 3), sl = Math.hypot(y1 - y0, dR) / (uvk || 3); quad([a[j * 2], y0, a[j * 2 + 1]], [a[i * 2], y0, a[i * 2 + 1]], [c[i * 2], y1, c[i * 2 + 1]], [c[j * 2], y1, c[j * 2 + 1]], fire && e.rp ? wP : c0, fire && e.rp ? wP : c1, 0, 0, w, uvk ? sl : 1, fire && e.rp ? L[X.b] : l); } });
    const off2 = (d) => rings.map((p, k) => offset(p, edges[k].map((e) => e.rp ? 0 : d))); let y = H, outer = rings;
    if (cor && !gableO) { A = D; const o1 = .16, o2 = .5 * cor + (rk === 'flat' ? 0 : .1), hC = .75 * Math.max(.6, cor); const c = off2(o2); strip(rings, H - hC, c, H - .22, mul(trim, .62), mul(trim, .8), L.plaster, 0, 1); strip(c, H - .22, c, H + .04, trim, trim, L.plaster, 0, 1); outer = c; y = H + .04; }
    else if (rk !== 'flat' && !gableO) { A = D; const c = off2(eo); strip(rings, H - .12, c, H - .12, mul(wc, .55), mul(wc, .55), L.plaster, 0, 1); strip(c, H - .12, c, H + .06, mul(trim, .9), mul(trim, .9), L.plaster, 0, 1); outer = c; y = H + .06; }
    A = B; const cap = (rs, yy, c, l, s, dn) => { const p = rs.length > 1 ? bridge(rs[0], rs.slice(1)) : rs[0]; const t3 = clipEar(p); for (let k = 0; k + 2 < t3.length; k += 3) { const q0 = A.n; for (const q of dn ? [t3[k], t3[k + 1], t3[k + 2]] : [t3[k], t3[k + 2], t3[k + 1]]) V([p[q * 2], yy, p[q * 2 + 1]], 0, dn ? -127 : 127, 0, c, p[q * 2] / s, p[q * 2 + 1] / s, L[l]); T3(q0, q0 + 1, q0 + 2); } };
    // church without mapped parts: a bell tower at the end of the nave that is closer to the street
    if (b.row._ch && !b.pt && !b.base) { const o = obbOf(b.p); if (o) { let ha = o.ha, hb = o.hb, ux = o.ux, uz = o.uz; if (hb > ha) { [ha, hb] = [hb, ha]; ux = o.vx; uz = o.vz; }
      const tw = Math.max(3, Math.min(6, hb * .55)), th = Math.max(H * 2.1, H + 12), end = (k) => [o.cx + ux * (ha - tw * .5 - .3) * k, o.cz + uz * (ha - tw * .5 - .3) * k];
      const sA = street(o.cx + ux * ha, o.cz + uz * ha, ux, uz), sB = street(o.cx - ux * ha, o.cz - uz * ha, -ux, -uz), ks = sB < sA ? [-1, 1] : [1, -1]; let c = [b.cx, b.cz]; for (const k of ks) { const q = end(k); if (inside(b.p, q[0], q[1])) { c = q; break; } }
      const q4 = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, d]) => [c[0] + (ux * a - uz * d) * tw / 2, c[1] + (uz * a + ux * d) * tw / 2]), nT = Math.max(2, Math.round(th / 5)); bw_ = tw; fh_ = th / nT;
      const q5 = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, d]) => [c[0] + (ux * a - uz * d) * (tw / 2 + .3), c[1] + (uz * a + ux * d) * (tw / 2 + .3)]);
      for (let i = 0; i < 4; i++) { const p = q4[i], r = q4[(i + 1) % 4], p5 = q5[i], r5 = q5[(i + 1) % 4], C0 = mul(wc, .8); bw_ = tw; fh_ = th / nT; const top = th * (nT - 1) / nT;
        quad([r[0], 0, r[1]], [p[0], 0, p[1]], [p[0], top, p[1]], [r[0], top, r[1]], C0, wc, 0, 0, 1, nT - 1, L.plaster); quad([r[0], top, r[1]], [p[0], top, p[1]], [p[0], th, p[1]], [r[0], th, r[1]], wc, wc, 0, nT - 1, 1, nT, L.arch);
        bw_ = fh_ = 3; quad([r5[0], th - .3, r5[1]], [p5[0], th - .3, p5[1]], [p5[0], th + .1, p5[1]], [r5[0], th + .1, r5[1]], trim, trim, 0, 0, 1, .1, L.plaster); const tip = [c[0], th + tw * 1.6, c[1]]; quad([r5[0], th + .1, r5[1]], [p5[0], th + .1, p5[1]], tip, tip, rc, rc, 0, 0, tw / 3, tw * .55, L[rl === 'rFlat' ? 'rMetal' : rl]); } } }
    if (y00) cap(rings, y00, mul(wc, .55), 'plaster', 3, 1);
    if (pyr) { const cx = b.p.reduce((s, v, i) => i & 1 ? s : s + v, 0) / (b.p.length / 2), cz = b.p.reduce((s, v, i) => i & 1 ? s + v : s, 0) / (b.p.length / 2);
      const prof = /dome/.test(shp) ? [[1, 0], [.9, .44], [.62, .78], [.32, .95], [0, 1]] : /onion/.test(shp) ? [[1, 0], [1.14, .2], [.92, .42], [.4, .66], [.12, .82], [0, 1]] : [[1, 0], [0, 1]];
      const ring = (k) => [b.p.map((v, i) => (i & 1 ? cz + (v - cz) * k : cx + (v - cx) * k))]; const dR0 = dR; dR = half / prof.length;
      for (let k = 0; k + 1 < prof.length; k++) strip(ring(prof[k][0]), y + rise * prof[k][1], ring(prof[k + 1][0]), y + rise * prof[k + 1][1], rc, rc, L[rl], 3, 0); dR = dR0; }
    else if (gableO) { const o = gableO; let ha = o.ha, hb = o.hb, ax = o.ux, az = o.uz; if (hb > ha) { [ha, hb] = [hb, ha]; ax = o.vx; az = o.vz; } const bx = -az, bz = ax, ov = Math.min(.5, hb * .2), y0 = H, yr = H + rise; const Q = (s, t, yy) => [o.cx + ax * s + bx * t, yy, o.cz + az * s + bz * t]; const kE = rise / hb, ye = y0 - ov * kE; cap(rings, H, mul(rc, .7), rl === 'rFlat' ? 'rFlat' : 'plaster', 3);
      for (const s of [1, -1]) { const A1 = Q(-ha - ov, s * (hb + ov), ye), B1 = Q(ha + ov, s * (hb + ov), ye), C1 = Q(ha + ov, 0, yr), D1 = Q(-ha - ov, 0, yr); const w = (2 * ha + 2 * ov) / 3, v = Math.hypot(hb, rise) / 3; const f = s > 0 ? [B1, A1, D1, C1] : [A1, B1, C1, D1]; const up3 = (q) => [q[0], q[1] + .16, q[2]]; const g = f.map(up3); const sg = (g[1][0] - g[0][0]) * (g[3][2] - g[0][2]) - (g[1][2] - g[0][2]) * (g[3][0] - g[0][0]); const h = sg < 0 ? g : [g[1], g[0], g[3], g[2]]; quad(h[0], h[1], h[2], h[3], rc, mul(rc, 1.05), 0, 0, w, v, L[rl]); const lo = h.map((q) => [q[0], q[1] - .16, q[2]]); quad(lo[0], lo[1], h[1], h[0], trim, trim, 0, 0, 1, .1, L.plaster); quad(lo[1], lo[2], h[2], h[1], trim, trim, 0, 0, 1, .1, L.plaster); quad(lo[3], lo[0], h[0], h[3], trim, trim, 0, 0, 1, .1, L.plaster); quad(lo[3], lo[2], lo[1], lo[0], mul(wc, .5), mul(wc, .5), 0, 0, 1, .1, L.plaster); }
      for (const s of [1, -1]) { const a = Q(s * ha, -hb, y0), c = Q(s * ha, hb, y0), d = Q(s * ha, 0, yr); const l = s > 0 ? [c, a] : [a, c]; bw_ = fh_ = 3; quad(l[0], l[1], d, d, wc, wc, 0, 0, hb * .67, rise / 3, L[X.b]); }
      if (rg.chim && b.c !== 'gar') { A = D; const q = Q(ha * .45 * (r1 < .5 ? 1 : -1), hb * .25, 0); box(q[0], q[2], ax, az, .4, .3, yr - 1.2, yr + .8, lin(0x9a6a55), L.brick, lin(0x555555)); } }
    else if (ins) { strip(outer, y, ins, H + rise, rc, mul(rc, 1.04), L[rl], 3, 0, 1); /* a party wall goes up as a plain fire wall, not as tiles */ cap(ins, H + rise, mul(rc, .92), dR < 3 ? 'rFlat' : rl, 3);
      A = D; const chN = b.c === 'gar' ? 0 : rg.chim * (b.c === 'house' ? 1 : 1 + Math.floor(r1 * 2)); const q0 = ins[0], m = q0.length / 2; for (let k = 0; k < chN; k++) { const i = Math.floor(H3(b.s, 7 + k) * m), j = (i + 1) % m, fx = q0[i * 2] * .6 + q0[j * 2] * .4, fz = q0[i * 2 + 1] * .6 + q0[j * 2 + 1] * .4; const e = b.e[i]; box(fx - e.nx * .2, fz - e.nz * .2, e.ux, e.uz, regionId === 'uk' ? 1.0 : .7, .35, H + rise - 1.4, H + rise + 1.1, lin(regionId === 'uk' ? 0x9b6a52 : 0xb3a493), L[regionId === 'uk' ? 'brick' : 'plaster'], lin(0x5b5550)); }
      if (r4 < rg.dorm && rise > 2.4 && b.c !== 'church') b.e.forEach((e, i) => { if (e.rp || e.st > 26 || e.l < 6) return; const n = Math.min(8, Math.floor(e.l / 4.4)), dw = .62, dy = H + .7, dh = 1.25, back = (dy + dh - H) / (rise / dR); for (let k = 0; k < n; k++) { const s = e.l * (k + .5) / n, off = -.75 / (rise / dR); const px = b.p[i * 2] + e.ux * s + e.nx * off, pz = b.p[i * 2 + 1] + e.uz * s + e.nz * off; const Q = (a, yy, d) => [px - e.ux * a - e.nx * d, yy, pz - e.uz * a - e.nz * d]; bw_ = 1.6; fh_ = 1.5; quad(Q(-dw, dy, 0), Q(dw, dy, 0), Q(dw, dy + dh, 0), Q(-dw, dy + dh, 0), wc, wc, .24, .2, .76, .84, L.gB); const bk = back - .1; bw_ = fh_ = 3; { const z = Q(dw, dy + dh, 0); quad(Q(dw, dy, 0), Q(dw, dy + dh, bk), z, z, mul(wc, .8), mul(wc, .8), 0, 0, .1, .1, L.plaster); } { const z = Q(-dw, dy + dh, bk); quad(Q(-dw, dy, 0), Q(-dw, dy + dh, 0), z, z, mul(wc, .8), mul(wc, .8), 0, 0, .1, .1, L.plaster); } quad(Q(-dw - .15, dy + dh, -.2), Q(dw + .15, dy + dh, -.2), Q(dw + .15, dy + dh + .12, bk + .3), Q(-dw - .15, dy + dh + .12, bk + .3), mul(rc, .8), mul(rc, .8), 0, 0, .5, .5, L.rMetal); } }); }
    else { const ph = b.c === 'gar' ? .12 : cor ? .45 : .7, inn = rings.map((p, k) => offset(p, edges[k].map(() => -.3))); const okI = okRings(rings, inn); cap(rings, H, rc, 'rFlat', 4); if (okI) { const pc = cor ? trim : mul(wc, .92); strip(rings, H, rings, H + ph, pc, pc, L.plaster, 0, 0); strip(rings, H + ph, inn, H + ph, mul(trim, .85), mul(trim, .85), L.plaster, 0, 0); strip(inn, H + ph, inn, H, mul(pc, .7), mul(pc, .7), L.plaster, 0, 0); }
      if (b.c !== 'gar' && !b.low && b.area > 120 && H > 8) { A = D; const k = b.area > 700 ? 3 : b.area > 300 ? 2 : 1; for (let i = 0; i < k; i++) { const e = b.e[Math.floor(H3(b.s, 20 + i) * b.e.length)]; let x = b.cx + (H3(b.s, 30 + i) - .5) * (b.x1 - b.x0) * .6, z = b.cz + (H3(b.s, 40 + i) - .5) * (b.z1 - b.z0) * .6; if (![[-2.6, -2.6], [2.6, -2.6], [2.6, 2.6], [-2.6, 2.6]].every((o) => inside(b.p, x + o[0], z + o[1])) || holes.some((h) => inside(h, x, z))) continue; if (i === 0 && rg.tank && r3 < rg.tank && lev >= 5) { const y0 = H + 2, w = lin(0x7a5a42); for (const s of [-1, 1]) for (const q of [-1, 1]) box(x + s, z + q, 1, 0, .08, .08, H, y0, lin(0x44403c), L.plaster); const N = 8; for (let a = 0; a < N; a++) { const f = (v) => [x + Math.cos(v / N * 6.2832) * 1.6, z + Math.sin(v / N * 6.2832) * 1.6], p = f(a), q = f(a + 1); quad([q[0], y0, q[1]], [p[0], y0, p[1]], [p[0], y0 + 3.2, p[1]], [q[0], y0 + 3.2, q[1]], mul(w, .8), w, 0, 0, .4, 1, L.siding); quad([q[0], y0 + 3.2, q[1]], [p[0], y0 + 3.2, p[1]], ...(() => { const t = [x, y0 + 4.2, z]; return [t, t]; })(), mul(w, .7), mul(w, .7), 0, 0, .4, .4, L.plaster); } } else box(x, z, e.ux, e.uz, i ? 1.1 : 2, i ? .9 : 1.5, H, H + (i ? 1.1 : 2.5), i ? lin(0xb7bcbf) : mul(wc, .9), i ? L.corr : L[X.b], lin(0x8c8a86)); } } }
  }
    return { n: foot.length, foot, tops, deck, B: fin(B), D: fin(D) };
  }
  // one map tile: its own rows plus what the neighbouring tiles hold (party walls and streets across the edge)
  function tile(key, data, get, origin, size) {
    const [ix, iz] = key.split(',').map(Number), lat = origin.lat - (iz + .5) * size / 111320, lon = origin.lon + (ix + .5) * size / (111320 * Math.cos(origin.lat * Math.PI / 180));
    const ctx = [], roads = [], drive = (r) => r && r.length >= 9 && r._nav !== 0 && !r._br && !/^(service|parking_aisle|parking|driveway)$/i.test(String(r[4] || ''));
    for (const r of data.r || []) if (drive(r)) roads.push(r);
    for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) { const o = (a || c) && get((ix + a) + ',' + (iz + c)); if (!o) continue; for (const r of o.b || []) ctx.push(r); for (const r of o.r || []) if (drive(r)) roads.push(r); }
    return build(data.b || [], ctx, (data.ov || []).filter((r) => r && r._bt), region(lat, lon), roads, data.bh || []);
  }
  return { tile, build, region };
}
