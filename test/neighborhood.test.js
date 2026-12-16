import { elevation } from '../src/terrain.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { neighborhood } from '../src/neighborhood.js'
import { signAtlas } from '../src/city.js'
import { point } from '../src/rules.js'

test('La inclinación de una moto no gira al auto, la bicicleta ni las luces del siguiente cuadro', () => {
  const scene = new T.Scene()
  const signal = {
    type: 'light',
    x: 0,
    z: -13,
    dx: 0.6,
    dz: -0.8,
    yaw: Math.atan2(0.6, 0.8),
    width: 4,
    post: 4.65,
    offset: 0,
    axis: 0,
  }
  const moto = { x: 0, z: -4, yaw: 2.8, seed: 1, lean: 0, motorcycle: true }
  const auto = { x: 4, z: -5, yaw: 2.1, seed: 3 }
  const bike = { x: -3, z: -5, yaw: -2.1, seed: 4, bike: true, spin: 0 }
  const world = {
    cars: [moto, auto, bike],
    controls: [signal],
    people: [],
    games: [],
    hazards: [],
    police: [],
    time: 0,
  }
  const render = neighborhood(scene, world)
  const frame = () => render({ x: 0, z: 0, damage: 0 }, { target: { x: 999, z: 999 } })
  frame()
  const mesh = (type) =>
    scene.children.find((m) => m.isInstancedMesh && m.geometry.type === type && !m.material.transparent)
  const bulbs = mesh('CircleGeometry')
  const pose = (batch, i) => {
    const matrix = new T.Matrix4()
    batch.getMatrixAt(i, matrix)
    return matrix.elements
  }
  const anchor = point(signal, -1.888, signal.post)
  const first = pose(bulbs, 0)
  assert.ok(
    Math.hypot(first[12] - anchor.x, first[13] - 4.15 - elevation(anchor.x, anchor.z), first[14] - anchor.z) <
      1e-5,
  )
  const wheels = mesh('TorusGeometry')
  const body = scene.children.find((m) => m.geometry?.attributes.finish && m.count)
  const carIndex = Array.from({ length: body.count }, (_, i) => i).find(
    (i) => Math.abs(pose(body, i)[12] - auto.x) < 0.03,
  )
  assert.ok(carIndex !== undefined)
  const baseline = () => [pose(bulbs, 0), pose(wheels, 0), pose(body, carIndex)]
  const expected = baseline()
  moto.lean = 0.24
  for (let i = 0; i < 32; i++) {
    frame()
    assert.deepEqual(baseline(), expected)
  }
})

test('El letrero sigue el eje de la calle y las flechas coinciden desde ambas caras', (t) => {
  const canvas = {
    getContext: () => ({
      fillRect() {},
      fillText() {},
      beginPath() {},
      moveTo() {},
      lineTo() {},
      stroke() {},
    }),
  }
  const original = globalThis.document
  globalThis.document = { createElement: () => canvas }
  t.after(() => {
    if (original) globalThis.document = original
    else delete globalThis.document
  })
  const atlas = signAtlas([['Calle']])
  for (const oneWay of [-1, 0, 1]) {
    const faces = []
    const batch = {
      uv: [],
      face(a, b) {
        faces.push([a, b])
        this.uv.push(0, 0, 0, 0, 0, 0, 0, 0)
      },
    }
    const street = { dx: 0.8, dz: -0.6, name: 'Calle', oneWay }
    atlas.place(batch, street, 2, 4, 2.7)
    assert.equal(faces.length, 4)
    for (const [i, [a, b]] of faces.entries()) {
      const dx = b[0] - a[0],
        dz = b[2] - a[2]
      assert.ok(Math.abs(dx * street.dz - dz * street.dx) < 1e-6)
      const tile = Math.floor(batch.uv[i * 8] * 10)
      if (!tile) continue
      assert.equal(tile, !oneWay ? 3 : oneWay * dx > 0 ? 2 : 1)
    }
  }
})

test('Seguimiento oculta por completo el vehículo entre la cámara y el Escarabajo', () => {
  const scene = new T.Scene()
  const follower = { x: 0, z: 5, seed: 2, yaw: 0 }
  const world = { cars: [follower], time: 0, people: [], games: [], hazards: [], police: [], controls: [] }
  const render = neighborhood(scene, world)
  const car = { x: 0, z: 0, damage: 0 }
  const count = (chase) => {
    render(car, { target: { x: 999, z: 999 } }, chase)
    return scene.children.filter((m) => m.isInstancedMesh).reduce((n, m) => n + m.count, 0)
  }
  assert.equal(count({ x: 0, z: 7 }), 0)
  assert.ok(count({ x: 0, z: -7 }) > 0)
  assert.ok(count(null) > 0)
  follower.x = 3.4
  assert.ok(count({ x: 0, z: 7 }) > 0)
})
