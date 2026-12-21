import csv
import gzip
import io
import json
import subprocess
import sys

import numpy as np
import shapely as sh
from shapely.ops import unary_union

from common import DETAIL, MAP, ROOT, cached, download, load, local, save
from open_buildings import median_height, raster

LINKS = 'https://minedbuildings.z5.web.core.windows.net/global-buildings/dataset-links.csv'
QUADKEY = '210231031'
EXTENT = (-2780, 2210, -1670, 2950)
MIN_AREA = 38
FLOOR = 3.2


def lane_width(lanes):
    return 3.1 if lanes >= 4 else 3.4 if lanes == 3 else 3.74


def footprints():
    with open(download(LINKS, 'microsoft-links.csv'), encoding='utf-8') as f:
        url = next(row['Url'] for row in csv.DictReader(f) if row['Location'] == 'Chile' and row['QuadKey'] == QUADKEY)
    rows = []
    with gzip.open(download(url, f'microsoft-{QUADKEY}.csv.gz'), 'rt') as f:
        for line in f:
            ring = json.loads(line)['geometry']['coordinates'][0][:-1]
            path = [[round(v, 2) for v in local(lon, lat)] for lon, lat in ring]
            rows.append(path)
    return rows


def landmarks():
    path = cached('landmarks.json')
    subprocess.run(['node', 'tools/data/export_places.mjs', 'landmarks', path], cwd=ROOT, check=True)
    return load(path)


def without_holes(g):
    if g.geom_type != 'Polygon' or not g.interiors:
        return [g]
    cx, cz = sh.Polygon(g.interiors[0]).centroid.coords[0]
    a, b, c, e = g.bounds
    quadrants = [sh.box(a, b, cx, cz), sh.box(cx, b, c, cz), sh.box(a, cz, cx, e), sh.box(cx, cz, c, e)]
    pieces = [g.intersection(q) for q in quadrants]
    return [r for piece in pieces for h in getattr(piece, 'geoms', [piece]) for r in without_holes(h)]


def fits(part):
    return (
        part.geom_type == 'Polygon'
        and not part.interiors
        and part.area >= MIN_AREA
        and part.area >= 0.4 * part.minimum_rotated_rectangle.area
        and part.area / part.length >= 1.4
    )


def missing(city, candidates):
    corridors = [sh.LineString(p).buffer(l * lane_width(l) / 2 + 3.6, cap_style='flat') for _, l, p, *_ in city['roads'] if len(p) > 1]
    corridors += [sh.Point(p).buffer(l * lane_width(l) / 2 + 3.6) for _, l, path, *_ in city['roads'] for p in (path[0], path[-1])]
    blocked = unary_union(corridors + [sh.LineString(city['river'][0]).buffer(38)])
    mapped = [sh.Polygon(p).buffer(0) for _, p in city['buildings']]
    existing = unary_union([p.buffer(0.6) for p in mapped] + [sh.Polygon(p).buffer(1) for p in landmarks()])
    parks = unary_union([sh.Polygon(p).buffer(0) for p in city['parks'] if len(p) > 2])
    x0, x1, z0, z1 = EXTENT
    added = []
    for path in candidates:
        poly = sh.Polygon(path).buffer(0)
        c = poly.centroid
        if not (x0 < c.x < x1 and z0 < c.y < z1) or poly.area < MIN_AREA:
            continue
        if poly.intersection(parks).area > 0.4 * poly.area:
            continue
        rest = poly.difference(existing).difference(blocked)
        for part in [q for g in getattr(rest, 'geoms', [rest]) for q in without_holes(g)]:
            if part.geom_type != 'Polygon' or part.area < MIN_AREA:
                continue
            part = part.simplify(0.4).buffer(0)
            if fits(part):
                added.append([[round(x, 1), round(z, 1)] for x, z in part.exterior.coords[:-1]])
    return mapped, added


def main(write):
    city, detail = load(MAP), load(DETAIL)
    if 'Microsoft' in detail['source']:
        sys.exit('El mapa ya incluye las huellas de Microsoft. Parte desde un mapa de OpenStreetMap sin ellas.')
    mapped, added = missing(city, footprints())
    heights = raster()
    centroids = np.array([[p.centroid.x, p.centroid.y] for p in mapped])
    levels, roofs = [], []
    for path in added:
        c = np.array(sh.Polygon(path).centroid.coords[0])
        nearest = int(np.argmin(((centroids - c) ** 2).sum(1)))
        estimate = median_height(heights, path)
        neighbour = ord(detail['levels'][nearest]) - 48
        floors = max(1, min(4, round(estimate / FLOOR))) if estimate >= 2 else max(1, min(2, neighbour))
        levels.append(chr(48 + floors))
        roofs.append(detail['roofs']['data'][nearest])
    print('agregados', len(added))
    if write:
        city['buildings'] += [[0, path] for path in added]
        detail['levels'] += ''.join(levels)
        detail['roofs']['data'] += ''.join(roofs)
        detail['source'] += ' · Huellas faltantes de Microsoft Global ML Building Footprints, 2026 (ODbL)'
        save(MAP, city)
        save(DETAIL, detail)


if __name__ == '__main__':
    main('--write' in sys.argv)
