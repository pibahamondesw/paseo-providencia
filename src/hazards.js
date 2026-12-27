import { pavement } from './terrain.js'
import { angle, clamp } from './drive.js'
import { across, along, distance, point } from './rules.js'
import { gapAhead } from './impact.js'
import { crossesVehicle, sideStep, spotOnCrossing, wayAround } from './elbow-room.js'
import { newTread } from './tread.js'

const besideCurb = 1.13
const lanesPerWay = ({ oneWay, lanes }) => (oneWay ? lanes : Math.floor(lanes / 2))

function patrolFits(e, t, network, places) {
  if (e.s.busMask & 1) return null
  const p = point(e, t, e.s.width - besideCurb)
  if (e.s.marks?.some((m) => distance(m, p) < 14) || e.s.stops?.some((stop) => distance(stop, p) < 20)) return null
  if (places?.stations?.some((station) => distance(station, p) < 30)) return null
  if (places?.reserved?.stops.some((stop) => distance(stop, p) < 18)) return null
  const lane = network.closest(p.x, p.z, null, true)
  return lane.s === e.s ? p : null
}

export function patrols(routes, network, places = null) {
  const spots = []
  const first = routes.find(
    (e) => e.s.name === 'Av. Nueva Providencia' && e.length >= 60 && distance(e, { x: -424, z: -136 }) < 16,
  )
  for (const e of first ? [first, ...routes] : routes) {
    if (e.length < 45 || !e.s.name || lanesPerWay(e.s) < 2 || (Math.abs(Math.floor(e.x * 7 + e.z * 3 + e.length * 0.37)) % 47 !== 0 && e !== first))
      continue
    let p = null
    for (let t = e.length * 0.4; !p && t < e.length - 12; t += 1.5) p = patrolFits(e, t, network, places)
    if (!p) continue
    if (spots.some((a) => distance(a, p) < 320)) continue
    spots.push({
      ...p,
      seed: 4 + spots.length,
      yaw: Math.atan2(e.dx, -e.dz),
      dx: e.dx,
      dz: e.dz,
      police: true,
      roadside: true,
      parked: true,
      kind: 'parking',
      lanes: lanesPerWay(e.s),
      s: e.s,
      speed: 0,
      width: e.s.width,
    })
  }
  return spots
}

function crossingOf(network, s, center, side) {
  const span = s.width + 0.98
  const mark = { ...center, dx: s.dx, dz: s.dz, width: s.width, type: 'hazard' }
  const reachable = [-span, span].every((o) => {
    const p = point(mark, 0, o)
    return network.closest(p.x, p.z, null, true).edge >= 0.4
  })
  return reachable && { mark, span, side, dx: -s.dz * side, dz: s.dx * side }
}

