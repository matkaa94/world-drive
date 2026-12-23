// Stand-in for Overpass in tests (the real servers are often unreachable from test machines).
// Reads the bbox out of the query, downloads the same box from the OSM API (0.6/map) with curl
// and answers in Overpass "out geom" JSON shape. Also counts calls, and can fake failures:
//   GET /calls -> {"n": number of interpreter calls}     GET /mode?m=partial|down|ok
import http from 'node:http';
import { execFileSync } from 'node:child_process';

const port = +(process.argv[2] || 9911);
let calls = 0, mode = 'ok';
function attrs(s) { const o = {}; s.replace(/(\w+)="([^"]*)"/g, (_, k, v) => { o[k] = v.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'); }); return o; }
function tagsOf(body) { const t = {}; body.replace(/<tag ([^>]*)\/>/g, (_, a) => { const x = attrs(a); t[x.k] = x.v; }); return t; }
function toOverpass(xml) {
  const nodes = {}, out = [];
  xml.replace(/<node ([^>]*?)(\/>|>([\s\S]*?)<\/node>)/g, (_, a, __, body) => {
    const x = attrs(a); const n = { type: 'node', id: +x.id, lat: +x.lat, lon: +x.lon };
    nodes[x.id] = n; const t = tagsOf(body || ''); if (Object.keys(t).length) { n.tags = t; out.push(n); }
  });
  const ways = {};
  xml.replace(/<way ([^>]*?)>([\s\S]*?)<\/way>/g, (_, a, body) => {
    const x = attrs(a), ids = [], geom = [];
    body.replace(/<nd ref="(\d+)"\/>/g, (__, r) => { ids.push(+r); const n = nodes[r]; geom.push(n ? { lat: n.lat, lon: n.lon } : null); });
    const g = geom.filter(Boolean); if (!g.length) return;
    const bounds = { minlat: Math.min(...g.map((p) => p.lat)), minlon: Math.min(...g.map((p) => p.lon)), maxlat: Math.max(...g.map((p) => p.lat)), maxlon: Math.max(...g.map((p) => p.lon)) };
    const w = { type: 'way', id: +x.id, bounds, nodes: ids, geometry: geom.map((p) => p || g[0]), tags: tagsOf(body) };
    ways[x.id] = w; if (Object.keys(w.tags).length) out.push(w);
  });
  xml.replace(/<relation ([^>]*?)>([\s\S]*?)<\/relation>/g, (_, a, body) => {
    const x = attrs(a), members = [];
    body.replace(/<member ([^>]*)\/>/g, (__, m) => { const y = attrs(m); const w = y.type === 'way' && ways[y.ref]; members.push({ type: y.type, ref: +y.ref, role: y.role, ...(w ? { geometry: w.geometry } : {}) }); });
    out.push({ type: 'relation', id: +x.id, members, tags: tagsOf(body) });
  });
  return { version: 0.6, generator: 'mock-overpass (OSM API)', osm3s: { copyright: 'The data included in this document is from www.openstreetmap.org. The data is made available under ODbL.' }, elements: out };
}
http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/calls') { res.end(JSON.stringify({ n: calls })); return; }
  if (u.pathname === '/mode') { mode = u.searchParams.get('m'); res.end(mode); return; }
  let body = '';
  req.on('data', (c) => { body += c; });
  req.on('end', () => {
    calls++;
    if (mode === 'down') { res.statusCode = 504; res.end('down'); return; }
    const q = decodeURIComponent(body.replace(/^data=/, '').replace(/\+/g, ' '));
    const m = q.match(/\[bbox:([-\d.]+),([-\d.]+),([-\d.]+),([-\d.]+)\]/);
    if (!m) { res.statusCode = 400; res.end('no bbox'); return; }
    if (mode === 'partial') { res.setHeader('Content-Type', 'application/json'); res.end('{"elements":[],"remark":"runtime error: Query timed out in \\"query\\" at line 1 after 41 seconds."}'); return; }
    try {
      const xml = execFileSync('curl', ['-s', '-m', '60', `https://api.openstreetmap.org/api/0.6/map?bbox=${m[2]},${m[1]},${m[4]},${m[3]}`], { maxBuffer: 1 << 28 }).toString();
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(toOverpass(xml)));
    } catch (e) { res.statusCode = 502; res.end(String(e)); }
  });
}).listen(port, () => console.log('mock overpass on', port));
