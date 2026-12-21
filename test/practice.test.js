import test from 'node:test'
import assert from 'node:assert/strict'
import { practice, levels } from '../src/practice.js'
import { collision, afterImpact } from '../src/impact.js'
import { drive, streetNetwork } from '../src/drive.js'
import { surprises } from '../src/hazards.js'

const street = streetNetwork([
  [
    'Prueba',
    2,
    [
      [0, 100],
      [0, -100],
    ],
  ],
])
function scenario(type) {
  const car = { x: 0, z: 10, dx: 0, dz: -1, yaw: 0, damage: 0, dents: [0, 0, 0, 0], limit: 50, steer: 0 }
  const mark = { type, x: 0, z: 0, dx: 0, dz: -1, width: 4, offset: 0, axis: 0, center: { x: 0, z: -6 } }
  const world = { time: 17, controls: [mark], cars: [], people: [], hazards: [] }
  const p = practice(car)
  function step(z, speed = 0, dt = 0.1) {
    const prev = { ...car }
    car.z = z
    car.speed = speed
    p.update(prev, world, dt)
  }
  return { ...p, world, car, mark, step }
}

test('La roja se premia una vez tras avanzar en verde. Cruzarla cuesta tres veces el premio', () => {
  const ok = scenario('light')
  ok.step(6, 0, 1)
  assert.equal(ok.state.points, 0)
  ok.world.time = 32
  ok.step(4.4, 3)
  ok.step(5, -1)
  ok.step(4.1, 2)
  assert.equal(ok.state.points, 1000)
  const bad = scenario('light')
  bad.step(6, 0, 1)
  bad.step(4.3, 3)
  assert.equal(bad.state.points, -3 * ok.state.points)
})

test('Pare exige detenerse, Ceda el Paso depende del tráfico lateral', () => {
  for (const type of ['stop', 'yield']) {
    const ok = scenario(type),
      bad = scenario(type)
    ok.step(5, type === 'stop' ? 0 : 2, 0.5)
    ok.step(4.5, 2)
    if (type === 'yield') bad.world.cars.push({ x: -6, z: -6, dx: 1, dz: 0, speed: 6 })
    bad.step(4.5, 1)
    assert.equal(ok.state.points, 1000)
    assert.equal(bad.state.points, -3000)
  }
})
test('Un cruce vacío no regala puntos y basta pasar sin atropellar a quien cruza', () => {
  for (const [crossing, struck, points] of [
    [true, false, 1000],
    [false, false, 0],
    [true, true, -3000],
  ]) {
    const { world, mark, state, step, hit } = scenario('cross')
    const pedestrian = { mark, crossing, walk: true }
    world.people = [pedestrian]
    step(7)
    step(4.5, 2)
    assert.equal(state.points, 0)
    if (struck) hit({ actor: pedestrian, force: 5, forward: 1, side: 0 })
    step(-3, 2)
    assert.equal(state.points, points)
  }
})
test('Esquivar a quien cruza de improviso suma y ceder el paso también', () => {
  for (const [waits, label] of [
    [false, 'Esquivaste al peatón'],
    [true, 'Cediste el paso'],
  ]) {
    const { world, mark, state, step } = scenario('none')
    const pedestrian = { mark: { ...mark, type: 'hazard' }, crossing: true, walk: true, x: -1, z: 0, offset: -1, side: 1 }
    world.controls = []
    world.hazards = [pedestrian]
    step(9, waits ? 0 : 8)
    if (waits) pedestrian.offset = 4
    step(waits ? 9 : -3, waits ? 0 : 8)
    assert.equal(state.events[0].label, label)
    assert.equal(state.points, 1000)
  }
})
test('El lomo se evalúa al entrar y el exceso sostenido no se cobra por fotograma', () => {
  for (const speed of [20, 21]) {
    const { state, step } = scenario('bump')
    step(2.99, speed / 3.6)
    assert.equal(state.points, speed === 20 ? 500 : -1500)
  }
  const p = scenario('cross')
  for (let i = 0; i < 90; i++) p.step(10, 16, 1 / 60)
  assert.equal(p.state.points, 0)
  p.step(-90, 16)
  assert.equal(p.state.points, 0)
  p.step(-90.01, 16)
  assert.equal(p.state.points, -1500)
  p.step(-120, 16)
  assert.equal(p.state.mistakes, 1)
  p.step(-121, 10)
  p.step(-220, 16)
  assert.equal(p.state.mistakes, 1)
  p.step(-222, 16)
  assert.equal(p.state.mistakes, 2)
})
test('No hay frenado de proximidad. Al contacto hay abolladura, una sola sanción y salida en reversa', () => {
  const { car, hit, state } = scenario('stop')
  const other = { x: 0, z: 5.7, dx: 0, dz: -1, speed: 0 }
  car.speed = 12
  const prev = { ...car }
  assert.equal(collision(car, [other]), undefined)
  assert.equal(car.speed, 12)
  car.z = 9.87
  const contact = collision(car, [other])
  hit(contact)
  hit(contact)
  assert.ok(car.speed < 5 && other.incident.vz < -5)
  assert.ok(car.dents[0] > 0 && car.damage > 0)
  assert.equal(state.points, -3000)
  car.speed = -2
  assert.equal(collision(car, [other]), undefined)
  const previousDamage = car.damage
  hit({ actor: 'curb', force: 25, forward: -1, side: 0 })
  assert.ok(car.dents[1] > 0)
  assert.equal(car.damage - previousDamage, 9)
  assert.equal(state.points, -3300)
  car.damage = 99
  hit({ actor: {}, force: 8, forward: 1, side: 0 })
  assert.equal(car.damage, 100)
  drive(car, street, new Set(['KeyW']), 0.1)
  assert.equal(car.speed, 0)
})
test('Los umbrales duplican el esfuerzo y no se pierden niveles por una infracción', () => {
  const { score, state } = scenario('stop')
  for (let i = 1; i < levels.length; i++) {
    score('hito', 80 * 2 ** (i - 1))
    assert.equal(state.level, i)
  }
  score('error', 10, false)
  assert.equal(state.level, levels.length - 1)
})
test('Aparecen peatones, ciclistas y niños con pelota según el nivel y la cercanía del parque', () => {
  const { car } = scenario('cross')
  car.speed = 9
  for (const level of [0, 1, 2, 3]) {
    const risks = surprises(street, [[12, -25]], car)
    risks.update(level, [], 1, 0.1)
    const a = risks.actors[0]
    if (!level) {
      assert.equal(a, undefined)
      continue
    }
    assert.equal(a.bike, level === 2)
    assert.equal(a.child, level === 3)
    const start = a.x
    for (let i = 0; i < 12; i++) risks.update(level, [], 1 + i / 10, 0.1)
    assert.ok(a.crossing && start !== a.x)
    if (a.child) assert.ok(a.ball.x < a.x)
  }
})

