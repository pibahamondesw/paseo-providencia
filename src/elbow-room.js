import { across, along, distance, point } from './rules.js'
import { clamp, lerp } from './drive.js'

const sidestepPace = 0.9
const personalSpace = (p, q) => (p.group && p.group === q.group ? 0.46 : p.dog || q.dog ? 0.66 : 0.54)
const holdsStill = (p) => p.idle || p.seated || p.light || p.exercising || p.playsBall || p.lingering > 0 || p.pause > 0
const canStep = (p) => p.slip && !p.leap && !p.incident && !p.hidden && !holdsStill(p)

function stepAside(person, x, z) {
  const { mark } = person
  if (mark) {
    const shift = x * mark.dx + z * mark.dz
    person.track += shift
    x = mark.dx * shift
    z = mark.dz * shift
  } else if (person.slip) {
    person.slip.x += x
    person.slip.z += z
  }
  person.x += x
  person.z += z
  if (person.stride !== undefined) person.stride += Math.hypot(x, z) * 5
}

export function keepApart(people, beside, dt) {
  for (const person of people) {
    if (!canStep(person)) continue
    for (const other of beside(person)) {
      if (other === person || other.hidden || Math.abs((other.ground ?? 0) - (person.ground ?? 0)) > 0.6) continue
      let x = person.x - other.x,
        z = person.z - other.z
      const far = Math.hypot(x, z)
      const overlap = personalSpace(person, other) - far
      if (overlap <= 0) continue
      if (far < 0.02) [x, z] = [Math.cos(person.seed), Math.sin(person.seed)]
      const step = Math.min(overlap * (canStep(other) ? 0.5 : 1), sidestepPace * dt) / (far < 0.02 ? 1 : far)
      stepAside(person, x * step, z * step)
    }
  }
}

const heel = { forward: 0.44, side: 0.54 },
  singleFile = { forward: -0.62, side: 0.16 }

export function dogSpot(p) {
  const { forward, side } = p.heel ?? heel
  const { s, side: walkSide } = p.sidewalk ?? {}
  const ahead = { x: p.x, z: p.z, dx: Math.sin(p.yaw), dz: -Math.cos(p.yaw) }
  const curbOnRight = s && walkSide * (s.dx * ahead.dx + s.dz * ahead.dz) < 0
  const room = curbOnRight ? walkSide * across(s, point(ahead, forward)) - s.width - 0.23 : side
  return point(ahead, forward, clamp(room, Math.min(side, 0.26), side))
}

export function leadDog(person, ways, dt) {
  const beside = { ...person, heel }
  const crowded = [0, 0.5, 1].some((ahead) => {
    const spot = dogSpot(beside)
    return ways.contactAt({ x: spot.x + Math.sin(person.yaw) * ahead, z: spot.z - Math.cos(person.yaw) * ahead }, 0.2)
  })
  const goal = crowded ? singleFile : heel
  const f = 1 - Math.exp(-dt * 5)
  person.heel ??= { ...heel }
  person.heel.forward = lerp(person.heel.forward, goal.forward, f)
  person.heel.side = lerp(person.heel.side, goal.side, f)
  person.dogAt = dogSpot(person)
}

export function keepOffSolids(people, ways, dt) {
  for (const person of people) {
    if (!canStep(person) && !person.mark) continue
    if ((person.stairs || person.door) && !person.sidewalk && !person.mark) continue
    const contact = ways.contactAt(person, 0.2)
    if (contact) {
      const step = Math.min(contact.depth, (person.runner ? 3.4 : 1.4) * dt)
      stepAside(person, -contact.nx * step, -contact.nz * step)
    }
    if (person.dog) leadDog(person, ways, dt)
  }
}

export function keepOffDogs(people, dt) {
  const owners = people.filter((p) => p.dogAt && !p.hidden)
  for (const { dogAt, group } of owners)
    for (const person of people) {
      if (person.dogAt === dogAt || !canStep(person) || (group && person.group === group)) continue
      const far = distance(person, dogAt)
      if (far > 0.5 || far < 0.01) continue
      const step = Math.min(0.5 - far, sidestepPace * dt) / far
      stepAside(person, (person.x - dogAt.x) * step, (person.z - dogAt.z) * step)
    }
}

const reachOf = (v) => v.body?.length ?? (v.bus ? 5.5 : v.bike || v.motorcycle ? 1.1 : 2.2)
const widthOf = (v) => v.body?.width ?? (v.bus ? 1.3 : v.bike || v.motorcycle ? 0.45 : 0.95)

function spanAlong(mark, vehicle) {
  const parallel = Math.abs(mark.dx * vehicle.dx + mark.dz * vehicle.dz)
  return reachOf(vehicle) * parallel + widthOf(vehicle) * Math.sqrt(Math.max(0, 1 - parallel ** 2))
}

export function wayAround(mark, track, vehicle) {
  const middle = along(mark, vehicle),
    half = spanAlong(mark, vehicle) + 0.5
  const sides = [middle - half, middle + half]
  return Math.abs(sides[0] - track) < Math.abs(sides[1] - track) ? sides[0] : sides[1]
}

export function crossesVehicle(mark, vehicle, track = 0) {
  return Math.abs(along(mark, vehicle) - track) < spanAlong(mark, vehicle) + 0.45
}

export function sideStep(track, goal, distance) {
  return track + clamp(goal - track, -distance, distance)
}

export const spotOnCrossing = ({ mark, track = 0, offset }) => point(mark, track, offset)
