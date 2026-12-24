#!/usr/bin/env python3
"""The map around every race course, shipped with the game (assets/courses), so a race never waits for or loads the
OpenStreetMap servers. One file per map square (zoom 16, the squares of the shared tile cache), only what
the game reads; index.json lists the squares. Data (c) OpenStreetMap contributors, ODbL 1.0.

    python3 tools/tracks/map.py            fetches the squares that are missing (new course), about 5 minutes for all
    python3 tools/tracks/map.py --fresh    fetches every square again (a newer map); at most once in a few months
"""
import concurrent.futures as F, json, math, os, re, sys, time, urllib.error, urllib.request, xml.etree.ElementTree as E

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
OUT = os.path.join(ROOT, 'assets', 'courses')
N = 65536
REACH = 400  # metres around the course that are shipped (EV_REACH in index.html)

# what the game never reads; everything else stays
DROP = re.compile(r'^(addr|contact|tiger|gnis|nycdoitt|payment|brand|operator|network|ref|survey|name|old_name|alt_name|official_name|short_name|loc_name|'
                  r'old_ref|int_name|url|image|heritage|roof:orientation|toilets|internet_access|currency|KSJ2|note|source|yh|lbcs|chicago|sfgov|mapillary|wheelchair|diet|inscription|building:flats|wikimedia_commons|traffic_sign|destination|turn|cycleway|change)(:.*)$|'
                  r'^(source|note|fixme|FIXME|wikidata|wikipedia|website|phone|email|fax|opening_hours|check_date|url|image|description|created_by|old_name|alt_name|'
                  r'official_name|short_name|loc_name|int_name|mapillary|cuisine|operator|network|attribution|start_date_source|wikimedia_commons|heritage|architect|wheelchair|smoothness|outdoor_seating|internet_access|takeaway|delivery|capacity)$|^check_date:|^source:')
KEEP = {'name:en', 'source:maxspeed'}
# an element without one of these is nothing the game draws or uses
MAIN = {'highway', 'building', 'building:part', 'amenity', 'shop', 'landuse', 'railway', 'waterway', 'natural', 'leisure', 'office', 'healthcare', 'tourism',
        'water', 'parking', 'construction', 'embedded_rails', 'public_transport', 'craft', 'man_made', 'historic', 'restriction', 'restriction:vehicle', 'area:highway', 'service'}


def courses():
    s = open(os.path.join(ROOT, 'index.html')).read()
    for m in re.finditer(r"\{ id: '([wt]:\w+)'.*?\bp: (\[[^\]]*\])", s, re.S):
        yield m[1], json.loads(m[2])


def squares(p, reach):
    """The squares under every 600 m block that comes within `reach` of the course: the game loads whole blocks, counted from
    the start line (evPlan in index.html uses the same rule)."""
    la, lo, P, B, S = 0, 0, [], set(), set()
    for k in range(0, len(p), 2):
        la += p[k]
        lo += p[k + 1]
        P.append((la / 1e6, lo / 1e6))
    la0, lo0 = P[0]
    m = 111320 * math.cos(math.radians(la0))
    Q = [((lo - lo0) * m, (la0 - la) * 111320) for la, lo in P]
    for a, b in zip(Q, Q[1:]):
        q = max(1, int(math.dist(a, b) / 25))
        for i in range(q + 1):
            x, z = a[0] + (b[0] - a[0]) * i / q, a[1] + (b[1] - a[1]) * i / q
            for u in range(math.floor((x - reach) / 200), math.floor((x + reach) / 200) + 1):
                for v in range(math.floor((z - reach) / 200), math.floor((z + reach) / 200) + 1):
                    B.add((u // 3, v // 3))
    X = lambda lon: math.floor((lon + 180) / 360 * N)
    Y = lambda lat: math.floor((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * N)
    for u, v in B:
        for x in range(X(lo0 + u * 600 / m), X(lo0 + (u + 1) * 600 / m) + 1):
            for y in range(Y(la0 - v * 600 / 111320), Y(la0 - (v + 1) * 600 / 111320) + 1):
                S.add((x, y))
    return S


def box(x0, y0, x1, y1):  # squares x0..x1-1, y0..y1-1 -> west, south, east, north
    lat = lambda j: math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * j / N))))
    return x0 / N * 360 - 180, lat(y1), x1 / N * 360 - 180, lat(y0)


