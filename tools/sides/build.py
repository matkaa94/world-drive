#!/usr/bin/env python3
"""Writes sides.js: where on Earth people drive on the left.

Countries: Wikidata P1622 "driving side" (CC0). Outlines: Natural Earth 1:10m (public domain) from the npm package
world-atlas, file countries-10m.json. Run: build.py <countries-10m.json>   (needs shapely)

Towards the sea the areas are drawn 0.3 degrees too big (piers, small islands, coarse coasts), land borders with
right-driving neighbours are as exact as the source, about 1 km.
"""
import json, os, sys
from shapely.geometry import shape, box
from shapely.ops import unary_union
from shapely.validation import make_valid

LEFT = """Anguilla;Antigua and Barb.;Australia;Barbados;Bangladesh;Bermuda;Brunei;Bahamas;Bhutan;Botswana;Cook Is.;Cyprus;N. Cyprus;
Cyprus U.N. Buffer Zone;Dhekelia;Akrotiri;Dominica;Fiji;Falkland Is.;United Kingdom;Grenada;Guernsey;S. Geo. and the Is.;Guyana;
Hong Kong;Indonesia;Ireland;Isle of Man;India;Siachen Glacier;Indian Ocean Ter.;Jersey;Jamaica;Japan;Kenya;Kiribati;
St. Kitts and Nevis;Cayman Is.;Saint Lucia;Sri Lanka;Lesotho;Macao;Montserrat;Malta;Mauritius;Maldives;Malawi;Malaysia;Mozambique;
Namibia;Norfolk Island;Nepal;Nauru;Niue;New Zealand;Papua New Guinea;Pakistan;Pitcairn Is.;Solomon Is.;Seychelles;Singapore;
Saint Helena;Suriname;eSwatini;Turks and Caicos Is.;Thailand;Timor-Leste;Tonga;Trinidad and Tobago;Tuvalu;Tanzania;Uganda;
St. Vin. and Gren.;British Virgin Is.;U.S. Virgin Is.;Samoa;South Africa;Zambia;Zimbabwe""".replace("\n", "").split(";")
SEA, FINE, COARSE = 0.3, 0.008, 0.05


def countries(path):
    topo = json.load(open(path))
    (sx, sy), (tx, ty) = topo["transform"]["scale"], topo["transform"]["translate"]
    arcs = []
    for a in topo["arcs"]:
        x = y = 0; pts = []
        for dx, dy in a:
            x += dx; y += dy; pts.append((x * sx + tx, y * sy + ty))
        arcs.append(pts)

    def ring(ids):
        out = []
        for i in ids:
            pts = arcs[i] if i >= 0 else arcs[~i][::-1]
            out += pts[1:] if out else pts
        return out
    for g in topo["objects"]["countries"]["geometries"]:
        if g["type"] is None or not g.get("arcs"): continue
        polys = [g["arcs"]] if g["type"] == "Polygon" else g["arcs"]
        geo = {"type": "MultiPolygon", "coordinates": [[r for r in map(ring, p) if len(r) > 3] for p in polys]}
        geo["coordinates"] = [p for p in geo["coordinates"] if p]
        yield g["properties"]["name"], make_valid(shape(geo))


def main():
    left, right, seen = [], [], set()
    for name, geo in countries(sys.argv[1]):
        if name in LEFT: left.append(geo); seen.add(name)
        else: right.append(geo)
    missing = [n for n in LEFT if n not in seen]
    if missing: sys.exit("not in the outlines: " + ", ".join(missing))
    land = unary_union(left)
    other = unary_union(right)
    # the sea belongs to the nearest side, so a strait (Dover, Johor, Palk) never flips a coast
    near_other = other.intersection(land.buffer(2 * SEA + 0.2))
    sea = land.simplify(0.02).buffer(SEA, 3).difference(near_other.buffer(0.04, 2)).difference(near_other)
    area = unary_union([sea.simplify(COARSE), land.buffer(0.02, 2).simplify(0.01).difference(near_other)]).difference(near_other)
    area = make_valid(area.simplify(FINE)).intersection(box(-180, -90, 180, 90))
    rings = []
    for p in getattr(area, "geoms", [area]):
        if p.geom_type != "Polygon" or p.area < 1e-3: continue
        rings.append(p.exterior.coords)
        rings += [h.coords for h in p.interiors if box(*h.bounds).area > 1e-3]
    # each ring: first point, then steps, in 1/500 degree
    out = []
    for r in rings:
        q = []
        for x, y in r[:-1]:
            v = (round(x * 500), round(y * 500))
            if not q or q[-1] != v: q.append(v)
        if len(q) < 3: continue
        px = py = 0; s = []
        for x, y in q:
            s += [x - px, y - py]; px, py = x, y
        out.append("".join((str(v) if v < 0 or i == 0 else "+" + str(v)) for i, v in enumerate(s)).replace("+-", "-"))
    js = open(os.path.join(os.path.dirname(__file__), "sides.tpl.js")).read().replace("__RINGS__", "|".join(out))
    dst = os.path.join(os.path.dirname(__file__), "..", "..", "sides.js")
    open(dst, "w").write(js)
    print(len(out), "rings", sum(o.count("+") + o.count("-") for o in out) // 2, "points", len(js), "bytes")


main()
