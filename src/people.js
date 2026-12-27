import { angle, clamp, lerp } from './drive.js'
import { across, along, pedestrianPhase, cycleTime, distance, point } from './rules.js'
import { gapAhead } from './impact.js'
import { pavement } from './terrain.js'
import { newTread } from './tread.js'
import { sideStep, wayAround } from './elbow-room.js'

const heading = (from, to) => Math.atan2(to.x - from.x, from.z - to.z)
const fraction = (value) => value - Math.floor(value)
const speedOf = (car) => Math.hypot(car.speed || 0, car.drift || 0)

function face(person, yaw, dt, quickness = 7) {
  const turn = angle(yaw - person.yaw) * (1 - Math.exp(-dt * quickness))
  person.yaw += clamp(turn, -dt * quickness * 0.7, dt * quickness * 0.7)
  person.dx = Math.sin(person.yaw)
  person.dz = -Math.cos(person.yaw)
}

function turnHead(person, target, dt) {
  const look = target ? clamp(angle(heading(person, target) - person.yaw), -1.25, 1.25) : 0
  person.look = lerp(person.look || 0, look, 1 - Math.exp(-dt * 8))
}

export function approach(person, car) {
  const speed = speedOf(car)
  if (speed < 2) return { time: Infinity, miss: Infinity }
  const vx = car.dx * car.speed - car.dz * (car.drift || 0),
    vz = car.dz * car.speed + car.dx * (car.drift || 0)
  const x = person.x - car.x,
    z = person.z - car.z
  const time = (x * vx + z * vz) / speed ** 2
  const side = (z * vx - x * vz) / speed
  return {
    time: time - 2 / speed,
    miss: Math.abs(side),
    side: Math.sign(side) || 1,
    vx: vx / speed,
    vz: vz / speed,
  }
}

export function measure(path) {
  const legs = [0]
  for (let i = 1; i < path.length; i++) legs.push(legs[i - 1] + distance(path[i - 1], path[i]))
  return legs
}

export function walker(path, options) {
  const legs = measure(path)
  const person = {
    walk: true,
    path,
    legs,
    length: legs.at(-1),
    travelled: 0,
    direction: 1,
    speed: 1.2,
    stride: 0,
    dodge: { x: 0, z: 0 },
    look: 0,
    yaw: 0,
    ground: 0,
    velocity: 0,
    motion: 0,
    odometer: 0,
    aside: 0,
    sway: 0,
    slip: { x: 0, z: 0 },
    tread: newTread(),
    ...options,
  }
  if (person.length) person.yaw = pathYaw(person)
  person.course = person.yaw
  Object.assign(person, positionOnPath(person))
  person.dx = Math.sin(person.yaw)
  person.dz = -Math.cos(person.yaw)
  return person
}

function legAt(person) {
  let i = 1
  while (i < person.path.length - 1 && person.travelled > person.legs[i]) i++
  return i
}

function pathYaw(person) {
  const i = legAt(person)
  const yaw = heading(person.path[i - 1], person.path[i])
  return person.direction > 0 ? yaw : yaw + Math.PI
}

function positionOnPath(person) {
  const { path, legs, dodge, slip } = person
  const x = dodge.x + slip.x,
    z = dodge.z + slip.z
  if (path.length < 2) return { x: path[0].x + x, z: path[0].z + z }
  const i = legAt(person)
  const t = clamp((person.travelled - legs[i - 1]) / (legs[i] - legs[i - 1] || 1), 0, 1)
  const right = (person.keepRight ?? 0) + person.aside
  return {
    x: lerp(path[i - 1].x, path[i].x, t) + Math.cos(person.course) * right + x,
    z: lerp(path[i - 1].z, path[i].z, t) + Math.sin(person.course) * right + z,
  }
}

function glide(person, change) {
  const { x, z } = person
  change()
  const target = positionOnPath(person)
  person.slip.x += x - target.x
  person.slip.z += z - target.z
}

const veer = 0.42

function settleSlip(person, dt) {
  const far = Math.hypot(person.slip.x, person.slip.z)
  if (!far) return
  const fade = Math.max(0, 1 - (dt * veer * Math.max(0, person.velocity)) / far)
  person.slip.x *= fade
  person.slip.z *= fade
}

