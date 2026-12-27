import test from 'node:test'
import assert from 'node:assert/strict'
import data from '../public/providencia.json' with { type: 'json' }
import { drive, spawn, streetNetwork } from '../src/drive.js'
import { along, distance, nextControl, overBump, phase, point, streetRules } from '../src/rules.js'
import { chooseContinuation } from '../src/junctions.js'
import { overlaps } from '../src/impact.js'
import { traffic } from '../src/traffic.js'

const network = streetNetwork(data.roads)
const rules = streetRules(network, data.marks)
function simulation() {
  const car = spawn(network)
  const world = traffic(network, rules, data.playgrounds, car)
  return { car, world }
}

test('Los semáforos de calles perpendiculares alternan sin dar verde a ambas', () => {
  const grid = streetNetwork([
    [
      'Principal',
      4,
      [
        [0, 65],
        [0, 0],
        [0, -65],
      ],
      1,
      50,
    ],
    [
      'Local',
      2,
      [
        [-55, 0],
        [0, 0],
        [55, 0],
      ],
      0,
      30,
    ],
  ])
  const { controls, routes } = streetRules(grid, { traffic_signals: [[0, 0]] })
  assert.equal(routes.filter((r) => r.s.name === 'Principal').length, 2)
  const lights = controls.filter((c) => c.type === 'light')
  assert.equal(lights.length, 3)
  const a = lights.find((c) => c.axis === 0),
    b = lights.find((c) => c.axis === 1)
  assert.equal(phase(a, 0), 'green')
  assert.equal(phase(a, 13), 'yellow')
  assert.equal(phase(a, 15.5), 'red')
  assert.equal(phase(b, 16), 'green')
  for (let i = 0; i < 64; i++) assert.ok(phase(a, i / 2) === 'red' || phase(b, i / 2) === 'red')
})

test('La primera luz detiene a los autos sin inventar un cruce peatonal', () => {
  const { car, world } = simulation()
  const { mark } = nextControl(car, world.controls)
  assert.equal(mark.type, 'light')
  assert.equal(phase(mark, world.time), 'red')
  assert.equal(mark.paint, false)
  assert.ok(!world.people.some((p) => p.mark === mark))
  const cyclist = world.cars.find((a) => a.bike && distance(car, a) < 15)
  const auto = world.cars.find((a) => !a.bike && along(car, a) > 0 && distance(car, a) < 15)
  const start = along(car, cyclist)
  for (let i = 0; i < 130; i++) world.update(0.05)
  assert.ok(along(car, cyclist) > start)
  assert.ok(auto.speed < 0.25 && along(mark, auto) < -4.7)
  for (let i = 0; i < 110; i++) world.update(0.05)
  assert.equal(phase(mark, world.time), 'green')
  assert.ok(auto.speed > 1 && along(mark, auto) > 0)
})

test('La roja no interviene sobre el freno del jugador', () => {
  const { car, world } = simulation()
  const { mark } = nextControl(car, world.controls)
  const keys = new Set(['KeyW', 'ShiftLeft'])
  const step = () => {
    const p = { x: car.x, z: car.z }
    world.update(1 / 60)
    drive(car, network, keys, 1 / 60)
    world.collide(p)
  }
  for (let i = 0; i < 210; i++) step()
  assert.equal(phase(mark, world.time), 'red')
  assert.ok(along(mark, car) > 0)
  assert.ok(car.speed > 18)
  assert.equal(car.brake, false)
})

test('El lomo de toro levanta cada eje, sin frenar al jugador y lo nivela al salir', () => {
  const bump = rules.controls.find((m) => m.type === 'bump')
  const car = { yaw: bump.yaw, speed: 14 }
  const move = (t) => {
    Object.assign(car, point(bump, t))
    overBump(car, [bump], 1 / 30)
  }
  move(-1.2)
  assert.ok(car.speed === 14 && car.lift > 0 && car.pitch > 0)
  move(1.2)
  assert.ok(car.pitch < 0)
  move(4)
  assert.equal(car.pitch, 0)
  assert.equal(car.lift, 0)
})

