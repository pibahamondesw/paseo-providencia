import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { achievementTracker, catalog } from '../src/achievements.js'
import { streetNetwork } from '../src/drive.js'
import { canSee, muralSpotter } from '../src/mural-spotter.js'
import { paintings } from '../src/mural-paintings.js'
import { circuits, freestandingMurals, muralEnds, muralOn, murals, paintsGroundFloor } from '../src/murals.js'
import { cityPlaces } from '../src/places.js'
import { streetRules } from '../src/rules.js'
import { streetWalls } from '../src/tenancy.js'

const load = (name) => JSON.parse(readFileSync(new URL('../public/' + name, import.meta.url)))
const data = load('providencia.json'), detail = load('detalle.json')
const network = streetNetwork(data.roads, detail.busLanes)
streetRules(network, data.marks)
const places = cityPlaces(data, network, detail)

const signedArea = (path) => path.reduce((sum, [x, z], i) => sum + x * path[(i + 1) % path.length][1] - path[(i + 1) % path.length][0] * z, 0)
const houses = [...network.cells.keys()].flatMap((k) => places.houseOf(k))
const painted = houses.flatMap((house) => {
  const corners = (signedArea(house.path) > 0 ? house.path : [...house.path].reverse()).map(([x, y]) => ({ x, y }))
  return streetWalls(corners, network).filter(Boolean).flatMap((wall) => (muralOn(wall) ? [{ house, wall, mural: muralOn(wall) }] : []))
})

const eyeAt = (mural, distance, sideways = 0) => {
  const [x, z] = [mural.x + mural.nx * distance - mural.nz * sideways, mural.z + mural.nz * distance + mural.nx * sideways]
  const length = Math.hypot(mural.x - x, mural.z - z)
  return { x, z, dx: (mural.x - x) / length, dz: (mural.z - z) / length, halfView: 0.7 }
}

test('Cada mural tiene pintura, circuito y proporciones coherentes con su muro', () => {
  assert.equal(new Set(murals.map(({ id }) => id)).size, murals.length)
  for (const { id, circuit, photographed, width, height } of murals) {
    assert.ok(circuits[circuit], id)
    if (photographed) continue
    const [w, h] = paintings[id]
    assert.ok(Math.abs(width / height / (w / h) - 1) < 0.08, `${id} se deforma`)
  }
})

test('Cada mural cabe en un muro real y mira hacia fuera', () => {
  const onWalls = murals.filter(({ freestanding, photographed }) => !freestanding && !photographed)
  assert.deepEqual(new Set(painted.map(({ mural }) => mural.id)), new Set(onWalls.map(({ id }) => id)))
  for (const { house, wall, mural } of painted) {
    assert.ok(wall.dz * mural.nx - wall.dx * mural.nz > 0.99, `${mural.id} no sigue su muro`)
    assert.ok(mural.bottom + mural.height <= house.height + 0.05, `${mural.id} es más alto que su edificio`)
    for (const [x, z] of muralEnds(mural)) {
      const along = (x - wall.a.x) * wall.dx + (z - wall.a.y) * wall.dz
      assert.ok(along > 0 && along < wall.w, `${mural.id} se sale de su muro`)
    }
    assert.ok(!places.isInside({ x: mural.x + mural.nx * 2, z: mural.z + mural.nz * 2 }), `${mural.id} queda tapado`)
  }
})

test('Los murales que llegan al suelo no borran el letrero de un local', () => {
  for (const { house, wall, mural } of painted) {
    if (!paintsGroundFloor(mural)) continue
    const door = places.entrance(house)
    const here = door && Math.hypot(door.x - wall.x, door.z - wall.z) < 0.05
    assert.ok(!(here && (door.edge < 12 || house.institution) && places.signOf(door)), mural.id)
  }
})

test('El muro de Flores de Barrio queda en la vereda y detiene al auto', () => {
  for (const mural of freestandingMurals) {
    for (const [x, z] of muralEnds(mural, 0.6)) {
      assert.ok(places.streetEdge(x, z) > 2.5, `${mural.id} invade la calle`)
      assert.ok(!places.isInside({ x, z }))
    }
    assert.ok(places.isBlocked({ x: mural.x, z: mural.z }, 0.5))
  }
})

test('Todos los murales se pueden ver desde alguna calle, de frente, de lado o hacia atrás', () => {
  for (const mural of murals) {
    const visible = network.segments.some((s) => {
      if (Math.min(Math.hypot(s.x - mural.x, s.z - mural.z), Math.hypot(s.u - mural.x, s.v - mural.z)) > 260) return false
      for (let t = 0; t <= s.length; t += 3)
        for (const turn of [0, 0.85, -0.85, Math.PI, Math.PI + 0.85, Math.PI - 0.85].slice(0, s.oneWay ? 4 : 6)) {
          const yaw = Math.atan2(s.dx * (s.oneWay || 1), -s.dz * (s.oneWay || 1)) + turn
          const eye = { x: s.x + s.dx * t, z: s.z + s.dz * t, dx: Math.sin(yaw), dz: -Math.cos(yaw), halfView: 0.63 }
          if (canSee(eye, mural, places.hides)) return true
        }
      return false
    })
    assert.ok(visible, mural.id)
  }
})

test('No cuenta mirar de espaldas, por detrás, de lejos o con un edificio delante', () => {
  const [mural] = murals
  const eye = eyeAt(mural, 20)
  const open = () => false
  assert.ok(canSee(eye, mural, open))
  assert.ok(!canSee({ ...eye, dx: -eye.dx, dz: -eye.dz }, mural, open))
  assert.ok(!canSee(eyeAt(mural, -20), mural, open))
  assert.ok(!canSee(eyeAt(mural, 200), mural, open))
  assert.ok(!canSee(eye, mural, () => true))
})

test('Un mural se descubre una sola vez y después de mirarlo un momento', () => {
  const found = []
  const spot = muralSpotter(() => false, ({ id }) => found.push(id))
  const eye = eyeAt(murals[0], 20)
  spot(eye, 0.3, found)
  assert.deepEqual(found, [])
  for (let i = 0; i < 20; i++) spot(eye, 0.3, found)
  assert.deepEqual(found, [murals[0].id])
})

test('Ver los murales desbloquea el logro de cada circuito y el general, y se conserva', () => {
  const unlocked = []
  const list = catalog({ gameStations: [], dutyKinds: 4, courses: 3, topLevel: 6 })
  const tracker = achievementTracker(list, {}, ({ id }) => unlocked.push(id))
  const [last, ...rest] = [...murals].reverse()
  rest.forEach(({ id }) => tracker.spotted(id))
  tracker.spotted(rest[0].id)
  assert.equal(tracker.stats.murals.length, murals.length - 1)
  assert.ok(!unlocked.includes('murals'))
  const restored = achievementTracker(list, JSON.parse(JSON.stringify(tracker.snapshot())), ({ id }) => unlocked.push(id))
  restored.spotted(last.id)
  for (const id of ['murals', ...Object.keys(circuits).map((circuit) => `murals-${circuit}`)]) assert.ok(unlocked.includes(id), id)
})