function walkToSpot(person, dt) {
  const { slip } = person
  const far = Math.hypot(slip.x, slip.z)
  if (far < 0.04) {
    slip.x = slip.z = 0
    return false
  }
  const step = Math.min(far, pickUpPace(person, Math.min(person.speed, 0.25 + far * 1.6), dt))
  face(person, Math.atan2(-slip.x, slip.z), dt, 6)
  slip.x -= (slip.x / far) * step
  slip.z -= (slip.z / far) * step
  return true
}

function faceTheWay(person, from, dt) {
  const x = person.x - from.x,
    z = person.z - from.z
  if (Math.hypot(x, z) > dt * 0.25) face(person, Math.atan2(x, -z), dt, 5)
}

function pickUpPace(person, desired, dt) {
  person.velocity += clamp(desired - person.velocity, -dt * 4.5, dt * 2.4)
  person.motion = clamp(person.velocity / (person.speed * 0.7 || 1), 0, 1)
  const step = person.velocity * dt
  person.stride += step * 5
  person.odometer += step
  return step
}

const comeToRest = (person, dt) => pickUpPace(person, 0, dt)

function leapAway(person, danger, isBlocked) {
  const directions = [danger.side, -danger.side].map((side) => ({
    x: -danger.vz * side,
    z: danger.vx * side,
  }))
  const clear = ({ x, z }) => !isBlocked({ x: person.x + x * 1.6, z: person.z + z * 1.6 }, 0.3)
  const direction = directions.find(clear) ?? { x: danger.vx, z: danger.vz }
  person.leap = { ...direction, age: 0 }
  person.sit = 0
  person.standing = true
  person.startled = 2.4 + (person.seed % 1.6)
}

function continueLeap(person, dt, isBlocked) {
  const { leap } = person
  leap.age += dt
  const step = { x: leap.x * dt * 4.6, z: leap.z * dt * 4.6 }
  if (!isBlocked({ x: person.x + step.x, z: person.z + step.z }, 0.25)) {
    person.dodge.x += step.x
    person.dodge.z += step.z
  }
  person.hop = Math.sin(Math.min(1, leap.age / 0.5) * Math.PI) * 0.26
  person.stride += dt * 15
  person.motion = 1
  face(person, Math.atan2(leap.x, -leap.z), dt, 14)
  Object.assign(person, positionOnPath(person))
  if (leap.age < 0.5) return
  person.leap = null
  person.hop = 0
}

function notice(person, incidents) {
  for (const incident of incidents) {
    if (incident.incident.age > 5 || person.witnessed === incident || distance(incident, person) > 21)
      continue
    if ((incident.incident.force ?? 0) < 2.5 && !incident.walk) continue
    person.witnessed = incident
    const frightened = (person.seed * 3.7) % 1 < 0.34 && distance(incident, person) < 12
    if (frightened && person.length) {
      person.fleeing = 5
      const away = Math.cos(heading(incident, person) - person.yaw)
      if (away < 0) reverse(person)
    } else person.watching = 4 + (person.seed % 4)
    return
  }
}

function returnToPath(person, dt) {
  const { dodge } = person
  const far = Math.hypot(dodge.x, dodge.z)
  if (far < 0.02) {
    dodge.x = dodge.z = 0
    return false
  }
  const step = Math.min(far, dt * 1.1)
  face(person, Math.atan2(-dodge.x, dodge.z), dt)
  dodge.x -= (dodge.x / far) * step
  dodge.z -= (dodge.z / far) * step
  person.stride += step * 5
  return true
}

function reverse(person) {
  for (const member of person.group?.members ?? [person]) member.direction *= -1
}

function becomeSomeoneElse(person) {
  person.seed = fraction(person.seed * 1.37 + 0.619) * 100
}

function turnAround(person) {
  if (!person.visits) {
    reverse(person)
    if (person.walkways && !person.runner) person.pause = 0.8 + (person.seed % 2)
    return
  }
  const atDoor = person.direction < 0
  person.direction *= -1
  person.hidden = atDoor
  person.pause = atDoor ? 5 + ((person.seed * 13) % 16) : 0
  if (atDoor && person.stairs) becomeSomeoneElse(person)
}

export function doorOpening(person) {
  if (!person.door || person.stairs || person.sidewalk || person.mark) return 0
  if (person.hidden) return clamp(1 - person.pause / 0.7, 0, 1)
  return clamp(1.9 - person.travelled, 0, 1)
}

function depthOnStairs({ stairs, sidewalk, travelled }) {
  if (!stairs || sidewalk) return 0
  return stairs.depth * clamp((stairs.top - travelled) / (stairs.top - stairs.bottom), 0, 1)
}