test('El control de velocidad evalúa una sola vez y no duplica la multa por exceso', () => {
  for (const [speed, expected] of [
    [10, 5],
    [16, 0],
  ]) {
    const { world, state, step } = scenario('cross')
    world.patrol = { x: 5, z: 9, dx: 0, dz: -1, width: 4 }
    step(8, speed)
    step(10, -2)
    step(8, speed)
    assert.equal(state.points, expected * 100)
    assert.equal(state.events.length, expected ? 1 : 0)
  }
})

test('Las multas nocturnas dependen de la distancia a la policía y los choques siempre cuentan', () => {
  for (const [distance, expected] of [
    [121, 0],
    [120, 1],
  ]) {
    for (const type of ['light', 'stop', 'bump']) {
      const p = scenario(type)
      p.world.night = true
      const z = type === 'bump' ? 2.9 : 4.4
      p.world.police = [{ x: distance, z }]
      p.step(z, 10)
      assert.equal(p.state.mistakes, expected, type)
      p.hit({ actor: 'curb', force: 6, forward: 1, side: 0 })
      assert.equal(p.state.mistakes, expected + 1)
    }
  }
})
test('De noche superar los 100 m sin patrulla no descuenta hasta entrar en su radio', () => {
  const p = scenario('cross')
  p.world.night = true
  p.world.police = [{ x: 0, z: -220 }]
  p.step(-95, 20)
  assert.equal(p.state.mistakes, 0)
  p.step(-101, 20)
  assert.equal(p.state.points, -1500)
  assert.equal(p.state.events[0].label, 'Exceso en control')
  p.step(-125, 20)
  assert.equal(p.state.mistakes, 1)
})
test('Pasar junto a un peatón imprudente solo se sanciona si hay contacto', () => {
  const p = scenario('cross')
  const pedestrian = {
    x: 3,
    z: 0,
    speed: 1,
    dx: 1,
    dz: 0,
    mark: { ...p.mark, type: 'hazard' },
    walk: true,
    offset: 3,
    side: 1,
    crossing: true,
  }
  p.world.hazards = [pedestrian]
  p.step(1.9, 8)
  assert.equal(p.state.mistakes, 0)
  p.hit({ actor: pedestrian, force: 8, forward: 1, side: 0 })
  assert.equal(p.state.mistakes, 1)
})

test('El peatón cae y se reincorpora en impactos leves. El impacto grave es fatal', () => {
  for (const speed of [8, 50]) {
    const { car, hit, state } = scenario('cross')
    car.speed = speed / 3.6
    const person = { x: 0, z: 7.7, walk: true, dx: 1, dz: 0, yaw: Math.PI / 2, speed: 1 }
    hit(collision(car, [person]))
    assert.equal(person.fatal, speed === 50)
    assert.equal(state.mistakes, 1)
    for (let i = 0; i < 10; i++) afterImpact(person, 0.05, street, [])
    assert.equal(Math.abs(person.fall), Math.PI / 2)
    for (let i = 0; i < 400; i++) afterImpact(person, 0.05, street, [])
    if (person.fatal) assert.equal(Math.abs(person.fall), Math.PI / 2)
    else {
      assert.equal(Math.abs(person.fall), 0)
      assert.ok(street.closest(person.x, person.z).edge > 0)
    }
  }
})

