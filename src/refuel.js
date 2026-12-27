import { along, across, distance, point } from './rules.js'
import { angle, clamp, lerp } from './drive.js'
import { fuels } from './stations.js'
import { pavement } from './terrain.js'

export const tankLiters = 40
const flow = 9
const filler = { t: 1.02, o: 0.87 }
const phases = [
  ['greet', 2.6],
  ['nozzle', 1.7],
  ['connect', 1.9],
  ['fill', Infinity],
  ['return', 2.1],
  ['thanks', 1.5],
]
const ease = (t) => t * t * (3 - 2 * t)

export const pesos = (amount) => '$' + (Math.round(amount / 10) * 10).toLocaleString('es-CL')

export function bayFor(station, car) {
  if (!station.holds(car)) return null
  const [bay] = station.bays
    .filter(
      (bay) =>
        Math.abs(along(bay, car)) < 3.4 && Math.abs(across(bay, car)) < 1.9 && Math.abs(Math.cos(car.yaw - bay.yaw)) > 0.9,
    )
    .sort((a, b) => distance(a, car) - distance(b, car))
  return bay ?? null
}

function walk(path, amount) {
  const legs = path.slice(1).map((to, i) => ({ from: path[i], to, d: distance(path[i], to) }))
  let left = amount * legs.reduce((sum, leg) => sum + leg.d, 0)
  const walked = left
  for (const [i, { from, to, d }] of legs.entries()) {
    if (left > d && i < legs.length - 1) {
      left -= d
      continue
    }
    const f = d ? clamp(left / d, 0, 1) : 1
    return { x: lerp(from.x, to.x, f), z: lerp(from.z, to.z, f), yaw: Math.atan2(to.x - from.x, from.z - to.z), walked }
  }
}

const facing = (from, to) => Math.atan2(to.x - from.x, from.z - to.z)

function choreography(bay, car) {
  const frame = { x: car.x, z: car.z, dx: Math.sin(car.yaw), dz: -Math.cos(car.yaw) }
  const pumpSide = Math.sign(across(frame, bay.pump)) || 1
  const clearance = Math.max(1.28, Math.abs(across(frame, bay.pump)) - 0.78)
  const dispenser = point(frame, along(frame, bay.pump) - 0.42, pumpSide * clearance)
  const pumpFrame = { ...bay.pump, dx: bay.dx, dz: bay.dz }
  const outlet = point(pumpFrame, -0.35, Math.sign(across(pumpFrame, bay)) * 0.24)
  const window = point(frame, -0.15, -1.3)
  const beside = point(frame, filler.t - pumpSide * 0.22, pumpSide * (filler.o + 0.45))
  const around = (from, to) => (Math.sign(across(frame, from)) === Math.sign(across(frame, to)) ? [from, to] : [from, point(frame, 2.75, Math.sign(across(frame, from)) * 1.25), point(frame, 2.75, Math.sign(across(frame, to)) * 1.25), to])
  return {
    frame,
    pumpSide,
    dispenser,
    outlet,
    window,
    beside,
    toWindow: around(dispenser, window),
    toDispenser: around(window, dispenser),
    toCar: around(dispenser, beside),
    toPump: around(beside, dispenser),
    inlet: { ...point(frame, filler.t, filler.o * pumpSide), y: 1.02 },
  }
}

