import test from 'node:test'
import assert from 'node:assert/strict'
import { ponchoChance, ponchoGame } from '../src/poncho.js'

const pair = () => {
  const friends = { members: [] }
  for (const x of [5, 6.2]) friends.members.push({ x, z: 0, yaw: 0, seed: x * 3.7, friends })
  return friends
}

test('Cerca del 40 % de los grupos de amigos juega al poncho al ver pasar el Escarabajo', () => {
  const car = { x: 0, z: 0, speed: 8 }
  const sounds = []
  const game = ponchoGame(car, sounds)
  const groups = Array.from({ length: 600 }, pair)
  const people = groups.flatMap((g) => g.members)
  for (let i = 0; i < 10; i++) game.update(people, i / 10, 0.1)
  const share = sounds.length / groups.length
  assert.ok(Math.abs(share - ponchoChance) < 0.06, String(share))
})

test('El golpe acerca a los amigos, dura un momento y los deja donde estaban', () => {
  const car = { x: 0, z: 0, speed: 8 }
  const sounds = []
  const game = ponchoGame(car, sounds)
  let friends
  while (!sounds.length) {
    friends = pair()
    game.update(friends.members, 0, 0.05)
  }
  let closest = Infinity,
    punched = false
  for (let i = 0; i < 60; i++) {
    game.update(friends.members, i * 0.05, 0.05)
    const [a, b] = friends.members
    closest = Math.min(closest, Math.abs(a.x - b.x))
    punched ||= friends.members.some((p) => p.punch > 0.9)
  }
  assert.ok(punched && closest < 0.8)
  assert.deepEqual(friends.members.map((p) => p.x), [5, 6.2])
  assert.ok(friends.members.every((p) => !p.punch && !p.shout))
})

test('En un turno con otro vehículo nadie dice poncho', () => {
  const sounds = []
  const game = ponchoGame({ x: 0, z: 0, speed: 8, service: 'taxi' }, sounds)
  for (let i = 0; i < 50; i++) game.update(pair().members, i, 0.1)
  assert.equal(sounds.length, 0)
})

test('El grito lleva la edad y el género de quien golpea', () => {
  const sounds = []
  const game = ponchoGame({ x: 0, z: 0, speed: 8 }, sounds)
  while (!sounds.length) {
    const friends = pair()
    for (const p of friends.members) Object.assign(p, { senior: true, female: false })
    game.update(friends.members, 0, 0.05)
  }
  const { age, female } = sounds[0].speaker
  assert.deepEqual({ age, female }, { age: 'senior', female: false })
})