function follow(person, { sidewalk, travelled, direction }) {
  const { path, legs, length } = sidewalk
  glide(person, () => Object.assign(person, { sidewalk, path, legs, length, travelled, direction }))
}

function leaveHome(person) {
  const landing = person.walkways.near(person, person.door.street)
  if (!landing || landing.distance > 1.6) return false
  person.home = { path: person.path, legs: person.legs, length: person.length, ...landing }
  person.outing = 0
  follow(person, { ...landing, direction: person.seed % 2 < 1 ? -1 : 1 })
  return true
}

function returnHome(person) {
  const { path, legs, length } = person.home
  glide(person, () =>
    Object.assign(person, { path, legs, length, travelled: length, direction: -1, sidewalk: null }),
  )
}

function arrive(person) {
  const end = person.direction > 0 ? 1 : 0
  person.travelled = end ? person.length : 0
  if (person.sidewalk) {
    const next = person.walkways.beyond(person.sidewalk, end)
    if (next) follow(person, next)
    else turnAround(person)
  } else if (!(person.visits && end && person.walkways && leaveHome(person))) turnAround(person)
}

const passed = (person, before, spot) =>
  (spot - before) * person.direction >= 0 && (person.travelled - spot) * person.direction > 0

const crossingTime = 12.4
const crossingPace = (mark, speed) => (mark.type === 'light' ? Math.max(speed, (2 * (mark.width + 0.92)) / crossingTime) : speed)
const fastestWalk = ({ senior, child }) => (senior ? 1.05 : child ? 1.6 : 1.9)

export const canCrossInTime = (person, mark) => crossingPace(mark, 0) <= fastestWalk(person)

function wantsToCross(person, mark) {
  if (person.lastCrossing === mark || person.fleeing > 0) return false
  if (!(person.group?.members ?? [person]).every((p) => canCrossInTime(p, mark))) return false
  const { seed } = person.group?.leader ?? person
  return fraction(seed * 7.13 + mark.x * 0.173 + mark.z * 0.091 + (person.crossed ?? 0) * 0.618) < 0.55
}

export function waitToCross(person, { mark, heading: side, landing }) {
  const span = mark.width + 0.92
  const rank = person.group ? person.group.members.indexOf(person) : 0
  const { x, z } = person
  Object.assign(person, {
    mark,
    landing,
    side,
    offset: -side * span,
    track: side * (0.35 + (person.group ? rank * 0.6 : (person.seed * 1.7) % 0.7)),
    ready: 0,
    crossing: false,
    looked: 0,
    lastCrossing: mark,
    crossed: (person.crossed ?? 0) + 1,
    came: person.sidewalk ? person.sidewalk.s.dx * person.dx + person.sidewalk.s.dz * person.dz : 0,
  })
  const curb = point(mark, person.track, person.offset)
  person.slip = { x: x - curb.x, z: z - curb.z }
}

function keepWalking(person) {
  const { landing, came } = person
  const { seed } = person.group?.leader ?? person
  const onward = Math.sign(came) || (seed % 2 < 1 ? -1 : 1)
  const direction = fraction(seed * 3.31 + person.crossed * 0.47) < 0.7 ? onward : -onward
  person.mark = null
  person.crossing = false
  person.aside = person.sway = 0
  person.dodge = { x: 0, z: 0 }
  person.ground = pavement
  follow(person, { ...landing, direction })
}

const shoulderRoom = 0.78,
  foresight = 4.2,
  widestStep = 0.62

const onCourse = ({ x, z, course }) => ({ x, z, dx: Math.sin(course), dz: -Math.cos(course) })

function encounter(person, other) {
  const ahead = onCourse(person)
  const t = along(ahead, other),
    o = across(ahead, other)
  if (t < -0.35 || t > 8 || Math.abs(o) > 1.6) return null
  const pace = other.velocity ?? 0
  const facing = ahead.dx * (other.dx ?? 0) + ahead.dz * (other.dz ?? 0)
  const closing = person.speed - pace * facing
  if (closing < 0.12) return null
  const time = Math.max(0, t - 0.4) / closing
  return time > foresight ? null : { t, o, time, facing, pace, oncoming: facing < -0.3 && pace > 0.2 }
}

