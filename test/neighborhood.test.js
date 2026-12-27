import { elevation } from '../src/terrain.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { neighborhood } from '../src/neighborhood.js'
import { carParts, lampBits } from '../src/fleet.js'
import { signAtlas } from '../src/city.js'
import { streetNetwork } from '../src/drive.js'
import { traffic } from '../src/traffic.js'
import { point, streetRules } from '../src/rules.js'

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
    scene.children.find((m) => m.isInstancedMesh && m.geometry.type === type && m.material.depthWrite)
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
      save() {},
      restore() {},
      translate() {},
      scale() {},
      roundRect() {},
      fill() {},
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

test('Dos autos trabados siguen visibles mientras pueden chocar con el jugador', () => {
  const network = streetNetwork([
    [
      'Calle',
      2,
      [
        [0, 100],
        [0, 0],
        [0, -100],
      ],
    ],
  ])
  const rules = streetRules(network)
  const edge = rules.routes[0]
  const player = { x: 10, z: 40, yaw: 0, speed: 0, damage: 0 }
  const world = traffic(network, rules, [], player)
  world.cars.length = 0
  for (const t of [70, 66]) {
    world.cars.push({
      ...point(edge, t, 1.87),
      edge,
      t,
      lane: 0,
      seed: t,
      dx: 0,
      dz: -1,
      yaw: 0,
      speed: 0,
      cruise: 0,
    })
  }
  for (let i = 0; i < 24; i++) world.update(0.05)
  world.police.length = 0
  const scene = new T.Scene()
  neighborhood(scene, world)(player, { target: { x: 999, z: 999 } })
  const bodies = scene.children.filter((m) => m.geometry?.attributes.finish)
  assert.equal(
    bodies.reduce((n, m) => n + m.count, 0),
    2,
  )
  for (const body of bodies) assert.equal(body.geometry.attributes.motion.getZ(0), 1)
})

test('Los focos antes y después del cruce cambian juntos y miran hacia el conductor', () => {
  const scene = new T.Scene()
  const light = {
    x: 0,
    z: 0,
    yaw: 0,
    dx: 0,
    dz: -1,
    type: 'light',
    axis: 0,
    offset: 0,
    post: 4.4,
    width: 3.74,
    repeater: { t: 14, offset: 4.4 },
  }
  const world = { cars: [], controls: [light], people: [], games: [], hazards: [], police: [] }
  const render = neighborhood(scene, world)
  const bulbs = scene.children.find((m) => m.geometry?.type === 'CircleGeometry' && m.material.userData.softenName === 'led')
  const pose = new T.Matrix4()
  for (const [time, index, color] of [
    [0, 2, 0x00ff88],
    [13, 1, 0xffca19],
    [17, 0, 0xff251c],
  ]) {
    world.time = time
    render({ x: 0, z: 6, damage: 0 }, { target: { x: 999, z: 999 } })
    assert.equal(bulbs.count, 6)
    for (const first of [0, 3]) {
      const lamp = new T.Color()
      bulbs.getColorAt(first + index, lamp)
      assert.equal(lamp.getHex(), color)
      bulbs.getMatrixAt(first, pose)
      assert.ok(pose.elements[10] > 0)
      assert.ok(Math.abs(pose.elements[14] - (first ? -13.762 : 1.888)) < 1e-5)
    }
  }
})

test('El intermitente destella delante y detrás en el lado indicado desde el primer cuadro', () => {
  const scene = new T.Scene()
  const auto = { x: 0, z: -8, seed: 2, yaw: 0, signal: -1, signalSince: 1 }
  const world = { cars: [auto], time: 1, people: [], games: [], hazards: [], police: [], controls: [] }
  const render = neighborhood(scene, world)
  const frame = () => render({ x: 0, z: 0, damage: 0 }, { target: { x: 999, z: 999 } })
  frame()
  const lit = () => scene.children.find((m) => m.geometry?.attributes.motion && m.count).geometry.attributes.motion.getW(0)
  const { left, right } = { left: lampBits({ left: true }), right: lampBits({ right: true }) }
  assert.ok(lit() & left)
  assert.ok(!(lit() & right))
  world.time += 0.5
  frame()
  assert.ok(!(lit() & left))
})

test('Cada auto lleva intermitentes a ambos lados, delante y detrás', () => {
  for (const model of ['baleno', 'tucson', 'corolla', 'l200']) {
    const corners = new Set()
    for (const { position, finish } of carParts(model).parts.values())
      for (let i = 0; i < finish.length / 2; i++) {
        const kind = finish[i * 2]
        if (kind === 4 || kind === 5) corners.add([kind, Math.sign(position[i * 3]), Math.sign(position[i * 3 + 2])].join())
      }
    assert.deepEqual([...corners].sort(), ['4,1,-1', '4,1,1', '5,-1,-1', '5,-1,1'], model)
  }
})
