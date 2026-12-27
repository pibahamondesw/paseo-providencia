import test from 'node:test'
import assert from 'node:assert/strict'
import { key, streetNetwork, tile } from '../src/drive.js'
import { distance, streetRules } from '../src/rules.js'
import { cityPlaces } from '../src/places.js'
import { crowd } from '../src/crowd.js'
import detail from '../public/detalle.json' with { type: 'json' }
import data from '../public/providencia.json' with { type: 'json' }

test('Las conversaciones y los juegos de pelota ocupan lugares sin árboles, bancas ni calzada', () => {
  const network = streetNetwork(data.roads)
  streetRules(network)
  const places = cityPlaces(data, network, detail)
  const car = { x: 252, z: 1322 }
  const cells = [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => key(car.x + i * tile, car.z + j * tile)))
  const people = crowd(network, places, [], data.playgrounds).around(car, cells, [], 0, 12)
  const settled = people.filter(({ id, playsBall }) => id.startsWith('chat:') || playsBall)
  assert.ok(settled.length > 6)
  for (const { path } of settled)
    for (const p of path) {
      assert.ok(!places.isBlocked(p, 0.2))
      assert.ok(places.streetEdge(p.x, p.z) > 0.4)
      assert.ok(places.propsNear(p, 1).every((prop) => distance(prop, p) > prop.reach))
    }
})
