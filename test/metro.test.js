import test from 'node:test'
import assert from 'node:assert/strict'
import { crowd } from '../src/crowd.js'
import { streetNetwork } from '../src/drive.js'
import { doorOpening, stroll } from '../src/people.js'
import { cityPlaces } from '../src/places.js'
import { collectionDuration, collectionPose, restaurants, restaurantStop } from '../src/shops.js'
import { distance, point } from '../src/rules.js'
import data from '../public/providencia.json' with { type: 'json' }
import detail from '../public/detalle.json' with { type: 'json' }

const network = streetNetwork(data.roads)
const places = cityPlaces(data, network, detail)
const losLeones = places.metro.filter((entrance) => entrance.station === 'Los Leones')

test('Los pasajeros de Los Leones suben la escalera, llegan a la vereda y siguen caminando', () => {
  assert.equal(losLeones.length, 2)
  for (const entrance of losLeones) {
    const people = crowd(network, places)
    const car = { x: entrance.x + 30, z: entrance.z, speed: 0, dx: 1, dz: 0 }
    const riders = people.around(car, [], [], 0, 8).filter((p) => p.id.startsWith('metro:' + entrance.x))
    assert.ok(riders.length > 2)
    for (const rider of riders) {
      let deepest = 0,
        seconds = 0
      while (!rider.sidewalk && seconds < 90) {
        stroll(rider, 0.05, { car, time: seconds })
        if (!rider.hidden) deepest = Math.min(deepest, rider.ground)
        assert.equal(doorOpening(rider), 0)
        seconds += 0.05
      }
      assert.ok(rider.sidewalk, 'no llegó a la vereda')
      assert.ok(deepest < -2)
      for (let t = 0; t < 40; t += 0.05) stroll(rider, 0.05, { car, time: seconds + t })
      assert.ok(!rider.hidden)
      assert.ok(Math.abs(rider.ground - 0.145) < 1e-6)
    }
  }
})

test('Quien vuelve al metro baja y deja su lugar a otra persona', () => {
  const [entrance] = losLeones
  const people = crowd(network, places)
  const car = { x: entrance.x + 30, z: entrance.z, speed: 0, dx: 1, dz: 0 }
  const rider = people.around(car, [], [], 0, 8).find((p) => p.id.startsWith('metro:'))
  Object.assign(rider, { hidden: false, pause: 0, direction: -1, travelled: rider.length - 0.1 })
  const { seed } = rider
  for (let t = 0; t < 40 && !rider.hidden; t += 0.05) stroll(rider, 0.05, { car, time: t })
  assert.ok(rider.hidden)
  assert.ok(distance(rider, entrance) < 4.5)
  assert.notEqual(rider.seed, seed)
})

test('La puerta de un edificio sólo se abre cuando su visitante está junto a ella', () => {
  const visitor = { door: {}, travelled: 0.3, hidden: false }
  assert.equal(doorOpening(visitor), 1)
  assert.equal(doorOpening({ ...visitor, sidewalk: {} }), 0)
  assert.equal(doorOpening({ ...visitor, travelled: 3 }), 0)
  assert.equal(doorOpening({ ...visitor, hidden: true, pause: 5 }), 0)
})

test('El retiro llega a la puerta de Horus y evita las escaleras de Catapilcana', () => {
  for (const shop of restaurants) {
    const target = restaurantStop(network, shop)
    const trip = { target, collect: true }
    trip.duration = collectionDuration(trip, target)
    for (let i = 1; i < 200; i++) {
      trip.wait = trip.duration * i / 200
      const pose = collectionPose(trip, target)
      assert.ok(!places.onStairs(pose, 0.22), shop.name)
      assert.ok(pose.velocity < 2.6)
      if (i === 100 && shop.name === 'Horus Vegan') {
        const entrance = point({ ...target.facade, ...target.outward }, 0.65, 4.4 - 1.85)
        assert.ok(distance(pose, entrance) < 0.01)
      }
    }
  }
})
