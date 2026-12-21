import test from 'node:test'
import assert from 'node:assert/strict'
import { drive, spawn, streetNetwork } from '../src/drive.js'
import { distance, point, streetRules } from '../src/rules.js'
import { cityPlaces } from '../src/places.js'
import { bayFor } from '../src/refuel.js'
import data from '../public/providencia.json' with { type: 'json' }
import detail from '../public/detalle.json' with { type: 'json' }

const network = streetNetwork(data.roads)
streetRules(network, data.marks)
const { stations } = cityPlaces(data, network, detail)

test('Las bencineras del mapa se levantan bajo su techo real', () => {
  assert.ok(stations.length >= 26, String(stations.length))
  for (const station of stations) {
    const [corner] = data.buildings[station.canopyIndex][1]
    assert.ok(distance(station, { x: corner[0], z: corner[1] }) < 30, station.target.name)
  }
})

test('Cada bencinera tiene entrada, salida y surtidores fuera de la calzada', () => {
  for (const station of stations) {
    const { name } = station.target
    assert.equal(station.ramps.length, 2, name)
    assert.ok(station.ramps[1] - station.ramps[0] > 4, name)
    for (const bay of station.bays) {
      assert.ok(station.holds(bay), name)
      assert.equal(bayFor(station, bay)?.pump, bay.pump, name)
    }
    for (const pump of station.pumps) assert.ok(network.closest(pump.x, pump.z, null, true).edge > 0.5, name)
  }
})

test('Entrar por el acceso no cuenta como subirse a la vereda', () => {
  const [station] = stations
  network.forecourt = (p) => stations.some((s) => s.holds(p))
  const [street, inside] = station.target.approach
  const car = Object.assign(spawn(network), { ...point({ ...station.canopy, ...inside }, 0, 0), speed: 2 })
  car.yaw = Math.atan2(inside.x - street.x, street.z - inside.z)
  drive(car, network, new Set(['KeyW']), 0.02)
  assert.ok(car.onForecourt)
})

test('Detenerse algo corrido o centrado entre dos islas igual cuenta como llegar al surtidor', () => {
  for (const station of stations)
    for (const shift of [-1.2, 1.2]) {
      const [bay] = station.bays
      const car = { ...bay, ...point(bay, 0.8, shift) }
      if (station.holds(car)) assert.ok(bayFor(station, car), station.target.name)
    }
})