test('Un ciclista imprudente solo resta puntos si hay choque', () => {
  const p = scenario('cross')
  const bike = { x: 3, z: 0, bike: true, crossing: true, mark: p.mark, offset: 3, side: 1 }
  p.world.hazards.push(bike)
  p.step(1.5, 8)
  assert.equal(p.state.points, 0)
  p.hit({ actor: bike, force: 8, side: 0, forward: 1 })
  assert.equal(p.state.points, -3000)
})

test('El puntaje guardado se multiplica una sola vez, incluso al cambiar de modo', () => {
  const p = practice({}, { points: -240, level: 3 })
  assert.equal(p.state.points, -24000)
  assert.equal(practice({}, p.state).state.points, -24000)
})

test('En carrera circular por la vereda solo se multa cerca de una patrulla', () => {
  for (const nearby of [false, true]) {
    const p = scenario('cross')
    p.world.night = true
    p.world.police = nearby ? [{ x: 4, z: 9 }] : []
    p.car.onSidewalk = true
    p.step(9, 4, 1)
    assert.equal(p.state.points, nearby ? -1500 : 0)
  }
})

test('Cruzar cerca de una bicicleta no se considera paso peatonal ocupado', () => {
  const p = scenario('cross')
  p.world.people = [{ bike: true, mark: p.mark, crossing: true }]
  p.step(4.4, 4)
  assert.equal(p.state.points, 0)
})

test('Con sirena no se multan roja, pare, solera, velocidad ni vereda, pero sí los choques', () => {
  for (const siren of [false, true]) {
    const light = scenario('light')
    light.car.siren = siren
    light.step(6, 5)
    light.step(4.3, 5)
    assert.equal(light.state.points, siren ? 0 : -3000)
    const stop = scenario('stop')
    stop.car.siren = siren
    stop.step(6, 5)
    stop.step(4.3, 5)
    assert.equal(stop.state.points, siren ? 0 : -3000)
    const fast = scenario('exit')
    fast.car.siren = siren
    for (let z = 10; z > -140; z -= 10) fast.step(z, 25, 0.4)
    assert.equal(fast.state.points, siren ? 0 : -1500)
    const curb = scenario('exit')
    curb.car.siren = siren
    curb.hit({ actor: 'curb', force: 6, forward: 1, side: 0 })
    curb.car.onSidewalk = true
    curb.step(9, 4, 1)
    assert.equal(curb.state.points, siren ? 0 : -1800)
    assert.equal(curb.car.damage > 0, !siren)
    curb.hit({ actor: { prop: true, kind: 'bin' }, force: 6, forward: 1, side: 0 })
    assert.ok(curb.state.points < (siren ? 0 : -1800))
  }
})

function maneuver(signal, free = false) {
  const network = streetNetwork([
    [
      'Origen',
      4,
      [
        [0, 80],
        [0, 0],
        [0, -80],
      ],
      1,
    ],
    [
      'Destino',
      2,
      [
        [-80, 0],
        [0, 0],
        [80, 0],
      ],
    ],
  ])
  const car = { x: 1.55, z: 20, speed: 6, yaw: 0, steer: 0, signal, signalYaw: 0, blinkTime: 0 }
  const session = practice(car, {}, free)
  const world = { controls: [], hazards: [] }
  function step(x, z, yaw, indicator = car.signal) {
    const prev = { x: car.x, z: car.z }
    Object.assign(car, { x, z, yaw, signal: indicator })
    drive(car, network, new Set(), 0.01)
    session.update(prev, world, 0.01)
  }
  step(1.55, 20, 0)
  return { step, state: session.state }
}

test('El cambio de pista se evalúa una vez y requiere señalizar al lado correcto antes de moverse', () => {
  for (const signal of [0, 1, -1, 2]) {
    const { step, state } = maneuver(signal)
    step(1.8, 18, 0.14)
    step(3.2, 14, 0.21, 1)
    step(3.05, 13, 0.15)
    assert.equal(state.mistakes, 0)
    step(4.25, 10, 0.14)
    step(4.65, 8, 0)
    assert.equal(state.mistakes, signal === 1 ? 0 : 1)
    assert.equal(state.points, signal === 1 ? 0 : -300)
  }
})

test('Un viraje recuerda la señal previa aunque se apague al enderezar el volante', () => {
  for (const signal of [0, 1, -1, 2]) {
    const { step, state } = maneuver(signal)
    step(1.55, 6, 0)
    step(1.3, 4, -0.19)
    step(0, 1, -0.7, -1)
    step(-3, -1.8, -1.36, 0)
    step(-9, -1.87, -Math.PI / 2)
    step(-14, -1.87, -Math.PI / 2)
    assert.equal(state.points, signal === -1 ? 0 : -300)
  }
  const { step, state } = maneuver(0, true)
  step(12, 1.87, Math.PI / 2)
  assert.equal(state.mistakes, 0)
})
