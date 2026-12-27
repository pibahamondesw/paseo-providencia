import { pavement } from './terrain.js'
import { angle, clamp, lerp } from './drive.js'
import { along, across, point, distance } from './rules.js'
import { findFootpath, measuredPath, roundCorners } from './footpath.js'
import { newTread } from './tread.js'

export const restaurants = [
  { name: 'Kambo', doorOffset: -0.225, address: 'Girardi 1365', x: -1321.36, z: 2204.01, color: 0x963d32, menu: 'SUSHI VEGANO' },
  {
    name: 'Vegan Bunker',
    doorOffset: 0.155,
    address: 'Fresia 529',
    x: -1232.4,
    z: 2285.6,
    color: 0x1c554c,
    menu: 'COCINA VEGANA',
  },
  {
    name: 'Catapilcana',
    address: 'Av. Providencia 037',
    x: -2275.4,
    z: 1187.3,
    color: 0x684066,
    menu: 'RESTOBAR VEGANO',
  },
  { name: 'Horus Vegan', doorOffset: -2.55, address: 'Dardignac 68', x: -2580, z: 731, color: 0x17466a, menu: 'SUSHI & FUSIÓN' },
  { name: 'Tofu Chang', tenant: true, address: 'General Holley 50', x: 89.7, z: -716.4, color: 0xb3262b, menu: 'COCINA CHINA VEGETARIANA' },
  { name: 'Verde Sazón', tenant: true, address: 'Miguel Claro 1873', x: -650.5, z: 2130.7, color: 0x2f6b3a, menu: 'COCINA VEGETARIANA' },
  { name: 'El Huerto', tenant: true, address: 'Orrego Luco 054', x: -226.3, z: -463.4, color: 0x3d5a34, menu: 'COCINA VEGETARIANA' },
]

export function restaurantStop(network, shop) {
  const { s } = network.closest(shop.x, shop.z)
  const sign = s.oneWay || Math.sign(across(s, shop))
  const center = point(s, along(s, shop))
  const road = { ...center, dx: sign * s.dx, dz: sign * s.dz }
  const side = Math.sign(across(road, shop))
  const door = point(road, 0, side * Math.max(s.width + 3.45, Math.abs(across(road, shop)) - 0.65))
  const outward = { dx: road.dz * side, dz: -road.dx * side }
  return {
    ...road,
    ...point(road, 0, s.width - s.laneWidth / 2),
    s,
    side,
    sign,
    yaw: Math.atan2(road.dx, -road.dz),
    name: shop.name,
    shop,
    door,
    facade: point({ ...door, ...outward }, 0, shop.doorOffset ?? 0),
    stairs: network.metro?.filter((m) => distance(m, door) < 15),
    outward,
  }
}

export function reservedSpots(network) {
  const stops = restaurants.map((shop) => restaurantStop(network, shop))
  const ownBuildings = stops.filter(({ shop }) => !shop.tenant)
  return {
    stops,
    has: (x, z) =>
      ownBuildings.some(({ facade }) => Math.hypot(x - facade.x, z - facade.z) < 6.7) ||
      stops.some((stop) => Math.hypot(x - stop.x, z - stop.z) < 5),
    fronts: ownBuildings.map(({ facade, outward }) => {
      const front = { ...facade, ...outward }
      const path = [
        [-7, -4.4],
        [0.1, -4.4],
        [0.1, 4.4],
        [-7, 4.4],
      ].map(([t, o]) => Object.values(point(front, t, o)))
      return { kind: 'building', closed: true, path }
    }),
  }
}

const walkingPace = 1.6
const joggingPace = 2.5
const longErrand = 20
const paceOf = (route) => (route.length > longErrand ? joggingPace : walkingPace)
const gettingOut = 1.75
const atCounter = 2.4
const pickUpSpeed = 0.45
const bodyRoom = 0.74
const ownCar = { length: 2.08, width: 0.85 }

const besideStairs = (stairs, p) =>
  stairs?.some((stair) => Math.abs(across(stair, p)) < 2 && along(stair, p) > -3.9 && along(stair, p) < 5)

const frameOf = (car) => ({ x: car.x, z: car.z, dx: Math.sin(car.yaw), dz: -Math.cos(car.yaw) })
const besideCar = (frame) => point(frame, -0.7, -1.72)
const counterOf = (trip) =>
  point({ ...trip.target.door, ...trip.target.outward }, trip.delivering ? 0.93 : 0.65)

