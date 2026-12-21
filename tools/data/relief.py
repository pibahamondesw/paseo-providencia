import concurrent.futures
import json
import math
import os

import numpy as np
import rasterio

from common import ROOT, download

ZOOM = 9
X = (-70.61 + 180) / 360 * 2**ZOOM
Y = (1 - math.asinh(math.tan(math.radians(-33.427))) / math.pi) / 2 * 2**ZOOM
METERS_PER_TILE = 40075000 * math.cos(math.radians(-33.427)) / 2**ZOOM
CAR_ALTITUDE = 617


def tile(position):
    x, y = position
    path = download(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{ZOOM}/{x}/{y}.png', f'relief-{x}-{y}.png')
    with rasterio.open(path) as ds:
        a = ds.read().astype(float)
        return a[0] * 256 + a[1] - 32768


def main():
    ix, iy = int(X) - 1, int(Y) - 1
    with concurrent.futures.ThreadPoolExecutor(4) as pool:
        tiles = list(pool.map(tile, [(x, y) for y in range(iy, iy + 3) for x in range(ix, ix + 3)]))
    grid = np.block([tiles[:3], tiles[3:6], tiles[6:]])
    bearing = np.arange(720) * np.pi / 360
    reach = np.arange(2000, 54000, 150)[:, None]
    x = (X - ix + reach * np.sin(bearing) / METERS_PER_TILE) * 256 - 0.5
    y = (Y - iy - reach * np.cos(bearing) / METERS_PER_TILE) * 256 - 0.5
    u, v = x.astype(int), y.astype(int)
    altitude = sum(grid[v + j, u + i] * (1 - abs(x - u - i)) * (1 - abs(y - v - j)) for i in range(2) for j in range(2))
    profile = []
    for low, high in [(2000, 14000), (14000, 54000)]:
        index = np.argmax(np.where((reach >= low) & (reach < high), (altitude - CAR_ALTITUDE) / reach, -1), axis=0)
        profile.append([[int(altitude[r, i]), int(reach[r, 0])] for i, r in enumerate(index)])
    with open(os.path.join(ROOT, 'src', 'relief.json'), 'w') as f:
        json.dump(profile, f, separators=(',', ':'))
    print('highest ridge', max(profile[-1]))


if __name__ == '__main__':
    main()