function makeRoom(person, peers) {
  let pace = 1,
    aside = 0,
    soonest = Infinity
  for (const other of peers) {
    if (other === person || other.leap || (person.group && other.group === person.group)) continue
    const meeting = encounter(person, other)
    if (!meeting) continue
    const { t, o, time, facing, oncoming } = meeting
    if (Math.abs(o) >= shoulderRoom) continue
    if (!oncoming && t > 0.1 && t < 1 && Math.abs(o) < 0.36)
      pace = Math.min(pace, Math.max(0.25, (meeting.pace * Math.max(0, facing)) / person.speed))
    if (time >= soonest) continue
    soonest = time
    const side = oncoming && Math.abs(o) < 0.2 ? 1 : o > 0 ? -1 : 1
    aside = person.aside + side * (shoulderRoom - Math.abs(o)) * (oncoming ? 0.7 : 1)
  }
  return { pace, aside: clamp(aside, -widestStep, widestStep) }
}

const parkedHalf = { length: 2.6, width: 0.97 }

function roomPastParked(person, parked) {
  let aside = null
  const ahead = onCourse(person)
  for (const vehicle of parked) {
    const t = along(ahead, vehicle),
      o = across(ahead, vehicle)
    if (t < -parkedHalf.length - 0.4 || t > parkedHalf.length + 6 || Math.abs(o) > 2.6) continue
    const { s, side } = person.sidewalk ?? {}
    const towardsBuildings = s ? Math.sign(side * (s.dz * ahead.dz + s.dx * ahead.dx)) || 1 : Math.sign(-o) || 1
    const clearance = o * towardsBuildings + parkedHalf.width + 0.42
    if (clearance > 0) aside = person.aside + towardsBuildings * clearance
  }
  return aside
}

function startInClearLane(person, aside) {
  if (person.odometer < 0.1) person.aside = aside
}

function driftAside(person, aside, dt, hurried) {
  const limit = Math.max(veer * person.velocity, hurried ? 0.4 : 0)
  const wanted = clamp((aside - person.aside) * 1.8, -limit, limit)
  person.sway += clamp(wanted - person.sway, -dt * (hurried ? 2.4 : 0.9), dt * (hurried ? 2.4 : 0.9))
  person.sway = clamp(person.sway, -limit, limit)
  person.aside += person.sway * dt
}

const closeCall = 1.3
const glance = 0.2
const openRoad = 4.4

function lookAhead(person, wish, ways, dt) {
  if (!ways) return { aside: wish, open: Infinity }
  person.nextGlance = (person.nextGlance ?? (person.seed % 1) * glance) - dt
  if (!person.outlook || person.nextGlance <= 0) {
    person.outlook = ways.passage(person, wish)
    person.nextGlance = person.runner ? 0.07 : glance
  }
  return person.outlook.open >= openRoad ? { aside: wish, open: Infinity } : person.outlook
}


function advanceOnPath(person, dt, peers, parked, ways) {
  const room = makeRoom(person, peers)
  const wish = roomPastParked(person, parked) ?? room.aside
  const { aside, open } = lookAhead(person, wish, ways, dt)
  const hurried = open < closeCall && Math.abs(aside - person.aside) > 0.05
  const pace = hurried ? Math.min(room.pace, clamp(open / closeCall, 0.3, 1)) : room.pace
  if (ways && !person.settledIn) {
    person.settledIn = true
    startInClearLane(person, aside)
  }
  driftAside(person, aside, dt, hurried)
  const yaw = pathYaw(person)
  person.course += angle(yaw - person.course) * (1 - Math.exp(-dt * 5))
  const turning = clamp(Math.cos(person.yaw - yaw) * 1.4, 0.12, 1)
  if (turning < 1) face(person, yaw, dt, 5)
  const before = person.travelled
  const desired = person.speed * turning * (person.fleeing > 0 ? 2.3 : pace)
  person.travelled += person.direction * pickUpPace(person, desired, dt)
  if (person.travelled >= person.length || person.travelled <= 0) {
    arrive(person)
    return
  }
  if (!person.sidewalk) return
  if (person.home) {
    person.outing += dt
    const { sidewalk, travelled } = person.home
    if (person.outing > (person.patience ?? 45) && sidewalk === person.sidewalk && passed(person, before, travelled)) {
      returnHome(person)
      return
    }
  }
  const crossing = person.walkways
    .crossings(person.sidewalk)
    .find((c) => passed(person, before, c.travelled) && wantsToCross(person, c.mark))
  if (crossing) waitToCross(person, crossing)
}

const strideBetweenStops = (person) => 45 + fraction(person.seed * 5.77 + (person.stops ?? 0) * 0.618) * 90

