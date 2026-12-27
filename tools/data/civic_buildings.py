import subprocess
import sys
from collections import Counter

from common import DETAIL, MAP, ROOT, bbox, cached, load, local, overpass, save

AMENITY = {
    'place_of_worship': 'church', 'school': 'school', 'kindergarten': 'school', 'university': 'university', 'college': 'university',
    'hospital': 'hospital', 'clinic': 'clinic', 'townhall': 'government', 'courthouse': 'government',
    'theatre': 'theatre', 'cinema': 'theatre', 'library': 'culture', 'arts_centre': 'culture', 'community_centre': 'culture',
    'police': 'police', 'fire_station': 'fire',
}
BUILDING = {
    'church': 'church', 'cathedral': 'church', 'chapel': 'church', 'school': 'school', 'university': 'university', 'hospital': 'hospital',
    'hotel': 'hotel', 'government': 'government', 'public': 'government', 'civic': 'government', 'office': 'office',
}
CAMPUS = {'school', 'university', 'hospital', 'clinic', 'church'}
SELECTORS = ('amenity', 'building', 'tourism', 'office', 'diplomatic', 'shop')
PRIORITY = ['church', 'theatre', 'police', 'fire', 'hospital', 'clinic', 'government', 'embassy', 'school', 'university', 'hotel', 'culture', 'office']


def query():
    box = bbox()
    amenities = '|'.join(AMENITY)
    return (
        f'[out:json][timeout:120];(nwr["amenity"~"^({amenities})$"]({box});nwr["building"~"^({"|".join(BUILDING)})$"]({box});'
        f'nwr["tourism"~"^(hotel|museum)$"]({box});nwr["office"~"^(government|diplomatic)$"]({box});nwr["building"]["name"]({box}););out geom tags;'
    )


def kind_of(tags):
    name = tags.get('name', '')
    if tags.get('diplomatic') or tags.get('office') == 'diplomatic':
        return 'embassy'
    if tags.get('office') == 'government':
        return 'government'
    if tags.get('tourism') == 'hotel':
        return 'hotel'
    if tags.get('tourism') == 'museum':
        return 'culture'
    if tags.get('amenity') in AMENITY:
        return AMENITY[tags['amenity']]
    if tags.get('building') in BUILDING:
        return BUILDING[tags['building']]
    if tags.get('building') and name.split(' ')[0] in ('Edificio', 'Torre', 'Torres'):
        return 'office'
    return None


def inside(path, x, z):
    odd = False
    for (ax, az), (bx, bz) in zip(path, path[1:] + path[:1]):
        if (az > z) != (bz > z) and x < ax + (z - az) / (bz - az) * (bx - ax):
            odd = not odd
    return odd


def centre(path):
    return sum(x for x, _ in path) / len(path), sum(z for _, z in path) / len(path)


def area(path):
    return abs(sum(ax * bz - bx * az for (ax, az), (bx, bz) in zip(path, path[1:] + path[:1]))) / 2


def distance(path, x, z):
    if inside(path, x, z):
        return 0
    best = 1e9
    for (ax, az), (bx, bz) in zip(path, path[1:] + path[:1]):
        long = (bx - ax) ** 2 + (bz - az) ** 2 or 1
        t = max(0, min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / long))
        best = min(best, ((ax + t * (bx - ax) - x) ** 2 + (az + t * (bz - az) - z) ** 2) ** 0.5)
    return best


def outline(row):
    parts = [row] if row['type'] == 'way' else [m for m in row.get('members', []) if m.get('role') == 'outer' and m.get('geometry')]
    paths = [[local(p['lon'], p['lat']) for p in part.get('geometry', []) if p] for part in parts]
    return max(paths, key=len, default=[])


def doors():
    path = cached('doors.json')
    subprocess.run(['node', 'tools/data/export_places.mjs', 'doors', path], cwd=ROOT, check=True)
    return {i: edge for i, _, _, _, edge, _ in load(path)}


def main():
    city, detail = load(MAP), load(DETAIL)
    paths = [path for _, path in city['buildings']]
    centres = [centre(path) for path in paths]
    grid = {}
    for i, (x, z) in enumerate(centres):
        grid.setdefault((int(x // 80), int(z // 80)), []).append(i)

    def around(x, z, reach):
        span = int(reach // 80) + 1
        cx, cz = int(x // 80), int(z // 80)
        return [i for a in range(cx - span, cx + span + 1) for b in range(cz - span, cz + span + 1) for i in grid.get((a, b), [])]

    entrances = doors()
    found = {}

    def claim(i, name, kind):
        held = found.get(i)
        if held and (held[0] or not name) and PRIORITY.index(held[1]) <= PRIORITY.index(kind):
            return
        found[i] = [name or (held[0] if held else ''), kind]

    for row in overpass(query(), 'civic.json')['elements']:
        tags = row.get('tags', {})
        kind, name = kind_of(tags), tags.get('name', '')
        if not kind or tags.get('amenity') == 'post_office':
            continue
        if row['type'] == 'node':
            x, z = local(row['lon'], row['lat'])
            near = min(around(x, z, 40), key=lambda i: distance(paths[i], x, z), default=None)
            if near is not None and name and distance(paths[near], x, z) < 7 and kind != 'church':
                claim(near, name, kind)
            continue
        shape = outline(row)
        if len(shape) < 3:
            continue
        x, z = centre(shape)
        reach = max(((px - x) ** 2 + (pz - z) ** 2) ** 0.5 for px, pz in shape)
        members = [i for i in around(x, z, reach) if inside(shape, *centres[i])]
        if 'building' in tags:
            members = [i for i in members if area(paths[i]) > area(shape) * 0.4]
        if not members:
            continue
        front = min(members, key=lambda i: (entrances.get(i, 60), -area(paths[i])))
        if kind == 'church' and 'building' not in tags:
            front = max(members, key=lambda i: area(paths[i]))
            members = [front]
        elif kind not in CAMPUS and 'building' not in tags and len(members) > 3:
            members = [front]
        for i in members:
            claim(i, name if i == front else '', kind)
    for i, (name, kind) in detail['institutions'].items():
        if int(i) not in found or not found[int(i)][0]:
            found[int(i)] = [name, 'school' if kind == 6 else 'clinic']
    if found.get(14046) == ['Teatro San Ginés', 'theatre'] and 14048 not in found:
        found[14048] = found.pop(14046)
    detail['civic'] = {str(i): value for i, value in sorted(found.items())}
    print(Counter(kind for _, kind in found.values()), sum(bool(name) for name, _ in found.values()), 'con nombre')
    if '--write' in sys.argv:
        save(DETAIL, detail)


main()
