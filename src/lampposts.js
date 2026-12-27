import { spun } from './masonry.js'

const iron = 0x23292a,
  warm = 0xffdfa6,
  haloTone = 0xffc987

const sphere = (radius, y, rings = 6) => Array.from({ length: rings + 1 }, (_, i) => [Math.sin((i * Math.PI) / rings) * radius + 0.001, y - Math.cos((i * Math.PI) / rings) * radius])

function halo(pool, x, y, z, radius) {
  for (const [dx, dz] of [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ])
    pool.face([x - dx * radius, y - radius, z - dz * radius], [x + dx * radius, y - radius, z + dz * radius], [x + dx * radius, y + radius, z + dz * radius], [x - dx * radius, y + radius, z - dz * radius], 0x8a6a44)
}

const spill = (pool, x, z, reach) => pool.face([x - reach, 0.17, z + reach], [x + reach, 0.17, z + reach], [x + reach, 0.17, z - reach], [x - reach, 0.17, z - reach], haloTone)

const post = [[0.17, 0.08], [0.17, 0.16], [0.1, 0.24], [0.085, 0.75], [0.055, 0.85]]

export function drawParkLamp({ solid, lights, pool }, { x, z, globes }) {
  if (globes) {
    spun(solid, x, z, [...post, [0.045, 3.4], [0.07, 3.46], [0.001, 3.6]], iron)
    solid.block(x, 3.36, z, 0.8, 0.045, 0.045, iron)
    for (const side of [-1, 1]) {
      const u = x + side * 0.4
      spun(solid, u, z, [[0.03, 3.36], [0.09, 3.45], [0.1, 3.5]], iron)
      spun(lights, u, z, sphere(0.18, 3.66), warm)
      spun(solid, u, z, [[0.06, 3.83], [0.001, 3.9]], iron)
      halo(pool, u, 3.66, z, 0.75)
    }
  } else {
    spun(solid, x, z, [...post, [0.04, 3.55]], iron)
    spun(lights, x, z, [[0.09, 3.55], [0.13, 3.78]], warm)
    spun(solid, x, z, [[0.1, 3.52], [0.1, 3.56]], iron)
    spun(solid, x, z, [[0.3, 3.8], [0.3, 3.84], [0.1, 3.93], [0.001, 3.95]], iron)
    spun(lights, x, z, [[0.001, 3.79], [0.27, 3.79]], warm)
    halo(pool, x, 3.72, z, 0.85)
  }
  spill(pool, x, z, 6)
}
