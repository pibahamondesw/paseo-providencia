import sys

from common import DETAIL, MAP, load, local, overpass, save

SOUTH, WEST, NORTH, EAST = -33.4460, -70.6200, -33.4375, -70.6040
AREA = f'({SOUTH},{WEST},{NORTH},{EAST})'
QUERY = '[out:json][timeout:60];(' + ''.join(
    f'{selector}{AREA};'
    for selector in (
        'nwr["building"]',
        'nwr["leisure"]',
        'nwr["amenity"~"fountain|police|school|university|college"]',
        'way["barrier"]',
        'nwr["landuse"]',
        'way["highway"~"footway|path"]',
        'nwr["natural"="water"]',
        'node["highway"="traffic_signals"]',
        'node["barrier"="gate"]',
        'nwr["military"]',
    )
) + ');out geom tags;'

PARK, GARDENS, COMMUNITY, SCHOOL = 582417570, 1270893508, 34539053, 208854373
PALM_WALK = 190428376
PONDS = {547687939: [(-131, 1454), (-133.5, 1455.5), (-128.5, 1453), (-131.5, 1457), (-137, 1456)], 632042145: [(-98, 1613)], 697902130: [(11, 1541)]}
COURTS = [190428379, 190428381]
DOG_PARK = 1290130547
PLAYGROUNDS = {544026588: (-122.2, 1468.6), 1569576405: (-98.5, 1554.6)}
FINISHES = {
    'jardines': [55990560, 55990562, 55990569, 55990570, 55990571],
    'comunidad': [55988407, 55990565, 55990566, 55990568],
    'torres': [38619006, 38619007],
    'escuela': [55991152],
}


def rounded(points):
    return [[round(x, 1), round(z, 1)] for x, z in points]


def outline(element):
    points = rounded(local(p['lon'], p['lat']) for p in element['geometry'])
    return points[:-1] if points[0] == points[-1] else points


def inside(path, x, z):
    odd = False
    for (ax, az), (bx, bz) in zip(path, path[1:] + path[:1]):
        if (az > z) != (bz > z) and x < ax + (z - az) / (bz - az) * (bx - ax):
            odd = not odd
    return odd


def centre(path):
    return sum(x for x, _ in path) / len(path), sum(z for _, z in path) / len(path)


def main():
    elements = overpass(QUERY, 'area-sur.json')['elements']
    ways = {e['id']: e for e in elements if e['type'] == 'way'}
    city, detail = load(MAP), load(DETAIL)
    grounds = [outline(ways[i]) for i in (PARK, GARDENS, COMMUNITY)]

    def index_of(way):
        x, z = centre(outline(ways[way]))
        return min(
            range(len(city['buildings'])),
            key=lambda i: abs(centre(city['buildings'][i][1])[0] - x) + abs(centre(city['buildings'][i][1])[1] - z),
        )

    walks = [
        [2 if i == PALM_WALK else 0 if inside(grounds[0], *centre(outline(e))) else 1, outline(e)]
        for i, e in ways.items()
        if e.get('tags', {}).get('highway') in ('footway', 'path')
        and any(inside(path, *point) for path in grounds for point in outline(e))
    ]
    gates = [
        rounded([local(e['lon'], e['lat'])])[0]
        for e in elements
        if e['type'] == 'node' and e.get('tags', {}).get('barrier') == 'gate'
    ]
    detail['sector'] = {
        'source': 'OpenStreetMap (ODbL)',
        'park': grounds[0],
        'gardens': grounds[1],
        'community': grounds[2],
        'school': outline(ways[SCHOOL]),
        'dogs': outline(ways[DOG_PARK]),
        'walks': walks,
        'ponds': [[outline(ways[i]), jets] for i, jets in PONDS.items()],
        'courts': [outline(ways[i]) for i in COURTS],
        'gates': gates,
        'finishes': {str(index_of(way)): name for name, ids in FINISHES.items() for way in ids},
    }
    for art in detail['art']:
        if art[0] == -136.4 and art[1] == 1442.9:
            art[2] = 'Jinete con corneta'
    for way, former in PLAYGROUNDS.items():
        x, z = centre(outline(ways[way]))
        for spot in city['playgrounds']:
            if tuple(spot[:2]) == former:
                spot[:2] = round(x, 1), round(z, 1)
    print({k: len(v) for k, v in detail['sector'].items()}, detail['sector']['finishes'])
    if '--write' in sys.argv:
        save(DETAIL, detail)
        save(MAP, city)


main()
