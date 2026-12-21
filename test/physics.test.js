import test from 'node:test'
import assert from 'node:assert/strict'
import data from '../public/providencia.json' with { type: 'json' }
import { drive, spawn, streetNetwork } from '../src/drive.js'
import { across, along, distance, point, streetRules } from '../src/rules.js'
import { busStops } from '../src/transit.js'
import { cityPlaces } from '../src/places.js'
import { collision, contains, hitSolids, penetration } from '../src/impact.js'
import { practice } from '../src/practice.js'
import { stroll, walker } from '../src/people.js'
import { traffic } from '../src/traffic.js'

const network = streetNetwork(data.roads)
const rules = streetRules(network, data.marks)
rules.stops = busStops(network, rules.routes, data.busStops)
const places = cityPlaces(data, network)

const carAt = (x, z, yaw, speed) => ({
  ...spawn(network),
  x,
  z,
  yaw,
  speed,
  dx: Math.sin(yaw),
  dz: -Math.cos(yaw),
  dents: [0, 0, 0, 0],
})

test('Un edificio detiene al auto y nunca queda dentro', () => {
  const path = [
    [-10, -20],
    [10, -20],
    [10, -10],
    [-10, -10],
  ]
  const building = { kind: 'building', closed: true, path }
  const car = carAt(0, 0, 0, 14)
  let contact
  for (let i = 0; i < 180; i++) {
    car.x += car.dx * car.speed * 0.01
    car.z += car.dz * car.speed * 0.01
    contact ??= hitSolids(car, [building])
  }
  assert.equal(contact.actor, building)
  assert.ok(contact.force > 10)
  assert.ok(car.speed <= 0)
  assert.ok(!contains(path, point(car, 2)))
})

test('Rebotar contra algo no activa la reversa ni gira la cámara', () => {
  const car = { ...spawn(network), speed: -1.5 }
  drive(car, network, new Set(['KeyW']), 1 / 90)
  assert.equal(car.reverse, false)
  drive(car, network, new Set(['KeyS']), 1 / 90)
  assert.equal(car.reverse, true)
})

test('Rozar un muro conserva velocidad y un choque descentrado hace girar', () => {
  const wall = {
    kind: 'wall',
    path: [
      [2, 50],
      [2, -50],
    ],
  }
  const graze = carAt(1.3, 0, 0.12, 12)
  hitSolids(graze, [wall])
  assert.ok(graze.speed > 10)
  const post = { kind: 'lamp', x: 0.6, z: -2, radius: 0.16 }
  const clip = carAt(0, 0, 0, 12)
  hitSolids(clip, [post])
  assert.ok(Math.abs(clip.spin) > 0.3)
})

test('El bus apenas se mueve y el auto liviano sale despedido con el mismo golpe', () => {
  const speedAfter = (bus) => {
    const car = carAt(0, 0, 0, 12)
    const actor = { x: 0, z: bus ? -7.2 : -4.1, dx: 0, dz: -1, yaw: 0, speed: 0, bus }
    collision(car, [actor])
    return Math.hypot(actor.incident.vx, actor.incident.vz)
  }
  assert.ok(speedAfter(true) < 1.5)
  assert.ok(speedAfter(false) > 4)
})

test('Los peatones de la vereda saltan lejos del auto que sube y después vuelven a caminar', () => {
  const person = walker(
    [
      { x: 0, z: 0 },
      { x: 0, z: -40 },
    ],
    { seed: 3, travelled: 20 },
  )
  const car = { ...carAt(0.3, 0, 0, 10), onSidewalk: true }
  let closest = Infinity
  for (let i = 0; i < 300; i++) {
    car.z -= car.speed * 0.02
    stroll(person, 0.02, { car, time: i * 0.02 })
    if (Math.abs(along(car, person)) < 2.1) closest = Math.min(closest, Math.abs(across(car, person)))
  }
  assert.ok(closest > 1.2)
  for (let i = 0; i < 400; i++) stroll(person, 0.02, { car, time: 6 + i * 0.02 })
  assert.ok(Math.abs(person.x) < 0.2)
  assert.ok(person.speed > 0)
})

test('Un peatón no reacciona al auto que pasa normalmente por la calzada', () => {
  const person = walker(
    [
      { x: 4.5, z: 0 },
      { x: 4.5, z: -40 },
    ],
    { seed: 3, travelled: 20 },
  )
  const car = carAt(1.5, 0, 0, 12)
  for (let i = 0; i < 200; i++) {
    car.z -= car.speed * 0.02
    stroll(person, 0.02, { car, time: i * 0.02 })
    assert.ok(!person.leap)
  }
})

test('Los caminos, árboles y bancos quedan dentro de los parques y fuera de calles y edificios', () => {
  let trees = 0,
    plazas = 0
  for (const [x, z] of data.playgrounds.slice(0, 60)) {
    const k = Math.floor(x / 128) * 1000 + Math.floor(z / 128)
    const garden = places.garden(k)
    plazas += garden.plazas.length
    for (const item of [...garden.trees, ...garden.benches, ...garden.flowers]) {
      trees++
      assert.ok((network.closest(item.x, item.z, null, true)?.edge ?? 100) > 3.35)
      assert.ok(!places.isInside(item))
    }
  }
  assert.ok(trees > 100 && plazas > 3)
})

