// Where on Earth people drive on the left. Built by tools/sides/build.py, do not edit by hand.
// Countries: Wikidata (CC0). Outlines: Natural Earth (public domain). Points are steps in 1/500 degree, lon then lat.
const RINGS = '__RINGS__';
let rings = null;
function load() {
  rings = RINGS.split('|').map((s) => {
    const d = s.match(/[+-]?\d+/g), p = new Float64Array(d.length);
    let x = 0, y = 0, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (let i = 0; i < d.length; i += 2) {
      x += +d[i]; y += +d[i + 1];
      p[i] = x / 500; p[i + 1] = y / 500;
      x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]);
    }
    return { p, x0, x1, y0, y1 };
  });
}
// true where traffic keeps left. A point inside an odd number of rings is inside an area (holes are rings too).
export function drivesLeft(lat, lon) {
  if (!rings) load();
  lon = ((lon + 180) % 360 + 360) % 360 - 180;
  let on = false;
  for (const r of rings) {
    if (lon < r.x0 || lon > r.x1 || lat < r.y0 || lat > r.y1) continue;
    const p = r.p;
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
      if ((p[i + 1] > lat) !== (p[j + 1] > lat) && lon < (p[j] - p[i]) * (lat - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) on = !on;
    }
  }
  return on;
}
