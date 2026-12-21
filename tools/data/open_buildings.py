import numpy as np
import rasterio
from rasterio.warp import transform
from rasterio.windows import Window

from common import cached

URL = 'https://storage.googleapis.com/open-buildings-temporal-data/v1/geotiffs/9662c_2023_06_30/tile_{}.tif'
TILES = [('uC5JezMZfDo', 16400, 8600), ('TS3_b5IzBc8', 0, 3200)]
ORIGIN_EAST, ORIGIN_NORTH, PIXEL = 346912, 6302536, 2


def crop():
    for name, top, rows in TILES:
        path = cached(f'height-{name}.npy')
        try:
            open(path).close()
            continue
        except FileNotFoundError:
            pass
        with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', GDAL_HTTP_MAX_RETRY=2):
            with rasterio.open('/vsicurl/' + URL.format(name)) as source:
                band = source.read(2, window=Window(4000, top, 12600, rows), out_shape=(rows // 4, 3150))
        np.save(path, band)


def raster():
    crop()
    return np.vstack([np.load(cached(f'height-{name}.npy')) for name, *_ in TILES])


def pixels(path):
    points = np.array(path)
    east, north = transform(4326, 32719, -70.61 + points[:, 0] / 92970, -33.427 - points[:, 1] / 110930)
    return np.array([(np.array(east) - ORIGIN_EAST) / PIXEL - 0.5, (ORIGIN_NORTH - np.array(north)) / PIXEL - 0.5]).T


def median_height(heights, path, minimum_samples=5):
    import shapely as sh

    q = pixels(path)
    left, top = np.maximum(np.floor(q.min(0)).astype(int), 0)
    right, bottom = np.minimum(np.ceil(q.max(0)).astype(int) + 1, heights.shape[::-1])
    if right <= left or bottom <= top:
        return 0
    rows, columns = np.ogrid[top:bottom, left:right]
    samples = heights[top:bottom, left:right][sh.contains_xy(sh.Polygon(q), columns, rows)]
    return float(np.median(samples)) if len(samples) > minimum_samples else 0


if __name__ == '__main__':
    print(raster().shape)
