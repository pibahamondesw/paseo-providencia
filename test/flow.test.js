import test from 'node:test'
import assert from 'node:assert/strict'
import data from '../public/providencia.json' with { type: 'json' }
import { spawn, streetNetwork } from '../src/drive.js'
import { across, distance, point, streetRules } from '../src/rules.js'
import { cityPlaces } from '../src/places.js'
import { hornFor } from '../src/horns.js'
import { traffic } from '../src/traffic.js'
import { overlaps, penetration } from '../src/impact.js'

const network = streetNetwork(data.roads)
const rules = streetRules(network, data.marks)
const places = cityPlaces(data, network)

test('Con tránsito denso ningún cruce queda trabado', () => {
  for (const [x, z] of [
    [59, 528],
    [273, -477],
  ]) {
    const car = spawn(network)
    const { rx, rz } = network.closest(x, z)
    Object.assign(car, { x: x - rx + 40, z: z - rz + 40, yaw: 0 })
    const world = traffic(network, rules, data.playgrounds, car, places)
    world.reset(4)
    const stillFor = new Map()
    for (let i = 0; i < 3000; i++) {
      world.update(0.05)
      for (const a of world.cars) stillFor.set(a, a.speed < 0.2 ? (stillFor.get(a) ?? 0) + 0.05 : 0)
    }
    const stuck = world.cars.filter((a) => stillFor.get(a) > 60)
    assert.ok(stuck.length <= world.cars.length * 0.05, `${stuck.length} de ${world.cars.length}`)
  }
})

test('Los vehículos trabados se ceden el paso sin quedar uno encima de otro', () => {
  for (const [level, x, z] of [
    [2, -900, 1100],
    [4, -900, 1100],
    [4, 59, 528],
  ]) {
    const car = spawn(network)
    const { rx, rz, s } = network.nearest(x, z)
    const side = s.width - s.laneWidth / 2
    Object.assign(car, { x: x - rx - s.dz * side, z: z - rz + s.dx * side, yaw: s.yaw })
    const world = traffic(network, rules, data.playgrounds, car, places)
    world.reset(level)
    for (let i = 0; i < 3000; i++) {
      world.update(0.05)
      for (const [index, a] of world.cars.entries())
        for (let j = 0; j < index; j++) {
          const b = world.cars[j]
          if (Math.abs(a.x - b.x) < 11 && Math.abs(a.z - b.z) < 11) assert.ok(!overlaps(a, b, 0.25))
        }
    }
  }
})

test('Ninguna ruta transitable conduce a una calle sin salida', () => {
  for (const edge of rules.routes) {
    if (edge.deadEnd) continue
    assert.ok(edge.options.length)
    for (const next of edge.options) assert.ok(!next.deadEnd)
  }
})

const driver = (extra = {}) => ({
  x: 0,
  z: 5.5,
  dx: 0,
  dz: -1,
  yaw: 0,
  speed: 0,
  mood: { patience: 3 },
  ...extra,
})
const player = (extra = {}) => ({ x: 0, z: 0, dx: 0, dz: -1, yaw: 0, speed: 0, idle: 0, signal: 0, ...extra })
const listen = (a, car, obstruction, seconds) => {
  for (let i = 0; i < seconds * 10; i++) {
    car.idle += 0.1
    const horn = hornFor(a, car, obstruction, 0.1)
    if (horn) return horn
  }
}

test('La bocina avisa si ignoras la verde, pero no en roja, en fila ni con las luces de emergencia', () => {
  const green = { hasRoomAhead: true, waitingForLight: true, ignoresGreen: true, yieldsToOthers: false }
  assert.ok(listen(driver(), player(), green, 6).length < 0.3)
  assert.equal(listen(driver(), player(), { ...green, ignoresGreen: false }, 30), undefined)
  assert.equal(listen(driver(), player(), { ...green, hasRoomAhead: false }, 30), undefined)
  assert.equal(listen(driver(), player({ signal: 2 }), green, 30), undefined)
})