test('La señalización distingue los sentidos, el Pare y el Ceda el Paso', () => {
  const grid = streetNetwork([
    [
      'Principal',
      4,
      [
        [0, 65],
        [0, 0],
        [0, -65],
      ],
    ],
    [
      'Local',
      2,
      [
        [-55, 0],
        [0, 0],
        [55, 0],
      ],
    ],
  ])
  const { controls } = streetRules(grid, { stop: [[-10, 0]], give_way: [[10, 0]] })
  const fromWest = { x: -22, z: 1.87, dx: 1, dz: 0 }
  assert.equal(nextControl(fromWest, controls).mark.type, 'stop')
  assert.equal(nextControl({ x: 22, z: -1.87, dx: -1, dz: 0 }, controls).mark.type, 'yield')
  assert.equal(nextControl({ ...fromWest, dx: -1 }, controls).mark, undefined)
})

test('Las zonas de juego quedan fuera de la calzada', () => {
  assert.ok(data.playgrounds.length > 0)
  for (const [x, z] of data.playgrounds) {
    const road = network.closest(x, z, null, true)
    assert.ok(!road || road.edge > 3.1)
  }
})

test('Los autos se detienen por completo en el Pare y retoman la marcha con el cruce libre', () => {
  const grid = streetNetwork([
    [
      'Principal',
      4,
      [
        [0, 65],
        [0, 0],
        [0, -65],
      ],
    ],
    [
      'Local',
      2,
      [
        [-55, 0],
        [0, 0],
        [55, 0],
      ],
    ],
  ])
  const signals = streetRules(grid, { stop: [[-10, 0]] })
  const player = { x: 0, z: 55, yaw: 0, speed: 0 }
  const world = traffic(grid, signals, [], player)
  const edge = signals.routes.find((e) => e.x === -55 && e.dx === 1)
  const auto = {
    ...point(edge, 24, 1.87),
    edge,
    lane: 0,
    t: 24,
    dx: 1,
    dz: 0,
    yaw: Math.PI / 2,
    cruise: 10,
    speed: 9,
  }
  world.cars.length = world.people.length = 0
  world.cars.push(auto)
  const stop = signals.controls.find((m) => m.type === 'stop')
  let stopped = 0
  for (let i = 0; i < 220; i++) {
    world.update(0.05)
    if (auto.speed < 0.05 && along(stop, auto) < -4.7) stopped += 0.05
  }
  assert.ok(stopped >= 1)
  assert.ok(auto.x > 0)
})

test('Las motos se incorporan desde el primer nivel y solo las imprudentes se cruzan y fuerzan la amarilla', () => {
  const { world } = simulation()
  assert.ok(world.cars.some((a) => a.motorcycle && !a.reckless))
  const grid = streetNetwork([
    [
      'Avenida',
      4,
      [
        [0, 90],
        [0, 0],
        [0, -90],
      ],
      1,
      50,
    ],
  ])
  const signals = streetRules(grid, { traffic_signals: [[0, 0]] })
  const edge = signals.routes.find((e) => e.z === 90)
  const player = { x: 1.87, z: 36, yaw: 0, speed: 0 }
  const trafficScene = traffic(grid, signals, [], player)
  const light = signals.controls.find((m) => m.dz === -1)
  function run(level, offset) {
    trafficScene.reset(level)
    light.offset = offset
    const moto = {
      ...point(edge, 74, 5.61),
      edge,
      t: 74,
      dx: 0,
      dz: -1,
      yaw: 0,
      speed: 8,
      cruise: 10,
      motorcycle: true,
      lane: 0,
      aim: 0,
      lean: 0,
      nextMove: 0,
      seed: 0.1,
    }
    trafficScene.cars.length = trafficScene.people.length = 0
    trafficScene.cars.push(moto)
    for (let i = 0; i < 38; i++) trafficScene.update(0.05)
    return moto
  }
  const normal = run(0, 12.5)
  assert.equal(normal.lane, 0)
  assert.ok(normal.z > 3.5)
  const reckless = run(2, 12.5)
  assert.ok(reckless.lane >= 1)
  assert.ok(reckless.z < 0)
  assert.equal(phase(light, trafficScene.time), 'yellow')
  assert.ok(run(4, 16).z > 3.5)
})

