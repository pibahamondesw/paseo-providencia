import { stopDistance } from './transit.js'
import { angle, clamp, key, lerp, randomSource } from './drive.js'
import {
  across,
  along,
  cycleTime,
  distance,
  nextControl,
  overBump,
  phase,
  point,
  sameCrossing,
} from './rules.js'

import { afterImpact, collision, gapAhead, hitSolids, knockOver, overlaps, tumble } from './impact.js'
import { stroll, walkAcross } from './people.js'
import { crowd } from './crowd.js'
import { garages } from './garages.js'
import { chooseContinuation, indexByEdge, junctionGap } from './junctions.js'
import { hornSection, playerObstruction } from './horns.js'
import { patrols, surprises } from './hazards.js'

function lane(edge, actor) {
  const { lanes, width, oneWay, laneWidth } = edge.s
  if (actor.bike) return width - 0.62
  const count = oneWay ? lanes : Math.floor(lanes / 2)
  const limit = actor.passing && !oneWay ? count : count - 1
  return width - laneWidth * (0.5 + Math.min(limit, actor.lane))
}

function entryOffset(edge, next, actor) {
  const turn = edge.dx * next.dz - edge.dz * next.dx
  const margin = actor.bike ? 0.62 : actor.motorcycle ? 0.65 : 1.05
  const limit = edge.s.width - margin
  const offset = clamp(lane(next, actor), -limit, limit)
  return offset * turn > edge.length * 0.8 ? (edge.length * 0.8) / turn : offset
}

function lanePosition(edge, t, actor) {
  const target = lane(edge, actor)
  const offset =
    actor.entry === undefined
      ? target
      : lerp(actor.entry, target, clamp(t / Math.min(8, edge.length / 2), 0, 1))
  const p = point(edge, t, offset)
  const next = chooseContinuation(edge, actor)
  if (next) {
    const end = point(next, 0, entryOffset(edge, next, actor))
    const corner = point(edge, edge.length, offset)
    const mix = clamp(1 - (edge.length - t) / Math.min(13, edge.length), 0, 1)
    p.x += (end.x - corner.x) * mix
    p.z += (end.z - corner.z) * mix
  }
  return p
}

function move(a, dt) {
  a.t += a.speed * dt
  a.rolled = (a.rolled ?? 0) + a.speed * dt
  const heading = a.yaw
  if (a.bike) a.spin = (a.spin || 0) + a.speed * dt * 1.51
  while (a.t >= a.edge.length) {
    a.t -= a.edge.length
    const next = chooseContinuation(a.edge, a)
    const entry = next && entryOffset(a.edge, next, a)
    a.trail = [...(a.trail ?? []), { edge: a.edge, entry: a.entry }].slice(-3)
    a.entry = next && entry !== lane(next, a) ? entry : undefined
    a.edge = next
    if (!a.edge) return
  }
  Object.assign(a, lanePosition(a.edge, a.t, a))
  const aim = lanePosition(a.edge, a.t + 0.2, a)
  const tangent = Math.atan2(a.edge.dx, -a.edge.dz)
  const yaw =
    tangent + clamp(angle(Math.atan2(aim.x - a.x, a.z - aim.z) - tangent) - (a.sway || 0), -0.55, 0.55)
  a.yaw = tangent + clamp(angle(a.yaw + angle(yaw - a.yaw) * (1 - Math.exp(-dt * 10)) - tangent), -1.1, 1.1)
  a.dx = Math.sin(a.yaw)
  a.dz = -Math.cos(a.yaw)
  const bend =
    a.speed > 0.4 ? clamp((angle(a.yaw - heading) / (a.speed * dt)) * 2.6, -0.55, 0.55) : (a.wheelAngle ?? 0)
  a.wheelAngle = lerp(a.wheelAngle ?? 0, bend, 1 - Math.exp(-dt * 7))
}

