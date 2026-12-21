import math
import sys

from common import DETAIL, bbox, load, local, overpass, save

REACH = 320


def query():
    area = bbox()
    return (
        f'[out:json][timeout:90];(node["railway"="subway_entrance"]({area});'
        f'nwr["railway"="station"]["station"="subway"]({area}););out center tags;'
    )


def main(write):
    rows = overpass(query(), 'metro.json')['elements']
    place = lambda row: local(row.get('center', row)['lon'], row.get('center', row)['lat'])
    stations = [(place(r), r['tags']['name']) for r in rows if r['tags'].get('railway') == 'station']
    entrances = []
    for row in rows:
        if row['tags'].get('railway') != 'subway_entrance':
            continue
        x, z = place(row)
        gap, name = min((math.dist((x, z), p), n) for p, n in stations)
        if gap < REACH:
            entrances.append([round(x, 1), round(z, 1), name, row['tags'].get('ref', '')])
    entrances.sort()
    print(len(entrances), 'accesos en', len({e[2] for e in entrances}), 'estaciones')
    if write:
        detail = load(DETAIL)
        detail['metro'] = entrances
        save(DETAIL, detail)


if __name__ == '__main__':
    main('--write' in sys.argv)
