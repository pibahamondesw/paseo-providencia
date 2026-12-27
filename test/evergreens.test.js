import test from 'node:test'
import assert from 'node:assert/strict'
import { conifer, coniferShape, palm } from '../src/evergreens.js'

const sketch = (draw) => {
  const foliage = { positions: [], normals: [], colors: [], uv: [], indices: [] }
  const trunk = []
  draw({ foliage, face: (...corners) => trunk.push(...corners.slice(0, 4).flat()) })
  assert.ok([...foliage.positions, ...foliage.normals, ...foliage.uv, ...trunk].every(Number.isFinite))
  return { foliage, trunk }
}

test('Las coníferas alternan especies y llevan ramas planas de follaje en vez de conos', () => {
  const varieties = new Map()
  for (let seed = 0; seed < 5; seed += 0.17) {
    const shape = coniferShape(seed)
    varieties.set(shape.variety, shape)
  }
  assert.deepEqual([...varieties.keys()].sort(), ['cedar', 'cypress', 'pine'])
  for (const shape of varieties.values()) {
    const { foliage, trunk } = sketch((batch) => conifer(batch, 0, 0, shape))
    assert.ok(foliage.positions.length / 3 > 200 && trunk.length > 0)
    const top = Math.max(...foliage.positions.filter((_, i) => i % 3 === 1))
    assert.ok(top > shape.height * 0.85 && top < shape.height * 1.25, shape.variety)
  }
})

test('Las palmeras tienen hojas que nacen de la corona y tronco hasta el suelo', () => {
  for (const seed of [0.1, 0.6, 1.4]) {
    const { foliage, trunk } = sketch((batch) => palm(batch, 0, 0, { height: 9, crown: 2.2, girth: 0.25, seed }))
    assert.ok(foliage.positions.length > 300)
    assert.ok(Math.min(...trunk.filter((_, i) => i % 3 === 1)) <= 0.01)
  }
})
