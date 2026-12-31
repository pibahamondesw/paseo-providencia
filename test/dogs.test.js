import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { visibleDog } from '../src/dog-spotter.js'
import { elevation } from '../src/terrain.js'
import { dogs } from '../src/dogs.js'
import { breedOf, breeds } from '../src/breeds.js'

function walk(owner, step = 0, level = 2) {
  const root = new T.Object3D()
  const parts = [], leash = [], paws = []
  const draw = (...values) => {
    assert.ok(values.every(Number.isFinite))
    parts.push(values)
  }
  const render = dogs({
    root,
    place({ x, z }, yaw, scale, y) {
      root.position.set(x, y, z)
      root.rotation.y = -yaw
      root.scale.setScalar(scale)
      root.updateMatrix()
    },
    batch: () => draw, shade: draw, bead: draw, tire: draw,
    orb(...values) {
      draw(...values)
      if (values[2] < 0.1) paws.push(values[2])
    },
    rod(color, x, y, z) {
      leash.push(new T.Vector3(x, y, z).applyMatrix4(root.matrix))
    },
  })
  const hand = new T.Vector3(0.31, 1, -0.24)
  render({ x: 0, z: 0, yaw: 0, ...owner }, step, level, 1, hand.toArray())
  return { root, hand, leash, paws, parts }
}

test('El tamaño y la silueta del perro varían entre paseantes y se conservan a distancia', () => {
  const shapes = new Set()
  for (let seed = 0; seed < 12; seed++) {
    const near = walk({ seed, motion: 0 })
    const far = walk({ seed, motion: 0 }, 0, 0)
    shapes.add(near.parts[0].slice(2, 7).join())
    assert.deepEqual(near.parts[0], far.parts[0])
    assert.deepEqual(near.root.matrix, far.root.matrix)
    assert.ok(far.parts.length < near.parts.length / 2)
  }
  assert.ok(shapes.size >= 6)
})

test('Hay más de treinta razas distinguibles y todas aparecen entre los paseantes', () => {
  assert.ok(breeds.length >= 30)
  assert.equal(new Set(breeds.map(({ name, ...look }) => JSON.stringify(look))).size, breeds.length)
  const seen = new Set(Array.from({ length: 2000 }, (_, i) => breedOf(i * 0.05)))
  assert.equal(seen.size, breeds.length)
})

test('Las patas alternan apoyos y descansan en el piso al detenerse', () => {
  for (const seed of [0, 0.35, 0.65]) {
    const { paws: flat } = walk({ seed, motion: 0 })
    assert.equal(flat.length, 4)
    for (let step = 0; step < 4; step += 0.27) {
      const { paws } = walk({ seed, motion: 1 }, step)
      assert.ok(Math.abs(Math.min(...paws) - Math.min(...flat)) < 1e-6)
      assert.ok(Math.max(...paws) > Math.max(...flat))
    }
  }
})

test('El perro se ajusta al borde de la vereda y la correa queda en la mano del paseante', () => {
  const s = { x: 0, z: 0, dx: 0, dz: -1, width: 3.74 }
  const { root, hand, leash } = walk({ seed: 4, x: -4.36, ground: 0.13, sidewalk: { s, side: -1 } })
  assert.ok(root.position.x < -s.width - 0.2)
  assert.equal(root.position.y, 0.13)
  assert.ok(leash[0].distanceTo(hand) < 1e-6)
})

test('Solo se reconocen perros cercanos a la vista y sin edificios de por medio', () => {
  const camera = new T.PerspectiveCamera(50, 1, 0.1, 500)
  camera.position.y = elevation(0, 0) + 1.5
  camera.updateMatrixWorld()
  const owner = { dog: true, seed: 5, yaw: 0, x: 0, z: -10 }
  const sight = (changes, hides = () => false) => visibleDog({ ...owner, ...changes }, camera, hides, [])
  assert.equal(sight({}), breedOf(owner.seed).name)
  assert.equal(sight({ hidden: true }), undefined)
  assert.equal(sight({ z: 10 }), undefined)
  assert.equal(sight({ x: 15 }), undefined)
  assert.equal(sight({ z: -60 }), undefined)
  assert.equal(sight({}, () => true), undefined)
})
