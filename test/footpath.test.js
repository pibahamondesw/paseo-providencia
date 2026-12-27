import test from 'node:test'
import assert from 'node:assert/strict'
import data from '../public/providencia.json' with { type: 'json' }
import detail from '../public/detalle.json' with { type: 'json' }
import { spawn, streetNetwork } from '../src/drive.js'
import { across, along, distance, point, streetRules } from '../src/rules.js'
import { cityPlaces } from '../src/places.js'
import { navigation } from '../src/navigation.js'
import { collectionPose } from '../src/shops.js'
import { findFootpath, measuredPath, roundCorners } from '../src/footpath.js'

const network = streetNetwork(data.roads, detail.busLanes)
const rules = streetRules(network, data.marks)
const places = cityPlaces(data, network, detail)
const parkedBehind = (goal) => ({ ...point(goal, -6.4), dx: goal.dx, dz: goal.dz })
const touches = (vehicle, p, room) => Math.abs(along(vehicle, p)) < 2.15 + room && Math.abs(across(vehicle, p)) < 0.9 + room

test('El camino rodea un obstáculo y no corta sus esquinas', () => {
  const isFree = ({ x, z }) => Math.abs(x) > 1.5 || Math.abs(z) > 3
  const path = findFootpath({ x: -4, z: 0 }, { x: 4, z: 0 }, isFree)
  const route = measuredPath(roundCorners(path, 0.3))
  assert.ok(route.length > 9 && route.length < 13)
  for (const p of path) assert.ok(isFree(p))
})

test('Quien retira o entrega rodea su auto, los autos vecinos y los obstáculos de la vereda', () => {
  for (const stage of [2, 3, 6, 7, 10, 11, 14, 15]) {
    const car = spawn(network)
    let neighbour
    rules.isFree = (p, room) => !places.isBlocked(p, room) && !(neighbour && touches(neighbour, p, room))
    const { trip, update } = navigation(network, rules, car, () => {}, stage)
    const goal = trip.target
    neighbour = parkedBehind(goal)
    Object.assign(car, point(goal, 0), { yaw: goal.yaw, dx: goal.dx, dz: goal.dz })
    update(0.05)
    const dt = 1 / 30
    let last
    for (let time = 0; time < trip.duration - 0.2 && trip.stage === stage; time += dt) {
      const pose = collectionPose(trip, car)
      if (last && !pose.inside && !last.inside && pose.sit === 0) {
        const fastest = trip.walkway.route.length > 20 ? 2.8 : 1.9
        assert.ok(distance(pose, last) < fastest * dt, `viaje ${stage} avanzó ${distance(pose, last) / dt} m/s`)
        assert.ok(!touches(car, pose, 0.3), `viaje ${stage} atraviesa su auto`)
        assert.ok(!touches(neighbour, pose, 0.3), `viaje ${stage} atraviesa al vecino`)
        if (distance(pose, goal.door) > 1.6) assert.ok(!places.isBlocked(pose, 0.25), `viaje ${stage} choca`)
        const rate = Math.abs(Math.atan2(Math.sin(pose.yaw - last.yaw), Math.cos(pose.yaw - last.yaw))) / dt
        assert.ok(rate < 9, `viaje ${stage} giró a ${rate} rad/s en ${time.toFixed(2)} de ${trip.duration.toFixed(2)}`)
      }
      last = pose
      update(dt)
    }
  }
  delete rules.isFree
})

test('Quien camina cede el paso, rodea al auto que se detiene en su ruta y termina el encargo', () => {
  const car = spawn(network)
  const stopped = { active: false }
  rules.isFree = (p, room) => !places.isBlocked(p, room) && !(stopped.active && touches(stopped, p, room))
  let passing = true
  rules.isClear = () => !passing
  const { trip, update } = navigation(network, rules, car, () => {}, 2)
  const goal = trip.target
  Object.assign(car, point(goal, 0), { yaw: goal.yaw, dx: goal.dx, dz: goal.dz })
  const dt = 1 / 30
  for (let time = 0; time < 2; time += dt) update(dt)
  assert.equal(collectionPose(trip, car).inside, true)
  passing = false
  while (trip.wait < 2.4) update(dt)
  const ahead = trip.walkway.route.at(3.4)
  Object.assign(stopped, ahead, { dx: goal.dx, dz: goal.dz, active: true })
  let seconds = 0
  for (; trip.stage === 2 && seconds < 60; seconds += dt) {
    const pose = collectionPose(trip, car)
    if (pose && !pose.inside) assert.ok(!touches(stopped, pose, 0.1), 'atraviesa el auto detenido')
    update(dt)
  }
  assert.equal(trip.stage, 3)
  delete rules.isFree
  delete rules.isClear
})