test('Los árboles y postes no quedan dentro de la calzada', () => {
  for (const s of network.segments.slice(0, 500))
    for (const solid of places.solidsNear(s, 4)) {
      if (!solid.radius) continue
      assert.ok(!penetration(solid, point(s, 0, 0), 0.3) || s.width < 1)
    }
})

test('El tránsito rodea un auto accidentado en vez de quedarse detrás', () => {
  const avenue = streetNetwork([
    [
      'Avenida',
      4,
      [
        [0, 200],
        [0, -200],
        [0, -300],
      ],
      1,
      50,
    ],
  ])
  const signals = streetRules(avenue)
  const player = { x: 40, z: 190, yaw: 0, speed: 0 }
  const world = traffic(avenue, signals, [], player)
  const edge = signals.routes.find((e) => e.z === 200)
  const vehicle = (t) => ({
    ...point(edge, t, 4.65),
    edge,
    t,
    lane: 0,
    dx: 0,
    dz: -1,
    yaw: 0,
    speed: 8,
    cruise: 10,
    seed: 0.4,
  })
  world.cars.length = world.people.length = 0
  const wreck = {
    ...vehicle(120),
    speed: 0,
    damage: 30,
    dents: [0, 1, 0, 0],
    incident: { age: 5, vx: 0, vz: 0, spin: 0 },
  }
  world.incidents.push(wreck)
  const driver = vehicle(70)
  world.cars.push(driver)
  const indicators = []
  for (let i = 0; i < 500; i++) {
    world.update(0.05)
    if (driver.signal && driver.signal !== indicators.at(-1)?.side)
      indicators.push({ side: driver.signal, lane: driver.lane, z: driver.z })
  }
  assert.ok(driver.edge === undefined || driver.z < wreck.z - 8)
  assert.deepEqual(
    indicators.map(({ side, lane }) => [side, lane]),
    [
      [-1, 0],
      [1, 1],
    ],
  )
  assert.ok(indicators[0].z > wreck.z + 12)
  assert.ok(indicators[1].z > wreck.z - 4.5)
  assert.equal(driver.signal, 0)
})

test('Los autos salen de los estacionamientos sin chocar y se suman al tránsito', () => {
  const car = spawn(network)
  Object.assign(car, { x: -900, z: 1100 })
  const { s, rx, rz } = network.nearest(car.x, car.z)
  Object.assign(car, { x: car.x - rx, z: car.z - rz, yaw: s.yaw })
  const world = traffic(network, rules, data.playgrounds, car, places)
  assert.ok(world.parked.length > 0)
  let merged = false
  for (let i = 0; i < 2400 && !merged; i++) {
    world.update(0.05)
    merged = world.cars.some((a) => a.fromGarage)
  }
  assert.ok(merged)
})

test('El modo libre conserva los choques y los encargos, pero nunca cambia el puntaje', () => {
  const car = carAt(0, 0, 0, 0)
  const saved = { points: 5000, pointScale: 100, level: 1, correct: 4, mistakes: 2 }
  const free = practice(car, saved, true)
  for (let i = 0; i < 8; i++) free.hit({ actor: { kind: 'building' }, force: 20, forward: 1, side: 0 })
  free.score('Pedido entregado', 60)
  assert.equal(free.state.points, 5000)
  assert.equal(free.state.mistakes, 2)
  assert.equal(free.state.missions, 1)
  assert.ok(car.damage > 0 && car.damage < 100)
  assert.ok(car.dents[0] > 0)
})

test('Conducir por la vereda se sanciona en la práctica y no en el modo libre', () => {
  for (const isFree of [false, true]) {
    const car = { ...carAt(0, 0, 0, 5), onSidewalk: true }
    const session = practice(car, {}, isFree)
    const world = { time: 0, controls: [], cars: [], people: [], hazards: [] }
    for (let i = 0; i < 20; i++) session.update({ ...car }, world, 0.05)
    assert.equal(session.state.points, isFree ? 0 : -1500)
  }
})

test('Noventa segundos de conducción errática no dejan valores inválidos ni al auto dentro de un edificio', () => {
  const car = spawn(network)
  const world = traffic(network, rules, data.playgrounds, car, places)
  world.reset(4)
  const codes = ['KeyW', 'KeyA', 'KeyD', 'KeyS', 'Space', 'ShiftLeft']
  let seed = 11
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const keys = new Set(['KeyW'])
  let hits = 0
  for (let i = 0; i < 2700; i++) {
    if (i % 20 === 0) {
      keys.clear()
      if (random() < 0.85) keys.add('KeyW')
      for (const code of codes) if (random() < 0.2) keys.add(code)
    }
    world.update(1 / 30)
    for (let n = 0; n < 3; n++) {
      drive(car, network, keys, 1 / 90)
      if (world.collide()) hits++
    }
    assert.ok([car.x, car.z, car.yaw, car.speed, car.drift, car.spin, car.ride].every(Number.isFinite))
    assert.ok(!places.isInside(car), `${car.x}, ${car.z}`)
    for (const p of world.people)
      if (!p.hidden && distance(p, car) < 100) assert.ok(Number.isFinite(p.x + p.z + p.yaw))
  }
  assert.ok(hits > 5)
})
