import test from 'node:test'
import assert from 'node:assert/strict'
import { courier, curbsideLane, onSidewalk } from '../src/couriers.js'
import { metroRiders } from '../src/crowd.js'

function street(lanes) {
  const s = { lanes, oneWay: true, laneWidth: 3.2, width: lanes * 1.6 }
  return { s, x: 0, z: 0, dx: 0, dz: -1, length: 120 }
}

function rider(edge, lane = 0) {
  return { delivery: true, motorcycle: true, edge, t: 30, lane, aim: lane, x: 0, z: -30, dx: 0, dz: -1, speed: 8, cruise: 13, lean: 0 }
}

const stopped = (z) => ({ x: 0, z, dx: 0, dz: -1, speed: 0 })

test('El repartidor se mete entre dos pistas cuando el tránsito se detiene', () => {
  const a = rider(street(2))
  courier(a, [a, stopped(-38)], [], 10, 0.1)
  assert.equal(a.aim, 0.5)
  assert.ok(a.lane > 0 && a.lane < 0.5)
})

test('En una calle de una pista se sube a la vereda solo si no hay peatones', () => {
  const edge = street(1)
  const free = rider(edge)
  free.speed = 2
  courier(free, [free, stopped(-36)], [], 10, 0.1)
  assert.equal(free.aim, curbsideLane(edge.s))
  const blocked = rider(edge)
  blocked.speed = 2
  courier(blocked, [blocked, stopped(-36)], [{ x: 0.5, z: -40 }], 10, 0.1)
  assert.equal(blocked.aim, -0.42)
  free.lane = curbsideLane(edge.s)
  assert.ok(onSidewalk(free))
  courier(free, [free], [], 20, 0.1)
  assert.equal(free.cruise, 3.6)
})

test('Salen más pasajeros del Metro en hora punta y nadie de madrugada', () => {
  assert.ok(metroRiders(8) > metroRiders(12))
  assert.ok(metroRiders(18.5) > metroRiders(15))
  assert.equal(metroRiders(3), 0)
})

test('Quien entra a una rotonda cede el paso y quien circula por el anillo no se detiene', async () => {
  const { readFileSync } = await import('node:fs')
  const { streetNetwork } = await import('../src/drive.js')
  const { streetRules, roundabouts } = await import('../src/rules.js')
  const data = JSON.parse(readFileSync(new URL('../public/providencia.json', import.meta.url)))
  const network = streetNetwork(data.roads)
  const rings = roundabouts(network.segments)
  assert.ok(rings.size >= 5)
  const { controls } = streetRules(network, data.marks)
  const ringRoad = [...rings].find((road) => data.roads[road][0] === 'Los Nogales')
  const nearRing = controls.filter((m) => m.road === ringRoad)
  assert.equal(nearRing.filter((m) => m.type !== 'bump' && m.type !== 'exit').length, 0)
  const entries = controls.filter((m) => m.type === 'yield' && Math.hypot(m.x - 524, m.z - 98) < 45)
  assert.ok(entries.length >= 1)
})
