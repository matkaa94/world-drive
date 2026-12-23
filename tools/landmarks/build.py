#!/usr/bin/env python3
"""Builds assets/landmarks/*.json for the Landmark hunt.

Input (CC0 files of huggingface.co/datasets/wikimedia/linked-openstreetmap-wikidata-wikipedia-wikivoyage):
  links.parquet, wikidata.parquet, wikidata_locations.parquet  in the folder given as first argument.
Usage:  pip install duckdb && python3 tools/landmarks/build.py <folder with the parquet files>

A landmark = a Wikidata item of a sight type below that an OSM object points to with its own
`wikidata` tag. Popularity = QRank (Wikipedia page views). Output: one file per 2.5x2.5 degree square,
"<floor(lat/2.5)>_<floor(lon/2.5)>.json" = [[id, name, kind, tier, lat*1e5, lon*1e5], ...], most popular
first, and index.json {v, n, kinds, tiles:{key:count}}.
"""
import json, math, os, re, shutil, sys
import duckdb

SRC = sys.argv[1].rstrip('/') + '/'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'landmarks')
TILE = 2.5
TIERS = [500, 4500, 24000]   # the most popular 500 are tier 3 (world-famous), the next 4,000 tier 2, ...
PER_CELL, CELL = 10, 0.2     # below the top 24,000: only the best sights of every ~20 km square
# order = priority when an item has several types; first word is what the player sees as the hint
KINDS = [
    ('Race track', '2338524'), ('Lighthouse', '39715'), ('Windmill', '38720'),
    ('Bridge', '12280 12570 158555 537127 158438 1068842 1825472'),
    ('Castle', '23413 751876 57831 1785071 88291 57821 81917 92026'), ('Palace', '16560 53536964 2651004'),
    ('Mosque', '32815 1454820'), ('Synagogue', '34627'), ('Temple', '44539 5393308 842402 845945 199451 697295 1370598'),
    ('Church', '16970 2977 120560 163687 108325 317557 56242215 1088552 2031836 44613 160742 1128397'),
    ('Opera house', '153562'), ('Skyscraper', '11303'), ('City gate', '82117 143912'), ('Fountain', '483453'),
    ('Monument', '4989906 5003624 179700 1779653 170980 659396 162875 381885 721747 575759'),
    ('Tower', '12518 1440300 1798641 11166728 200334 210272'),
    ('Ancient site', '839954 109607 54831 7362268 12516 474 15661340 19757'),
    ('Theatre', '24354 1060829'), ('Museum', '33506 207694 17431399 2087181 1970365 588140 2772772 10624527'),
    ('Town hall', '543654 25550691'), ('Zoo', '43501 2281788'), ('Garden', '1107656 167346'), ('Park', '22698 22746'),
    ('Square', '174782'), ('Stadium', '483110 1154710 1049757 641226 1076486'), ('Observatory', '62832 148319'), ('Dam', '12323'),
    ('Famous place', '570116 2319498 9259'),
]
# world-famous sights whose Wikidata types are too odd for the lists here: id -> kind
EXTRA = {10288: 'Temple', 131013: 'Ancient site', 5788: 'Ancient site', 204871: 'Bridge', 35525: 'Palace', 133274: 'Castle', 11259: 'Square',
         12501: 'Ancient site', 48435: 'Church', 41225: 'Tower', 62408: 'Palace', 83497: 'Monument', 54109: 'Palace', 57357: 'Ancient site', 550: 'Famous place',
         152072: 'Fountain', 173527: 'Ancient site', 272153: 'Castle', 3125051: 'Church', 11690: 'Famous place', 220728: 'Skyscraper', 461371: 'Famous place',
         207870: 'Famous place', 506234: 'Monument', 11297: 'Skyscraper', 11277: 'Skyscraper', 171400: 'Race track', 214619: 'Monument', 11819: 'Palace',
         54495: 'Bridge', 860129: 'Monument', 589099: 'Monument', 244816: 'Famous place', 208760: 'Fountain', 215429: 'Square', 1123493: 'Square', 493126: 'Famous place',
         834479: 'Tower', 545360: 'Museum', 188190: 'Palace', 322287: 'Palace', 13397: 'Museum', 52517: 'Bridge', 5086: 'Ancient site', 306201: 'Famous place',
         109858: 'Famous place', 186125: 'Stadium', 154563: 'Church', 672444: 'Monument', 677555: 'Palace', 829806: 'Famous place', 38888: 'Ancient site'}