const walkable = (trip, frame, counter) => (p) =>
  (distance(p, besideCar(frame)) < 0.3 ||
    Math.abs(along(frame, p)) > ownCar.length + bodyRoom ||
    Math.abs(across(frame, p)) > ownCar.width + bodyRoom) &&
  !besideStairs(trip.target.stairs, p) &&
  (distance(p, counter) < 1 || !trip.isFree || trip.isFree(p, 0.42))

function routeAround(trip, frame, counter) {
  const beside = besideCar(frame)
  const found = findFootpath(beside, counter, walkable(trip, frame, counter))
  if (found || !trip.isFree) return found ?? [beside, counter]
  return routeAround({ ...trip, isFree: null }, frame, counter)
}

function collectionRoute(trip, car) {
  const goal = trip.target
  const id = [trip.stage, goal.x, goal.z, car.x, car.z, car.yaw].map((v) => Number(v ?? 0).toFixed(2)).join()
  if (trip.walkway?.id === id) return trip.walkway
  const frame = frameOf(car)
  const counter = counterOf(trip)
  const seat = point(frame, -0.08, -0.33),
    step = point(frame, -0.42, -1.27)
  const route = measuredPath(roundCorners([step, ...routeAround(trip, frame, counter)]))
  trip.walkway = { id, seat, step, route, walkTime: walkTimeOf(route) }
  return trip.walkway
}

const walkTimeOf = (route) => route.length / paceOf(route) + pickUpSpeed
const timeToReach = (travelled, route) => travelled / paceOf(route) + pickUpSpeed / 2

function progressAlong(time, { route, walkTime }) {
  const t = clamp(time, 0, walkTime)
  const accelerating = Math.min(t, pickUpSpeed),
    braking = Math.max(0, t - walkTime + pickUpSpeed)
  const steady = Math.max(0, t - pickUpSpeed)
  const travelled =
    paceOf(route) * (accelerating ** 2 / (2 * pickUpSpeed) + steady - braking ** 2 / (2 * pickUpSpeed))
  return Math.min(route.length, travelled)
}

export function collectionDuration(trip, car) {
  return durationOf(collectionRoute(trip, car))
}

const durationOf = ({ walkTime }) => 2 * (gettingOut + walkTime) + atCounter

const lookAhead = [0.3, 0.8, 1.3]
const reservedAhead = [0.6, 1.4, 2.2, 3]
const longestCourtesy = 4
const longestHold = 30
const doorwayClearance = [-1.3, -1.75, -2.2]

function whereabouts(trip, walkway) {
  const returning = trip.wait > trip.duration / 2
  const seconds = returning ? trip.duration - trip.wait : trip.wait
  const travelled = progressAlong(seconds - gettingOut, walkway)
  const walking = seconds > gettingOut - 0.1 && (returning ? travelled < walkway.route.length : seconds < gettingOut + walkway.walkTime)
  const ahead = (metres) => clamp(travelled + (returning ? -metres : metres), 0, walkway.route.length)
  return { returning, travelled, walking, ahead }
}

function detour(trip, car, { returning, travelled }) {
  const { walkway } = trip
  const { route } = walkway
  if ((returning && travelled < 0.6) || travelled > route.length - 0.6) return
  const frame = frameOf(car),
    counter = counterOf(trip),
    here = route.at(travelled)
  const path = findFootpath(here, returning ? besideCar(frame) : counter, walkable(trip, frame, counter))
  if (!path) return
  const walked = route.points.filter((_, i) => (returning ? route.legs[i] > travelled : route.legs[i] < travelled))
  const fresh = roundCorners(returning ? [walkway.step, ...path.toReversed()] : path)
  const renewed = measuredPath(returning ? [...fresh, ...walked] : [...walked, ...fresh])
  Object.assign(walkway, { route: renewed, walkTime: walkTimeOf(renewed) })
  trip.duration = durationOf(walkway)
  if (returning) trip.wait = trip.duration - gettingOut - timeToReach(measuredPath(fresh).length, renewed)
}

function mustHold(trip, { walking, travelled, ahead }) {
  if (!walking || !trip.isFree || trip.held > longestHold) return false
  const { route } = trip.walkway
  const next = lookAhead.map((metres) => route.at(ahead(metres)))
  if (next.some((p) => !trip.isFree(p, 0.3))) return 'blocked'
  if (!trip.isClear || trip.held > longestCourtesy || !trip.isClear(route.at(travelled), 0.35)) return false
  return next.every((p) => trip.isClear(p, 0.35)) ? false : 'yielding'
}