function mustWait(actor, m, d, time, dt, vehicles) {
  if (m.type === 'light') {
    const state = phase(m, time)
    return state === 'red' || (state === 'yellow' && !actor.reckless && d > actor.speed ** 2 / 10)
  }
  if (m.type !== 'stop' && m.type !== 'yield') return false
  if (actor.last !== m) {
    actor.last = m
    actor.wait = actor.waited = 0
  }
  const impatience = Math.min(1, Math.max(0, (actor.waited ?? 0) - 8) / 6)
  if (d < 1 && actor.speed < 0.25) actor.waited = (actor.waited ?? 0) + dt
  if (m.type === 'stop' && actor.wait < 1.15) {
    if (d < 0.45 && actor.speed < 0.25) actor.wait += dt
    return true
  }
  return vehicles.some(
    (b) =>
      b !== actor &&
      Math.abs(b.dx * m.dx + b.dz * m.dz) < 0.8 &&
      Math.abs(across(b, m.center)) < m.width + 2 &&
      along(b, m.center) > -2 &&
      along(b, m.center) < 3 + b.speed * (1.65 - 0.75 * impatience),
  )
}

function weave(a, player, time, dt) {
  const lanes = a.edge.s.oneWay ? a.edge.s.lanes : Math.floor(a.edge.s.lanes / 2)
  const lead = along(player, a)
  if (
    time >= a.nextMove &&
    a.speed > 3 &&
    lanes >= 2 &&
    lead > 9 &&
    lead < 43 &&
    a.dx * player.dx + a.dz * player.dz > 0.8 &&
    Math.abs(across(player, a)) < 7
  ) {
    const side = across(player, a) > 0 ? 1 : -1
    a.aim = clamp(a.lane + side * 1.1, 0, lanes - 1)
    a.nextMove = time + 4.5
  }
  const shift = clamp(a.aim - a.lane, -dt * 0.81, dt * 0.81)
  a.lane += shift
  a.lean = lerp(a.lean, (shift / dt) * 0.29, Math.min(1, dt * 6))
}

function positionAhead(a, reach) {
  let { edge } = a
  let t = a.t + reach
  let lead = a
  while (t > edge.length) {
    const next = chooseContinuation(edge, a)
    if (!next) break
    const entry = entryOffset(edge, next, a)
    lead = { ...a, entry: entry !== lane(next, a) ? entry : undefined }
    t -= edge.length
    edge = next
  }
  return lanePosition(edge, t, lead)
}

function mergesInFrontOf(a, b, clearance) {
  if (b.bike || a.bike || !b.edge || b === a) return false
  const t = along(a, b)
  if (t < -6 || t > 6 || Math.abs(across(a, b)) > 6 || a.dx * b.dx + a.dz * b.dz < 0.3) return false
  const reach = 7
  const mine = a.ahead,
    other = (b.ahead ??= positionAhead(b, reach))
  if (distance(mine, other) > clearance) return false
  const lead = t - along(b, a)
  return Math.abs(lead) > 0.8 ? lead > 0 : (b.seed ?? 0) > (a.seed ?? 0)
}

function isDeadlocked(a) {
  let b = a.blockedBy
  for (let i = 0; i < 6 && b; i++) {
    if (b === a) return true
    b = b.speed < 0.1 ? b.blockedBy : null
  }
  return false
}

function breakDeadlock(a, dt) {
  const b = a.blockedBy
  a.locked = a.speed < 0.1 && b?.edge && !b.incident && isDeadlocked(a) ? (a.locked || 0) + dt : 0
  if (a.locked > 2) a.inching = b
}

const clashOf = (a, vehicles) =>
  vehicles.find(
    (b) =>
      b !== a &&
      Math.abs(a.x - b.x) < 11 &&
      Math.abs(a.z - b.z) < 11 &&
      overlaps(a, b, a.leaving === b ? 0.22 : 0),
  )

const poseOf = ({ x, z, yaw, dx, dz, edge, t, lane, spin, entry, trail }) => ({
  x,
  z,
  yaw,
  dx,
  dz,
  edge,
  t,
  lane,
  spin,
  entry,
  trail,
})

function returnToPreviousEdge(a) {
  const { edge, entry } = a.trail.at(-1)
  Object.assign(a, { edge, entry, t: a.t + edge.length, trail: a.trail.slice(0, -1) })
}

