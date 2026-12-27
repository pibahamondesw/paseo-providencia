import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { streetNetwork } from '../src/drive.js'
import { pavement } from '../src/terrain.js'
import { sidewalkReach } from '../src/curbs.js'
import { cityPlaces } from '../src/places.js'
import { across, streetRules } from '../src/rules.js'
import { fleet } from '../src/fleet.js'
import { drawShowroom, isDealer } from '../src/showrooms.js'
import data from '../public/providencia.json' with { type: 'json' }
import detail from '../public/detalle.json' with { type: 'json' }

const network = streetNetwork(data.roads, detail.busLanes)
streetRules(network, data.marks)
const places = cityPlaces(data, network, detail)

test('Las vitrinas de Bilbao tienen letreros propios y dejan libre el acceso al local', () => {
  for (const [x, z, name, model] of [
    [-728, 1424, 'Guillermo Morales', 'compass'],
    [-579, 1402, 'Red Cars Bilbao', 'yaris'],
    [-680, 1380, 'Dumay', 'cx5'],
    [781, 1145, 'Suzuki Chile', 'jimny'],
  ]) {
    const door = places.solidsNear({ x, z }).filter((p) => p.kind === 'building').map(places.entrance)
      .find((p) => p && Math.hypot(p.x - x, p.z - z) < 1)
    assert.equal(door.showroom.name, name)
    assert.ok(door.showroom.cars.some((a) => a.model === model))
    for (const car of door.showroom.cars)
      for (const [x, z] of car.path) assert.ok(Math.abs(across(door, { x, z })) > 1.2)
    const entries = []
    const batch = {
      block(...args) { assert.ok(args.every(Number.isFinite)) },
      face(...args) { assert.ok(args.slice(0, 4).flat().every(Number.isFinite)) },
    }
    const layers = { solid: batch, detail: batch, pool: batch, lights: batch, signs: { add: (sign, _, at) => entries.push({ ...sign, ...at }) } }
    drawShowroom(layers, { ...door, w: door.wide, yaw: Math.atan2(door.dx, -door.dz) }, door.showroom)
    assert.equal(entries[0].name.toLowerCase(), name.toLowerCase())
    assert.ok(entries.every(({ t, half, out }) => Math.abs(t) + half < door.wide / 2 && out < door.edge))
  }
  assert.ok(!isDealer('Repuestos Volkswagen') && !isDealer('Servicio Honda'))
})

test('Los autos de exhibición usan la flota existente y son obstáculos fuera de la vereda', () => {
  const cars = fleet(new T.Scene())
  for (const car of places.displayCars) {
    assert.ok(car.parked && car.ground >= pavement)
    assert.ok(places.solidsNear(car).includes(car))
    assert.doesNotThrow(() => cars.park(car, new T.Matrix4(), 1))
    for (const [x, z] of car.path) {
      assert.ok(network.closest(x, z, null, true).edge >= sidewalkReach)
      assert.ok(!places.isInside({ x, z }))
    }
  }
})
