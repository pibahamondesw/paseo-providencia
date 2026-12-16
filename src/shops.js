import { pavement } from './terrain.js'
import { angle, clamp, lerp } from './drive.js'
import { along, across, point, distance } from './rules.js'

export const restaurants = [
  { name: 'Kambo', address: 'Girardi 1365', x: -1321.36, z: 2204.01, color: 0x963d32, menu: 'SUSHI VEGANO' },
  {
    name: 'Vegan Bunker',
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
  { name: 'Horus Vegan', address: 'Dardignac 68', x: -2580, z: 731, color: 0x17466a, menu: 'SUSHI & FUSIÓN' },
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
    outward,
  }
}

export function reservedSpots(network) {
  const stops = restaurants.map((shop) => restaurantStop(network, shop))
  return {
    stops,
    has: (x, z) =>
      stops.some(
        (stop) =>
          Math.hypot(x - stop.door.x, z - stop.door.z) < 6.7 || Math.hypot(x - stop.x, z - stop.z) < 5,
      ),
    fronts: stops.map(({ door, outward }) => {
      const front = { ...door, ...outward }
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

export function collectionPose(trip, car) {
  if (!(trip.collect || trip.delivering) || !trip.wait) return null
  const t = trip.wait / trip.duration,
    goal = trip.target
  const frame = { x: car.x, z: car.z, dx: Math.sin(car.yaw), dz: -Math.cos(car.yaw) }
  const counter = point({ ...goal.door, ...goal.outward }, trip.delivering ? 0.93 : 0.65)
  const seat = point(frame, -0.08, -0.33),
    step = point(frame, -0.52, -1.25)
  const path = [step]
  if (goal.side === 1) path.push(point(frame, -2.53, -1.28), point(frame, -2.53, 1.37))
  path.push(counter)
  let length = 0
  const legs = path.slice(1).map((to, i) => {
    const from = path[i],
      d = distance(from, to)
    length += d
    return { from, to, d, start: length - d }
  })
  const returning = t > 0.5
  const progress = returning ? 1 - t : t
  const elapsed = trip.wait
  const half = trip.duration / 2
  const seconds = progress * trip.duration
  const walk = clamp((seconds - 1.62) / (half - 2.1), 0, 1)
  const amount = walk * length
  const leg = legs.find((l) => amount <= l.start + l.d) ?? legs.at(-1)
  const f = clamp((amount - leg.start) / leg.d, 0, 1)
  const ease = (from, to) => {
    const f = clamp((seconds - from) / (to - from), 0, 1)
    return f * f * (3 - 2 * f)
  }
  const exit = ease(0.75, 1.6),
    pivot = ease(0.42, 0.95),
    rise = ease(0.8, 1.45)
  const pos = {
    x: lerp(seat.x, lerp(leg.from.x, leg.to.x, f), exit),
    z: lerp(seat.z, lerp(leg.from.z, leg.to.z, f), exit),
  }
  const bearing = Math.atan2(leg.to.x - leg.from.x, leg.from.z - leg.to.z)
  const swing = clamp((elapsed - half + 0.04) / 0.46, 0, 1)
  const greeting = trip.delivering ? clamp((walk - 0.76) / 0.24, 0, 1) : 0
  const facing =
    bearing + angle(goal.yaw + Math.PI / 2 - bearing) * greeting + Math.PI * swing * swing * (3 - 2 * swing)
  const reach = clamp(1 - Math.abs(elapsed - half + 0.07) / 0.35, 0, 1)
  const sideways = car.yaw - Math.PI / 2
  const seated = car.yaw + angle(sideways - car.yaw) * pivot
  const yaw = seated + angle(facing - seated) * exit
  return {
    ...pos,
    yaw,
    greeting,
    sit: 1 - rise,
    reachDoor: Math.min(ease(0.05, 0.3), 1 - ease(0.4, 0.7)),
    reachSide: -1,
    ground: pavement * clamp((Math.abs(across(goal.s, pos)) - goal.s.width) * 3, 0, 1),
    step: walk < 1 ? amount * (length > 15 ? 3.4 : 5) : 0,
    bag: trip.delivering ? elapsed < half : elapsed >= half - 0.16,
    reach,
    open: Math.min(ease(0.1, 0.6), 1 - ease(1.75, 2.35)),
    runner: length > 15,
    cameraBlend: clamp(distance(pos, car) / 4.5, 0, 1),
  }
}