function backUp(a, vehicles, dt) {
  const before = poseOf(a)
  a.speed = -0.9
  a.reversing -= 0.9 * dt
  const atEdgeStart = a.t <= 0.9 * dt
  if (atEdgeStart && a.trail?.length) returnToPreviousEdge(a)
  if (a.t > 0.9 * dt) move(a, dt)
  else a.reversing = 0
  if (clashOf(a, vehicles)) {
    Object.assign(a, before)
    a.reversing = 0
  }
  Object.assign(a, { speed: 0, brake: true })
  if (a.reversing <= 0) Object.assign(a, { reversing: 0, courtesy: 3 })
}

function settleClash(a, clash, before, dt) {
  a.blockedBy = clash
  a.wedged = (a.wedged || 0) + dt
  if (a.wedged > 1 && along(a, clash) < -1) a.leaving = clash
  if (a.wedged > 2.5 && clash.edge && !clash.incident) {
    a.reversing = 2.4
    a.wedged = 0
  }
  Object.assign(a, before, { speed: 0, brake: true })
  if (a.reckless) a.aim = before.lane
}

const lanesPerWay = ({ s }) => (s.oneWay ? s.lanes : Math.floor(s.lanes / 2))

function temperament(a) {
  const nerve = ((a.seed ?? 0) * 7.31) % 1
  return {
    acceleration: a.bus ? 1.7 : 2.1 + nerve * 1.2,
    headway: 1.25 - nerve * 0.55,
    reaction: 0.2 + (1 - nerve) * 0.75,
    patience: 2.2 + (1 - nerve) * 4.5,
  }
}

function makeWay(a, siren) {
  const t = along(siren, a)
  const aligned = a.dx * siren.dx + a.dz * siren.dz > 0.4
  const called =
    siren.siren && t > -4 && t < 62 && Math.abs(across(siren, a)) < 11 && aligned && !a.passing && !a.fugitive
  if (called) a.homeLane ??= a.lane
  else if (a.homeLane === undefined) return false
  const goal = called ? -0.24 : a.homeLane
  const before = a.lane
  a.lane += clamp(goal - a.lane, -a.yieldRate, a.yieldRate)
  a.aim = a.lane
  a.sway = called || before !== a.lane ? clamp((goal - a.lane) * 0.8, -0.25, 0.25) : 0
  if (!called && Math.abs(a.lane - a.homeLane) < 0.02) {
    a.aim = a.lane = a.homeLane
    a.homeLane = undefined
    a.sway = 0
  }
  return called && Math.abs(goal - a.lane) < 0.3 ? 'aside' : called
}

function turnSignal(a) {
  if (a.passing) return a.aim > a.lane + 0.05 ? -1 : a.aim < a.lane - 0.05 ? 1 : 0
  const next = chooseContinuation(a.edge, a)
  if (!next || a.edge.length - a.t > 30) return a.t > 7 ? 0 : (a.signal ?? 0)
  const turn = angle(Math.atan2(next.dx, -next.dz) - Math.atan2(a.edge.dx, -a.edge.dz))
  return Math.abs(turn) > 0.5 ? Math.sign(turn) : 0
}

function choosePassingLane(a, obstacle, vehicles, nextMark) {
  const count = lanesPerWay(a.edge)
  const current = Math.round(a.lane)
  const room = along(a, obstacle) + 17
  if (a.edge.length - a.t < room || nextMark < room) return
  const options = [current + 1, current - 1].filter(
    (lane) => lane >= 0 && (lane < count || (lane === count && !a.edge.s.oneWay && a.edge.s.lanes % 2 === 0)),
  )
  return options.find((lane) => {
    const opposite = lane === count
    const shift = (current - lane) * a.edge.s.laneWidth
    return !vehicles.some((b) => {
      if (b === a) return false
      const t = along(a, b)
      return Math.abs(across(a, b) - shift) < 1.95 && t > (opposite ? -6 : -13) && t < (opposite ? 52 : room)
    })
  })
}