# popular item without a listed type: take the kind from its one-line description
DESC_MIN_Q = 40000
DESC = [(re.compile(rx, re.I), k) for rx, k in [
    (r'\b(cathedral|basilica|church|abbey|chapel|monastery)\b', 'Church'), (r'\bmosque\b', 'Mosque'), (r'\b(temple|shrine)\b', 'Temple'), (r'\bbridge\b', 'Bridge'),
    (r'\b(castle|fort|fortress)\b', 'Castle'), (r'\bpalace\b', 'Palace'), (r'\b(statue|monument|obelisk|memorial)\b', 'Monument'), (r'\bskyscraper\b', 'Skyscraper'),
    (r'\btower\b', 'Tower'), (r'\bmuseum\b', 'Museum'), (r'\b(square|plaza)\b', 'Square')]]
DESC_BAD = re.compile(r'denominat|organi[sz]|congregation|association|club|company|painting|artwork|altar|relic|tapestry|battle|event|person|\(\d{4}|film|album|song|book|hotel|casino|mountain|island|lake|rock |river|'
                      r'cemetery|neighbo|district|village|town\b|city (?:in|of)|municipal|commune|parish|university|school|college|station|airport|mall|sculpture by|statue from|statue by|stone |crater|sect\b|religio|branch|network|agency|army|base|prison|hospital|street|road', re.I)
# never a game trophy: places of mass death; also company / theme-park brands (see the IP rules in docs/design-style.md)
BAD_TYPES = '152081 153813 1050359 328468 40357 39614 13418847 194195 2416723 4830453 6881511 891723 178561 3199915 852190 1248784 644371 46831 23397 4022 8502 8072 7944 3839081 16917 3918'
BAD = re.compile(r'concentration camp|exterminat|holocaust|shoah|genocid|massacre|victim|terror|death camp|labou?r camp|intern?ment|gulag|killing|september 11|9/11|hiroshima|nagasaki|atomic bomb|murdered|nazi|hitler|'
                 r'plane crash|shooting|slave|lynch|killed|disaster|murder|euthanasia|mass grave|war cemetery|demolished|destroyed|former building|proposed|planned|unbuilt|defunct|shipwreck|sunk|collapsed|cabaret|one of the seven wonders|'
                 r'\bjews\b|persecut|disney|legoland|universal studios|trump|putin|crypto\.com|coca-cola|mcdonald|red bull|googleplex|neverland ranch|radio mast|\bairport\b|ballistic|military acad|naval acad', re.I)
# left out by hand: places of mass death, gone or never a spot of their own, private homes, masts
BAD_NAMES = {'Shoes on the Danube Bank', 'Anne Frank House', 'Tank Man', 'Haymarket affair', 'USS Arizona (BB-39)', 'Georgia Guidestones', 'Buddhas of Bamiyan', 'Ishtar Gate', 'KVLY-TV mast',
             'KXTV/KOVR tower', 'Venus de Milo', 'Antilia', 'Constantinople', 'Crimean Bridge', 'Great Barrier Reef', 'Way of Saint James', 'Valley of Cuelgamuros', 'Ōoku', 'Yasukuni Shrine', 'Classical Athens'}
RENAME = {'Basilica and Expiatory Church of the Holy Family': 'Sagrada Família', 'Kremlin': 'Moscow Kremlin', '王国塔': 'Kingdom Centre', 'అరుణాచలం దేవాలయం': 'Arunachaleswarar Temple'}
# "Ancient site / Castle / Famous place" also sits on living cities, lakes and mountains: those are not a spot to drive to
PLACE = re.compile(r'^(?:the )?(?:\w+[ -]){0,3}?(?:capital|largest|city|town|village|commune|municipality|federal|human settlement|island|lake|mountain|volcano|peak|reef|coral|river|settlement|district|administrative)\b|\b(?:city|town|capital|village|island|mountain|lake|volcano|locality|municipality|suburb|commune) (?:and|in|of|on|located)\b', re.I)
OLD = re.compile(r'ancient|archaeolog|ruin|former|historic|roman|maya|inca|prehistoric|medieval', re.I)