function doorIsClear(trip, car) {
  if (!trip.isFree || trip.held > longestHold) return true
  const beside = doorwayClearance.map((side) => point(frameOf(car), -0.6, side))
  if (beside.some((p) => !trip.isFree(p, 0.3))) return false
  return !trip.isClear || trip.held > 2 * longestCourtesy || beside.every((p) => trip.isClear(p, 0.35))
}

export function continueErrand(trip, car, dt) {
  if (!trip.wait) Object.assign(trip, { held: 0, pacing: 1, wait: 0.01, duration: collectionDuration(trip, car) })
  if (trip.wait <= 0.01) {
    if (!doorIsClear(trip, car)) {
      trip.held += dt
      return
    }
    trip.walkway = null
    trip.duration = collectionDuration(trip, car)
    trip.held = 0
  }
  const place = whereabouts(trip, collectionRoute(trip, car))
  trip.holding = mustHold(trip, place)
  trip.held = trip.holding ? trip.held + dt : 0
  trip.pacing = clamp(trip.pacing + (trip.holding ? -dt : dt) / 0.35, 0, 1)
  trip.wait += dt * trip.pacing
  if (trip.holding === 'blocked' && !trip.pacing && trip.held % 0.8 < dt) detour(trip, car, whereabouts(trip, trip.walkway))
}

export function collectionPose(trip, car) {
  if (!(trip.collect || trip.delivering) || !trip.wait) return null
  const goal = trip.target
  const walkway = collectionRoute(trip, car)
  const { seat, step, route, walkTime } = walkway
  const half = trip.duration / 2,
    returning = trip.wait > half,
    seconds = returning ? trip.duration - trip.wait : trip.wait,
    sinceExchange = trip.wait - half
  const ease = (from, to, at = seconds) => {
    const f = clamp((at - from) / (to - from), 0, 1)
    return f * f * (3 - 2 * f)
  }
  const travelled = progressAlong(seconds - gettingOut, walkway)
  const exit = ease(0.8, 1.6),
    pivot = ease(0.4, 1.02),
    rise = ease(1.1, 1.68)
  const spot = route.at(travelled)
  const pos = travelled ? spot : { x: lerp(seat.x, step.x, exit), z: lerp(seat.z, step.z, exit) }
  const bearing = route.heading(travelled)
  const atDoor = goal.yaw + Math.PI / 2
  const arriving = ease(route.length - 1.4, route.length, travelled)
  const outbound = bearing + angle(atDoor - bearing) * arriving
  const homeward = bearing + Math.PI
  const facing = sinceExchange < 0.2 ? outbound : outbound + angle(homeward - outbound) * ease(0.2, 1.2, sinceExchange)
  const seated = car.yaw + angle(-Math.PI / 2) * pivot
  const yaw = seated + angle(facing - seated) * ease(1.15, 1.95)
  const pace = seconds > gettingOut && travelled < route.length ? paceOf(route) * (trip.pacing ?? 1) : 0
  const reserving = trip.wait > 0.01 && Math.abs(sinceExchange) > 1 && !trip.holding && !(returning && !travelled)
  trip.tread ??= newTread()
  return {
    ...pos,
    yaw,
    greeting: trip.delivering ? arriving : 0,
    sit: 1 - rise,
    inside: exit < 0.85,
    duck: Math.sin(exit * Math.PI),
    lift: (car.lift ?? 0) * (1 - exit),
    tread: trip.tread,
    velocity: pace,
    speed: pace,
    reserved: reserving
      ? reservedAhead.map((metres) => route.at(clamp(travelled + (returning ? -metres : metres), 0, route.length)))
      : [],
    dx: Math.sin(yaw),
    dz: -Math.cos(yaw),
    reachDoor: Math.min(ease(0.05, 0.3), 1 - ease(0.4, 0.7)),
    reachSide: -1,
    ground: pavement * clamp((Math.abs(across(goal.s, pos)) - goal.s.width) * 3, 0, 1),
    step: (returning ? 2 * route.length - travelled : travelled) * 5,
    bag: trip.delivering ? trip.wait < half : trip.wait >= half - 0.16,
    reach: Math.min(ease(-0.75, -0.3, sinceExchange), 1 - ease(0.05, 0.4, sinceExchange)),
    open: Math.min(ease(0.05, 0.55), 1 - ease(gettingOut + 0.25, gettingOut + 0.9)),
    cameraBlend: clamp(distance(pos, car) / 4.5, 0, 1),
  }
}
