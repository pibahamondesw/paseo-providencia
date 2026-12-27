import { pavement } from './terrain.js'
import { angle, clamp } from './drive.js'
import { across, along, distance, point } from './rules.js'

const atCurb = 0.72

function patrolFits(e, t, network, places) {
  const p = point(e, t, e.s.width + atCurb)
  if (network.closest(p.x, p.z, null, true).edge < atCurb - 0.1) return null
  const footprint = [-1.6, 0, 1.6].map((d) => point(e, t + d, e.s.width + 1.23))
  if (places && footprint.some((q) => places.isBlocked(q, 1.05))) return null
  return p
}

export function patrols(routes, network, places = null) {
  const spots = []
  const first = routes.find(
    (e) => e.s.name === 'Av. Nueva Providencia' && e.length >= 60 && distance(e, { x: -424, z: -136 }) < 16,
  )
  for (const e of first ? [first, ...routes] : routes) {
    if (e.length < 45 || !e.s.name || (Math.abs(Math.floor(e.x * 7 + e.z * 3)) % 47 !== 0 && e !== first))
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
  function launch(level, controls, time) {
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
      launchNeighbour(s, level, time)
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
  function launchNeighbour(s, level, time) {
    const prefersBike = level >= 2 && count % 2 === 0
    const child = level >= 3 && recruit.findChild(s)
    if (child === 'ahead') return
    const person = child || recruit.find(s, prefersBike)
    if (!person) return
    const side = -Math.sign(across(s, person))
    const crossing = crossingOf(network, s, point(s, along(s, person)), side)
    if (!crossing) return
    recruit.take(person)
    actors.push(
      Object.assign(person, crossing, {
        offset: across(s, person),
        speed: person.bike ? 3.4 : person.child ? 3.6 : 1.85,
        recruited: true,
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
  function update(level, controls, time, dt) {
    launch(level, controls, time)
    for (let i = actors.length - 1; i >= 0; i--) {
      const a = actors[i]
      const elapsed = time - a.start
      if (a.child) {
        const roll = Math.max(0, elapsed + 0.68)
        a.ball = point(a.mark, 0, a.side * Math.min(a.span, (a.ballFrom ?? -a.span) + roll * 4.3))
      }
      a.spin += dt * a.speed * 1.51
      if (a.recruited && a.walk) a.ground = Math.abs(a.offset) > a.mark.width ? pavement : 0
      a.stride = (a.stride ?? 0) + (elapsed < 0 ? 0 : dt * a.speed * 5)
      if (a.recruited) {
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
        Object.assign(a, point(a.mark, t * a.speed * sign, a.span * a.side))
        a.dx = a.mark.dx * sign
        a.dz = a.mark.dz * sign
        a.yaw = Math.atan2(a.dx, -a.dz)
      } else {
        a.crossing = true
        a.offset += a.side * dt * a.speed
        Object.assign(a, point(a.mark, 0, a.offset))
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
