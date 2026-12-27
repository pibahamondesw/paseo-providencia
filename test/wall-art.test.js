import test from 'node:test'
import assert from 'node:assert/strict'
import { streetNetwork } from '../src/drive.js'
import { cityPlaces } from '../src/places.js'
import { streetRules } from '../src/rules.js'
import { artwork, suecia } from '../src/wall-art.js'
import data from '../public/providencia.json' with { type: 'json' }
import detail from '../public/detalle.json' with { type: 'json' }

const network = streetNetwork(data.roads, detail.busLanes)
streetRules(network, data.marks)
const places = cityPlaces(data, network, detail)

const walls = [...network.cells.keys()].flatMap((k) =>
  places.fences(k).map((piece) => {
    const [[x, z], [u, v]] = piece.path
    const length = Math.hypot(u - x, v - z)
    return { piece, length, style: artwork(piece, length) }
  }),
)

test('Los muros muestran todos los rayados sin cubrir la mayoría de la comuna', () => {
  const painted = walls.filter(({ style }) => style !== undefined)
  const plain = walls.filter(({ piece, length }) => piece.fence === 'wall' && piece.side && length >= 2.6)
  assert.deepEqual(new Set(painted.map(({ style }) => style)), new Set([0, 1, 2, 3, 4, 5, 'andes', 'slogan']))
  assert.ok(painted.length < plain.length * 0.3)
})

test('El mural de Suecia queda pegado a un edificio y mira a la calle entre las dos Providencias', () => {
  const out = { x: suecia.dz, z: -suecia.dx }
  const behind = { x: suecia.x - out.x, z: suecia.z - out.z }, front = { x: suecia.x + out.x, z: suecia.z + out.z }
  assert.ok(places.isInside(behind) && !places.isInside(front))
  const { s, edge } = network.nearest(front.x, front.z)
  assert.equal(s.name, 'Av. Suecia')
  assert.ok(edge > 1 && edge < 14)
})

test('El rayado largo cabe en su muro', () => {
  for (const { length, style } of walls) if (style === 'slogan') assert.ok(length >= 5.2)
})
