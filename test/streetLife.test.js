import test from 'node:test'
import assert from 'node:assert/strict'
import { streetNetwork } from '../src/drive.js'
import { across, along, point, streetRules } from '../src/rules.js'
import { practice } from '../src/practice.js'
import { collision } from '../src/impact.js'
import { streetLife } from '../src/streetLife.js'
import { traffic } from '../src/traffic.js'

const working = (life) => life.visitors.filter((p) => p.route.length && p.route[0].stage !== 'rest')

function avenue(lanes = 2, oneWay = 1) {
  const network = streetNetwork([
    [
      'Avenida',
      lanes,
      [
        [0, 120],
        [0, -80],
      ],
      oneWay,
    ],
  ])
  const s = network.segments[0]
  const light = {
    s,
    x: 0,
    z: 0,
    dx: 0,
    dz: -1,
    yaw: 0,
    type: 'light',
    width: s.width,
    oneWay,
    axis: 0,
    offset: 0,
  }
  const car = {
    ...point(light, -6.8, s.width - s.laneWidth / 2),
    dx: 0,
    dz: -1,
    yaw: 0,
    speed: 0,
    drift: 0,
    spin: 0,
    damage: 0,
    dents: [0, 0, 0, 0],
  }
  return { network, light, car, life: streetLife(network, car) }
}

test('Los visitantes sólo salen con roja, fila detenida y dos pistas del mismo sentido', () => {
  for (const [lanes, sign, count] of [
    [2, 0, 0],
    [3, 0, 0],
    [1, 1, 0],
    [2, 1, 1],
    [4, 0, 1],
  ]) {
    const { light, car, life } = avenue(lanes, sign)
    life.update([light], 12, 0.05, [car])
    life.update([light], 14, 0.05, [car])
    life.update([light], 15, 0.05, [])
    assert.equal(working(life).length, 0)
    life.update([light], 16, 0.05, [car])
    assert.equal(working(life).length, count)
  }
})

test('Los vendedores y quienes piden dinero vuelven junto a la solera antes de la verde', () => {
  const { light, car, life } = avenue()
  for (let cycle = 0; cycle < 3; cycle++) {
    let outbound = false,
      back = false
    for (let tick = 0; tick < 340; tick++) {
      life.update([light], 15 + cycle * 32 + tick * 0.05, 0.05, [car])
      const [p] = working(life)
      if (!p) continue
      assert.equal(life.visitors.length, 1)
      if (along(light, p) < -6 && Math.abs(across(light, p)) < 0.05 && p.dz > 0) outbound = true
      if (
        along(light, p) < -6 &&
        across(light, p) > light.width - 0.5 &&
        across(light, p) < light.width &&
        p.dz < 0
      )
        back = true
    }
    assert.ok(outbound && back)
    assert.equal(working(life).length, 0)
    assert.ok(across(light, life.visitors[0]) > light.width)
  }
})

test('Los vendedores ya están en la esquina al acercarse y nunca aparecen a la vista', () => {
  const { light, car, life } = avenue()
  const other = { ...light, z: -400 }
  car.z = 300
  life.update([light], 1, 0.05, [car])
  assert.equal(life.visitors.length, 0)
  for (; car.z > 20; car.z -= 5) {
    const before = life.visitors.length
    life.update([light, other], 2, 0.05, [car])
    if (life.visitors.length > before) assert.ok(Math.abs(life.visitors.at(-1).z - car.z) > 125)
  }
  assert.equal(life.visitors.length, 1)
})

test('El contacto con un visitante cuenta igual que con un peatón y se sanciona una sola vez', () => {
  const { light, car, life } = avenue()
  const session = practice(car)
  for (let i = 0; i < 65; i++) life.update([light], 15 + i * 0.05, 0.05, [car])
  const [p] = life.visitors
  Object.assign(car, point(p, 0), { z: p.z + 2, speed: 7 })
  const hit = collision(car, [p])
  assert.equal(hit.actor, p)
  session.hit(hit)
  session.hit(hit)
  assert.equal(session.state.points, -3000)
  assert.equal(session.state.events[0].label, 'Contacto con peatón')
})

test('Las palomas levantan vuelo cerca del auto y sólo hay penalización desde 45 km/h', () => {
  for (const speed of [30, 44.9, 45, 60]) {
    const { life, car } = avenue()
    car.speed = speed / 3.6
    car.z = 85
    const session = practice(car)
    life.update([], 1, 0.01, [car])
    assert.ok(life.birds.length > 0)
    let flew = false
    for (let i = 0; i < 700; i++) {
      car.z -= car.speed * 0.01
      life.update([], 1 + i * 0.01, 0.01, [car])
      for (const b of life.birds) {
        if (along(car, b) > 15) assert.equal(b.start, undefined)
        if (b.lift > 1.2) flew = true
      }
      session.hit(life.collide())
    }
    assert.ok(flew)
    assert.equal(session.state.points, speed >= 45 ? -600 : 0)
    assert.equal(car.damage, 0)
  }
})

test('La dificultad urbana se activa sólo en el sexto nivel y se limpia al reiniciar', () => {
  const { network, car } = avenue()
  car.z = 85
  const world = traffic(network, streetRules(network), [], car)
  world.reset(4)
  car.speed = 10
  world.update(0.1)
  assert.equal(world.birds.length, 0)
  world.update(0.1, 5)
  assert.ok(world.birds.length > 0)
  world.update(0.1, 4)
  assert.equal(world.birds.length, 0)
  world.reset(5)
  world.reset()
  assert.equal(world.birds.length, 0)
})
