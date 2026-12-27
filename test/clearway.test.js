import test from 'node:test'
import assert from 'node:assert/strict'
import { distance } from '../src/rules.js'
import { clearways } from '../src/clearway.js'
import { dogSpot, keepOffSolids } from '../src/elbow-room.js'
import { stroll, walker } from '../src/people.js'

const farCar = { x: 500, z: 500, dx: 0, dz: -1, yaw: 0, speed: 0 }

function streetWith(trees) {
  const near = (p, reach) => trees.filter((tree) => distance(tree, p) < reach + tree.radius)
  return { solidsNear: near, propsNear: () => [] }
}

function walkPast(trees, options) {
  const ways = clearways(streetWith(trees))
  const person = walker([{ x: 0, z: 0 }, { x: 0, z: -30 }], { seed: 3, keepRight: 0, ...options })
  let closest = Infinity
  for (let i = 0; i < 1500 && person.travelled < 26; i++) {
    stroll(person, 1 / 30, { car: farCar, time: i / 30, ways })
    keepOffSolids([person], ways, 1 / 30)
    const bodies = person.dog ? [person, dogSpot(person)] : [person]
    for (const body of bodies) for (const tree of trees) closest = Math.min(closest, distance(body, tree) - tree.radius)
  }
  return { closest, person }
}

test('Quien pasea rodea los árboles en su camino, solo o con perro, sin atravesarlos ni detenerse', () => {
  const trees = [{ x: 0, z: -9, radius: 0.22 }, { x: 0.5, z: -17, radius: 0.22 }]
  for (const options of [{}, { dog: true }, { runner: true, speed: 2.6 }]) {
    const { closest, person } = walkPast(trees, options)
    assert.ok(person.travelled >= 26, JSON.stringify(options))
    assert.ok(closest > 0.1, JSON.stringify({ ...options, closest }))
  }
})
