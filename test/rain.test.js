import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { bodySurface, rainOnBody, slides } from '../src/droplets.js'
import { groundPlane, lookFromBelow } from '../src/reflection.js'
import { elevation } from '../src/terrain.js'

const ramp = (rise) => {
  const y = (z) => 1 + rise * z
  const [a, b, c, d] = [[-0.8, y(-1.5), -1.5], [0.8, y(-1.5), -1.5], [0.8, y(1.5), 1.5], [-0.8, y(1.5), 1.5]]
  return bodySurface([[a, b, c], [a, c, d]])
}
const soak = (surface, conditions, seconds = 6) => {
  const body = rainOnBody(surface)
  for (let t = 0; t < seconds; t += 1 / 60) body.step(1 / 60, { rain: 1, ...conditions })
  return body.drops
}
const flow = (drops, axis) => drops.reduce((sum, drop) => sum + drop[axis], 0)

test('small drops cling to the bodywork and heavy ones run', () => {
  assert.equal(slides(0.006, 5), false)
  assert.equal(slides(0.02, 5), true)
})

test('drops rest on a flat roof and run downhill on a sloping one', () => {
  assert.equal(soak(ramp(0), {}).filter((drop) => drop.vx || drop.vz).length, 0)
  assert.ok(flow(soak(ramp(-0.7), {}), 'vz') > 0)
  assert.ok(flow(soak(ramp(0.7), {}), 'vz') < 0)
})

test('speed blows the water backwards and turning throws it outwards', () => {
  assert.ok(flow(soak(ramp(0), { speed: 22 }), 'vz') > 0)
  assert.ok(flow(soak(ramp(0), { swerve: 9 }), 'vx') < 0)
})

test('the water stays on the car, bounded, and dries after the rain', () => {
  const body = rainOnBody(ramp(-0.2))
  for (let t = 0; t < 20; t += 1 / 60) body.step(1 / 60, { rain: 1 })
  assert.ok(body.drops.length > 100 && body.drops.length <= 850)
  assert.ok(body.drops.every(({ x, z }) => Math.abs(x) < 1 && Math.abs(z) < 1.7))
  for (let t = 0; t < 120; t += 1 / 30) body.step(1 / 30, { rain: 0 })
  assert.equal(body.drops.length, 0)
})

test('a point on the street lands on the same pixel in its reflection', () => {
  const car = { x: 136, z: -546 }
  const eye = new T.PerspectiveCamera(50, 1.6, 0.2, 3000)
  eye.position.set(car.x, elevation(car.x, car.z) + 2.6, car.z + 6)
  eye.rotation.set(-0.2, 0.1, 0, 'YXZ')
  eye.updateMatrixWorld()
  const plane = groundPlane(car)
  const below = lookFromBelow(eye, plane, new T.PerspectiveCamera())
  const spot = plane.projectPoint(new T.Vector3(car.x + 1, elevation(car.x, car.z), car.z - 6), new T.Vector3())
  const seen = spot.clone().project(eye),
    reflected = spot.clone().project(below)
  assert.ok(Math.abs(seen.y - reflected.y) < 1e-6)
  assert.ok(Math.abs(Math.abs(seen.x) - Math.abs(reflected.x)) < 1e-6)
  assert.ok(plane.distanceToPoint(below.position) < -2)
})