export function surprises(network, playgrounds, car, recruit = null) {
  const parks = playgrounds.map(([x, z]) => ({ x, z }))
  const actors = []
  let next = 0,
    count = 0
  function advance(a, vehicles, dt) {
    const heading = { x: a.x, z: a.z, walk: true, dx: a.dx, dz: a.dz }
    const obstacle = vehicles.find((v) => v !== car && along(heading, v) > 0 && gapAhead(heading, v) < 0.75)
    a.held = obstacle ? (a.held ?? 0) + dt : 0
    let course = Math.atan2(a.dx, -a.dz)
    if (!obstacle) a.offset += a.side * dt * a.speed
    else if (a.held > 0.5 && Math.abs(obstacle.speed || 0) < 0.3) {
      const before = a.track ?? 0
      a.track = sideStep(before, wayAround(a.mark, before, obstacle), dt * a.speed)
      const way = Math.sign(a.track - before) || 1
      course = Math.atan2(a.mark.dx * way, -a.mark.dz * way)
    }
    const spot = spotOnCrossing(a)
    a.stride = (a.stride ?? 0) + distance(a, spot) * 5
    a.yaw += angle(course - a.yaw) * (1 - Math.exp(-dt * 8))
    Object.assign(a, spot)
  }
  function launch(level, controls, time, vehicles) {
    if (!level || time < next || car.speed < 3 || actors.length) return
    next = time + 0.35
    const range = clamp(car.speed * 3.25 + 10, 29, 75)
    const lead = point(car, range)
    const road = network.closest(lead.x, lead.z)
    if (!road || road.distance > road.s.width + 2) return
    const s = road.s
    if (Math.abs(s.dx * car.dx + s.dz * car.dz) < 0.9) return
    const center = point(s, clamp(along(s, lead), 0, s.length))
    if (controls.some((m) => distance(center, m) < 12)) return
    if (recruit) {
      launchNeighbour(s, level, time, vehicles)
      return
    }
    const park = level >= 3 && parks.find((p) => distance(p, center) < 55)
    const child = !!park
    const bike = !child && level >= 2 && count % 2 === 0
    const side = child ? (across(s, park) > 0 ? -1 : 1) : across(s, car) > 0 ? -1 : 1
    const span = s.width + 1
    const mark = { ...center, dx: s.dx, dz: s.dz, width: s.width, type: 'hazard' }
    if (
      [-span, span].some((o) => {
        const p = point(mark, 0, o)
        return network.closest(p.x, p.z, null, true).edge < 0.4
      })
    )
      return
    const dx = -s.dz * side,
      dz = s.dx * side
    actors.push({
      ...point(mark, 0, -span * side),
      dx,
      dz,
      yaw: Math.atan2(dx, -dz),
      seed: 7 + count,
      walk: !bike,
      bike,
      child,
      tread: bike ? undefined : newTread(),
      mark,
      span,
      side,
      offset: -span * side,
      speed: bike ? 4.6 : child ? 3.6 : 1.85,
      born: time,
      start: time + (child ? 1.1 : 0.95),
      crossing: false,
      spin: 0,
    })
    count++
    next = time + [0, 29, 23, 17, 12][level]
  }
  function launchNeighbour(s, level, time, vehicles) {
    const prefersBike = level >= 2 && count % 2 === 0
    const child = level >= 3 && recruit.findChild(s)
    if (child === 'ahead') return
    const person = child || recruit.find(s, prefersBike)
    if (!person) return
    const side = -Math.sign(across(s, person))
    const crossing = crossingOf(network, s, point(s, along(s, person)), side)
    if (!crossing || vehicles.some((v) => v !== car && Math.abs(v.speed || 0) < 0.5 && Math.abs(across(s, v)) < s.width + 1.5 && crossesVehicle(crossing.mark, v))) return
    recruit.take(person)
    actors.push(
      Object.assign(person, crossing, {
        offset: across(s, person),
        speed: person.bike ? 3.4 : person.child ? 3.6 : 1.85,
        recruited: true,
        track: 0,
        slip: { x: 0, z: 0 },
        ballFrom: across(s, person) * side,
        start: time + (person.child ? 1.4 : 0.95),
        crossing: false,
        leaving: 0,
        judged: false,
        waited: false,
        spin: person.spin ?? 0,
      }),
    )
    count++
    next = time + [0, 29, 23, 17, 12][level]
  }
  function update(level, controls, time, dt, vehicles = []) {
    launch(level, controls, time, vehicles)
    for (let i = actors.length - 1; i >= 0; i--) {
      const a = actors[i]
      const elapsed = time - a.start
      if (a.child) {
        const roll = Math.max(0, elapsed + 0.68)
        a.ball = point(a.mark, 0, a.side * Math.min(a.span, (a.ballFrom ?? -a.span) + roll * 4.3))
      }
      a.spin += dt * a.speed * 1.51
      if (a.recruited && a.walk) a.ground = Math.abs(a.offset) > a.mark.width ? pavement : 0
      if (elapsed < 0 && a.recruited) {
        const target = Math.atan2(a.dx, -a.dz)
        a.yaw += angle(target - a.yaw) * (1 - Math.exp(-dt * 6))
      }
      if (elapsed < 0 && a.recruited) {
        if (a.bike) Object.assign(a, point(a.mark, 0, a.offset))
      } else if (elapsed < 0) {
        Object.assign(a, point(a.mark, 0, -a.side * (a.span - 1.7 * elapsed)))
      } else if (a.leaving) {
        const t = time - a.leaving
        const sign = a.exitSign
        a.stride = (a.stride ?? 0) + dt * a.speed * 5
        Object.assign(a, point(a.mark, t * a.speed * sign, a.span * a.side))
        a.dx = a.mark.dx * sign
        a.dz = a.mark.dz * sign
        a.yaw = Math.atan2(a.dx, -a.dz)
      } else {
        a.crossing = true
        advance(a, vehicles, dt)
        if (a.offset * a.side >= a.span) {
          a.crossing = false
          if (recruit) {
            actors.splice(i, 1)
            recruit.release(a)
            continue
          }
          a.leaving = time
          a.exitSign = a.mark.dx * car.dx + a.mark.dz * car.dz < 0 ? -1 : 1
        }
      }
      if ((a.leaving && time - a.leaving > 5) || distance(a, car) > 145) actors.splice(i, 1)
    }
  }
  return {
    actors,
    update,
    reset() {
      actors.length = 0
      next = count = 0
    },
  }
}
