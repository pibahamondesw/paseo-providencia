import test from 'node:test'
import assert from 'node:assert/strict'
import data from '../public/providencia.json' with { type: 'json' }
import detail from '../public/detalle.json' with { type: 'json' }
import { spawn, streetNetwork } from '../src/drive.js'
import { overlaps } from '../src/impact.js'
import { chooseContinuation } from '../src/junctions.js'
import { along, arrowPhase, leftTurnLane, pedestrianPhase, phase, point, redTimeLeft, streetRules } from '../src/rules.js'
import { signalHeads } from '../src/signs.js'
import { practice } from '../src/practice.js'
import { traffic } from '../src/traffic.js'

const network = streetNetwork(data.roads)
const rules = streetRules(network, data.marks, detail.leftTurns)
const { controls, routes } = rules
const arrows = controls.filter((m) => m.leftTurn)

const at = (street, cross) => arrows.filter((m) => m.s.name === street && m.crossName === cross)

test('Las avenidas grandes tienen flecha para virar a la izquierda donde el viraje está permitido', () => {
  assert.ok(arrows.length > 40)
  for (const [street, cross] of [
    ['Av. Andrés Bello', 'Av. Pedro de Valdivia'], ['Av. Andrés Bello', 'Nueva Los Leones'],
    ['Av. Andrés Bello', 'Padre Letelier'], ['Av. Pedro de Valdivia', 'Av. Pocuro'],
    ['Av. Pocuro', 'Av. Ricardo Lyon'], ['Av. Salvador', 'Av. Francisco Bilbao'],
  ])
    assert.ok(at(street, cross).length, `${street} con ${cross}`)
  for (const m of arrows) {
    const { from, to } = m.turning
    assert.ok(from.dx * to.dz - from.dz * to.dx < -0.6)
    assert.ok(!to.s.oneWay || to.s.oneWay === to.sign)
    const [overhead] = signalHeads(m).filter((head) => head[3])
    assert.ok(overhead[1] > 5)
    assert.ok(leftTurnLane(m, point(m, -5, overhead[0])))
    assert.ok(!leftTurnLane(m, point(m, -5, overhead[0] + m.s.laneWidth)))
    if (m.leftTurn !== 'exclusive') continue
    const innermost = (m.s.oneWay ? m.s.lanes : Math.floor(m.s.lanes / 2)) - 1
    assert.equal(chooseContinuation(from, { lane: innermost, seed: 0.4 }), to)
  }
})

test('La pista compartida avanza con la luz normal y gana tiempo extra para virar', () => {
  const m = arrows.find((mark) => mark.leftTurn === 'shared')
  const states = { straight: 0, left: 0 }
  for (let time = 0; time < m.period; time += 0.25) {
    if (phase(m, time) === 'green') {
      states.straight++
      assert.equal(phase(m, time, true), 'green')
      assert.equal(arrowPhase(m, time), 'red')
    } else if (phase(m, time, true) === 'green') states.left++
  }
  assert.ok(states.straight > 40 && states.left > 20)
})

test('Mientras la flecha está verde o amarilla no avanzan otros ejes, peatones ni vendedores', () => {
  for (const m of arrows) {
    const junction = controls.filter((c) => c.type === 'light' && m.center === c.center)
    const states = new Set()
    for (let time = 0; time < m.period * 2; time += 0.25) {
      const arrow = arrowPhase(m, time)
      states.add(arrow)
      if (arrow === 'red') continue
      for (const other of junction) {
        assert.equal(phase(other, time), 'red')
        assert.equal(pedestrianPhase(other, time), 'red')
        assert.equal(redTimeLeft(other, time), 0)
      }
    }
    assert.deepEqual(states, new Set(['red', 'yellow', 'green']))
  }
})

test('La flecha solo permite cruzar la línea desde la pista de viraje', () => {
  const [m] = at('Av. Andrés Bello', 'Padre Letelier')
  const errors = (offset, time) => {
    const car = { ...point(m, -4.4, offset), dx: m.dx, dz: m.dz, speed: 3, limit: m.limit }
    const game = practice(car)
    const world = { time: time - m.offset, controls: [m], cars: [], people: [], hazards: [] }
    game.update(point(m, -5, offset), world, 0.1)
    return game.state.mistakes
  }
  assert.equal(errors(1.55, 34), 0)
  assert.equal(errors(4.65, 34), 1)
  assert.equal(errors(1.55, 2 + m.period), 1)
  assert.equal(errors(4.65, 2 + m.period), 0)
})

test('Dos autos que viran simultáneamente en Pedro de Valdivia despejan el cruce sin bloquearse', () => {
  const pair = at('Av. Andrés Bello', 'Av. Pedro de Valdivia')
  const car = { ...spawn(network), ...point(pair[0], -50, 7.75) }
  const world = traffic(network, rules, [], car)
  const drivers = pair.map((m) => {
    const edge = routes.find((e) => e.s === m.s && e.to === m.center)
    const pos = point(m, -5, 1.55)
    return {
      ...pos, edge, t: along(edge, pos), lane: 2, aim: 2, seed: 1.52, speed: 0, cruise: 12, lean: 0,
      nextMove: 0, born: -10, dx: m.dx, dz: m.dz, yaw: m.yaw,
    }
  })
  world.cars.splice(0, world.cars.length, ...drivers)
  world.people.length = 0
  while (world.time < 11) {
    world.update(0.05)
    assert.ok(!overlaps(...drivers))
  }
  assert.ok(drivers.every((a) => a.edge.s.name.startsWith('Av. Pedro de Valdivia')))
})