function overtake(a, obstacle, vehicles, nextMark, dt) {
  if (a.passing) {
    const { home } = a.passing
    if (along(a, a.passing.obstacle) < -6.5 || distance(a, a.passing.obstacle) > 45) a.aim = home
    const reach = (dt * a.speed * 0.62) / a.edge.s.laneWidth
    const shift = clamp(a.aim - a.lane, -reach, reach)
    a.lane += shift
    a.sway = lerp(a.sway || 0, clamp((a.aim - a.lane) * 1.5, -0.45, 0.45), Math.min(1, dt * 5))
    if (a.aim === home && Math.abs(a.aim - a.lane) < 0.02) {
      a.lane = home
      a.passing = null
      a.sway = 0
    }
    return
  }
  if (!obstacle || a.speed > 0.6 || a.held < 1.4) return
  const lane = choosePassingLane(a, obstacle, vehicles, nextMark)
  if (lane === undefined) return
  a.passing = { obstacle, home: a.lane }
  a.aim = lane
}

function advance(a, vehicles, walkers, controls, time, dt, byEdge) {
  if (a.reversing > 0) return backUp(a, vehicles, dt)
  const before = poseOf(a)
  const mood = (a.mood ??= temperament(a))
  if (a.reckless) weave(a, vehicles[0], time, dt)
  a.yieldRate = dt * Math.min(0.75, 0.12 + a.speed * 0.16)
  const yielding = !a.bike && vehicles[0].player && makeWay(a, vehicles[0])
  const { mark, distance: d } = nextControl(a, controls)
  const clearance = d - (a.bus ? 8.1 : a.motorcycle || a.bike ? 3.6 : 4.9)
  let gap = a.edge.next ? Infinity : Math.max(0, a.edge.length - a.t - (a.bus ? 5.4 : 2.3))
  let target = a.fugitive ? a.cruise : Math.min(a.cruise, a.edge.s.limit / 3.6)
  if (yielding) target = Math.min(target, yielding === 'aside' ? 1.6 : 4)
  let blocker,
    nearest = 12,
    waitsForSignal = false
  if (mark && clearance >= -0.25 && !a.fugitive) {
    if (mark.type === 'bump') target = Math.min(target, 4.2 + Math.max(0, clearance) * 0.28)
    else if (mustWait(a, mark, clearance, time, dt, vehicles)) {
      gap = clearance
      waitsForSignal = clearance < 30
    }
  }
  if (!a.passing && !a.fugitive)
    gap = Math.min(gap, junctionGap(a, { mark, clearance, byEdge, vehicles, dt }))
  if (a.bus) gap = Math.min(gap, stopDistance(a, dt))
  const agile = !a.bus && !a.bike && !a.motorcycle
  a.ahead = positionAhead(a, 7)
  if (a.inching && distance(a, a.inching) > 8) a.inching = null
  if (a.leaving && distance(a, a.leaving) > 8) a.leaving = null
  a.blockedBy = null
  for (const b of vehicles) {
    if (a === b || Math.abs(a.x - b.x) > 46 || Math.abs(a.z - b.z) > 46) continue
    if (a.inching === b) {
      a.blockedBy = b
      target = Math.min(target, 1.5)
      continue
    }
    if (!a.passing && mergesInFrontOf(a, b, 2.3)) target = Math.min(target, Math.max(0, b.speed - 1))
    const space = gapAhead(a, b)
    if (space === Infinity) continue
    const stranded = b.incident || (b.player && b.idle > 6 && !waitsForSignal)
    if (space < nearest && !waitsForSignal && (stranded || b.player)) {
      nearest = space
      blocker = b
    }
    const following = a.dx * b.dx + a.dz * b.dz > 0.8
    if (space < 1.8 && !a.blockedBy) a.blockedBy = b
    const berth = a.passing ? 0.9 : stranded && agile ? 6.2 : 1.5
    const safe = Math.max(0, space - berth)
    if (following && !stranded) {
      target = Math.min(target, Math.sqrt(b.speed ** 2 + 6 * safe), safe / mood.headway)
      if (safe < 0.2) gap = Math.min(gap, safe)
    } else gap = Math.min(gap, safe)
  }
  for (const b of walkers) {
    if (!b.crossing && !b.incident) continue
    gap = Math.min(gap, gapAhead(a, b) - 1)
    if (sameCrossing(mark, b.mark) && clearance >= 0) gap = Math.min(gap, clearance)
  }
  if (a.passing) target = Math.min(target, 5)
  target = Math.min(target, Math.sqrt(7 * Math.max(0, gap)))
  a.ready = target > 0.5 ? (a.speed < 0.1 ? (a.ready || 0) + dt : mood.reaction) : 0
  a.courtesy = Math.max(0, (a.courtesy ?? 0) - dt)
  if (a.ready < mood.reaction || a.courtesy) target = 0
  a.brake = target < a.speed - 0.1 || target < 0.2
  a.speed = clamp(
    a.speed + clamp(target - a.speed, -6 * dt, mood.acceleration * dt),
    0,
    Math.max(0, gap) / dt,
  )
  a.held = a.speed < 0.6 && blocker ? (a.held || 0) + dt : 0
  if (agile) overtake(a, blocker?.incident || blocker?.idle > 6 ? blocker : null, vehicles, d, dt)
  breakDeadlock(a, dt)
  a.signal = turnSignal(a)
  move(a, dt)
  if (!a.edge) return
  const clash = clashOf(a, vehicles)
  if (clash) settleClash(a, clash, before, dt)
  else if (a.speed > 0.3) a.wedged = 0
}

