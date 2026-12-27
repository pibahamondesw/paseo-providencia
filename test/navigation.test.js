import test from 'node:test'
import assert from 'node:assert/strict'
import data from '../public/providencia.json' with { type: 'json' }
import { streetNetwork, spawn } from '../src/drive.js'
import { collectionPose } from '../src/shops.js'
import { directionsGuide, jobs, navigation, scheduleOffset } from '../src/navigation.js'
import { streetRules, distance, point } from '../src/rules.js'
import { traffic } from '../src/traffic.js'

const network = streetNetwork(data.roads)
const rules = streetRules(network, data.marks)
test('Se pueden enlazar todos los encargos y volver al primero por calles transitables', () => {
  const car = spawn(network)
  const scores = []
  const gps = navigation(network, rules, car, (label, value) => scores.push(value))
  for (let i = 0; i < jobs.length * 2; i++) {
    const { stage, route, target, meters } = gps.trip
    assert.equal(stage, i)
    assert.equal(route.at(-1), target, target.name)
    assert.ok(meters > 100)
    for (let j = 1; j < route.length - 2; j++) {
      assert.ok(
        route[j].out.some((e) => e.to === route[j + 1]),
        target.name,
      )
    }
    const p = route.at(-2)
    Object.assign(car, {
      x: target.x,
      z: target.z,
      yaw: target.yaw ?? Math.atan2(target.x - p.x, p.z - target.z),
      speed: 4,
    })
    gps.update(2)
    assert.equal(gps.trip.stage, i)
    car.speed = 0
    gps.update(1)
    assert.equal(gps.trip.stage, i)
    gps.update(gps.trip.duration - 0.95)
    assert.equal(scores[i], i % 2 === 0 ? 20 : 60)
  }
  assert.equal(gps.trip.target.name, 'Metro Pedro de Valdivia')
  assert.equal(gps.trip.route.at(-1), gps.trip.target)
})
test('Si se pierde un giro, el GPS recalcula sin alterar la posición o el volante', () => {
  const car = spawn(network)
  const { trip, reroute } = navigation(network, rules, car, () => {})
  const next = trip.route[3]
  Object.assign(car, { x: next.x, z: next.z })
  const before = { ...car }
  reroute()
  assert.deepEqual(car, before)
  assert.ok(trip.meters < 190)
  const s = network.closest(135, -550).s
  Object.assign(car, { x: 135, z: -550, yaw: s.yaw })
  reroute()
  assert.ok(trip.route.length > 3)
  assert.equal(trip.route.at(-1), trip.target)
  assert.ok(trip.meters > distance(car, trip.target))
})
test('Cada nivel incrementa el tránsito inicial y hay una patrulla en la primera ruta', () => {
  const car = spawn(network)
  const world = traffic(network, rules, data.playgrounds, car)
  assert.ok(world.police.some((a) => distance(a, car) < 190))
  let n = 0
  for (let level = 0; level < 5; level++) {
    world.reset(level)
    assert.ok(world.cars.length > n)
    n = world.cars.length
  }
})

test('La reubicación sale de una calle desconectada sin cambiar el encargo', () => {
  const car = spawn(network)
  const isolated = streetNetwork([
    ...data.roads,
    [
      'Sin salida',
      2,
      [
        [3000, 100],
        [3000, 0],
      ],
      1,
    ],
  ])
  Object.assign(car, { x: 3000, z: 40, yaw: 0 })
  const gps = navigation(isolated, streetRules(isolated, data.marks), car, () => {}, 6)
  assert.equal(gps.trip.offRoute, true)
  Object.assign(car, gps.recoverySpot())
  gps.reroute()
  assert.equal(gps.trip.offRoute, false)
  assert.equal(gps.trip.route.at(-1), gps.trip.target)
  assert.equal(gps.trip.stage, 6)
})

test('Solo se recoge al pasajero en la pista derecha, detenido y en el sentido de la calle', () => {
  for (const stage of [0, 4, 8, 12]) {
    const car = spawn(network)
    const scores = []
    const gps = navigation(network, rules, car, (_, points) => scores.push(points), stage)
    const goal = gps.trip.target
    assert.ok(network.closest(goal.curb.x, goal.curb.z, null, true).edge > 0)
    Object.assign(car, point(goal, 0, -goal.s.laneWidth), { yaw: goal.yaw })
    gps.update(4)
    assert.equal(gps.trip.wait, 0)
    Object.assign(car, point(goal, 0), { yaw: goal.yaw + Math.PI })
    gps.update(4)
    assert.equal(gps.trip.wait, 0)
    car.yaw = goal.yaw
    gps.update(gps.trip.duration / 2)
    assert.equal(gps.trip.boarding, 0.5)
    car.speed = 3
    gps.update(1)
    assert.equal(gps.trip.boarding, 0)
    car.speed = 0
    gps.update(gps.trip.duration + 0.01)
    assert.equal(gps.trip.stage, stage + 1)
    assert.ok(gps.trip.onboard)
    assert.deepEqual(scores, [20])
  }
})

test('La rotación alterna incluso al volver al primer encargo y conserva las misiones guardadas', () => {
  for (const [i, job] of jobs.entries()) assert.notEqual(!!job[2], !!jobs[(i + 1) % jobs.length][2])
  const car = spawn(network)
  for (const [id, name] of [
    'Sofía',
    'Diego',
    'Kambo',
    'Vegan Bunker',
    'Catapilcana',
    'Horus Vegan',
    'Antonia',
  ].entries()) {
    const stage = id * 2 + 14
    const offset = scheduleOffset({ stage })
    const { trip } = navigation(network, rules, car, () => {}, stage, null, offset)
    assert.equal(trip.passenger ?? trip.target.name, name)
    assert.equal(scheduleOffset({ stage: stage + 1, scheduleOffset: offset }), offset)
  }
})

