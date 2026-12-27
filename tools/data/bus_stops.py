import sys

from common import DETAIL, MAP, load, overpass, bbox, save

QUERY = f'[out:json][timeout:120];node["highway"="bus_stop"]({bbox()});out;'


def readable(tags):
    name = tags.get('ref_name') or tags.get('name') or ''
    return name.split(' / ')[-1].replace('(M)', 'Metro').strip()


def main():
    elements = overpass(QUERY, 'bus-stops.json')['elements']
    known = {ref for _, _, ref in load(MAP)['busStops']}
    stops = {}
    for element in elements:
        tags = element.get('tags', {})
        ref = tags.get('ref')
        if ref not in known:
            continue
        routes = [route for route in tags.get('route_ref', '').split(';') if route]
        stops[ref] = [readable(tags), tags.get('local_ref', ''), routes]
    print(f'{len(stops)} de {len(known)} paraderos con nombre y recorridos')
    if '--write' in sys.argv:
        detail = load(DETAIL)
        detail['stops'] = stops
        save(DETAIL, detail)


main()
