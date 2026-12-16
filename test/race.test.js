import test from 'node:test'
import assert from 'node:assert/strict'
import data from '../public/providencia.json' with { type: 'json' }
import { spawn, streetNetwork } from '../src/drive.js'
import { streetRules, point } from '../src/rules.js'
import { navigation } from '../src/navigation.js'
import { timeTrial, courses, clock } from '../src/race.js'

test('La cuenta regresiva no cuenta, las multas y reparaciones sí', () => {
  const state = { mistakes: 4 }
  const trial = timeTrial(0, state)
  assert.equal(trial.tick(2.5), 0)
  assert.equal(trial.tick(1), 0.5)
  trial.tick(60)
  state.mistakes++
  trial.repairs++
  assert.equal(clock(trial.total), '1:08,5')
})
test('Los tres recorridos se pueden completar en orden sin alterar el encargo de día', () => {
  const network = streetNetwork(data.roads),
    rules = streetRules(network, data.marks)
  for (const [index, course] of courses.entries()) {
    const car = spawn(network)
    const trial = timeTrial(index, { mistakes: 0 }, index === 0 ? 1 : null)
    const gps = navigation(
      network,
      rules,
      car,
      () => assert.fail('No corresponde entregar pedidos'),
      5,
      trial,
    )
    trial.tick(3)
    for (let i = 0; i < course.stops.length; i++) {
      const { route, target, offRoute } = gps.trip
      assert.equal(offRoute, false)
      assert.equal(route.at(-1), target)
      const s = target.s
      const from = route.at(-2)
      const direction = Math.sign((target.x - from.x) * s.dx + (target.z - from.z) * s.dz)
      const line = { ...target, dx: s.dx * direction, dz: s.dz * direction }
      const before = point(line, -0.5)
      Object.assign(car, point(line, 0.5), {
        speed: 10,
        dx: line.dx,
        dz: line.dz,
        yaw: Math.atan2(line.dx, -line.dz),
      })
      trial.tick(10)
      gps.update(0.1, before)
      assert.equal(trial.finished, i === course.stops.length - 1)
      assert.equal(gps.trip.stage, 5)
    }
    assert.equal(trial.record, index !== 0)
    assert.equal(trial.tick(1), 0)
  }
})
test('No se puede saltar el pórtico por fuera de la calzada ni pasar en reversa', () => {
  const trial = timeTrial(0, { mistakes: 0 })
  const goal = { x: 0, z: 0, s: { dx: 0, dz: -1, oneWay: 1, width: 4 } }
  const before = { x: 0, z: 1 },
    car = { x: 0, z: -1, speed: 10 }
  assert.ok(!trial.cross(before, car, goal))
  trial.tick(3)
  assert.ok(!trial.cross(before, { ...car, speed: -1 }, goal))
  assert.ok(!trial.cross(before, { ...car, x: 10 }, goal))
  assert.ok(trial.cross(before, car, goal))
})