def get(b):
    url = 'https://api.openstreetmap.org/api/0.6/map?bbox=' + ','.join('%.7f' % v for v in b)
    for t in range(4):
        try:
            return E.fromstring(urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'osm-game-dev'}), timeout=60).read())
        except urllib.error.HTTPError as e:
            if e.code == 400:
                return None  # more than 50,000 nodes: ask for less at once
            time.sleep(10 * (t + 1))
        except Exception:
            time.sleep(3 * (t + 1))
    raise RuntimeError('no answer for ' + url)


def tags(el):
    t = {g.get('k'): g.get('v') for g in el.findall('tag')}
    t = {k: v for k, v in t.items() if k in KEEP or not DROP.search(k)}
    return t if any(k in MAIN for k in t) else {}


def write(root, sq):
    """One square as compact JSON: t = tag sets, n = [id, tag set, lat, lon], w = [id, tag set or -1, lat, lon, dlat, dlon, ...],
    r = [id, tag set, [way id, role], [node id, role, lat, lon], ...]; degrees x 1e6. Read by courseJson() in index.html."""
    nd = {n.get('id'): (round(float(n.get('lat')) * 1e6), round(float(n.get('lon')) * 1e6), n) for n in root.findall('node')}
    ways = [(w, [r.get('ref') for r in w.findall('nd') if r.get('ref') in nd], tags(w)) for w in root.findall('way')]
    rels = [(r, tags(r), {k.get('ref') for k in r.findall('member') if k.get('type') == 'way'}) for r in root.findall('relation')
            if any(g.get('k') == 'type' and g.get('v') in ('multipolygon', 'restriction') for g in r.findall('tag'))]
    rels = [q for q in rels if q[1]]
    ref = set().union(*[m for _, _, m in rels]) if rels else set()
    for x, y in sq:
        w, s, e, n = [v * 1e6 for v in box(x, y, x + 1, y + 1)]
        inside = {i for i, q in nd.items() if s <= q[0] <= n and w <= q[1] <= e}
        W = [q for q in ways if len(q[1]) > 1 and (q[2] or q[0].get('id') in ref) and any(i in inside for i in q[1])]
        have, seen, T, o = {q[0].get('id') for q in W}, {i for q in W for i in q[1]} | inside, {}, {'t': [], 'n': [], 'w': [], 'r': []}

        def ts(t):
            k = json.dumps(t, sort_keys=True)
            if k not in T:
                T[k] = len(o['t'])
                o['t'].append(t)
            return T[k]
        for i in sorted(inside):
            t = tags(nd[i][2]) if len(nd[i][2]) else None
            if t:
                o['n'].append([int(i), ts(t), nd[i][0], nd[i][1]])
        for q, nn, t in W:
            L, a, b = [int(q.get('id')), ts(t) if t else -1], 0, 0
            for i in nn:
                L += [nd[i][0] - a, nd[i][1] - b]
                a, b = nd[i][:2]
            o['w'].append(L)
        for r, t, m in rels:
            mem = []
            for k in r.findall('member'):
                i = k.get('ref')
                if k.get('type') == 'way' and i in have:
                    mem.append([int(i), k.get('role') or ''])
                elif k.get('type') == 'node' and i in seen:
                    mem.append([int(i), k.get('role') or '', nd[i][0], nd[i][1]])
            if mem:
                o['r'].append([int(r.get('id')), ts(t), *mem])
        os.makedirs(os.path.join(OUT, str(x)), exist_ok=True)
        with open(os.path.join(OUT, str(x), '%d.json' % y), 'w') as f:
            json.dump(o, f, separators=(',', ':'), ensure_ascii=False)


def job(j):
    x0, y0, k, sq = j
    root = get(box(x0, y0, x0 + k, y0 + k))
    if root is not None:
        write(root, sq)
        return 1
    if k == 1:
        print('too many nodes in one square', x0, y0, flush=True)
        return 0
    h = (k + 1) // 2
    return sum(job((x0 + a, y0 + b, h if k > 2 else 1, p)) for a in (0, h) for b in (0, h) for p in [[(x, y) for x, y in sq if (x - x0 >= h) == (a > 0) and (y - y0 >= h) == (b > 0)]] if p)


