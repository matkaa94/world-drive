const GRAPH = 'https://graph.mapillary.com';
const FIELDS = 'id,computed_geometry,computed_compass_angle,computed_altitude,thumb_1024_url,is_pano,camera_type';

function token() {
  return String(process.env.MAPILLARY_CLIENT_TOKEN || '').trim();
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=60' }
  });
}

function parseBbox(raw) {
  const p = String(raw || '').split(',').map(Number);
  if (p.length !== 4 || p.some((n) => !Number.isFinite(n))) return null;
  const w = Math.min(p[0], p[2]), e = Math.max(p[0], p[2]);
  const s = Math.min(p[1], p[3]), n = Math.max(p[1], p[3]);
  if (e - w > 0.08 || n - s > 0.08) return null;
  if (s < -90 || n > 90 || w < -180 || e > 180) return null;
  return `${w},${s},${e},${n}`;
}

async function graph(path) {
  const t = token();
  if (!t) return { ok: false, status: 200, body: { data: [], ok: false, reason: 'no_token' } };
  const res = await fetch(GRAPH + path, {
    headers: { Authorization: 'OAuth ' + t, Accept: 'application/json' },
    signal: AbortSignal.timeout(12000)
  });
  const body = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, body };
}

export async function GET(request) {
  const url = new URL(request.url);
  const id = String(url.searchParams.get('id') || '');
  if (id) {
    if (!/^\d{5,32}$/.test(id)) return json({ error: 'bad_id' }, 400);
    const meta = await graph('/' + id + '?fields=thumb_1024_url');
    const thumb = meta.body && meta.body.thumb_1024_url;
    if (!meta.ok || !thumb) return json({ error: 'no_thumb', reason: (meta.body && meta.body.error) || meta.body }, meta.status || 502);
    const img = await fetch(thumb, { signal: AbortSignal.timeout(15000) });
    if (!img.ok) return json({ error: 'thumb_fetch' }, 502);
    const type = img.headers.get('content-type') || 'image/jpeg';
    return new Response(img.body, {
      status: 200,
      headers: { 'content-type': type, 'cache-control': 'public, max-age=86400' }
    });
  }
  const bbox = parseBbox(url.searchParams.get('bbox'));
  if (!bbox) return json({ error: 'bad_bbox', data: [] }, 400);
  const closeRaw = String(url.searchParams.get('closeto') || '').split(',').map(Number);
  const closeOk = closeRaw.length === 2 && closeRaw.every(Number.isFinite)
    && closeRaw[1] >= -90 && closeRaw[1] <= 90 && closeRaw[0] >= -180 && closeRaw[0] <= 180;
  const radius = Math.min(50, Math.max(10, Number(url.searchParams.get('radius')) || 50));
  const bboxQ = `/images?fields=${FIELDS}&bbox=${bbox}&is_pano=false&limit=200`;
  const nearQ = closeOk
    ? `/images?fields=${FIELDS}&lng=${closeRaw[0]}&lat=${closeRaw[1]}&radius=${radius}&is_pano=false&limit=200`
    : null;
  const [bboxMeta, nearMeta] = await Promise.all([
    graph(bboxQ),
    nearQ ? graph(nearQ) : Promise.resolve({ ok: true, body: { data: [] } })
  ]);
  const byId = new Map();
  for (const el of [...((bboxMeta.body && bboxMeta.body.data) || []), ...((nearMeta.body && nearMeta.body.data) || [])]) {
    if (el && el.id && !el.is_pano) byId.set(String(el.id), el);
  }
  const ok = !!(bboxMeta.ok || nearMeta.ok);
  const err = (!bboxMeta.ok && bboxMeta.body && bboxMeta.body.error && bboxMeta.body.error.message)
    || (!nearMeta.ok && nearMeta.body && nearMeta.body.error && nearMeta.body.error.message);
  return json({
    ok,
    reason: ok ? undefined : (err || 'mapillary'),
    data: [...byId.values()]
  }, 200);
}

export default GET;
