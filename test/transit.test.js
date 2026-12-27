import test from 'node:test'
import assert from 'node:assert/strict'
import data from '../public/providencia.json' with { type: 'json' }
import { spawn, streetNetwork } from '../src/drive.js'
import { across, point, streetRules } from '../src/rules.js'
import { traffic } from '../src/traffic.js'
import detail from '../public/detalle.json' with { type: 'json' }
import { busStops, trafficLane } from '../src/transit.js'
import { collision, overlaps } from '../src/impact.js'
import { elevation, slope, riverChannel, bridge, railings } from '../src/terrain.js'

const network = streetNetwork(data.roads, detail.busLanes)
const rules = streetRules(network, data.marks)
rules.stops = busStops(network, rules.routes, data.busStops)

test('Los paraderos quedan en la vereda derecha y los buses abren las puertas una vez por parada', () => {
  const car = spawn(network)
  const world = traffic(network, rules, data.playgrounds, car)
  assert.ok(rules.stops.length > 250)
  for (const stop of rules.stops) {
    assert.ok(across(stop.edge, stop) > stop.edge.s.width)
    assert.ok(network.closest(stop.x, stop.z, null, true).edge > 1)
  }
  const bus = world.cars.find((a) => a.bus && a.edge.stop?.ref === 'PC2')
  assert.ok(bus)
  let seconds = 0
  for (let i = 0; i < 200; i++) {
    world.update(0.05)
    if (bus.doors > 0) {
      assert.equal(bus.speed, 0)
      assert.ok(Math.abs(bus.t - bus.edge.stop.t) < 0.16)
      seconds += 0.05
    }
    for (const a of world.cars) if (a !== bus) assert.ok(!overlaps(bus, a))
  }
  assert.ok(seconds > 4 && seconds < 4.6)
  assert.equal(bus.served.ref, 'PC2')
  assert.ok(bus.speed > 0)
})

test('El parachoques trasero de un bus tiene colisión aunque el centro esté a más de cinco metros', () => {
  const car = { x: 0, z: 0, dx: 0, dz: -1, speed: 6 }
  const bus = { ...point(car, 7), dx: 0, dz: -1, speed: 0, bus: true }
  assert.ok(!overlaps(car, { ...bus, bus: false }))
  assert.equal(collision(car, [bus])?.actor, bus)
  assert.ok(bus.damage > 0)
})

test('Las pendientes son continuas y los puentes incluyen un tablero y barandas sobre el cauce', () => {
  assert.ok(elevation(1200, 0) > elevation(-1000, 0) + 15)
  for (const s of network.segments) {
    assert.ok(Math.abs(slope(s, s.yaw)) < 0.06)
    assert.ok(Math.abs(elevation(s.x, s.z) - elevation(s.u, s.v)) < s.length * 0.06)
  }
  const channel = riverChannel(data.river[0])
  for (const [x, z] of [
    [-770, -499],
    [-414, -619],
    [16, -956],
  ]) {
    assert.ok(channel.distance(x, z) < 2)
    const { s } = network.closest(x, z)
    const blocks = []
    assert.ok(bridge({ block: (...args) => blocks.push(args) }, s, channel, network))
    assert.ok(blocks.some((b) => b[1] < -1 && b[3] > s.width * 2))
    assert.ok(blocks.some((b) => b[1] > 1))
  }
  assert.equal(bridge({}, network.closest(-535, -34).s, channel, network), false)
})

test('Las barandas de los puentes no invaden otras calzadas ni el bandejón', () => {
  const channel = riverChannel(data.river[0])
  let total = 0
  for (const s of network.segments)
    for (const { middle } of railings(s, channel, network)) {
      total++
      assert.ok(network.closest(...middle, s, true).edge >= 2.8)
    }
  assert.ok(total > 100)
  const passage = network.segments.find(
    (s) => !s.name && Math.round(s.u) === -1515 && Math.round(s.v) === 475,
  )
  assert.ok(railings(passage, channel, network).length < 4)
})

test('En Providencia se reservan las dos pistas derechas para buses y taxis donde están demarcadas', () => {
  const road = network.segments.find((s) => s.name === 'Av. Providencia' && s.busMask === 3 && s.lanes === 4)
  assert.ok(road)
  assert.equal(trafficLane(road, { seed: 7 }, 0), 2)
  assert.equal(trafficLane(road, { seed: 6 }, 0), 0)
  assert.equal(trafficLane(road, { bus: true }, 0), 0)
  assert.equal(trafficLane(road, { motorcycle: true, seed: 6 }, 1), 2)
  for (const s of network.segments) {
    const count = s.oneWay ? s.lanes : Math.floor(s.lanes / 2)
    assert.ok(s.busMask < 2 ** count)
  }
})

test('Las pistas con restricción matinal permiten tráfico general fuera de su horario', () => {
  const network = streetNetwork([['Prueba', 3, [[0, 0], [40, 0]], 1]], { 0: [-1] })
  const [road] = network.segments
  const car = { seed: 5 }
  for (const [hour, index] of [[7, 0], [7.5, 1], [9.99, 1], [10, 0]]) {
    network.updateBusLanes(hour)
    assert.equal(trafficLane(road, car, 0), index)
    assert.equal(road.busMask, 1)
  }
})
