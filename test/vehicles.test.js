import test from 'node:test'
import assert from 'node:assert/strict'
import { carParts, models, modelOf, paintOf } from '../src/fleet.js'
import { patrolGreen, patrolLivery, patrolMarkings } from '../src/carabineros.js'
import { motorcycles, rideOf, rides } from '../src/motorcycles.js'
import { groundBays } from '../src/frontage.js'
import { modelFor, traffic } from '../src/car-models.js'

test('traffic mixes several real motorcycles and couriers ride small ones', () => {
  const seen = (delivery) => new Set(Array.from({ length: 200 }, (_, i) => rideOf({ seed: i * 0.5, delivery })))
  assert.equal(seen(false).size, Object.keys(rides).length)
  assert.ok(!seen(true).has('versys') && seen(true).size >= 3)
})

test('each motorcycle has its own shape and lights up its brake', () => {
  const sketch = (ride, braking) => {
    const pieces = []
    const pen = (color, ...where) => pieces.push([color, ...where.map((v) => v.toFixed(2))].join())
    const parts = Object.fromEntries(['box', 'soft', 'orb', 'rod', 'tire', 'glow'].map((name) => [name, pen]))
    motorcycles(parts)({ ride, seed: 1 }, { near: true, braking, indicating: () => false })
    assert.ok(pieces.every((piece) => !piece.includes('NaN')))
    return pieces.join('|')
  }
  assert.equal(new Set(Object.keys(rides).map((ride) => sketch(ride, false))).size, Object.keys(rides).length)
  for (const ride of Object.keys(rides)) assert.notEqual(sketch(ride, true), sketch(ride, false))
})

test('Carabineros cars are green with white front doors and roof', () => {
  const doors = { doorFront: -1, doorSplit: 0.1 }
  assert.equal(paintOf({ police: true, seed: 1 }), patrolGreen)
  assert.equal(patrolLivery({ z: -0.4, side: 1, ...doors }), patrolLivery({ zone: 'roof' }))
  assert.equal(patrolLivery({ z: 0.6, side: 1, ...doors }), undefined)
  assert.equal(new Set([1, 2].map((seed) => modelOf({ police: true, seed }))).size, 2)
})

test('patrol lettering rests on the bodywork', () => {
  for (const model of ['charger', 'sedan']) {
    const { spec, frame } = carParts(model, 'police')
    const spots = patrolMarkings(spec, frame).attributes.position
    for (let i = 0; i < spots.count; i++) {
      assert.ok(Math.abs(spots.getX(i)) < frame.half + 0.06)
      assert.ok(spots.getY(i) > 0.3 && spots.getY(i) < spec.height)
      assert.ok(Math.abs(spots.getZ(i)) < spec.length / 2 + 0.06)
    }
  }
})

test('every car body is well formed and as tall as the real model', () => {
  for (const [name, spec] of Object.entries(models)) {
    const { parts } = carParts(name)
    let top = 0
    for (const { position } of parts.values())
      for (let i = 1; i < position.length; i += 3) {
        assert.ok(Number.isFinite(position[i]), name)
        top = Math.max(top, position[i])
      }
    assert.ok(Math.abs(top - spec.height) < 0.1, name + ' ' + top)
  }
})

test('door, garage and windows never share a stretch of wall', () => {
  for (let count = 1; count < 9; count++)
    for (const side of [-1, 1]) {
      const door = Math.floor(count / 2)
      const bays = groundBays(count, { door, garage: true, side })
      assert.equal(bays.length, count)
      assert.equal(bays[door], 'door')
      assert.ok(bays.filter((kind) => kind === 'garage').length <= 1)
    }
})

test('El tránsito mezcla decenas de modelos según su presencia en las calles y ninguno repite rostro y silueta', () => {
  const seen = new Map()
  const sample = 6000
  for (let i = 0; i < sample; i++) {
    const id = modelFor(i * 0.73)
    seen.set(id, (seen.get(id) ?? 0) + 1)
  }
  assert.equal(seen.size, traffic.length)
  assert.ok(seen.size >= 70)
  assert.ok(Math.max(...seen.values()) / sample < 0.06)
  assert.ok(seen.get('hilux') > seen.get('ex30'))
  const design = ({ length, height, grille, lamps, tails }) => JSON.stringify([length, height, grille, lamps, tails])
  assert.equal(new Set(traffic.map((id) => design(models[id]))).size, traffic.length)
})