function wantsToStop(person) {
  if (!person.sidewalk || person.group || person.runner || person.child || person.dog || person.fleeing > 0) return false
  person.nextStop ??= person.odometer + strideBetweenStops(person)
  if (person.odometer < person.nextStop) return false
  const { travelled, length, walkways, sidewalk } = person
  const nearCorner = travelled < 7 || travelled > length - 7
  return !nearCorner && !walkways.crossings(sidewalk).some((c) => Math.abs(c.travelled - travelled) < 5)
}

function lingerAWhile(person) {
  person.stops = (person.stops ?? 0) + 1
  person.nextStop = person.odometer + strideBetweenStops(person)
  person.lingering = 3 + fraction(person.seed * 2.93 + person.stops * 0.37) * 6
}

function linger(person, dt, time) {
  const { s, side } = person.sidewalk
  person.lingering -= dt
  comeToRest(person, dt)
  const towardsBuildings = Math.atan2(-s.dz * side, -s.dx * side)
  if (person.stops % 2) face(person, towardsBuildings, dt, 2.5)
  person.look = lerp(person.look || 0, 0.5 * Math.sin(time * 0.7 + person.seed), 1 - Math.exp(-dt * 2))
  Object.assign(person, positionOnPath(person))
}

function keepTogether(person) {
  const { leader } = person.group
  if (leader === person || leader.mark || leader.incident) {
    person.speed = person.group.pace
    return
  }
  const lag = leader.odometer - person.odometer
  person.speed = person.group.pace * clamp(1 + lag * 0.5, 0.45, 1.8)
}

function skirtAround(person, car, dt) {
  const t = along(car, person),
    o = across(car, person)
  const inside = Math.abs(t) < 2.5 && Math.abs(o) < 1.3
  if (!inside) {
    const fade = Math.exp(-dt * 0.8)
    person.dodge.x *= fade
    person.dodge.z *= fade
    return
  }
  const push = Math.min(1.3 - Math.abs(o), dt * 1.5) * (Math.sign(o) || 1)
  person.dodge.x -= car.dz * push
  person.dodge.z += car.dx * push
}

const noPeers = []

const horizon = 150

export function stroll(person, dt, { car, time, incidents = [], isBlocked = () => false, peers = noPeers, parked = noPeers, ways }) {
  if (person.pause > 0) {
    person.pause -= dt
    if (person.pause > 0) {
      if (person.hidden) return
      comeToRest(person, dt)
      turnHead(person, null, dt)
      return
    }
    person.hidden = false
  }
  if (person.leap) {
    continueLeap(person, dt, isBlocked)
    return
  }
  const danger = approach(person, car)
  const offRoad = car.onSidewalk || car.climbed
  if (danger.time > -0.15 && danger.time < (offRoad ? 1.25 : 0.4) && danger.miss < 1.75) {
    leapAway(person, danger, isBlocked)
    return
  }
  settleSlip(person, dt)
  notice(person, incidents)
  const wary = danger.time > 0 && danger.time < 2 && danger.miss < 3.5
  for (const mood of ['startled', 'watching', 'fleeing']) person[mood] = Math.max(0, (person[mood] || 0) - dt)
  if (person.startled) {
    comeToRest(person, dt)
    face(person, heading(person, car), dt)
    turnHead(person, car, dt)
    person.wave = time * 2.2
    return
  }
  person.wave = undefined
  if (person.watching) {
    comeToRest(person, dt)
    face(person, heading(person, person.witnessed), dt, 4)
    turnHead(person, person.witnessed, dt)
    return
  }
  const passing = speedOf(car) > 1 && distance(person, car) < 11
  turnHead(person, wary || passing ? car : null, dt)
  if (person.standing && returnToPath(person, dt)) {
    Object.assign(person, positionOnPath(person))
    return
  }
  if (person.standing && person.seated) {
    person.sit = 1
    face(person, person.homeYaw, dt)
  }
  person.standing = false
  if (!person.length) return
  if (wary && offRoad) {
    comeToRest(person, dt)
    return
  }
  if (wantsToStop(person)) lingerAWhile(person)
  if (person.lingering > 0) {
    linger(person, dt, time)
    return
  }
  if (person.group) keepTogether(person)
  const before = { x: person.x, z: person.z }
  const outward = (person.x - car.x) * person.dx + (person.z - car.z) * person.dz
  if (person.sidewalk && outward > 0 && distance(person, car) > horizon) reverse(person)
  const stride = person.stride
  advanceOnPath(person, dt, peers, parked, ways)
  if (person.mark) return
  skirtAround(person, car, dt)
  Object.assign(person, positionOnPath(person))
  const travel = distance(before, person)
  person.stride = stride + travel * 5
  person.motion = clamp(travel / Math.max(0.001, dt * person.speed * 0.84), 0, 1)
  faceTheWay(person, before, dt)
  if (person.stairs) person.ground = pavement - depthOnStairs(person)
}

