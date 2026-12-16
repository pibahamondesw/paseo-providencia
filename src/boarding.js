import { angle, clamp, lerp } from './drive.js'
import { distance, point } from './rules.js'
import { pavement } from './terrain.js'

const between = 1.9
const perPerson = 4.7
const ease = (t) => t * t * (3 - 2 * t)
const phase = (t, from, to) => ease(clamp((t - from) / (to - from), 0, 1))

export const beetleCabin = {
  door: { t: -0.42, o: 1.3 },
  sill: { t: -0.22, o: 0.86 },
  seats: (count) =>
    Array.from({ length: count }, (_, i) =>
      i < count - 1 ? { t: -0.68, o: count === 3 && !i ? -0.28 : 0.29, back: true } : { t: -0.09, o: 0.29 },
    ),
}

export const boardingTime = (count) => perPerson + (count - 1) * between
export const passengerSeed = (name, i) =>
  (({ Sofía: 4, Diego: 1, Camila: 12.4, Antonia: 22.7 })[name] ?? 3) + i * 3
const traits = {
  Sofía: { female: true },
  Diego: { female: false },
  Camila: { female: true },
  Antonia: { female: true },
}

const elapsedOf = (trip) => (trip.pickup ? trip.wait : trip.duration - trip.wait)

export function doorOpening(trip) {
  if (!trip.count || !(trip.pickup || trip.onboard) || !trip.wait) return 0
  const elapsed = elapsedOf(trip)
  const last = (trip.count - 1) * between
  return Math.min(phase(elapsed, 1.25, 1.85), 1 - phase(elapsed, last + 4.05, last + 4.6))
}

export function boardingPoses(trip, car) {
  const goal = trip.target
  const cabin = car.cabin ?? beetleCabin
  const frame = { ...car, dx: Math.sin(car.yaw), dz: -Math.cos(car.yaw) }
  const at = ({ t, o }) => point(frame, t, o)
  const door = at(cabin.door),
    sill = at(cabin.sill)
  const outward = car.yaw + Math.PI / 2
  return cabin.seats(trip.count).map((place, i) => {
    const t = elapsedOf(trip) - i * between
    const start = point({ ...goal, ...goal.curb }, -i * 0.94)
    const seat = at(place)
    const walk = phase(t, 0, 1.5),
      turn = phase(t, 1.75, 2.35),
      sit = phase(t, 2.25, 3.05),
      slide = phase(t, 2.5, 3.5),
      swing = phase(t, 2.95, 3.85)
    const toDoor = Math.atan2(door.x - start.x, start.z - door.z)
    const facing = walk < 1 || turn === 0 ? toDoor + (trip.onboard ? Math.PI : 0) : outward
    const waiting = t <= 0
    let yaw = waiting ? goal.yaw - Math.PI / 2 : facing
    if (!waiting && turn > 0) yaw = toDoor + angle(outward - toDoor) * turn
    yaw += angle(car.yaw - yaw) * swing
    const x = lerp(lerp(lerp(start.x, door.x, walk), sill.x, turn), seat.x, slide),
      z = lerp(lerp(lerp(start.z, door.z, walk), sill.z, turn), seat.z, slide)
    const stepping = t > 0 && walk < 1
    return {
      x,
      z,
      yaw,
      sit,
      back: place.back,
      lift: car.lift,
      ground: pavement * clamp(1 - walk * 1.6, 0, 1),
      seed: trip.seed !== undefined ? trip.seed + i * 3.3 : passengerSeed(trip.passenger, i),
      ...(trip.look ?? (i ? {} : traits[trip.passenger])),
      activity: t > 2.2 || stepping ? null : i ? 'phone' : null,
      inside: t > 2,
      reachDoor: i ? 0 : Math.min(phase(t, 1.05, 1.4), 1 - phase(t, 1.7, 2)),
      waving: !i && waiting && !trip.onboard,
      step: stepping ? walk * distance(start, door) * 5 + 0.4 : turn > 0 && turn < 1 ? turn * 5 : 0,
    }
  })
}
