import math
import sys

from common import DETAIL, bbox, load, local, overpass, save

TURNS = ('turn:lanes', 'turn:lanes:forward', 'turn:lanes:backward')
LEFT = ('left', 'slight_left')


def heading(a, b):
    length = math.hypot(b[0] - a[0], b[1] - a[1])
    return ((b[0] - a[0]) / length, (b[1] - a[1]) / length) if length else None


def approach(line, backward=False):
    line = line[::-1] if backward else line
    direction = heading(line[-2], line[-1])
    return direction and [round(v, 3) for v in (*line[-1], *direction)]


def lane_kind(lanes):
    options = [lane.split(';') for lane in lanes.split('|')]
    if any(len(lane) == 1 and lane[0] in LEFT for lane in options):
        return 'exclusive'
    if any(set(lane) & set(LEFT) for lane in options):
        return 'shared'
    return 'banned' if any(lane != [''] and lane != ['none'] and 'merge' not in lane[0] for lane in options) else None


def surveyed_lanes():
    query = f'''[out:json][timeout:120];(way["highway"][~"^(turn:lanes|turn:lanes:forward|turn:lanes:backward|turn)$"~"."]({bbox()}););out geom tags;'''
    for way in overpass(query, 'turn-lanes.json')['elements']:
        line = [local(p['lon'], p['lat']) for p in way['geometry']]
        for tag in TURNS:
            kind = tag in way['tags'] and lane_kind(way['tags'][tag])
            spot = approach(line, tag.endswith('backward') or way['tags'].get('oneway') == '-1')
            if kind and spot:
                yield kind, spot


def banned_turns():
    query = f'''[out:json][timeout:180];rel["type"="restriction"]["restriction"~"^(no_left_turn|only_straight_on|only_right_turn)$"]({bbox()})->.r;.r out body;way(r.r);out geom;node(r.r);out;'''
    elements = overpass(query, 'left-restrictions.json')['elements']
    ways = {e['id']: e for e in elements if e['type'] == 'way'}
    nodes = {e['id']: local(e['lon'], e['lat']) for e in elements if e['type'] == 'node'}
    for relation in elements:
        if relation['type'] != 'relation':
            continue
        members = {m['role']: m['ref'] for m in relation['members']}
        way, via = ways.get(members.get('from')), nodes.get(members.get('via'))
        if not way or not via:
            continue
        line = [local(p['lon'], p['lat']) for p in way['geometry']]
        starts_here = math.dist(line[0], via) < math.dist(line[-1], via)
        spot = approach(line, starts_here)
        if spot:
            yield 'banned', spot


turns = {'exclusive': [], 'shared': [], 'banned': []}
for kind, spot in (*surveyed_lanes(), *banned_turns()):
    if spot not in turns[kind]:
        turns[kind].append(spot)
print({kind: len(spots) for kind, spots in turns.items()})
if '--write' in sys.argv:
    detail = load(DETAIL)
    detail['leftTurns'] = turns
    save(DETAIL, detail)