test('La bocina reclama una maniobra peligrosa y no un seguimiento normal', () => {
  const clear = { hasRoomAhead: true, waitingForLight: false, ignoresGreen: false, yieldsToOthers: false }
  assert.ok(hornFor(driver({ z: 9, speed: 12 }), player({ speed: 2 }), clear, 0.1).urgent)
  assert.equal(hornFor(driver({ z: 12, speed: 9 }), player({ speed: 8 }), clear, 0.1), undefined)
  assert.ok(hornFor(driver({ z: -15, dz: 1, speed: 8 }), player({ speed: 8 }), clear, 0.1).urgent)
})

test('Las copas de los árboles no atraviesan edificios', () => {
  let checked = 0
  for (const s of network.segments.slice(0, 900))
    for (const item of places.furniture(s)) {
      if (!item.shape) continue
      checked++
      const reach =
        item.shape.kind === 'poplar'
          ? item.shape.crown
          : item.shape.crown * (item.shape.kind === 'palm' ? 1 : 1.54)
      for (const solid of places.solidsNear(item, reach))
        if (solid.kind === 'building') assert.ok(!penetration(solid, item, reach))
    }
  assert.ok(checked > 500)
})

test('Los troncos varían en especie, altura y grosor', () => {
  const shapes = network.segments
    .slice(0, 600)
    .flatMap((s) => places.furniture(s))
    .flatMap((item) => item.shape ?? [])
  assert.ok(new Set(shapes.map((shape) => shape.kind)).size >= 6)
  const girths = shapes.map((shape) => shape.girth)
  assert.ok(Math.max(...girths) > 2 * Math.min(...girths))
})

test('Quien cruza de improviso es un vecino que ya se veía y sigue caminando al otro lado', () => {
  const car = spawn(network)
  const world = traffic(network, rules, data.playgrounds, car, places)
  world.reset(1)
  let crossed = 0
  let edge = rules.routes.find((e) => e.s === network.closest(car.x, car.z).s && !e.deadEnd)
  let t = 5
  let previous = new Set(world.people)
  const crossing = new Map()
  for (let i = 0; i < 6000 && crossed < 2; i++) {
    t += 0.4
    while (t > edge.length) {
      t -= edge.length
      edge = edge.next
    }
    Object.assign(car, point(edge, t, 1.8), { yaw: Math.atan2(edge.dx, -edge.dz), speed: 8 })
    world.update(0.05)
    for (const person of world.hazards) {
      if (!crossing.has(person) && !person.child) {
        assert.ok(previous.has(person) || person.bike)
        crossing.set(person, true)
      }
    }
    for (const person of crossing.keys()) {
      if (world.hazards.includes(person) || person.incident) continue
      crossing.delete(person)
      if (distance(person, car) > 100) continue
      assert.ok([...world.people, ...world.cars].some((p) => distance(p, person) < 1.5))
      assert.ok(Number.isFinite(across(edge.s, person)))
      crossed++
    }
    previous = new Set(world.people)
  }
  assert.ok(crossed > 0)
})

test('Los peatones recorren la vereda y cruzan sin repetir el mismo paso, saltar ni bajar a la calzada', () => {
  const car = spawn(network)
  const world = traffic(network, rules, data.playgrounds, car, places)
  world.reset(1)
  const before = new Map()
  const crossedBy = new Map()
  let crossings = 0
  const travelled = new Map()
  for (let i = 0; i < 3600; i++) {
    world.update(0.05)
    for (const p of world.people) {
      const last = before.get(p)
      if (last && !p.hidden && !last.hidden && distance(p, car) < 120) {
        const step = distance(p, last)
        assert.ok(step < 0.4, `${p.id} avanzó ${step} m en un cuadro`)
        travelled.set(p, (travelled.get(p) ?? 0) + step)
        if (p.sidewalk && !p.mark) assert.ok(network.closest(p.x, p.z, null, true).edge > -0.2)
        if (p.mark && !last.mark) {
          assert.notEqual(crossedBy.get(p), p.mark)
          crossings++
        }
      }
      if (p.mark) crossedBy.set(p, p.mark)
      before.set(p, { x: p.x, z: p.z, hidden: p.hidden, mark: p.mark })
    }
  }
  assert.ok(crossings > 3)
  assert.ok([...travelled.values()].filter((length) => length > 100).length > 15)
})
