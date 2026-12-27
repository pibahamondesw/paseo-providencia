import test from 'node:test'
import assert from 'node:assert/strict'
import { randomSource } from '../src/drive.js'
import { flockSize, pigeon, plazaFlocks, updatePigeon } from '../src/pigeons.js'

const dt = 1 / 30

function flock(count, seed) {
  const random = randomSource(seed)
  return Array.from({ length: count }, (_, i) => pigeon({ x: (i % 3) * 0.4, z: Math.floor(i / 3) * 0.4 }, random))
}

test('Las bandadas tienen tamaños distintos y cada paloma alterna picotear y caminar', () => {
  const random = randomSource(4)
  assert.ok(new Set(Array.from({ length: 40 }, () => flockSize(random))).size > 8)
  const birds = flock(6, 9)
  const moods = new Set()
  for (let time = 0; time < 20; time += dt)
    for (const bird of birds) {
      updatePigeon(bird, { peers: birds, time, dt })
      moods.add(bird.mood)
      assert.equal(bird.lift, 0)
    }
  assert.ok(moods.has('peck') && moods.has('stroll') && moods.size > 2)
  assert.ok(new Set(birds.map((bird) => bird.walked.toFixed(1))).size > 3)
})

test('Despegan escalonadas en direcciones distintas, sin saltos y sin atravesar el suelo', () => {
  const birds = flock(9, 12)
  for (let time = 0; time < 5; time += dt) {
    const threat = { x: 0.4, z: 3, distance: 3, reach: 6 }
    for (const bird of birds) {
      const { x, z, lift } = bird
      updatePigeon(bird, { threat, peers: birds, time, dt })
      assert.ok(Math.hypot(bird.x - x, bird.z - z) < 13 * dt)
      assert.ok(Math.abs(bird.lift - lift) < 5 * dt && bird.lift >= 0)
    }
  }
  assert.ok(birds.every((bird) => bird.lift > 3))
  assert.ok(new Set(birds.map((bird) => bird.start.toFixed(2))).size > 4)
  assert.ok(new Set(birds.map((bird) => Math.round(bird.yaw * 5))).size > 4)
})

test('Las palomas de una plaza huyen del auto y vuelven a posarse cerca', () => {
  const plaza = { x: 50, z: 50, radius: 5 }
  const flockAt = plazaFlocks()
  const car = { x: 50, z: 50, speed: 5 }
  let birds
  for (let time = 0; time < 2; time += dt) birds = flockAt(plaza, car, time)
  assert.ok(birds.every((bird) => bird.start !== undefined))
  Object.assign(car, { x: 300, speed: 0 })
  for (let time = 2; time < 60; time += dt) birds = flockAt(plaza, car, time)
  assert.ok(birds.every((bird) => bird.start === undefined && bird.lift === 0), birds.map((b) => b.lift.toFixed(1)).join())
  assert.ok(birds.every((bird) => Math.hypot(bird.x - 50, bird.z - 50) < 12))
})
