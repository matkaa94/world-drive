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

// ---- Which cars are at home here: 'europe', 'asia', 'america' or '' (anywhere else) ----
// Rough outlines through the seas, [lat, lon]; exact only where continents touch on land (Urals, Caucasus, Bosporus, Suez).
const EAST = [[82, 68], [69, 67], [66, 64], [61, 59.5], [57, 60.2], [54.5, 59.5], [51.2, 58.5], [51.7, 55.1], [51.2, 51.4], [47, 51.9], [45.5, 50], [41.8, 48.5], [42.7, 44.5], [43.4, 40], [44.8, 36.6], [43.5, 31],
  [41.25, 29.12], [40.95, 28.95], [40.7, 27.6], [40.4, 26.7], [40.05, 26.2], [39.5, 26.3], [39, 26.65], [38.5, 26.33], [37.9, 27.1], [37.2, 27.15], [36.72, 27.6], [36.5, 28.35], [35.9, 29], [35.8, 32]]; // Europe's border with Asia, from the Arctic to Cyprus
const AREAS = {
  europe: [[...EAST, [35.8, 34.8], [34.3, 34.3], [34.3, 20], [35.2, 11.9], [37.6, 11.5], [37.6, -0.5], [35.95, -3], [35.95, -12], [36, -32], [58, -32], [62, -26], [67.6, -26], [71, -10], [82, -8]],
    [[33.5, -18], [33.5, -16], [32, -16], [32, -18]], [[29.6, -18.5], [29.6, -13.3], [27.5, -13.3], [27.5, -18.5]]], // + Madeira, the Canaries
  asia: [[...EAST, [35.8, 34.8], [34.3, 34.3], [31.4, 32.4], [29.9, 32.56], [27.5, 34.1], [24, 36.3], [20, 38.5], [15, 41.9], [12.6, 43.3], [11.9, 45], [13, 54], [-2, 70], [-11.4, 95], [-11.4, 126], [-8.5, 141], [2, 141], [20, 130], [24, 150], [50, 160], [52, 170], [60, 180], [82, 180]],
    [[62, -180], [66, -169], [72, -169], [72, -180]]],
  america: [[[84, -10], [71, -10], [67.6, -26], [62, -26], [58, -32], [15, -32], [-60, -32], [-60, -90], [10, -95], [18, -120], [18, -162], [24, -162], [50, -180], [60, -180], [66, -169], [75, -169], [84, -100]]]
};
export function regionAt(lat, lon) {
  lon = ((lon + 180) % 360 + 360) % 360 - 180;
  for (const k in AREAS) for (const p of AREAS[k]) {
    let on = false;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][0] > lat) !== (p[j][0] > lat) && lon < (p[j][1] - p[i][1]) * (lat - p[i][0]) / (p[j][0] - p[i][0]) + p[i][1]) on = !on;
    if (on) return k;
  }
  return '';
}