function neighbours(people) {
  const reach = 3
  const cellOf = (x, z) => Math.floor(x / reach) * 100003 + Math.floor(z / reach)
  const cells = Map.groupBy(people, (p) => cellOf(p.x, p.z))
  return ({ x, z }) => {
    const close = []
    for (const i of [-reach, 0, reach])
      for (const j of [-reach, 0, reach]) close.push(...(cells.get(cellOf(x + i, z + j)) ?? []))
    return close
  }
}

export function traffic(network, rules, playgrounds, car, places = null) {
  const patrolSpots = patrols(rules.routes, network)
  const police = [...patrolSpots]
  const residents = crowd(network, places, rules.stops)
  const parking = places && garages(places, rules)
  const sounds = [],
    toppled = new Set()
  const horns = hornSection(sounds)
  car.player = true
  const recruit = places && {
    find(s, prefersBike) {
      const reach = Math.min(75, Math.max(29, car.speed * 3.25 + 10))
      const fits = (p) => {
        const ahead = along(car, p)
        return (
          ahead > reach - 12 && ahead < reach + 12 && Math.abs(along(s, p) - s.length / 2) < s.length / 2 - 3
        )
      }
      const cyclist = prefersBike && !s.oneWay && cars.find((a) => a.bike && a.edge.s === s && fits(a))
      return (
        cyclist ||
        people.find(
          (p) =>
            p.sidewalk &&
            !p.mark &&
            !p.group &&
            !p.hidden &&
            !p.leap &&
            !p.dog &&
            fits(p) &&
            Math.abs(Math.abs(across(s, p)) - s.width - 0.98) < 0.5,
        )
      )
    },
    take(actor) {
      const group = actor.bike ? cars : people
      group.splice(group.indexOf(actor), 1)
      if (actor.bike) {
        actor.street = actor.edge.s
        actor.edge = undefined
      } else residents.remove(actor)
    },
    release(actor) {
      const { s } = network.nearest(actor.x, actor.z)
      if (!actor.bike) {
        people.push(residents.settle(actor, s))
        return
      }
      const edge = rules.routes.find((e) => e.s === s && across(e, actor) > 0 && !e.deadEnd)
      if (!edge) return
      const t = clamp(along(edge, actor), 1, edge.length - 1)
      cars.push({
        bike: true,
        seed: actor.seed,
        spin: actor.spin,
        cruise: 4.6,
        speed: 2,
        lane: 0,
        aim: 0,
        lean: 0,
        nextMove: 0,
        born: -10,
        edge,
        t,
        entry: across(edge, actor),
        x: actor.x,
        z: actor.z,
        yaw: actor.yaw,
        dx: edge.dx,
        dz: edge.dz,
      })
    },
  }
  const risks = surprises(network, playgrounds, car, recruit)
  let random,
    level = 0
  const guests = []
  const incidents = [],
    cars = [],
    people = [],
    games = []
  let night = false,
    time = 0,
    sector,
    controls,
    refill = 0,
    patrol,
    obstacles = []
  function addCar(edge, t, lane, kind, initial = true) {
    if (!edge.next || edge.deadEnd || cars.length >= [22, 38, 55, 72, 92][level] || t > edge.length) return
    const bus = kind === 'bus'
    const bike = kind === 'bike',
      motorcycle = kind === 'motorcycle'
    const yaw = Math.atan2(edge.dx, -edge.dz)
    const a = {
      edge,
      t,
      lane,
      bike,
      bus,
      motorcycle,
      born: initial ? -10 : time,
      aim: lane,
      lean: 0,
      nextMove: time + 1.2,
      yaw,
      dx: edge.dx,
      dz: edge.dz,
      seed: random() * 100,
      cruise: bus ? 10.5 : motorcycle ? 13 + random() * 3 : bike ? 4 + random() * 1.8 : 8.5 + random() * 5,
    }
    Object.assign(a, lanePosition(edge, t, a))
    if (
      distance(a, car) < (initial ? (bus ? 10 : 6) : 151) ||
      cars.some((b) => distance(a, b) < (a.bus || b.bus ? 9 : 5.7)) ||
      people.some((p) => p.crossing && distance(a, p) < (bus ? 6 : 3.2))
    )
      return
    if (
      !bike &&
      !motorcycle &&
      cars.some(
        (b) =>
          !b.motorcycle &&
          !b.bike &&
          distance(a, b) < 30 &&
          Math.floor(b.seed) % 8 === Math.floor(a.seed) % 8,
      )
    )
      a.seed += 1
    const { mark, distance: d } = nextControl(a, controls)
    if (mark && d < (bus ? 8.1 : 5)) return
    if (
      controls.some((m) => m.type !== 'bump' && distance(a, m.center) < Math.max(bus ? 10 : 6, m.width + 1))
    )
      return
    a.speed = mark && d < 18 ? 0 : a.cruise * 0.7
    cars.push(a)
  }
  function populate(initial) {
    const buses = cars.filter((a) => a.bus)
    for (const stop of rules.stops ?? []) {
      if (buses.length >= 2 + level) break
      const d = distance(stop, car)
      if (initial ? d > 175 : d < 145 || d > 205) continue
      if (buses.some((a) => distance(a, stop) < 90)) continue
      const t = Math.max(3, stop.t - 13)
      const before = cars.length
      addCar(stop.edge, t, 0, 'bus', initial)
      if (cars.length > before) buses.push(cars.at(-1))
    }
    for (const edge of rules.routes) {
      if (edge.length < 12 || !edge.s.name) continue
      const center = point(edge, edge.length / 2)
      const d = distance(center, car)
      if (initial ? d > 156 : d < 140 || d > 183 || random() > 0.46) continue
      const count = Math.ceil(edge.length / (67 - 11 * level))
      for (let i = 0; i < count; i++) {
        const t = ((i + 0.2 + 0.6 * random()) * edge.length) / count
        if (random() < 0.095 + level * 0.034) addCar(edge, t, 0, 'motorcycle', initial)
        else if (random() < 0.26 + level * 0.16)
          addCar(edge, t, Math.floor(random() * (edge.s.oneWay ? edge.s.lanes : 1)), null, initial)
        if (random() < 0.11 + level * 0.05) addCar(edge, t, 0, 'bike', initial)
      }
    }
  }
  function refresh() {
    sector = key(car.x, car.z)
    controls = rules.nearby(car)
    people.length = games.length = 0
    const cells = []
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) cells.push(sector + i * 1000 + j)
    people.push(...residents.around(car, cells, controls, time))
    parking?.refresh(car, cells)
    for (const [x, z] of playgrounds)
      if (distance(car, { x, z }) < 320) games.push({ x, z, seed: Math.abs(x + z) })
  }
  function reset(difficulty = 0, racing = false) {
    night = racing
    level = difficulty
    risks.reset()
    residents.reset()
    parking?.reset()
    guests.length = 0
    police.splice(0, police.length, ...patrolSpots.map((spot) => ({ ...spot })))
    for (const prop of toppled) Object.assign(prop, prop.home, { knock: null })
    toppled.clear()
    sounds.length = 0
    horns.reset()
    car.idle = 0
    random = randomSource(6389)
    time = night ? 7 : 0
    refill = time + 2.5
    people.length = 0
    cars.length = incidents.length = 0
    refresh()
    const edge = rules.routes.find((e) => e.s === network.nearest(car.x, car.z).s && e.sign === 1)
    if (edge && edge.s.lanes >= 4 && edge.s.oneWay && distance(car, { x: -533.6, z: -32.6 }) < 5) {
      const t = along(edge, car)
      addCar(edge, t + 13, 2)
      addCar(edge, t + 8, 0, 'bike')
      addCar(edge, t + 17, 0.5, 'motorcycle')
      addCar(edge, t + 24, 0)
    }
    populate(true)
    update(0.001)
  }
  function update(dt, difficulty = level, driver) {
    level = difficulty
    time += dt
    if (key(car.x, car.z) !== sector) refresh()
    if (time > refill) {
      populate(false)
      refill = time + 1.8
    }
    car.dx = Math.sin(car.yaw)
    car.dz = -Math.cos(car.yaw)
    car.idle = Math.abs(car.speed) < 0.2 ? (car.idle || 0) + dt : 0
    while (sounds.length && time - sounds[0].time > 2) sounds.shift()
    patrol = police.find(
      (a) =>
        distance(a, car) < 120 &&
        along(car, a) > -3 &&
        Math.abs(across(car, a)) < 32 &&
        a.dx * car.dx + a.dz * car.dz > 0.65,
    )
    for (let i = incidents.length - 1; i >= 0; i--) {
      if (distance(car, incidents[i]) > 175) incidents.splice(i, 1)
    }
    const leaving = parking?.cars ?? []
    const vehicles = [car, ...cars, ...guests, ...leaving, ...incidents.filter((a) => !a.walk)]
    for (const a of [...incidents]) {
      const struck = afterImpact(a, dt, network, vehicles, places?.isBlocked)
      if (!struck) continue
      retire(struck)
      sounds.push({ type: 'crash', x: struck.x, z: struck.z, time, force: struck.incident.force })
    }
    for (const prop of toppled) tumble(prop, dt)
    const walkers = [],
      pedestrians = []
    const beside = neighbours(people.filter((p) => !p.hidden && distance(p, car) < 60))
    for (const p of people) {
      const d = distance(p, car)
      if (d > 175) continue
      if (p.mark) walkAcross(p, time, dt, vehicles)
      else
        stroll(p, dt, { car, time, incidents, isBlocked: places?.isBlocked, peers: d < 60 ? beside(p) : [] })
      if (p.crossing) walkers.push(p)
      else if (d < 12 && !p.hidden) pedestrians.push(p)
    }
    risks.update(level, controls, time, dt)
    walkers.push(...risks.actors)
    if (parking) cars.push(...parking.update(car, time, dt, vehicles, people))
    obstacles = [
      ...cars,
      ...guests,
      ...leaving,
      ...police.filter((a) => distance(a, car) < 12),
      ...walkers,
      ...pedestrians,
      ...incidents.filter((a) => !a.walk),
    ]
    walkers.push(...incidents.filter((a) => a.walk))
    if (driver)
      walkers.push({
        ...driver,
        walk: true,
        crossing: true,
        dx: Math.sin(driver.yaw),
        dz: -Math.cos(driver.yaw),
      })
    const byEdge = indexByEdge(cars)
    const obstruction = playerObstruction(car, vehicles, controls, time)
    for (let i = cars.length - 1; i >= 0; i--) {
      const a = cars[i]
      if (a.motorcycle) a.reckless = level >= 2 && (level >= 4 || a.seed % 1 < 0.55 + (level - 2) * 0.25)
      advance(a, vehicles, walkers, controls, time, dt, byEdge)
      horns.consider(a, car, obstruction, time, dt)
      a.still = a.speed < 0.15 ? (a.still || 0) + dt : 0
      const d = distance(a, car)
      if (a.fugitive && a.surrendered) a.cruise = 0
      if (a.fugitive && a.edge && d < 420) continue
      if (!a.edge || d > 194 || (d > 155 && a.still > 26)) cars.splice(i, 1)
    }
  }
  function retire(actor) {
    for (const group of [cars, people, risks.actors, police]) {
      const i = group.indexOf(actor)
      if (i !== -1) group.splice(i, 1)
    }
    parking?.remove(actor)
    if (actor.id) residents.remove(actor)
    if (!incidents.includes(actor)) incidents.push(actor)
  }
  function alarm(spot) {
    for (const p of people) {
      if (!p.path || p.hidden || distance(p, spot) > 42) continue
      p.fleeing = 5
      if (p.length && Math.cos(Math.atan2(spot.x - p.x, p.z - spot.z) - p.yaw) > 0) p.direction *= -1
    }
  }
  function flee() {
    const onRoad = (e) => !e.deadEnd && e.next && e.length > 24 && e.s.name
    const ahead = rules.routes
      .filter(
        (e) =>
          onRoad(e) &&
          distance(point(e, e.length / 2), car) > 24 &&
          distance(point(e, e.length / 2), car) < 110,
      )
      .map((e) => ({
        e,
        score:
          along(car, point(e, e.length / 2)) * 0.5 -
          Math.abs(across(car, point(e, e.length / 2))) +
          30 * (e.dx * car.dx + e.dz * car.dz),
      }))
      .sort((a, b) => b.score - a.score)[0]?.e
    if (!ahead) return
    const suspect = {
      edge: ahead,
      t: ahead.length / 2,
      lane: 0,
      aim: 0,
      lean: 0,
      nextMove: 0,
      born: -10,
      seed: 37.4,
      model: 'zs',
      paint: 0x16181c,
      fugitive: true,
      cruise: 15.5,
      speed: 9,
      yaw: Math.atan2(ahead.dx, -ahead.dz),
      dx: ahead.dx,
      dz: ahead.dz,
    }
    Object.assign(suspect, lanePosition(ahead, suspect.t, suspect))
    for (let i = cars.length - 1; i >= 0; i--) if (distance(cars[i], suspect) < 8) cars.splice(i, 1)
    cars.push(suspect)
    return suspect
  }
  function collideWithPlace() {
    if (!places) return
    places.contain(car)
    const props = places.propsNear(car, 4)
    const knocked = knockOver(car, props)
    if (knocked) {
      for (const prop of props) {
        if (!prop.knock || toppled.has(prop)) continue
        prop.home = { x: prop.x, z: prop.z }
        toppled.add(prop)
      }
      sounds.push({ type: 'clatter', x: car.x, z: car.z, time, force: knocked.force * 4 })
    }
    return hitSolids(car, places.solidsNear(car)) ?? knocked
  }
  function collide() {
    overBump(car, controls)
    const contact = collision(car, obstacles)
    for (const actor of obstacles) if (actor.incident && !incidents.includes(actor)) retire(actor)
    const hit = contact ?? collideWithPlace()
    if (hit && !hit.actor.prop) sounds.push({ type: 'crash', x: car.x, z: car.z, time, force: hit.force })
    return hit
  }
  reset()
  return {
    cars,
    guests,
    flee,
    alarm,
    stops: rules.stops,
    incidents,
    people,
    games,
    reset,
    update,
    collide,
    police,
    sounds,
    places,
    parked: parking?.cars ?? [],
    hazards: risks.actors,
    get night() {
      return night
    },
    get patrol() {
      return patrol
    },
    get controls() {
      return controls
    },
    get time() {
      return time
    },
  }
}