test('El conductor debe estacionar, llegar a la fachada y volver con la bolsa antes de sumar puntos', () => {
  for (const stage of [2, 6, 10, 14]) {
    const car = spawn(network)
    const scores = []
    const { trip, update } = navigation(network, rules, car, (_, points) => scores.push(points), stage)
    const g = trip.target
    assert.ok(trip.collect)
    assert.ok(distance(g.shop, g.door) < 1)
    assert.ok(network.closest(g.door.x, g.door.z, null, true).edge > 2.8)
    Object.assign(car, point(g, 0, -g.s.laneWidth), { yaw: g.yaw })
    update(20)
    assert.equal(collectionPose(trip, car), null)
    Object.assign(car, point(g, 0))
    update(0.52)
    assert.ok(collectionPose(trip, car).open > 0.9)
    update(trip.duration * 0.48 - 0.52)
    const collecting = collectionPose(trip, car)
    assert.ok(distance(collecting, g.door) < 1)
    update(trip.duration * 0.12)
    assert.ok(collectionPose(trip, car).bag)
    assert.equal(scores.length, 0)
    update(trip.duration * 0.41)
    assert.deepEqual(scores, [20])
    assert.ok(trip.delivering)
  }
})

test('Cada viaje conserva entre uno y tres pasajeros hasta que bajan a la vereda', () => {
  const sizes = new Set()
  for (const stage of [0, 4, 8, 12]) {
    const car = spawn(network)
    const { trip, update } = navigation(network, rules, car, () => {}, stage)
    const count = trip.count
    sizes.add(count)
    for (const phase of [stage, stage + 1]) {
      const goal = trip.target
      Object.assign(car, point(goal, 0), { yaw: goal.yaw })
      update(2.55)
      assert.equal(trip.count, count)
      assert.equal(trip.stage, phase)
      update(trip.duration - 2.54)
      assert.equal(trip.stage, phase + 1)
    }
  }
  assert.deepEqual([...sizes], [1, 2, 3])
})

test('Se retira y entrega a la derecha. La bolsa cambia de mano antes de regresar al auto', () => {
  for (const stage of [2, 3, 6, 7, 10, 11, 14, 15]) {
    const car = spawn(network)
    const scores = []
    const { trip, update } = navigation(network, rules, car, (_, score) => scores.push(score), stage)
    const goal = trip.target
    const delivery = trip.delivering
    assert.equal(goal.sign, goal.s.oneWay || goal.sign)
    const actual = goal.sign * ((goal.z - goal.s.z) * goal.s.dx - (goal.x - goal.s.x) * goal.s.dz)
    assert.ok(Math.abs(actual - goal.s.width + goal.s.laneWidth / 2) < 0.001)
    Object.assign(car, point(goal, 0, -goal.s.laneWidth), { yaw: goal.yaw })
    update(21)
    assert.equal(trip.wait, 0)
    Object.assign(car, point(goal, 0))
    update(trip.duration * 0.4)
    assert.equal(collectionPose(trip, car).bag, delivery)
    update(trip.duration * 0.1)
    assert.ok(distance(collectionPose(trip, car), goal.door) < 1)
    update(trip.duration * 0.1)
    assert.equal(collectionPose(trip, car).bag, !delivery)
    assert.equal(scores.length, 0)
    update(trip.duration * 0.41)
    assert.deepEqual(scores, [delivery ? 60 : 20])
  }
})

test('La guía anticipa cada giro y anuncia la proximidad y la llegada una sola vez', () => {
  const guide = directionsGuide()
  const trip = {
    target: { name: 'Destino' },
    turn: { x: 1, z: 2, arrow: '→', name: 'Av. Providencia', meters: 110 },
  }
  assert.equal(guide(trip), undefined)
  trip.turn.meters = 95
  assert.match(guide(trip), /100 metros.*derecha.*avenida Providencia/)
  trip.turn = { ...trip.turn, meters: 82 }
  assert.equal(guide(trip), undefined)
  trip.turn.meters = 20
  assert.match(guide(trip), /^Dobla a la derecha/)
  assert.equal(guide(trip), undefined)
  trip.turn = { ...trip.turn, x: 40, arrow: '←' }
  assert.match(guide(trip), /izquierda/)
  trip.turn = null
  trip.meters = 62
  assert.match(guide(trip), /acercas a Destino/)
  assert.equal(guide(trip), undefined)
  trip.near = true
  assert.equal(guide(trip), 'Llegaste a Destino')
  assert.equal(guide(trip), undefined)
  trip.target = { name: 'Otro lugar' }
  trip.near = false
  trip.offRoute = true
  assert.match(guide(trip), /Fuera de la ruta/)
  trip.offRoute = false
  assert.match(guide(trip), /acercas a Otro lugar/)
})

test('El GPS no usa el pasaje sin salida de Génova para dar la vuelta', () => {
  for (const [x, z, yaw] of [[20.5, 395, -0.29], [22, 392, 2.85], [-24, 236, -0.31], [-29, 239, 2.84]])
    for (let stage = 0; stage < 16; stage++) {
      const gps = navigation(network, rules, { x, z, yaw, speed: 6 }, () => {}, stage)
      const genova = gps.trip.route.filter((p) => p.arms?.every((arm) => arm.s.name === 'Génova'))
      assert.equal(genova.length, 0, gps.trip.target.name)
    }
})