function react(person, car, time) {
  const danger = approach(person, car)
  if (danger.time > 0 && danger.time < 1.7 && danger.miss < 2.4) {
    const progress = (person.offset * person.side + person.mark.width) / (2 * person.mark.width)
    return progress > 0.45 || danger.time < 0.7 ? 'hurry' : 'freeze'
  }
  if (!person.thanked && speedOf(car) < 0.4 && distance(person, car) < 11 && along(car, person) > 0) {
    person.thanked = true
    person.wavingUntil = time + 1.3
  }
  return 'calm'
}

const isGathered = ({ group, mark }) =>
  !group ||
  group.going === mark ||
  group.members.every((p) => p.mark === mark || p.incident || distance(p, mark) > 18)

function mayCross(person, time, dt, vehicles, pace) {
  const m = person.mark
  const [car] = vehicles
  const span = m.width + 0.92
  const t = cycleTime(m, time)
  const lit = m.type === 'light'
  const open = lit ? pedestrianPhase(m,time)==='green' && t < 30.8 - (2 * span) / pace : time >= person.ready
  const coming = vehicles.some(
    (v) => Math.abs(across(m, v)) < span && Math.abs(along(m, v)) < 2.6 + Math.abs(v.speed) * 0.75,
  )
  person.wave = undefined
  comeToRest(person, dt)
  face(person, Math.atan2(-m.dz * person.side, -m.dx * person.side), dt, 4)
  const scan = Math.sin(time * 1.3 + person.seed) * 1.05
  const nearby = speedOf(car) > 1 && distance(person, car) < 24
  if (nearby) turnHead(person, car, dt)
  else person.look = lerp(person.look || 0, open || !lit ? scan : 0, 1 - Math.exp(-dt * 4))
  person.looked = open && !coming && isGathered(person) ? (person.looked || 0) + dt : 0
  return person.looked >= 0.35
}

function placeOnCrossing(person, m, dt) {
  const onRoad = Math.abs(person.offset) < m.width
  person.ground = lerp(person.ground ?? 0, onRoad ? 0 : pavement, 1 - Math.exp(-dt * 12))
  const spot = point(m, person.track, person.offset)
  person.x = spot.x + person.slip.x
  person.z = spot.z + person.slip.z
}

export function walkAcross(person, time, dt, vehicles) {
  const m = person.mark
  const [car] = vehicles
  const span = m.width + 0.92
  const pace = crossingPace(m, person.speed)
  const walking = !person.crossing && walkToSpot(person, dt)
  if (person.crossing) settleSlip(person, dt)
  if (!person.crossing && !walking && mayCross(person, time, dt, vehicles, pace)) {
    person.crossing = true
    person.thanked = false
    if (person.group) person.group.going = m
  }
  if (person.crossing) {
    const heading = { x: person.x, z: person.z, walk: true, dx: -m.dz * person.side, dz: m.dx * person.side }
    const obstructed = vehicles.find((v) => along(heading, v) > 0 && gapAhead(heading, v) < 0.75)
    person.held = obstructed && Math.abs(obstructed.speed || 0) < 0.3 ? (person.held ?? 0) + dt : 0
    if (person.held > 0.7) {
      const goal = wayAround(m, person.track, obstructed)
      person.track = sideStep(person.track, goal, pickUpPace(person, pace, dt))
      const sideways = Math.sign(goal - person.track) || 1
      face(person, Math.atan2(m.dx * sideways, -m.dz * sideways), dt, 8)
      placeOnCrossing(person, m, dt)
      return
    }
    const reaction = obstructed ? 'freeze' : react(person, car, time)
    turnHead(person, reaction !== 'calm' || distance(person, car) < 13 ? car : null, dt)
    person.wave = time < (person.wavingUntil ?? -1) ? time : undefined
    const desired = reaction === 'freeze' ? 0 : pace * (reaction === 'hurry' ? 2.1 : 1)
    person.offset += pickUpPace(person, desired, dt) * person.side
    face(person, Math.atan2(-m.dz * person.side, -m.dx * person.side), dt, 8)
  }
  placeOnCrossing(person, m, dt)
  if (person.crossing && person.offset * person.side >= span) keepWalking(person)
}
