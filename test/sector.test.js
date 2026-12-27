import test from 'node:test'
import assert from 'node:assert/strict'
import { key, streetNetwork } from '../src/drive.js'
import { phase, streetRules } from '../src/rules.js'
import { cityPlaces } from '../src/places.js'
import { contains } from '../src/impact.js'
import detail from '../public/detalle.json' with { type: 'json' }
import data from '../public/providencia.json' with { type: 'json' }

const network = streetNetwork(data.roads)
const rules = streetRules(network, data.marks, data.busStops)
const places = cityPlaces(data, network, detail)
const { sector } = detail
const cells = []
for (let x = -300; x < 220; x += 128) for (let z = 1250; z < 2100; z += 128) cells.push(key(x, z))
const everywhere = (name) => cells.flatMap((k) => places.garden(k)[name] ?? [])

test('La laguna del parque tiene chorros dentro del agua y detiene al auto', () => {
  const ponds = everywhere('ponds')
  assert.equal(ponds.length, 3)
  for (const { path, jets } of ponds) for (const { x, z } of jets) assert.ok(contains(path, { x, z }))
  assert.ok(places.isBlocked({ x: -131, z: 1454 }, 0.5))
})

test('El parque queda cerrado con rejas y se entra por sus senderos', () => {
  const fences = cells.flatMap((k) => places.fences(k))
  const railings = fences.filter(({ fence }) => fence === 'railing')
  const total = railings.reduce((sum, { path: [a, b] }) => sum + Math.hypot(b[0] - a[0], b[1] - a[1]), 0)
  assert.ok(total > 1000)
  for (const { path } of railings)
    for (const [x, z] of path) assert.ok((network.closest(x, z, null, true)?.edge ?? 9) > 0.5)
  assert.ok(!places.isBlocked({ x: -115, z: 1649 }, 0.6))
})

test('Los árboles y faroles del sector no quedan en la laguna, los edificios ni las calles', () => {
  const items = [...everywhere('trees'), ...everywhere('lamps'), ...everywhere('benches')].filter((item) => contains(sector.park, item))
  assert.ok(items.filter(({ shape }) => shape?.kind === 'palm').length > 40)
  for (const item of items) {
    assert.ok(!places.isInside(item))
    assert.ok(!sector.ponds.some(([path]) => contains(path, item)))
    assert.ok((network.closest(item.x, item.z, null, true)?.edge ?? 9) > 3.35)
  }
})

test('En Antonio Varas con Vasconia ningún semáforo apunta contra el sentido de otra calle', () => {
  const near = rules.controls.filter((m) => m.type === 'light' && Math.hypot(m.x + 241, m.z - 1685) < 45)
  assert.ok(near.some((m) => m.s.name === 'Vasconia') && near.some((m) => /Antonio Varas/.test(m.s.name)))
  for (const m of near) {
    assert.ok(!m.s.oneWay || m.dx * m.s.dx * m.s.oneWay + m.dz * m.s.dz * m.s.oneWay > 0.9)
    for (const other of near) assert.ok(m.dx * other.dx + m.dz * other.dz > -0.7)
  }
  const [main, second, slip] = [[-243.9, 1711], [-251.3, 1685.3], [-239.6, 1694.6]].map(([x, z]) => near.find((m) => Math.hypot(m.x - x, m.z - z) < 1))
  const west = near.find((m) => m.s.name === 'Vasconia' && m !== slip)
  assert.ok(second && slip)
  for (let time = 0; time < 32; time += 0.5) {
    assert.equal(phase(main, time), phase(second, time))
    assert.equal(phase(main, time), phase(slip, time))
    assert.ok(phase(main, time) === 'red' || phase(west, time) === 'red')
  }
})
