import concurrent.futures
import math
import os

import numpy as np
import rasterio

from common import ROOT, download

ZOOM = 10
LATITUDE, LONGITUDE = -33.427, -70.61
X = (LONGITUDE + 180) / 360 * 2**ZOOM
Y = (1 - math.asinh(math.tan(math.radians(LATITUDE))) / math.pi) / 2 * 2**ZOOM
METERS_PER_TILE = 40075000 * math.cos(math.radians(LATITUDE)) / 2**ZOOM
METERS_PER_PIXEL = METERS_PER_TILE / 256
CITY_ALTITUDE = 617
EARTH_RADIUS = 6371000 * 1.15
BEARINGS = 720
RINGS = np.geomspace(1500, 72000, 49)
TILES_AROUND = 2


def tile(position):
    x, y = position
    path = download(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{ZOOM}/{x}/{y}.png', f'relief-{ZOOM}-{x}-{y}.png')
    with rasterio.open(path) as ds:
        a = ds.read().astype(float)
        return a[0] * 256 + a[1] + a[2] / 256 - 32768


def mosaic():
    left, top = int(X) - TILES_AROUND, int(Y) - TILES_AROUND
    size = 2 * TILES_AROUND + 1
    with concurrent.futures.ThreadPoolExecutor(6) as pool:
        tiles = list(pool.map(tile, [(x, y) for y in range(top, top + size) for x in range(left, left + size)]))
    return np.block([tiles[i * size:(i + 1) * size] for i in range(size)]), left, top


def sampler(grid):
    def sample(x, y):
        x, y = np.clip(x, 0, grid.shape[1] - 2), np.clip(y, 0, grid.shape[0] - 2)
        u, v = x.astype(int), y.astype(int)
        return sum(grid[v + j, u + i] * (1 - abs(x - u - i)) * (1 - abs(y - v - j)) for i in range(2) for j in range(2))
    return sample


def smooth(grid):
    padded = np.pad(grid, 1, mode='edge')
    return sum(padded[1 + j:padded.shape[0] - 1 + j, 1 + i:padded.shape[1] - 1 + i] for i in (-1, 0, 1) for j in (-1, 0, 1)) / 9


def main():
    grid, left, top = mosaic()
    softened = smooth(grid)
    south, east = np.gradient(softened, METERS_PER_PIXEL)
    altitude_at, east_at, south_at = sampler(grid), sampler(east), sampler(south)
    bearing = np.arange(BEARINGS) * 2 * np.pi / BEARINGS
    rows = []
    for near, far in zip(RINGS[:-1], RINGS[1:]):
        reach = np.linspace(near, far, max(4, int((far - near) / 90)), endpoint=False)[:, None]
        x = (X - left + reach * np.sin(bearing) / METERS_PER_TILE) * 256 - 0.5
        y = (Y - top - reach * np.cos(bearing) / METERS_PER_TILE) * 256 - 0.5
        altitude = altitude_at(x, y)
        rise = (altitude - CITY_ALTITUDE - reach**2 / (2 * EARTH_RADIUS)) / reach
        highest = np.argmax(rise, axis=0), np.arange(BEARINGS)
        slopes = [np.clip(at(x[highest], y[highest]), -2, 2) * 8000 for at in (east_at, south_at)]
        rows.append(np.stack([altitude[highest], np.broadcast_to(reach, x.shape)[highest] / 4, *slopes], axis=-1))
    relief = np.round(np.stack(rows)).astype('<i2')
    relief.tofile(os.path.join(ROOT, 'public', 'relief.bin'))
    print('rings', relief.shape[0], 'highest', relief[:, :, 0].max(), 'bytes', relief.nbytes)


if __name__ == '__main__':
    main()
