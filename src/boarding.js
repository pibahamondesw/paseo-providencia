import { angle, clamp, lerp } from './drive.js'
import { across, distance, point } from './rules.js'
import { pavement } from './terrain.js'
import { newTread } from './tread.js'

const between = 1.9
const walking = 2.3
const perPerson = walking + 3.2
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
  (({ Sofía: 4, Diego: 1, Camila: 12.4, Antonia: 22.7, Matías: 6.1, Valentina: 17.3, Joaquín: 27.9 })[name] ?? 3) + i * 3
const traits = {
  Sofía: { female: true },
  Diego: { female: false },
  Camila: { female: true },
  Antonia: { female: true },
  Matías: { female: false },
  Valentina: { female: true },
  Joaquín: { female: false },
}

const elapsedOf = (trip) => (trip.pickup ? trip.wait : trip.duration - trip.wait)

export function doorOpening(trip) {
  if (!trip.count || !(trip.pickup || trip.onboard) || !trip.wait) return 0
  const elapsed = elapsedOf(trip)
  const last = (trip.count - 1) * between
  return Math.min(phase(elapsed, walking - 0.6, walking + 0.1), 1 - phase(elapsed, last + walking + 2.55, last + walking + 3.1))
}

export function boardingPoses(trip, car) {
  const goal = trip.target
  const cabin = car.cabin ?? beetleCabin
  const frame = { ...car, dx: Math.sin(car.yaw), dz: -Math.cos(car.yaw) }
  const at = ({ t, o }) => point(frame, t, o)
  const door = at(cabin.door),
    sill = at(cabin.sill)
  const outward = car.yaw + Math.PI / 2
  trip.treads ??= []
  return cabin.seats(trip.count).map((place, i) => {
    const t = elapsedOf(trip) - i * between,
      u = t - walking
    const start = point({ ...goal, ...goal.curb }, -i * 0.94)
    const seat = at(place)
    const walk = phase(t, 0, walking),
      turn = phase(u, 0.25, 0.85),
      sit = phase(u, 0.75, 1.55),
      slide = phase(u, 1, 2),
      swing = phase(u, 1.45, 2.35)
    const toDoor = Math.atan2(door.x - start.x, start.z - door.z)
    const facing = toDoor + (trip.onboard ? Math.PI : 0)
    const waiting = t <= 0
    const initial = trip.onboard ? facing : goal.yaw - Math.PI / 2
    let yaw = initial + angle(facing - initial) * phase(t, 0, 0.32)
    yaw += angle(outward - facing) * phase(u, -0.2, 0.7)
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
      duck: Math.sin(Math.PI * phase(u, 0.5, 2.25)),
      lift: (car.lift ?? 0) * slide,
      ground: (1 - slide) * pavement * phase(Math.abs(across(goal.s, { x, z })) - goal.s.width, -0.12, 0.18),
      tread: (trip.treads[i] ??= newTread()),
      seed: trip.seed !== undefined ? trip.seed + i * 3.3 : passengerSeed(trip.passenger, i),
      ...(trip.look ?? (i ? {} : traits[trip.passenger])),
      activity: u > 0.7 || stepping ? null : i ? 'phone' : null,
      inside: u > 0.5,
      reachDoor: i ? 0 : Math.min(phase(u, -0.45, -0.1), 1 - phase(u, 0.2, 0.5)),
      waving: !i && waiting && !trip.onboard,
      step: (trip.onboard ? 1 - walk : walk) * distance(start, door) * 5,
    }
  })
}
