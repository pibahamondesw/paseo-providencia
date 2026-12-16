import test from 'node:test'
import assert from 'node:assert/strict'
import data from '../public/providencia.json' with { type: 'json' }
import {
  drive,
  blinking,
  toggleSignal,
  locationOf,
  perspective,
  spawn,
  streetNetwork,
  views,
} from '../src/drive.js'

const city = streetNetwork(data.roads)
const straight = streetNetwork([
  [
    'Calle',
    2,
    [
      [0, 50],
      [0, -50],
    ],
  ],
])
function advance(car, network, seconds, ...codes) {
  const keys = new Set(codes)
  for (let i = 0; i < seconds * 90; i++) drive(car, network, keys, 1 / 90)
}

test('Parte sobre Nueva Providencia y no corrige el rumbo por su cuenta', () => {
  const car = spawn(city)
  const { lat, lng } = locationOf(car)
  assert.equal(car.street, 'Av. Nueva Providencia')
  assert.ok(Math.abs(lat + 33.42671) < 0.0001)
  assert.ok(Math.abs(lng + 70.61574) < 0.0001)
  const yaw = car.yaw
  for (let i = 0; i < 8; i++) {
    advance(car, city, 1, 'KeyW')
  }
  assert.equal(car.yaw, yaw)
  assert.ok(car.x > -470)
  assert.ok(car.speed > 20)
})

test('Las flechas y WASD producen el mismo giro y el freno de mano detiene el auto', () => {
  const a = spawn(city),
    b = spawn(city)
  advance(a, city, 1, 'KeyW', 'KeyD')
  advance(b, city, 1, 'ArrowUp', 'ArrowRight')
  assert.deepEqual(a, b)
  assert.ok(a.yaw > spawn(city).yaw)
  advance(a, city, 1, 'Space', 'KeyW')
  assert.equal(a.speed, 0)
  assert.equal(a.reverse, false)
})

test('La reversa empieza después de frenar e invierte el sentido de giro', () => {
  const car = spawn(city)
  const initial = car.yaw
  advance(car, city, 1, 'ArrowUp')
  advance(car, city, 0.3, 'ArrowDown')
  assert.ok(car.brake && car.speed > 0 && !car.reverse)
  advance(car, city, 1, 'ArrowDown', 'ArrowLeft')
  assert.ok(car.speed < 0 && car.reverse)
  assert.ok(car.yaw > initial)
  advance(car, city, 1, 'Space')
  assert.equal(car.speed, 0)
  assert.equal(car.reverse, false)
})

test('La solera se puede subir con un golpe de suspensión y volver a bajar en reversa', () => {
  const car = { x: 0, z: 0, dx: 1, dz: 0, yaw: Math.PI / 2, street: 'Calle', speed: 6, steer: 0 }
  advance(car, straight, 1, 'KeyW')
  assert.ok(car.x > 3.74 && car.onSidewalk)
  assert.ok(car.ride > 0.04)
  advance(car, straight, 4, 'KeyS')
  assert.ok(car.x < 3.74 && car.speed < 0)
})

test('Doblar a fondo a alta velocidad hace derrapar, y el freno de mano derrapa más', () => {
  const run = (...codes) => {
    const car = { ...spawn(city), speed: 17 }
    advance(car, straight, 0.5, 'KeyD', ...codes)
    return Math.abs(car.drift)
  }
  const slow = { ...spawn(city), speed: 5 }
  advance(slow, straight, 0.5, 'KeyD')
  assert.equal(slow.drift, 0)
  assert.ok(run() > 0)
  assert.ok(run('Space') > run() + 0.5)
})

test('Cada cámara mantiene su altura y mira en sentido opuesto en reversa', () => {
  assert.equal(views.length, 3)
  const heights = new Set()
  views.forEach((_, index) => {
    const front = perspective(index, false, 0, 16 / 9)
    const rear = perspective(index, true, 0, 16 / 9)
    heights.add(front.height)
    assert.equal(front.height, rear.height)
    assert.equal(rear.back, true)
    assert.equal(front.back, false)
    if (index !== 1) assert.equal(front.z, -rear.z)
  })
  assert.equal(heights.size, 3)
})

test('La presión del pedal sube gradualmente y Shift aumenta la aceleración y ambos frenos', () => {
  const a = spawn(city),
    b = spawn(city)
  advance(a, city, 0.1, 'KeyW')
  assert.ok(a.speed > 0 && a.speed < 0.2)
  advance(a, city, 1.9, 'KeyW')
  advance(b, city, 2, 'ShiftRight', 'KeyW')
  assert.ok(a.speed > 5 && a.speed < 7)
  assert.ok(b.speed > 11 && b.speed < 13)
  for (const key of ['Space', 'KeyS']) {
    const normal = { ...b },
      strong = { ...b }
    advance(normal, city, 0.7, key)
    advance(strong, city, 0.7, key, 'ShiftLeft')
    assert.ok(normal.speed > 5 && normal.speed < 7.5 && strong.speed < 4)
  }
})

test('La solera tolera roces lentos o tangenciales y distingue un impacto frontal', () => {
  const run = (speed, yaw) => {
    const car = { ...spawn(city), x: 2.969, z: 0, speed, yaw }
    return drive(car, straight, new Set(), 1 / 90)
  }
  assert.equal(run(4, Math.PI / 2), undefined)
  assert.equal(run(22, 0.24), undefined)
  assert.equal(run(13, Math.PI / 2).actor, 'curb')
})

test('La curva de la esquina deja espacio para pasar junto al vértice sin penalización', () => {
  const grid = streetNetwork([
    [
      'A',
      2,
      [
        [0, 30],
        [0, 0],
        [0, -30],
      ],
    ],
    [
      'B',
      2,
      [
        [-30, 0],
        [0, 0],
        [30, 0],
      ],
    ],
  ])
  const car = { ...spawn(city), x: 3.78, z: 3.78, speed: 9, yaw: Math.PI / 4 }
  const impact = drive(car, grid, new Set(), 1 / 90)
  assert.equal(impact, undefined)
  assert.ok(car.x > 3.8 && car.z > 3.6)
  assert.ok(car.speed > 8.9)
})

test('Los señalizadores se cancelan al completar un giro y las luces de emergencia se mantienen', () => {
  const car = spawn(city)
  toggleSignal(car, -1)
  assert.ok(blinking(car, -1) && !blinking(car, 1))
  advance(car, city, 1.7, 'KeyW', 'KeyA')
  advance(car, city, 0.3)
  assert.equal(car.signal, 0)
  toggleSignal(car, 2)
  assert.ok(blinking(car, -1) && blinking(car, 1))
  advance(car, city, 0.45)
  assert.ok(!blinking(car, -1) && !blinking(car, 1))
  toggleSignal(car, 2)
  assert.equal(car.signal, 0)
})

test('Una subida exige más aceleración que el mismo tramo en bajada', () => {
  const uphill = { ...spawn(city), x: 0, z: 0, yaw: Math.PI / 2 }
  const downhill = { ...uphill, yaw: -Math.PI / 2 }
  for (const car of [uphill, downhill]) advance(car, straight, 0.7, 'KeyW')
  assert.ok(downhill.speed > uphill.speed)
})