test('Suecia y Nueva Providencia alternan las luces y los peatones cruzan con el tránsito detenido', () => {
  const { world, car } = simulation()
  const lights = rules.controls.filter((m) => m.type === 'light' && distance(m, { x: 222, z: -623 }) < 20)
  assert.equal(lights.length, 2)
  const [a, b] = lights
  for (let t = 0; t < 65; t += 0.25) assert.ok(phase(a, t) === 'red' || phase(b, t) === 'red')
  Object.assign(car, point(a, -18), { yaw: a.yaw })
  world.reset()
  const walker = world.people.find((p) => p.mark === a)
  assert.ok(walker)
  const start = walker.offset
  let travelled = 0
  for (let i = 0; i < 640; i++) {
    world.update(0.05)
    if (walker.crossing) {
      assert.equal(phase(a, world.time), 'red')
      travelled = Math.max(travelled, Math.abs(walker.offset - start))
    }
  }
  assert.ok(travelled > 2 * a.width)
})

test('La bifurcación de Suecia conserva una pista por ramal y un solo ciclo con Coronel', () => {
  const split = rules.routes.find(
    (e) => distance(e.to, { x: 254.7, z: -541.9 }) < 1 && e.s.name === 'Av. Suecia',
  )
  assert.equal(split.forks.length, 2)
  for (const e of split.forks) {
    assert.equal(e.s.lanes, 1)
    assert.equal(e.s.oneWay, e.sign)
  }
  const lights = rules.controls.filter((m) => m.type === 'light' && distance(m, { x: 273, z: -477 }) < 13)
  const branches = lights.filter((m) => m.crossName === 'Coronel')
  const transversal = lights.find((m) => m.crossName === 'Av. Suecia')
  assert.equal(branches.length, 2)
  for (let t = 0; t < 64; t += 0.25) {
    const state = phase(branches[0], t)
    assert.equal(phase(branches[1], t), state)
    assert.ok(state === 'red' || phase(transversal, t) === 'red')
  }
})

test('Los pasos pintados corresponden a cruces registrados y los postes quedan fuera de las pistas', () => {
  const crossings = data.marks.crossing.map(([x, z]) => ({ x, z }))
  for (const m of rules.controls) {
    if (m.paint && m.type !== 'bump') assert.ok(crossings.some((p) => distance(m, p) < 5))
    if (m.type === 'exit') continue
    const post = point(m, m.type === 'bump' ? -9 : -1.65, m.post)
    assert.ok(network.closest(post.x, post.z, null, true).edge > 0.35)
  }
})

test('Los semáforos cercanos que comparten dirección usan la misma fase y los transversales alternan', () => {
  for (const a of rules.controls) {
    if (a.type !== 'light') continue
    for (const b of rules.nearby(a)) {
      if (a === b || b.type !== 'light' || distance(a, b) > 20) continue
      assert.equal(a.period, b.period)
      assert.equal(a.offset, b.offset)
      const alignment = Math.abs(a.dx * b.dx + a.dz * b.dz)
      if (alignment > 0.92) assert.equal(a.axis, b.axis)
      if (alignment < 0.72 && !a.follows && !b.follows) assert.notEqual(a.axis, b.axis)
    }
  }
})

test('En Suecia con tráfico denso ningún vehículo se superpone ni circula al revés o por la vereda', () => {
  const { car, world } = simulation()
  Object.assign(car, { x: 250, z: -556, yaw: network.closest(250, -556).s.yaw })
  world.reset(4)
  let cycling = false
  for (let frame = 0; frame < 680; frame++) {
    const previous = new Map(world.cars.map((a) => [a, { edge: a.edge, t: along(a.edge, a) }]))
    world.update(0.05)
    for (const [index, a] of world.cars.entries()) {
      const { edge } = a
      if (a.bike && a.speed > 1) cycling = true
      assert.ok(!edge.s.oneWay || edge.s.oneWay === edge.sign)
      assert.ok(a.dx * edge.dx + a.dz * edge.dz > 0)
      const before = previous.get(a)
      if (before?.edge === edge) assert.ok(along(edge, a) >= before.t - 1e-5)
      assert.ok(network.closest(a.x, a.z, null, true).edge <= 0)
      for (let i = 0; i < index; i++) assert.ok(!overlaps(a, world.cars[i]))
    }
  }
  assert.ok(cycling)
})

test('Los peatones incluyen adultos mayores y corredores con tiempo suficiente para el cruce', () => {
  const { world } = simulation()
  const { people } = world
  assert.ok(people.some((p) => p.senior && p.speed < 1.1))
  assert.ok(people.some((p) => p.runner && p.speed > 2.5))
  for (const p of people) if (p.mark?.type === 'light') assert.ok((2 * (p.mark.width + 0.92)) / p.speed < 15)
})

