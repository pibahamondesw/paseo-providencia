import json
import os
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CACHE = os.path.join(ROOT, 'tools', 'data', '.cache')
MAP = os.path.join(ROOT, 'public', 'providencia.json')
DETAIL = os.path.join(ROOT, 'public', 'detalle.json')
AGENT = 'PaseoProvidencia/1.0'
SOUTH, WEST, NORTH, EAST = -33.4536, -70.6399, -33.4119, -70.5862
OVERPASS = 'https://overpass-api.de/api/interpreter'


def local(lon, lat):
    return (lon + 70.61) * 92970, (-33.427 - lat) * 110930


def geographic(x, z):
    return -70.61 + x / 92970, -33.427 - z / 110930


def cached(name):
    os.makedirs(CACHE, exist_ok=True)
    return os.path.join(CACHE, name)


def load(path):
    with open(path, encoding='utf-8') as f:
        return json.load(f)


def save(path, data):
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))


def download(url, name):
    path = cached(name)
    if not os.path.exists(path):
        request = urllib.request.Request(url, headers={'User-Agent': AGENT})
        with urllib.request.urlopen(request, timeout=300) as response, open(path, 'wb') as f:
            f.write(response.read())
    return path


def overpass(query, name):
    path = cached(name)
    if not os.path.exists(path):
        body = urllib.parse.urlencode({'data': query}).encode()
        request = urllib.request.Request(OVERPASS, body, headers={'User-Agent': AGENT})
        with urllib.request.urlopen(request, timeout=300) as response, open(path, 'wb') as f:
            f.write(response.read())
    return load(path)


def bbox():
    return f'{SOUTH},{WEST},{NORTH},{EAST}'
