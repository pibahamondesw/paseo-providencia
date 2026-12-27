import test from 'node:test'
import assert from 'node:assert/strict'
import { key, streetNetwork } from '../src/drive.js'
import { streetRules } from '../src/rules.js'
import { paintControl } from '../src/signs.js'
import { cityPlaces } from '../src/places.js'
import { publicEntrance, storefrontStyle } from '../src/frontage.js'
import detail from '../public/detalle.json' with { type: 'json' }
import data from '../public/providencia.json' with { type: 'json' }

test('Incluso un cruce sin semáforo tiene un poste con ambos nombres fuera de la calzada', () => {
  const network = streetNetwork([
    [
      'Primera',
      2,
      [
        [0, 40],
        [0, 0],
        [0, -40],
      ],
    ],
    [
      'Segunda',
      2,
      [
        [-40, 0],
        [0, 0],
        [40, 0],
      ],
      1,
    ],
  ])
  const rules = streetRules(network)
  assert.equal(rules.controls.length, 0)
  const posts = network.segments.flatMap((s) => s.streetSigns.map((post) => ({ ...post, s })))
  assert.equal(posts.length, 1)
  const [post] = posts
  assert.notEqual(post.s.name, post.other.name)
  assert.ok(network.closest(post.x, post.z, null, true).edge > 0.35)
})

test('Las placas con nombres comparten poste solo con los semáforos', () => {
  for (const type of ['light', 'stop', 'yield', 'cross']) {
    const plates = []
    const m = {
      x: 0,
      z: 0,
      dx: 0,
      dz: -1,
      post: 4.5,
      width: 4,
      type,
      s: { name: 'Primera' },
      crossStreet: { name: 'Segunda' },
    }
    paintControl(
      { block() {}, strip() {} },
      { face() {}, uv: [] },
      (s, x, z, y) => plates.push({ s, x, z, y }),
      m,
    )
    if (type !== 'light') {
      assert.equal(plates.length, 0)
      continue
    }
    assert.deepEqual(
      plates.map((p) => p.s),
      [m.s, m.crossStreet],
    )
    assert.equal(plates[0].x, plates[1].x)
    assert.equal(plates[0].z, plates[1].z)
    assert.ok(plates[1].y - plates[0].y > 0.46)
    assert.ok(plates[0].y - 0.23 > 4.48)
  }
})

test('Las alturas respetan los datos de origen y las instituciones se asignan a edificios con acceso', () => {
  const network = streetNetwork(data.roads)
  const places = cityPlaces(data, network, detail)
  assert.equal(detail.levels.length, data.buildings.length)
  assert.ok(data.buildings.filter(([h], i) => !h && detail.levels[i] !== '0').length > 10000)
  const kinds = new Set()
  for (const [i, [name, kind]] of Object.entries(detail.institutions)) {
    const [h, path] = data.buildings[i]
    const building = places.houseOf(key(...path[0])).find((b) => b.house === data.buildings[i])
    const door = places.entrance(building)
    assert.equal(places.signOf(door).name, name)
    assert.equal(building.height, h || (detail.levels.charCodeAt(i) - 48) * 3.2)
    kinds.add(kind)
  }
  assert.deepEqual(kinds, new Set([6, 7]))
})

test('Banco, farmacia, comercio, colegio y hospital tienen accesos diferenciados', () => {
  const shapes = new Set()
  for (const [name, kind] of [
    ['BCI', 4],
    ['Cruz Verde', 3],
    ['Unimarc', 5],
    ['Liceo', 6],
    ['Hospital', 7],
  ]) {
    const door = { x: 0, z: 0, dx: 0, dz: -1, edge: 3, wide: 8, seed: 0.1 }
    const colors = storefrontStyle({ name, kind, seed: door.seed })
    const blocks = []
    const batch = {
      block(...args) {
        assert.ok(args.every(Number.isFinite))
        blocks.push(args)
      },
      face() {},
      uv: [],
    }
    const board = publicEntrance({ detail: batch, solid: batch, lights: batch, interiors: batch }, door, {
      kind,
      colors,
    })
    assert.ok(board.half < door.wide / 2 && board.out < door.edge)
    shapes.add(JSON.stringify(blocks.map((b) => b.slice(0, 6))))
  }
  assert.equal(shapes.size, 5)
})

test('Los edificios completados frente a Kambo llenan la manzana sin invadir calles ni veredas', () => {
  const network = streetNetwork(data.roads)
  const mapped = 16319
  const added = data.buildings.slice(mapped)
  assert.ok(added.length > 5000)
  assert.equal(detail.levels.length, data.buildings.length)
  assert.equal(detail.roofs.data.length, data.buildings.length)
  for (const [, path] of added)
    for (const [x, z] of path) assert.ok((network.closest(x, z, null, true)?.edge ?? 9) > 3.3)
  const acrossKambo = added.filter(([, path]) => path.some(([x, z]) => Math.hypot(x + 1290, z - 2215) < 25))
  assert.ok(acrossKambo.length > 0)
})