test('Las reposiciones de vehículos ocurren fuera del área visible', () => {
  const { world, car } = simulation()
  world.reset(3)
  let count = 0
  for (let i = 0; i < 300; i++) {
    const original = new Set(world.cars)
    world.update(0.05)
    for (const actor of world.cars) {
      if (original.has(actor)) continue
      assert.ok(distance(car, actor) > 150)
      count++
    }
    for (const actor of original) if (!world.cars.includes(actor)) assert.ok(distance(car, actor) > 150)
  }
  assert.ok(count > 0)
})

test('Un auto chocado sale del flujo y conserva sus daños al cambiar de sector', () => {
  const { car, world } = simulation()
  const a = world.cars.find((a) => !a.motorcycle && !a.bike)
  Object.assign(a, point(car, 4.12, 0.4), { speed: 0, dx: car.dx, dz: car.dz, yaw: car.yaw })
  const prev = point(car, -0.01)
  car.speed = 13
  world.collide(prev)
  assert.ok(!world.cars.includes(a) && world.incidents.includes(a))
  const start = { ...a }
  for (let frame = 0; frame < 10; frame++) world.update(0.01)
  assert.ok(a.damage > 0 && a.dents[1] > 0)
  assert.ok(distance(a, start) > 0.1 && a.yaw !== start.yaw)
  Object.assign(car, point(car, 60))
  world.update(0.1)
  assert.ok(world.incidents.includes(a))
})

test('Al doblar desde la pista exterior, el auto nunca se abre hacia la pista vecina', () => {
  const leads = []
  for (const side of [-1, 1]) {
    const grid = streetNetwork([
      [
        'Origen',
        4,
        [
          [0, 100],
          [0, 0],
        ],
        1,
      ],
      [
        'Destino',
        4,
        [
          [0, 0],
          [side * 100, 0],
        ],
        1,
      ],
    ])
    const signs = streetRules(grid)
    const edge = signs.routes[0]
    const world = traffic(grid, signs, [], { x: 35, z: 35, yaw: 0, speed: 0 })
    world.cars.length = world.people.length = 0
    for (let seed = 1; seed <= 100; seed++) {
      const a = {
        x: side * 4.65,
        z: 55,
        dx: 0,
        dz: -1,
        yaw: 0,
        speed: 10,
        cruise: 10,
        edge,
        t: 45,
        lane: side > 0 ? 0 : 3,
        seed,
      }
      world.cars.push(a)
      let start, firstBlink
      for (let i = 0; i < 145; i++) {
        const previous = { ...a }
        world.update(0.05)
        if (a.signal) {
          assert.equal(a.signal, side)
          firstBlink ??= previous.t
        }
        if (a.edge === edge) {
          assert.ok(side * a.x >= 4.65 - 1e-6)
          if (side * a.x > 4.651) start ??= previous.t
        }
        assert.ok(distance(previous, a) < 0.6)
      }
      assert.equal(a.edge, edge.next)
      assert.ok(Math.abs(a.z - 4.65) < 1e-6)
      assert.equal(a.signal, 0)
      if (firstBlink !== undefined) leads.push(start - firstBlink)
      world.cars.length = 0
    }
  }
  assert.ok(leads.length >= 145 && leads.length <= 175, leads.length)
  assert.ok(leads.every((d) => d >= 1.5 && d <= 40.5))
  assert.ok(Math.max(...leads) - Math.min(...leads) > 30)
})

test('Cada semáforo tiene un repetidor al otro lado y fuera de la calzada', () => {
  for (const m of rules.controls.filter((m) => m.type === 'light')) {
    const { t, offset } = m.repeater
    const post = point(m, t, offset)
    assert.ok(t > along(m, m.center))
    assert.ok(network.closest(post.x, post.z, null, true).edge > 0.35)
  }
})

test('En una calle que termina en T, cada pista dobla hacia su propio lado', () => {
  const left = { dx: -1, dz: 0 }
  const right = { dx: 1, dz: 0 }
  const s = { lanes: 2, oneWay: 1 }
  for (const next of [left, right]) {
    const edge = { x: 0, z: 0, dx: 0, dz: -1, s, next, options: [left, right] }
    assert.equal(chooseContinuation(edge, { lane: 0, seed: 0 }), right)
    assert.equal(chooseContinuation(edge, { lane: 1, seed: 0 }), left)
  }
})
