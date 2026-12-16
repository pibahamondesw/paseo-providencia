import { angle, clamp } from './drive.js'
import { across, along, distance, point } from './rules.js'

const departureEvery = 13

function exitCurve(home, edge, rules) {
  const t = along(edge, home)
  const lane = (at) => point(edge, at, edge.s.width - edge.s.laneWidth / 2)
  const mergeAt = t + 8.5
  if (t < 2 || mergeAt > edge.length - 9) return
  if (rules.nearby(home).some((m) => distance(m, lane(mergeAt)) < 13)) return
  return { from: { x: home.x, z: home.z }, corner: lane(t + 0.6), to: lane(mergeAt), edge, mergeAt }
}

function along2(curve, u) {
  const { from, corner, to } = curve
  const v = 1 - u
  const at = (axis) => v * v * from[axis] + 2 * u * v * corner[axis] + u * u * to[axis]
  const slope = (axis) => 2 * v * (corner[axis] - from[axis]) + 2 * u * (to[axis] - corner[axis])
  return { x: at('x'), z: at('z'), sx: slope('x'), sz: slope('z') }
}

export function garages(places, rules) {
  const cars = []
  const used = new Set()
  let next = 8,
    populated = false
  function refresh(car, cells) {
    for (let i = cars.length - 1; i >= 0; i--)
      if (distance(cars[i], car) > 190 && !cars[i].curve) cars.splice(i, 1)
    for (const k of cells)
      for (const home of places.driveways(k)) {
        if (
          used.has(home) ||
          cars.some((a) => a.home === home) ||
          distance(home, car) > 190 ||
          distance(home, car) < (populated ? 126 : 0)
        )
          continue
        if (home.seed % 1 > 0.62) continue
        cars.push({
          home,
          parked: true,
          speed: 0,
          x: home.x,
          z: home.z,
          dx: home.dx,
          dz: home.dz,
          yaw: home.yaw,
          seed: home.seed,
          born: -10,
        })
      }
    populated = true
  }
  function chooseDeparture(car) {
    for (const a of cars) {
      const d = distance(a, car)
      if (a.curve || d < 16 || d > 75 || along(car, a) < -5) continue
      const edge = rules.routes.find((e) => e.s === a.home.s && across(e, a.home) > 0 && e.next)
      const curve = edge && exitCurve(a.home, edge, rules)
      if (!curve) continue
      Object.assign(a, { curve, progress: 0, parked: false, wait: 0, signal: 1 })
      used.add(a.home)
      return
    }
  }
  function roadIsClear(a, vehicles) {
    const { edge, to } = a.curve
    const frame = { ...to, dx: edge.dx, dz: edge.dz }
    return !vehicles.some((b) => {
      if (b === a || Math.abs(across(frame, b)) > 2.6) return false
      const t = along(frame, b)
      const closing = Math.max(0, b.speed * (b.dx * edge.dx + b.dz * edge.dz))
      return t < 8 && t > -10 - closing * 3.2
    })
  }
  function pullOut(a, dt, vehicles, people) {
    const clearAhead = !people.some((p) => {
      const t = along(a, p)
      return !p.hidden && t > 0 && t < 4.6 && Math.abs(across(a, p)) < 1.5
    })
    const toRoad = Math.abs(across(a.curve.edge.s, a)) - a.curve.edge.s.width
    const atMouth = toRoad > 2.1 && toRoad < 3.4
    const obstructed = vehicles.some((b) => {
      const t = along(a, b)
      return b !== a && t > 0 && t < 4.8 && Math.abs(across(a, b)) < 1.9
    })
    const free = clearAhead && !obstructed && (!atMouth || roadIsClear(a, vehicles))
    const target = free ? 2.6 : 0
    a.brake = target < a.speed
    a.speed = clamp(a.speed + clamp(target - a.speed, -5 * dt, 1.5 * dt), 0, 3)
    const here = along2(a.curve, a.progress)
    a.progress = Math.min(1, a.progress + (a.speed * dt) / Math.max(1, Math.hypot(here.sx, here.sz)))
    const pose = along2(a.curve, a.progress)
    Object.assign(a, { x: pose.x, z: pose.z })
    a.yaw += angle(Math.atan2(pose.sx, -pose.sz) - a.yaw) * (1 - Math.exp(-dt * 9))
    a.dx = Math.sin(a.yaw)
    a.dz = -Math.cos(a.yaw)
    return a.progress === 1
  }
  return {
    cars,
    refresh,
    reset() {
      cars.length = 0
      used.clear()
      populated = false
      next = 8
    },
    remove(a) {
      const i = cars.indexOf(a)
      if (i === -1) return
      used.add(a.home)
      cars.splice(i, 1)
    },
    update(car, time, dt, vehicles, people) {
      if (time > next) {
        next = time + departureEvery
        chooseDeparture(car)
      }
      const merged = []
      for (let i = cars.length - 1; i >= 0; i--) {
        const a = cars[i]
        if (!a.curve || !pullOut(a, dt, vehicles, people)) continue
        cars.splice(i, 1)
        const { edge, mergeAt } = a.curve
        merged.push({
          edge,
          t: mergeAt,
          lane: 0,
          aim: 0,
          lean: 0,
          nextMove: 0,
          fromGarage: true,
          born: -10,
          seed: a.seed,
          yaw: a.yaw,
          x: a.x,
          z: a.z,
          dx: a.dx,
          dz: a.dz,
          speed: a.speed,
          cruise: 9 + (a.seed % 4),
        })
      }
      return merged
    },
  }
}
