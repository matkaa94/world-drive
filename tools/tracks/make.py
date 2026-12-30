#!/usr/bin/env python3
"""Real race tracks for the race list: the true line from OpenStreetMap -> TRACK_COURSES in index.html.

    mkdir /tmp/tracks && cd /tmp/tracks && python3 <repo>/tools/tracks/make.py      (about a minute, writes tracks.txt)

1. fetch: every road around each track from the OSM API, kept in the folder
2. loop:  the closed lap whose length comes closest to the official one (circuit relation if there is one, no pit lanes)
3. course: turned to the real start line, thinned to 0.2 m, with a gate in every tight bend and at least one every 250 m
A new track: add one line to TRACKS with a new id and room number. Never publish a changed course under an old id.
"""
import concurrent.futures as F, glob, json, math, os, re, time, urllib.request, xml.etree.ElementTree as E

# key: (south, west, north, east), official length, circuit relation, (id, room, flag, name: the place, never the circuit's brand),
#      start: (lat, lon), the name of the way whose middle it is, or (way name, metres before it)
TRACKS = {
    'nord': ((50.325, 6.910, 50.383, 7.010), 20832, None,
        ('t:nur', 9, '🇩🇪', 'Nürburg · North loop'), (50.33815, 6.95025)),
    'spa': ((50.425, 5.955, 50.447, 5.980), 7004, '284560',
        ('t:sta', 10, '🇧🇪', 'Stavelot · Ardennes'), (50.4440643, 5.9651626)),
    'monza': ((45.612, 9.278, 45.632, 9.298), 5793, '284565',
        ('t:mza', 11, '🇮🇹', 'Monza · Royal park'), (45.6189632, 9.2811729)),
    'silver': ((52.062, -1.030, 52.082, -1.005), 5891, '51160',
        ('t:slv', 12, '🇬🇧', 'Silverstone · Old airfield'), 'Hamilton Straight'),
    'suzuka': ((34.838, 136.520, 34.852, 136.545), 5807, '284570',
        ('t:szk', 13, '🇯🇵', 'Suzuka · Figure eight'), 'メインストレート'),
    'spiel': ((47.212, 14.745, 47.232, 14.780), 4326, '5309181',
        ('t:spb', 14, '🇦🇹', 'Spielberg · Styria'), (47.2200148, 14.7651982)),
    'laguna': ((36.578, -121.762, 36.592, -121.745), 3602, None,
        ('t:mry', 15, '🇺🇸', 'Monterey · Dry hills'), ('Andretti Hairpin', 350)),
    'interl': ((-23.708, -46.704, -23.696, -46.692), 4309, '6781071',
        ('t:sao', 16, '🇧🇷', 'São Paulo · Interlagos'), (-23.7037466, -46.6999799)),
}


def dist(a, b):
    return math.hypot((a[0] - b[0]) * 111320, (a[1] - b[1]) * 111320 * math.cos(math.radians(a[0])))


def fetch():
    jobs = []
    for k, (box, *_) in TRACKS.items():
        s, w, n, e = box
        m = max(1, math.ceil((n - s) / 0.03), math.ceil((e - w) / 0.03))
        jobs += [(f'{k}_{i}_{j}.osm', w + (e - w) * j / m, s + (n - s) * i / m, w + (e - w) * (j + 1) / m, s + (n - s) * (i + 1) / m) for i in range(m) for j in range(m)]

    def get(job):
        f, *b = job
        if os.path.exists(f):
            return
        url = 'https://api.openstreetmap.org/api/0.6/map?bbox=' + ','.join('%.5f' % v for v in b)
        for t in range(3):
            try:
                data = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'osm-game-dev'}), timeout=50).read()
                open(f, 'wb').write(data)
                return
            except Exception as err:
                print(f, err)
                time.sleep(2)
    with F.ThreadPoolExecutor(3) as p:
        list(p.map(get, jobs))


def ways(k, rel):
    out, ids = {}, None
    for f in glob.glob(k + '_*.osm'):
        r = E.parse(f).getroot()
        nd = {n.get('id'): (float(n.get('lat')), float(n.get('lon'))) for n in r.findall('node')}
        for w in r.findall('way'):
            t = {g.get('k'): g.get('v') for g in w.findall('tag')}
            if t.get('highway') == 'raceway':
                n = [x.get('ref') for x in w.findall('nd')]
                out[w.get('id')] = {'id': w.get('id'), 't': t, 'n': n, 'g': [nd[x] for x in n]}
        for q in r.findall('relation'):
            if q.get('id') == rel:
                ids = {m.get('ref') for m in q.findall('member') if m.get('type') == 'way' and not re.search('pit|escape|alt', m.get('role') or '')}
    if ids:
        return [w for w in out.values() if w['id'] in ids]
    return [w for w in out.values() if 'kart' not in w['t'].get('sport', '') and 'print' not in w['t'].get('name', '')
            and not re.search('pit|boxen', w['t'].get('name', '') + w['t'].get('raceway', ''), re.I)]