export function refueling(car, bay) {
  const plan = choreography(bay, car)
  const from = car.fuel
  const state = { bay, phase: 0, age: 0, liters: 0, elapsed: 0, done: false }
  const phase = () => phases[state.phase][0]
  const duration = (path, fraction) => path.slice(1).reduce((sum, p, i) => sum + distance(p, path[i]), 0) / (1.8 * fraction)
  const timing = {
    greet: duration(plan.toWindow, 0.62),
    nozzle: duration(plan.toDispenser, 0.8),
    connect: duration(plan.toCar, 0.72),
    return: duration(plan.toPump, 0.8),
    fill: Math.max(1.4, ((100 - from) * tankLiters) / 100 / (flow / 2.2)),
  }
  const durations = phases.map(([name, minimum]) => name === 'fill' ? timing.fill : Math.max(minimum, timing[name] ?? 0))
  const seconds = () => durations[state.phase]
  const total = durations.reduce((sum, s) => sum + s, 0)
  return {
    state,
    side: plan.pumpSide,
    bay,
    from,
    get phase() {
      return phase()
    },
    get progress() {
      return clamp(state.elapsed / total, 0, 1)
    },
    get cost() {
      return state.liters * fuels[1].price
    },
    get message() {
      return {
        greet: '¿Le lleno el estanque?',
        nozzle: 'Bencina 95',
        connect: 'Bencina 95',
        fill: state.liters.toFixed(1).replace('.', ',') + ' L · ' + pesos(state.liters * fuels[1].price),
        return: 'Total ' + pesos(state.liters * fuels[1].price),
        thanks: '¡Listo! Buen viaje',
      }[phase()]
    },
    update(dt) {
      state.age += dt
      state.elapsed += dt
      const t = clamp(state.age / seconds(), 0, 1)
      if (phase() === 'fill') {
        car.fuel = lerp(from, 100, t)
        state.liters = ((car.fuel - from) * tankLiters) / 100
      }
      if (t < 1) return false
      if (state.phase === phases.length - 1) return (state.done = true)
      state.phase++
      state.age = 0
      return false
    },
    attendant() {
      const t = clamp(state.age / seconds(), 0, 1)
      const stand = (spot, yaw, extras) => ({ ...spot, yaw, step: 0, speed: 0, ...extras })
      const move = (path, amount, extras) => {
        const { walked, ...pose } = walk(path, amount)
        return { ...pose, step: walked * 5, speed: amount > 0 && amount < 1 ? 1.3 : 0, ...extras }
      }
      const at = { dispenser: facing(plan.dispenser, bay.pump), car: car.yaw - plan.pumpSide * Math.PI / 2, window: facing(plan.window, point(plan.frame, -0.1, -0.3)) }
      const poses = {
        greet: () =>
          t < 0.62 ? move(plan.toWindow, t / 0.62) : stand(plan.window, at.window, { talking: true }),
        nozzle: () =>
          t < 0.8 ? move(plan.toDispenser, t / 0.8) : stand(plan.dispenser, at.dispenser, { reach: (t - 0.8) * 5 }),
        connect: () =>
          t < 0.72 ? move(plan.toCar, t / 0.72, { reach: 0.55 }) : stand(plan.beside, at.car, { reach: 0.55 + 0.45 * ((t - 0.72) / 0.28) }),
        fill: () => stand(plan.beside, at.car, { reach: 1, look: Math.sin(state.age * 0.7) * 0.7 }),
        return: () =>
          t < 0.2 ? stand(plan.beside, at.car, { reach: 1 - t }) : move(plan.toPump, (t - 0.2) / 0.8, { reach: 0.5 }),
        thanks: () => stand(plan.dispenser, facing(plan.dispenser, car), { wave: state.age }),
      }
      const pose = poses[phase()]()
      if (phase() === 'fill' || (phase() === 'connect' && t >= 0.72) || (phase() === 'return' && t < 0.2))
        pose.grip = [0.22, plan.inlet.y - pavement, -0.41]
      return { ...pose, ground: pavement, uniform: bay.uniform }
    },
    hose(hand) {
      if (['nozzle', 'greet', 'thanks'].includes(phase())) return null
      const plugged = phase() === 'fill'
      const t = state.age / seconds()
      const attach = plugged ? 1 : ease(phase() === 'connect' ? clamp((t - 0.72) / 0.28, 0, 1) : clamp(1 - t / 0.2, 0, 1))
      const to = {
        x: lerp(hand.x, plan.inlet.x, attach),
        y: lerp(hand.y, plan.inlet.y, attach),
        z: lerp(hand.z, plan.inlet.z, attach),
      }
      return { from: plan.outlet, to, plugged, frame: plan.frame, side: plan.pumpSide }
    },
    interrupted: () => distance(car, plan.frame) > 0.35 || Math.abs(angle(car.yaw - Math.atan2(plan.frame.dx, -plan.frame.dz))) > 0.15,
  }
}

const customers = ['baleno', 'tucson', 'swift', 'rav4', 'dolphin', 'yaris']

export function forecourts(stations, car) {
  const crews = new Map()
  let service = null
  function crewOf(station) {
    if (crews.has(station)) return crews.get(station)
    const roll = Math.abs(station.x * 7.3 + station.z * 3.1)
    const guests = station.bays
      .slice(1)
      .filter((bay, i) => (roll + i * 5.7) % 10 < 3.4 && distance(bay, station.bays[0]) > 5)
      .slice(0, 3)
      .map((bay, i) => ({
        ...bay,
        parked: true,
        roadside: true,
        speed: 0,
        seed: (roll + i * 13.7) % 97,
        model: customers[Math.floor(roll + i * 2) % customers.length],
        bay,
      }))
    const crew = { guests, seed: roll % 50 }
    crews.set(station, crew)
    return crew
  }
  const nearby = () => stations.filter((station) => distance(station, car) < 150)
  return {
    nearby,
    crewOf,
    get service() {
      return service
    },
    get guests() {
      return nearby().flatMap((station) => crewOf(station).guests)
    },
    remove(actor) {
      for (const crew of crews.values()) crew.guests = crew.guests.filter((guest) => guest !== actor)
    },
    update(dt, allowed, asked = false) {
      if (service?.interrupted() || (service && !allowed)) service = null
      if (service) {
        const finished = service.update(dt)
        if (!finished) return null
        const receipt = { liters: service.state.liters, cost: service.cost, from: service.from }
        service = null
        return receipt
      }
      if (!allowed || (car.fuel > 97 && !asked) || Math.abs(car.speed) > 0.1 || car.damage >= 100) return null
      for (const station of nearby()) {
        const bay = bayFor(station, car)
        if (!bay || crewOf(station).guests.some((guest) => guest.bay === bay)) continue
        service = refueling(car, { ...bay, uniform: station.brand.uniform })
        break
      }
      return null
    },
    reset() {
      service = null
      crews.clear()
    },
  }
}
