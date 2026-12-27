import test from 'node:test'
import assert from 'node:assert/strict'
import { crackOnset, grainPixels } from '../src/surfaces.js'
import { sprayLeaves } from '../src/foliage.js'
import { atmosphere, brightenAtmosphere } from '../src/atmosphere.js'
import { manholesAlong } from '../src/paving.js'
import * as T from 'three'

test('El grano de las superficies es determinista y se repite sin costura visible', () => {
  const size = 64
  const pixels = grainPixels(size)
  assert.deepEqual(pixels, grainPixels(size))
  const clouds = (x, y) => pixels[(y * size + x) * 4 + 3]
  for (let y = 0; y < size; y++) assert.ok(Math.abs(clouds(size - 1, y) - clouds(0, y)) < 60)
})

test('El follaje rodea su centro con normales unitarias e índices válidos', () => {
  const batch = { positions: [], normals: [], colors: [], uv: [], indices: [] }
  sprayLeaves(batch, 10, 5, -4, 2, 0x659239, 1)
  const vertices = batch.positions.length / 3
  assert.equal(batch.uv.length, vertices * 2)
  assert.ok(vertices <= 64)
  assert.ok(batch.indices.every((i) => i < vertices))
  for (let i = 0; i < vertices; i++) {
    const [x, y, z] = batch.positions.slice(i * 3, i * 3 + 3)
    assert.ok(Math.hypot(x - 10, y - 5, z + 4) < 4)
    assert.ok(Math.abs(Math.hypot(...batch.normals.slice(i * 3, i * 3 + 3)) - 1) < 1e-6)
  }
})

test('El cielo reflejado se oscurece de noche', () => {
  const brightness = (daylight) => {
    brightenAtmosphere({ sun: { x: 0, y: daylight ? 1 : -1, z: 0 }, daylight, clouds: 0 }, new T.Color(), new T.Color(1, 1, 1))
    const { r, g, b } = atmosphere.zenith.value
    return r + g + b
  }
  assert.ok(brightness(0) < brightness(1) / 4)
  assert.equal(atmosphere.sunlight.value.r, 1)
})

test('Las grietas son ocasionales en el asfalto', () => {
  const size = 256
  const pixels = grainPixels(size)
  const clouds = (u, v) => pixels[((((Math.floor(v * size) % size) + size) % size) * size + (((Math.floor(u * size) % size) + size) % size)) * 4 + 3] / 255
  let weathered = 0,
    total = 0
  for (let x = 0; x < 1200; x += 3)
    for (let z = 0; z < 1200; z += 3) {
      total++
      if (clouds(x * 0.017, z * 0.017) > crackOnset.weathered[0] && clouds(z * 0.0071, x * 0.0071) > crackOnset.district[0]) weathered++
    }
  assert.ok(weathered / total > 0.005 && weathered / total < 0.06, `${weathered / total}`)
})

test('Las tapas de alcantarillado siguen el eje de la calle a distancia regular', () => {
  const street = { start: 130, length: 400, lanes: 2, laneWidth: 3.2, width: 3.2 }
  const spots = manholesAlong(street)
  assert.ok(spots.length <= 5)
  assert.equal(new Set(spots.map(({ offset }) => offset)).size, 1)
  spots.slice(1).forEach(({ t }, i) => assert.equal(t - spots[i].t, 90))
  assert.deepEqual(manholesAlong({ ...street, start: 0, length: 80 }).map(({ t }) => t), [0])
})
