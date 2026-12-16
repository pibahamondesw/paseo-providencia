import test from 'node:test'
import assert from 'node:assert/strict'
import data from '../public/providencia.json' with { type: 'json' }
import detail from '../public/detalle.json' with { type: 'json' }
import { randomSource, spawn, streetNetwork } from '../src/drive.js'
import { distance, streetRules } from '../src/rules.js'
import { navigation } from '../src/navigation.js'
import { cityPlaces } from '../src/places.js'
import { traffic } from '../src/traffic.js'
import { dispatch, equip, hospitals } from '../src/services.js'
import { boardingTime, doorOpening } from '../src/boarding.js'
import { geometryOf, carParts, models } from '../src/fleet.js'
import { climate, sunDirection } from '../src/climate.js'

const network = streetNetwork(data.roads)
const rules = streetRules(network, data.marks)
const places = cityPlaces(data, network, detail)

function shift(kind) {
  const car = spawn(network)
  const world = traffic(network, rules, data.playgrounds, car, places)
  world.reset(0)
  equip(car, kind)
  const desk = dispatch(kind, { network, rules, car, world, places, random: randomSource(7) })
  const scores = []
  const gps = navigation(network, rules, car, (label, value) => scores.push(value), 0, null, 0, desk)
  const park = () => {
    const { x, z, yaw } = gps.trip.target
    Object.assign(car, { x, z, yaw: yaw ?? car.yaw, speed: 0 })
  }
  const run = (seconds, keys = new Set()) => {
    for (let t = 0; t < seconds; t += 0.1) gps.update(0.1, { x: car.x, z: car.z }, keys)
  }
  return { car, world, desk, gps, scores, park, run }
}

test('El taxi recoge a quien lo hace parar y cobra según la distancia', () => {
  const { car, desk, gps, scores, park, run } = shift('taxi')
  park()
  run(gps.trip.duration + 0.5)
  assert.equal(gps.trip.stage, 1)
  const start = desk.state.meters
  car.speed = 10
  run(5)
  assert.ok(desk.state.meters > start + 40)
  park()
  run(gps.trip.duration + 0.5)
  assert.equal(scores.length, 2)
  assert.ok(scores[1] > scores[0])
})

test('La ambulancia sube al paciente y lo lleva a un centro de salud real', () => {
  const { gps, scores, park, run } = shift('ambulance')
  park()
  run(15.5)
  assert.equal(gps.trip.stage, 1)
  assert.ok(hospitals.some(([name]) => name === gps.trip.target.name))
  park()
  run(11.5)
  assert.deepEqual(scores, [30, 80])
})

test('Los bomberos apagan todos los focos con ayuda y luego rescatan un gato', () => {
  const { world, desk, gps, scores, park, run } = shift('fire')
  park()
  run(10, new Set(['KeyG']))
  assert.equal(world.guests.length <= 1, true)
  assert.equal(scores.length, 0)
  run(60, new Set(['KeyG']))
  assert.equal(scores[0], 100)
  assert.equal(gps.trip.scene ?? desk.state.job.scene, 'cat')
  park()
  run(19.5)
  assert.equal(scores[1], 60)
})

test('El sospechoso huye y queda detenido al perder los neumáticos', () => {
  const { car, desk, scores, park, run } = shift('police')
  park()
  run(0.3)
  const { suspect } = desk.state
  assert.ok(suspect.fugitive)
  suspect.flat = 4
  suspect.speed = 0
  Object.assign(car, { x: suspect.x - suspect.dx * 8, z: suspect.z - suspect.dz * 8, speed: 0 })
  run(3)
  assert.equal(suspect.surrendered, true)
  assert.equal(scores.at(-1), 90)
})

test('Ningún turno deja el vehículo con atributos de servicio al terminar', () => {
  const { car, world, desk } = shift('fire')
  desk.end()
  equip(car, null)
  assert.equal(world.guests.length, 0)
  assert.equal(car.body, undefined)
  assert.equal(car.engine, undefined)
  assert.equal(car.siren, false)
})

test('La puerta se abre antes de subir y queda cerrada al terminar', () => {
  const duration = boardingTime(1)
  const trip = { wait: 0, duration, count: 1, pickup: true }
  assert.equal(doorOpening(trip), 0)
  assert.ok(doorOpening({ ...trip, wait: duration / 2 }) > 0.5)
  assert.ok(doorOpening({ ...trip, wait: duration - 0.01 }) < 0.05)
})

test('Los autos conservan las medidas reales y son livianos', () => {
  for (const [id, spec] of Object.entries(models)) {
    const { parts } = carParts(id)
    const geometry = geometryOf([...parts.values()])
    geometry.computeBoundingBox()
    const { min, max } = geometry.boundingBox
    assert.ok(Math.abs(max.z - min.z - spec.length) < 0.25, id)
    assert.ok(Math.abs(max.y - spec.height) < 0.12, id)
    assert.ok(geometry.attributes.position.count / 3 < 2000, id)
    assert.ok(geometry.attributes.position.array.every(Number.isFinite), id)
  }
})

test('El día corre a 100x, oscurece de noche y la lluvia moja la calle', () => {
  const weather = climate({ hours: 12, sky: 1 })
  weather.update(36)
  assert.ok(Math.abs(weather.hour - 13) < 1e-6)
  assert.equal(weather.dark, 0)
  assert.ok(sunDirection(8).x > 0 && sunDirection(19).x < 0)
  weather.setHour(23)
  assert.equal(weather.dark, 1)
  const storm = climate({ hours: 12, sky: 3 })
  for (let i = 0; i < 600; i++) storm.update(0.1)
  assert.ok(storm.rain > 0.5 && storm.wet > 0.5)
})

test('Los árboles y locales del catastro no invaden calles ni edificios', () => {
  const spots = rules.routes
    .slice(0, 400)
    .flatMap((e) => places.furniture(e.s))
    .filter((item) => item.kind === 'tree')
  assert.ok(spots.length > 100)
  for (const tree of spots) assert.ok(!places.isInside(tree))
  assert.ok(distance(spots[0], spots[1]) > 1)
})
