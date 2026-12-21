import sys

from common import DETAIL, MAP, bbox, load, local, overpass, save

QUERY = f'[out:json][timeout:90];nwr["amenity"="fuel"]({bbox()});out geom tags;'
CANOPY_REACH = 26


def area(path):
    return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(path, path[1:] + path[:1]))) / 2


def centre(path):
    return sum(x for x, _ in path) / len(path), sum(z for _, z in path) / len(path)


def distance(a, b):
    return ((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2) ** 0.5


def main():
    elements = overpass(QUERY, 'fuel.json')['elements']
    city, detail = load(MAP), load(DETAIL)
    buildings = [(i, centre(path), area(path), height) for i, (height, path) in enumerate(city['buildings'])]
    stations = []
    for element in elements:
        tags = element['tags']
        spot = centre([local(p['lon'], p['lat']) for p in element.get('geometry', [element])])
        reach = 5 if tags.get('building') == 'roof' else CANOPY_REACH
        near = sorted(
            (distance(at, spot), i, at) for i, at, size, height in buildings if distance(at, spot) < reach and 65 < size < 420 and not height
        )
        if not near:
            print('sin techo', tags.get('name'), spot)
            continue
        _, canopy, at = near[0]
        shops = [
            (distance(where, at), i)
            for i, where, size, height in buildings
            if i != canopy and 6 < distance(where, at) < 27 and 45 < size < 300 and not height
        ]
        street = tags.get('addr:street', '').replace('Avenida ', 'Av. ')
        stations.append([tags['name'].title(), canopy, min(shops)[1] if shops else -1, street])
    detail['fuel'] = stations
    print(len(stations), stations)
    if '--write' in sys.argv:
        save(DETAIL, detail)


main()