kind_of = {'Q' + q: k for k, (_, qs) in reversed(list(enumerate(KINDS))) for q in qs.split()}
bad_types = {'Q' + q for q in BAD_TYPES.split()}
c = duckdb.connect()
c.execute(f"""create table p as
  select w.wikidata_id id, w.label, coalesce(w.description,'') ds, w.instance_of i, w.qrank q, l.la, l.lo
  from '{SRC}wikidata.parquet' w
  join (select wikidata_id, any_value(latitude) la, any_value(longitude) lo, min(precision) pr from '{SRC}wikidata_locations.parquet'
        group by 1) l using (wikidata_id)
  join (select distinct wikidata_id from '{SRC}links.parquet' where osm_id is not null and (osm_tag = 'wikidata' or source = 'wikidata_p402')) o using (wikidata_id)
  where w.qrank is not null and w.label is not null and coalesce(l.pr, 0) < 0.02 and (list_has_any(w.instance_of, ?) or w.qrank >= {DESC_MIN_Q} or w.wikidata_id in ?)""", [list(kind_of), ['Q%d' % i for i in EXTRA]])
rows = c.execute('select id,label,ds,i,q,la,lo from p order by q desc, id').fetchall()
print(len(rows), 'candidates')

NAMES = [k for k, _ in KINDS]


def kind(num, types, label, ds, q):
    if num in EXTRA:
        return NAMES.index(EXTRA[num])
    if label == 'Leaning Tower of Pisa':
        return NAMES.index('Tower')
    if label.startswith('Estádio '):
        return NAMES.index('Stadium')
    if bad_types & set(types) or BAD.search(label) or BAD.search(ds) or label in BAD_NAMES:
        return None
    ks = [kind_of[t] for t in types if t in kind_of]
    if ks:
        k = min(ks)
        if NAMES[k] in ('Ancient site', 'Castle', 'Famous place', 'Park') and PLACE.search(ds) and not OLD.search(ds):
            return None
        return k
    if q >= DESC_MIN_Q and not DESC_BAD.search(ds) and not PLACE.search(ds):
        return next((NAMES.index(k) for rx, k in DESC if rx.search(ds)), None)
    return None


near, cells, out = {}, {}, []
for id_, label, ds, types, q, la, lo in rows:
    num = int(id_[1:]); k = kind(num, types or [], label, ds, q)
    if k is None or len(label) > 70 or re.fullmatch(r'Q\d+', label):
        continue
    # two entries for the same spot (castle + its museum): keep the better known one
    gk = (round(la * 1000), round(lo * 1000)); mlon = 111320 * math.cos(math.radians(la))
    if any(math.hypot((a - la) * 111320, (b - lo) * mlon) < 60 for dx in (-1, 0, 1) for dy in (-1, 0, 1) for a, b in near.get((gk[0] + dx, gk[1] + dy), ())):
        continue
    n = len(out)
    ck = (math.floor(la / CELL), math.floor(lo / CELL)); cells[ck] = cells.get(ck, 0) + 1
    if n >= TIERS[2] and cells[ck] > PER_CELL:
        continue
    near.setdefault(gk, []).append((la, lo))
    tier = 3 if n < TIERS[0] else 2 if n < TIERS[1] else 1 if n < TIERS[2] else 0
    if NAMES[k] == 'Stadium' and tier > 1:   # page views follow the football, not the building
        tier -= 1
    label = RENAME.get(label, label)
    out.append([num, label[0].upper() + label[1:], k, tier, round(la * 1e5), round(lo * 1e5)])

tiles = {}
for r in out:
    tiles.setdefault(f'{math.floor(r[4] / 1e5 / TILE)}_{math.floor(r[5] / 1e5 / TILE)}', []).append(r)
shutil.rmtree(OUT, ignore_errors=True); os.makedirs(OUT)
dump = lambda o: json.dumps(o, ensure_ascii=False, separators=(',', ':'))
for k, v in tiles.items():
    open(f'{OUT}/{k}.json', 'w').write(dump(v))
open(f'{OUT}/index.json', 'w').write(dump({'v': 1, 'n': len(out), 'kinds': [k for k, _ in KINDS], 'tiles': {k: len(v) for k, v in sorted(tiles.items())}}))
print(len(out), 'landmarks in', len(tiles), 'files, tiers', [sum(r[3] == t for r in out) for t in range(4)])
