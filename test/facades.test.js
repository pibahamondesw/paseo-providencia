import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { key, streetNetwork } from '../src/drive.js'
import { cityPlaces } from '../src/places.js'
import { allotUnits } from '../src/frontage.js'
import { mustShareFront, rentWalls, streetWalls, tenantsOfLot } from '../src/tenancy.js'
import { civicFront, civicLook, faithOf, isTemple, stainedWindows, templeFront, templeLook } from '../src/civic.js'
import { shelves } from '../src/signboards.js'
import { storefrontStyle } from '../src/brands.js'
import { flagOf } from '../src/flags.js'
import detail from '../public/detalle.json' with { type: 'json' }
import data from '../public/providencia.json' with { type: 'json' }

function recorder() {
  const batch = {
    faces: 0,
    uv: [],
    face(a, b, c, d) {
      for (const p of d ? [a, b, c, d] : [a, b, c]) assert.ok(p.every(Number.isFinite))
      batch.faces++
      batch.uv.push(...Array(d ? 8 : 6).fill(0))
    },
    block(...args) {
      assert.ok(args.slice(0, 7).every(Number.isFinite))
      batch.faces += 5
    },
  }
  const signs = []
  return {
    solid: batch, detail: batch, lights: batch, windows: batch, interiors: batch, batch,
    signs: { list: signs, add: (sign, wall, spot) => signs.push({ ...sign, ...spot }) },
  }
}

const wallOf = (width) => ({ x: 0, z: 0, dx: 0, dz: -1, w: width, width, yaw: Math.PI, at: (t, y, out = 0) => [t - width / 2, y, -out] })

test('Cada edificio cívico con nombre produce una fachada válida que cabe en su muro', () => {
  const kinds = new Set()
  for (const civic of Object.values(detail.civic)) {
    if (!civic[0]) continue
    kinds.add(civic[1])
    const batches = recorder()
    const details = { civic, edge: 5, h: 9, seed: 0.4, signs: batches.signs }
    for (const width of [4, 18]) {
      if (isTemple(civic)) {
        templeFront(batches, wallOf(width), { ...details, look: templeLook(civic, 0.4) })
        stainedWindows(batches, wallOf(width), { ...details, look: templeLook(civic, 0.4) })
      } else {
        const front = civicFront(batches, wallOf(width), { ...details, look: civicLook(civic, 0.4) })
        assert.ok(front.width > 0 && front.width <= width, civic[0])
      }
    }
    assert.ok(batches.batch.faces > 20)
    assert.ok(batches.signs.list.every(({ half, y, high, out }) => half > 0 && [y, high, out].every(Number.isFinite)))
  }
  assert.equal(kinds.size, 13)
})

test('Los templos distinguen su culto y las embajadas izan la bandera de su país', () => {
  assert.equal(faithOf('Mezquita As-Salam'), 'mosque')
  assert.equal(faithOf('Parroquia San Ramón de Providencia'), 'parish')
  assert.equal(faithOf('Iglesia Ortodoxa Rusa'), 'orthodox')
  assert.notDeepEqual(flagOf('Embajada de Japón'), flagOf('Embajada de Austria'))
  assert.ok(flagOf('Municipalidad').chile)
})

test('Los locales ocupan unidades distintas, en orden y sin perder ninguno que quepa', () => {
  const tenants = [6, -7, 6.2, 5.9].map((t, i) => ({ t, sign: i }))
  const lots = allotUnits(tenants, 20)
  assert.deepEqual(lots.filter((sign) => sign !== null), [1, 3, 0, 2])
  assert.equal(lots[0], 1)
  assert.equal(allotUnits(tenants, 4).length, 1)
})

test('La mayoría de los locales reales fuera de los malls queda en un muro que da a la calle', () => {
  const network = streetNetwork(data.roads)
  const places = cityPlaces(data, network, detail)
  const owners = new Map()
  let rented = 0,
    total = 0
  for (const [x, z] of [[0, -607], [-1000, 420], [-900, -60]])
    for (const i of [-1, 0, 1])
      for (const j of [-1, 0, 1])
        for (const house of places.houseOf(key(x, z) + i * 1000 + j)) {
          const tenants = places.tenants(house)
          if (house.landmark || !tenants.length || owners.has(house)) continue
          owners.set(house, tenants)
          const pos = house.path.map(([a, b]) => new T.Vector2(a, b))
          if (T.ShapeUtils.isClockWise(pos)) pos.reverse()
          total += tenants.length
          rented += [...rentWalls(streetWalls(pos, network), tenants).values()].flat().length
        }
  const signs = [...owners.values()].flat()
  assert.equal(new Set(signs).size, signs.length)
  assert.ok(total > 100)
  assert.ok(rented / total > 0.75, `${rented} de ${total}`)
})

test('Los letreros se empaquetan sin superponerse y las marcas conservan sus colores', () => {
  const widths = [600, 500, 300, 1024, 64]
  const { spots, rows } = shelves(widths)
  spots.forEach((a, i) => {
    assert.ok(a.left + widths[i] <= 1024 && a.row < rows)
    spots.forEach((b, j) => assert.ok(i === j || a.row !== b.row || a.left + widths[i] <= b.left || b.left + widths[j] <= a.left))
  })
  assert.deepEqual(storefrontStyle({ name: 'Farmacias Cruz Verde', kind: 3, seed: 0.1 }), storefrontStyle({ name: 'Cruz Verde', kind: 3, seed: 0.9 }))
})

test('Un local principal comparte el muro cuando sus vecinos no caben a los costados', () => {
  const beside = (...places) => places.map((t) => ({ t, sign: { name: String(t) } }))
  assert.ok(mustShareFront(beside(-3), 9))
  assert.ok(mustShareFront(beside(-7, -6), 18))
  assert.ok(!mustShareFront(beside(-9, 9), 22))
  const lots = [-10, 0, 10].map((middle) => tenantsOfLot(beside(-12, -7, 4.9, 9), middle, 10))
  assert.deepEqual(lots.map((lot) => lot.length), [2, 1, 1])
})
