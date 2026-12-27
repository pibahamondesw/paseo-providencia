import test from 'node:test'
import assert from 'node:assert/strict'
import { key, streetNetwork } from '../src/drive.js'
import { distance, streetRules } from '../src/rules.js'
import { cityPlaces } from '../src/places.js'
import { plantKitchens } from '../src/plant-kitchens.js'
import { restaurants, restaurantStop } from '../src/shops.js'
import { streetWalls, rentWalls } from '../src/tenancy.js'
import { dressed, storefrontStyle } from '../src/brands.js'
import detail from '../public/detalle.json' with { type: 'json' }
import data from '../public/providencia.json' with { type: 'json' }

const network = streetNetwork(data.roads)
streetRules(network)
const places = cityPlaces(data, network, detail)
const housesAround = ([x, z]) =>
  new Set([-30, 0, 30].flatMap((dx) => [-30, 0, 30].flatMap((dz) => places.houseOf(key(x + dx, z + dz)))))
const signsAround = (at) => [...housesAround(at)].flatMap((house) => places.tenants(house).map((sign) => ({ house, sign })))
const counterclockwise = (path) => {
  const area = path.reduce((sum, [x, z], i) => {
    const [nextX, nextZ] = path[(i + 1) % path.length]
    return sum + x * nextZ - nextX * z
  }, 0)
  return (area < 0 ? [...path].reverse() : path).map(([x, y]) => ({ x, y }))
}

test('Cada cocina vegetal tiene un solo letrero propio en un muro que mira a la calle', () => {
  for (const { name, at, kind, back, ink } of plantKitchens) {
    const found = signsAround(at).filter(({ sign }) => sign.name === name)
    assert.equal(found.length, 1, name)
    const [{ house, sign }] = found
    assert.equal(rentWalls(streetWalls(counterclockwise(house.path), network), [dressed(sign)]).size, 1, name)
    assert.deepEqual(storefrontStyle({ name, kind, seed: 0.4 }), [back, ink])
  }
})

test('Los retiros en locales arrendados terminan frente a su puerta y fuera de los edificios', () => {
  const tenants = restaurants.filter(({ tenant }) => tenant)
  assert.ok(tenants.some(({ name }) => name === 'Tofu Chang') && tenants.some(({ name }) => name === 'Verde Sazón'))
  for (const shop of tenants) {
    const { door } = restaurantStop(network, shop)
    assert.ok(distance(door, shop) < 1.2, shop.name)
    assert.ok(!places.isInside(door), shop.name)
    assert.ok(network.closest(door.x, door.z, null, true).edge > 2.4, shop.name)
  }
})
