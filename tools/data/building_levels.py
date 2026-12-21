import sys

from common import DETAIL, MAP, load, save
from open_buildings import median_height, raster

FLOOR = 3.2


def floors(estimate):
    return max(1, min(62, round(estimate / FLOOR)))


def main(write):
    city, detail = load(MAP), load(DETAIL)
    heights = raster()
    levels = list(detail['levels'])
    changed = 0
    for index, (height, path) in enumerate(city['buildings']):
        if height:
            continue
        estimate = median_height(heights, path)
        if estimate < 2:
            continue
        level = chr(48 + floors(estimate))
        changed += level != levels[index]
        levels[index] = level
    print('distintos', changed)
    if write:
        detail['levels'] = ''.join(levels)
        save(DETAIL, detail)


if __name__ == '__main__':
    main('--write' in sys.argv)
