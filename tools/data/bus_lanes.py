import math
import sys
from collections import defaultdict

from common import DETAIL, MAP, bbox, load, local, overpass, save


def lane_mask(tags, lanes):
    order = tags.get('bus:lanes') or tags.get('psv:lanes')
    if order:
        return sum(1 << i for i, value in enumerate(reversed(order.split('|'))) if value == 'designated')
    if tags.get('highway') == 'busway':
        return (1 << lanes) - 1
    count = tags.get('lanes:bus') or tags.get('lanes:psv')
    if count:
        return (1 << int(count)) - 1
    return int(tags.get('busway:right') == 'lane' or tags.get('busway:both') == 'lane')


def segments():
    query = f'''[out:json][timeout:120];(
        way["highway"][~"^(busway|lanes:bus|lanes:psv|bus:lanes|psv:lanes)"~"."]({bbox()});
        way["highway"="busway"]({bbox()});
        way["highway"]["bus"="designated"]({bbox()});
    );out geom tags;'''
    streets = defaultdict(list)
    for way in overpass(query, 'bus-lanes.json')['elements']:
        tags = way['tags']
        name = tags.get('name', '').replace('Avenida ', 'Av. ')
        mask = lane_mask(tags, int(tags.get('lanes', 1)))
        if not mask or not name:
            continue
        if tags.get('psv:conditional', '').startswith('designated @ (Mo-Fr 07:30-10:00'):
            mask = -mask
        line = [local(p['lon'], p['lat']) for p in way['geometry']]
        for (x, z), (u, v) in zip(line, line[1:]):
            length = math.hypot(u - x, v - z)
            if length:
                streets[name].append((x, z, (u - x) / length, (v - z) / length, length, mask))
    return streets


def match(ways, a, b, lanes):
    x, z = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
    dx, dz = b[0] - a[0], b[1] - a[1]
    best, result = 2.5, 0
    for u, v, ex, ez, length, mask in ways:
        if abs(dx * ex + dz * ez) < math.hypot(dx, dz) * 0.92:
            continue
        t = min(length, max(0, (x - u) * ex + (z - v) * ez))
        gap = math.hypot(x - u - t * ex, z - v - t * ez)
        if gap < best:
            best = gap
            result = (abs(mask) & ((1 << lanes) - 1)) * (-1 if mask < 0 else 1)
    return result


streets = segments()
detail = load(DETAIL)
marked = {}
for i, (name, lanes, path, one_way, *_) in enumerate(load(MAP)['roads']):
    if name not in streets:
        continue
    count = lanes if one_way else lanes // 2
    masks = [match(streets[name], a, b, count) for a, b in zip(path, path[1:])]
    if any(masks):
        marked[str(i)] = masks
print(len(marked), 'vías,', sum(bool(mask) for masks in marked.values() for mask in masks), 'tramos')
if '--write' in sys.argv:
    detail['busLanes'] = marked
    save(DETAIL, detail)