def open_areas(o):
    """Lakes, rivers, parks and woods (relations) whose outline runs out of this square: the game asks for the whole one."""
    way = {w[0]: ((w[2], w[3]), (sum(w[2::2]), sum(w[3::2]))) for w in o['w']}
    out = set()
    for r in o['r']:
        t = o['t'][r[1]]
        if 'building' in t or not {'natural', 'landuse', 'leisure', 'waterway'} & set(t):
            continue
        ends = {}
        for m in r[2:]:
            if len(m) == 2 and m[1] != 'inner':
                for e in way[m[0]]:
                    ends[e] = ends.get(e, 0) + 1
        if any(v % 2 for v in ends.values()):
            out.add(r[0])
    return out


def whole(i, fresh):
    f = os.path.join(OUT, 'rel', '%d.json' % i)
    if fresh or not os.path.exists(f):
        try:
            root = E.fromstring(urllib.request.urlopen(urllib.request.Request('https://api.openstreetmap.org/api/0.6/relation/%d/full' % i, headers={'User-Agent': 'osm-game-dev'}), timeout=60).read())
        except Exception as e:
            print('outline', i, e, flush=True)
            return 0
        nd = {n.get('id'): (round(float(n.get('lat')) * 1e6), round(float(n.get('lon')) * 1e6)) for n in root.findall('node')}
        o, have = {'t': [{}], 'n': [], 'w': [], 'r': []}, set()
        for w in root.findall('way'):
            L, a, b = [int(w.get('id')), -1], 0, 0
            for k in w.findall('nd'):
                p = nd[k.get('ref')]
                L += [p[0] - a, p[1] - b]
                a, b = p
            if len(L) > 5:
                o['w'].append(L)
                have.add(w.get('id'))
        r = next(r for r in root.findall('relation') if r.get('id') == str(i))
        o['t'][0] = tags(r)
        o['r'].append([i, 0, *[[int(k.get('ref')), k.get('role') or ''] for k in r.findall('member') if k.get('type') == 'way' and k.get('ref') in have]])
        json.dump(o, open(f, 'w'), separators=(',', ':'), ensure_ascii=False)
    return i


if __name__ == '__main__':
    fresh, all_sq, jobs = '--fresh' in sys.argv, set(), {}
    for cid, p in courses():
        if any(a.startswith('--only=') and cid not in a for a in sys.argv):
            continue
        S = squares(p, REACH)
        all_sq |= S
        k = 4 if cid[0] == 't' else 2  # cities are dense
        for x, y in S:
            if fresh or not os.path.exists(os.path.join(OUT, str(x), '%d.json' % y)):
                jobs.setdefault((x // k * k, y // k * k, k), []).append((x, y))
    print(len(all_sq), 'squares,', len(jobs), 'requests', flush=True)
    t0 = time.time()
    with F.ThreadPoolExecutor(3) as p:
        for i, _ in enumerate(p.map(job, [(*a, b) for a, b in jobs.items()])):
            if i % 20 == 0:
                print(i, round(time.time() - t0), 's', flush=True)
    idx, rel = {}, set()
    for x, y in sorted(all_sq):
        if os.path.exists(os.path.join(OUT, str(x), '%d.json' % y)):
            idx.setdefault(str(x), []).append(y)
            rel |= open_areas(json.load(open(os.path.join(OUT, str(x), '%d.json' % y))))
    os.makedirs(os.path.join(OUT, 'rel'), exist_ok=True)
    with F.ThreadPoolExecutor(3) as p:
        rel = [i for i in p.map(lambda i: whole(i, fresh), sorted(rel)) if i]
    json.dump({'v': time.strftime('%Y%m%d'), 'sq': idx, 'rel': rel}, open(os.path.join(OUT, 'index.json'), 'w'), separators=(',', ':'))
    for d, _, fs in os.walk(OUT):  # squares no course needs any more
        for g in fs:
            if d != OUT and not d.endswith('rel') and (int(os.path.basename(d)), int(g[:-5])) not in all_sq and not any(a.startswith('--only') for a in sys.argv):
                os.remove(os.path.join(d, g))
    print('done', sum(map(len, idx.values())), 'squares,', len(rel), 'whole outlines')
