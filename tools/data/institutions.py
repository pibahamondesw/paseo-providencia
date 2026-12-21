import subprocess
import sys
from collections import Counter

import shapely as sh

from common import DETAIL, MAP, ROOT, bbox, cached, load, local, overpass, save

SCHOOL, HEALTH = 6, 7


def query():
    return f'[out:json][timeout:120];nwr["amenity"~"^(school|hospital|clinic)$"]["name"]({bbox()});out geom tags;'


def geometry(row):
    xy = lambda p: local(p['lon'], p['lat'])
    if row['type'] == 'node':
        return sh.Point(xy(row))
    if row['type'] == 'way' and len(row.get('geometry', [])) > 2:
        return sh.Polygon([xy(p) for p in row['geometry']]).buffer(0)
    if row['type'] == 'relation':
        lines = [sh.LineString([xy(p) for p in m['geometry']]) for m in row['members'] if m.get('geometry') and m['role'] == 'outer']
        return sh.build_area(sh.MultiLineString(lines))


def doors():
    path = cached('doors.json')
    subprocess.run(['node', 'tools/data/export_places.mjs', 'doors', path], cwd=ROOT, check=True)
    return load(path)


def main(write):
    city, detail = load(MAP), load(DETAIL)
    entrances = doors()
    polygons = [sh.Polygon(city['buildings'][i][1]).buffer(0) for i, *_ in entrances]
    tree = sh.STRtree(polygons)
    matched = {}
    for row in overpass(query(), 'institutions.json')['elements']:
        tags = row['tags']
        shape = geometry(row)
        if shape is None:
            continue
        matches = []
        for j in tree.query(shape.buffer(6)):
            i, x, z, wide, edge, street = entrances[j]
            if wide < 4:
                continue
            if shape.geom_type == 'Point':
                gap = shape.distance(polygons[j])
                if gap > 5:
                    continue
                score = gap * 3 + shape.distance(sh.Point(x, z))
            else:
                coverage = shape.intersection(polygons[j]).area / max(1, polygons[j].area)
                if coverage < 0.48:
                    continue
                score = -min(wide, 25) * 0.9 + edge - 20 * coverage
            if tags.get('addr:street') == street:
                score -= 12
            matches.append((score, i))
        if matches:
            matched[str(min(matches)[1])] = [tags['name'], SCHOOL if tags['amenity'] == 'school' else HEALTH]
    print(Counter(kind for _, kind in matched.values()))
    if write:
        detail['institutions'] = dict(sorted(matched.items(), key=lambda item: int(item[0])))
        save(DETAIL, detail)


if __name__ == '__main__':
    main('--write' in sys.argv)