def loop(W, want):
    g, P = {}, {}
    for w in W:
        P.update(zip(w['n'], w['g']))
        for a, b in zip(w['n'], w['n'][1:]):
            g.setdefault(a, {})[b] = w['t']
            if w['t'].get('oneway') != 'yes':
                g.setdefault(b, {})[a] = w['t']
    into = {}
    for a in g:
        for b in g[a]:
            into.setdefault(b, set()).add(a)
    J = {n for n in P if len(g.get(n, {})) != 1 or len(into.get(n, ())) != 1} or {next(iter(g))}
    edges = {}
    for j in J:
        for b in g.get(j, {}):
            path, L = [j, b], dist(P[j], P[b])
            while path[-1] not in J:
                n = next(iter(g[path[-1]]))
                L += dist(P[path[-1]], P[n])
                path.append(n)
            edges.setdefault(j, []).append((path[-1], L, path))
    best = None
    for s in J:
        todo = [(s, 0, [], {s})]
        while todo:
            c, L, pa, seen = todo.pop()
            for to, l, p in edges.get(c, []):
                if L + l > want * 1.05:
                    continue
                if to == s:
                    if not best or abs(L + l - want) < abs(best[0] - want):
                        best = (L + l, pa + p[:-1])
                elif to not in seen:
                    todo.append((to, L + l, pa + p[:-1], seen | {to}))
    n = best[1]
    return n, [P[x] for x in n], [g[a][b] for a, b in zip(n, n[1:] + n[:1])]


def course(G, tg, meta, st):
    la0=G[0][0]; c=math.cos(math.radians(la0))*111320
    P=[((g[1]-G[0][1])*c,(g[0]-la0)*111320) for g in G]
    if isinstance(st, str):
      I = [i for i in range(len(G)) if tg[i].get('name') == st]
      a, b = P[I[0]], P[(I[-1] + 1) % len(P)]
      sp = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
    elif isinstance(st[0], str):
      i = next(i for i in range(len(G)) if tg[i].get('name') == st[0] and tg[i - 1].get('name') != st[0])
      back = st[1]
      while back > 0:
        i -= 1
        back -= math.dist(P[i], P[(i + 1) % len(P)])
      sp = P[i]
    else: sp=((st[1]-G[0][1])*c,(st[0]-la0)*111320)
    best=None
    for i in range(len(P)):
      a=P[i];b=P[(i+1)%len(P)];dx=b[0]-a[0];dy=b[1]-a[1];l=dx*dx+dy*dy or 1
      t=max(0,min(1,((sp[0]-a[0])*dx+(sp[1]-a[1])*dy)/l));q=(a[0]+t*dx,a[1]+t*dy);dd=math.dist(q,sp)
      if best is None or dd<best[0]: best=(dd,i,q)
    dd,i,q=best; m=len(P)
    ring=[q]+[P[(i+1+j)%m] for j in range(m)]+[q]; wd=[float(tg[i].get('width') or 12)]+[float(tg[(i+1+j)%m].get('width') or 12) for j in range(m)]
    R=[ring[0]];Wd=[wd[0]]
    for p,w in zip(ring[1:],wd[1:]+wd[-1:]):
      if math.dist(p,R[-1])>0.5 : R.append(p);Wd.append(w)
    if math.dist(R[-1],q)>0.01: R[-1]=q
    # simplify 0.2 m
    def rdp(a,b):
      keep=[];stk=[(a,b)]
      while stk:
        a,b=stk.pop();mx=0;mi=0
        for j in range(a+1,b):
          A,B,C=R[a],R[b],R[j];dx=B[0]-A[0];dy=B[1]-A[1];l=dx*dx+dy*dy or 1e-9
          t=max(0,min(1,((C[0]-A[0])*dx+(C[1]-A[1])*dy)/l));e=math.dist(C,(A[0]+t*dx,A[1]+t*dy))
          if e>mx: mx=e;mi=j
        if mx>0.2: keep.append(mi);stk+=[(a,mi),(mi,b)]
      return keep
    h=len(R)//2; K=sorted({0,h,len(R)-1}|set(rdp(0,h))|set(rdp(h,len(R)-1)))
    Q=[R[j] for j in K]; QW=[Wd[j] for j in K]
    # samples each 2 m with heading
    S=[];acc=0;nx=0
    for j in range(1,len(Q)):
      a,b=Q[j-1],Q[j];l=math.dist(a,b);hd=math.atan2(b[0]-a[0],b[1]-a[1])
      while nx<=acc+l: S.append((nx,hd,QW[j-1]));nx+=2
      acc+=l
    L=acc; an=lambda a,b:abs((b-a+math.pi)%(2*math.pi)-math.pi)
    # gates: apex of every tight bend (a cut across it misses the gate), the rest filled up to 250 m
    sc=[an(S[max(0,j-10)][1],S[min(len(S)-1,j+10)][1]) for j in range(len(S))]
    g=[];cand=sorted([j for j in range(len(S)) if sc[j]>0.7 and 60<S[j][0]<L-60],key=lambda j:-sc[j])
    for j in cand:
      if all(abs(S[j][0]-S[o][0])>45 for o in g): g.append(j)
    pts=sorted([0]+g+[len(S)-1]);allg=set(g)
    for a,b in zip(pts,pts[1:]):
      D=S[b][0]-S[a][0];k2=math.ceil(D/250)
      for z in range(1,k2): allg.add(int(a+(b-a)*z/k2))
    gates=[[round(S[j][0]),round(S[j][2]/2+7,1)] for j in sorted(allg)]+[[int(L),round(QW[0]/2+7,1)]]
    o=[];pa=pb=0
    for x,y in Q:
      a=round((la0+y/111320)*1e6);b=round((G[0][1]+x/c)*1e6);o+=[a-pa,b-pb];pa,pb=a,b
    return ("  { id: '%s', n: %d, flag: '%s', track: 1, name: '%s', len: %d,\n    p: %s,\n    g: %s }"%(*meta,round(L),json.dumps(o,separators=(',',':')),json.dumps(gates,separators=(',',':'))))


if __name__ == '__main__':
    fetch()
    out = []
    for k, (box, want, rel, meta, start) in TRACKS.items():
        n, G, tags = loop(ways(k, rel), want)
        out.append(course(G, tags, meta, start))
        print(k, re.search(r'len: (\d+)', out[-1])[1], 'official', want)
    open('tracks.txt', 'w').write(',\n'.join(out))
