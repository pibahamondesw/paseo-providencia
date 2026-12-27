import { pavement } from './terrain.js'
import { clamp, key, lerp, randomSource, tile } from './drive.js'
import { across, along, cycleTime, distance, pedestrianPhase, point } from './rules.js'
import { canCrossInTime, waitToCross, walker } from './people.js'
import { sidewalkNetwork, spotOn } from './sidewalks.js'
import { metroSize } from './places.js'
import { doorLook } from './doors.js'

const lawn = 0.11
const toPoint = ([x, z]) => ({ x, z })

function sidewalkPeople(walkways, s, enlist) {
  if (s.length < 17) return
  const random = randomSource(Math.round(s.x * 177 + s.z * 11))
  for (const side of [-1, 1]) {
    if (random() > 0.75) continue
    const sidewalk = walkways.at(s, side)
    if (!sidewalk) continue
    const count = Math.min(3, 1 + Math.floor((s.length - 12) / 34))
    for (let i = 0; i < count; i++) {
      const seed = random() * 100,
        pace = random()
      enlist(`walk:${s.x},${s.z},${s.u},${s.v}:${side}:${i}`, () => {
        const senior = seed % 1 < 0.12,
          runner = seed % 1 > 0.94
        return walker(sidewalk.path, {
          walkways,
          sidewalk,
          seed: seed + i * 0.001,
          senior,
          runner,
          speed: senior ? 0.75 : runner ? 2.7 : 1.05 + pace * 0.5,
          travelled: ((seed * 7.7) % 1) * sidewalk.length,
          direction: seed % 2 < 1 ? -1 : 1,
          keepRight: 0.25,
          ground: pavement,
          dog: !senior && !runner && (seed * 5.3) % 1 < 0.1,
        })
      })
    }
    if (random() < 0.5) strollingGroup(walkways, sidewalk, random, enlist)
  }
}

function crossingPeople(walkways, marks, time, enlist) {
  for (const m of marks) {
    if (!m.paint || m.type === 'bump' || m.type === 'exit') continue
    const seed = Math.abs(m.x * 2 + m.z)
    const lit = m.type === 'light'
    if (!lit && seed % 3 > 1) continue
    for (const side of lit ? [-1, 1] : [1]) {
      const curb = point(m, 0, -side * (m.width + 0.92))
      const sidewalk = walkways.near(curb, m.s)?.sidewalk
      const crossing = sidewalk && walkways.crossings(sidewalk).find((c) => c.mark === m)
      if (!crossing) continue
      enlist(`cross:${m.x},${m.z},${m.yaw}:${side}`, () =>
        crossingPerson(walkways, sidewalk, crossing, seed, time),
      )
    }
  }
}

function crossingPerson(walkways, sidewalk, crossing, seed, time) {
  const { mark: m, heading: side, travelled } = crossing
  const roll = Math.floor(seed * 7 + side * 1.5) % 7
  const kind = roll === 0 && !canCrossInTime({ senior: true }, m) ? 2 : roll
  const pace = kind === 0 ? 0.75 + (seed % 0.26) : kind === 1 ? 2.55 + (seed % 0.87) : 1.22 + (seed % 0.66)
  const span = m.width + 0.92
  const person = walker(sidewalk.path, {
    walkways,
    sidewalk,
    travelled,
    direction: seed % 2 < 1 ? -1 : 1,
    senior: kind === 0,
    runner: kind === 1,
    seed: seed + side,
    speed: m.type === 'light' ? Math.max(pace, (2 * span) / 14.6) : pace,
    keepRight: 0.25,
    ground: pavement,
  })
  waitToCross(person, crossing)
  person.slip = { x: 0, z: 0 }
  person.ready = time + (seed % 9)
  person.yaw = Math.atan2(-m.dz * side, -m.dx * side)
  person.dx = Math.sin(person.yaw)
  person.dz = -Math.cos(person.yaw)
  const remaining = (31 - cycleTime(m, time)) * person.speed
  if (m.type === 'light' && pedestrianPhase(m, time) !== 'red' && remaining > 0 && remaining < 2 * span) {
    person.crossing = true
    person.velocity = person.speed
    person.offset = side * (span - remaining)
  }
  return Object.assign(person, point(m, person.track, person.offset))
}

const groups = [
  [
    { holding: 1, female: true },
    { holding: -1, female: false },
  ],
  [
    { holding: 1, female: true, age: 'adult' },
    { female: false, age: 'adult' },
    { child: true, holding: -1, behind: -0.1, o: 0.14 },
  ],
  [{ friend: true, female: true, age: 'teen' }, { age: 'teen' }, { age: 'teen', behind: 0.95, o: 0.1 }],
  [{ friend: true, female: false }, { female: false }],
  [
    { stroller: 0x44607c, female: true, age: 'adult' },
    { female: false, age: 'adult' },
  ],
  [
    { senior: true, female: true, holding: 1, activity: null },
    { senior: true, female: false, holding: -1, activity: null },
  ],
  [
    { female: true, age: 'adult', holding: 1 },
    { child: true, holding: -1 },
    { child: true, behind: 1.15, o: 0.2 },
  ],
  [{ friend: true, female: true }, { female: true }],
]

function strollingGroup(walkways, sidewalk, random, enlist) {
  const traits = groups[Math.floor(random() * groups.length)]
  const seed = random() * 100,
    at = random()
  const pace = traits.some((m) => m.senior) ? 0.72 : traits.some((m) => m.child) ? 0.95 : 1 + (seed % 1) * 0.3
  const group = { pace, members: [] }
  const friends = traits[0].friend && group
  const { s, side, length } = sidewalk
  const direction = seed % 2 < 1 ? -1 : 1
  traits.forEach(({ behind = 0, o, friend, ...trait }, i) => {
    enlist(`group:${s.x},${s.z},${s.u},${s.v}:${side}:${i}`, () => {
      const person = walker(sidewalk.path, {
        walkways,
        sidewalk,
        seed: seed + i * 7.31,
        speed: pace,
        direction,
        keepRight: o ?? (i ? 0.43 : -0.13),
        ground: pavement,
        group,
        friends,
        talking: i === 1 && !trait.child && !trait.holding,
        travelled: clamp(lerp(0.15, 0.85, at) * length - behind * direction, 0, length),
        ...trait,
      })
      group.members.push(person)
      group.leader ??= person
      return person
    })
  })
}

const roomToStand = 0.26
const nudges = [0, 0.8, -0.8, 1.6, -1.6, 2.4, -2.4, 3.2, -3.2]
const settledSpots = new WeakMap()

const isOpen = (places, p) =>
  places.streetEdge(p.x, p.z) > 0.5 &&
  !places.isBlocked(p, roomToStand) &&
  !places.propsNear(p, 1).some((prop) => distance(prop, p) < prop.reach + roomToStand)

function openSpot(places, id, spotsAt) {
  if (!places) return spotsAt(0, 0)
  if (!settledSpots.has(places)) settledSpots.set(places, new Map())
  const known = settledSpots.get(places)
  if (known.has(id)) return known.get(id)
  const candidates = nudges.flatMap((nudge) => [spotsAt(nudge, 0), spotsAt(0, nudge)])
  const open = candidates.find((spots) => spots.every((p) => isOpen(places, p))) ?? null
  known.set(id, open)
  return open
}

const circleOf = (center, seed, count) =>
  Array.from({ length: count }, (_, i) => {
    const a = seed * 6 + (i * Math.PI * 2) / count
    return { x: center.x + Math.sin(a) * 0.62, z: center.z - Math.cos(a) * 0.62 }
  })

function chattingFriends(places, id, center, seed, ground, enlist) {
  const count = 2 + (Math.floor(seed * 10) % 2)
  const circle = openSpot(places, id, (dx, dz) => circleOf({ x: center.x + dx, z: center.z + dz }, seed, count))
  if (!circle) return
  const friends = { members: [] }
  for (let i = 0; i < count; i++) {
    const a = seed * 6 + (i * Math.PI * 2) / count
    const yaw = a + Math.PI
    enlist(`chat:${id}:${i}`, () => {
      const person = walker([circle[i]], {
        seed: seed * 100 + i * 9.7,
        yaw,
        homeYaw: yaw,
        ground,
        idle: true,
        talking: true,
        activity: null,
        friends,
      })
      friends.members.push(person)
      return person
    })
  }
}

function visitors(walkways, places, k, enlist) {
  for (const door of places.entrances(k)) {
    const chance = (door.seed * 91.7) % 1
    if (door.shop && door.edge > 2.6 && (door.seed * 31.3) % 1 < 0.2)
      chattingFriends(
        places,
        door.x + ',' + door.z,
        point(door, Math.min(1.5, door.edge - 1.2), 1.9),
        door.seed,
        pavement,
        enlist,
      )
    if (chance > (door.shop ? 0.75 : 0.16)) continue
    if (door.edge < 1.4 || door.edge > 14) continue
    const threshold = point(door, door.edge - 0.98)
    if (!(walkways.near(threshold, door.s)?.distance < 1.6)) continue
    enlist(`visit:${door.x},${door.z}`, () =>
      walker([point(door, -0.35), threshold], {
        walkways,
        seed: door.seed * 100,
        speed: 1.1 + door.seed * 0.4,
        keepRight: 0.25,
        visits: true,
        door: { x: door.x, z: door.z, yaw: Math.atan2(door.dx, -door.dz), street: door.s, look: doorLook(door, places.signOf(door)) },
        hidden: true,
        pause: 0.5 + ((door.seed * 53) % 40),
        ground: pavement,
      }),
    )
  }
}

function parkPeople(places, k, enlist) {
  const { trails, benches, picnics, plazas } = places.garden(k)
  for (const [i, trail] of trails.entries()) {
    if (trail.length < 5) continue
    for (let j = 0; j < Math.min(3, Math.ceil(trail.length / 9)); j++) {
      const seed = Math.abs(trail[0][0] * 1.7 + trail[0][1] + j * 31) % 100
      const runner = seed % 1 < 0.3
      enlist(`trail:${k}:${i}:${j}`, () => {
        const person = walker(trail.map(toPoint), {
          seed,
          runner,
          speed: runner ? 2.7 : 0.9 + (seed % 0.5),
          direction: j % 2 ? -1 : 1,
          keepRight: 0.42,
          ground: lawn,
          dog: !runner && seed % 1 > 0.55,
        })
        person.travelled = ((seed * 3.1) % 1) * person.length
        return person
      })
    }
  }
  for (const bench of benches) {
    if (bench.seed > 0.42) continue
    const place = point(
      { x: bench.x, z: bench.z, dx: Math.sin(bench.yaw), dz: -Math.cos(bench.yaw) },
      0,
      bench.seed < 0.2 ? 0.35 : -0.35,
    )
    enlist(`bench:${bench.x},${bench.z}`, () =>
      walker([place], {
        seed: bench.seed * 100,
        seated: true,
        sit: 1,
        yaw: bench.yaw,
        homeYaw: bench.yaw,
        ground: lawn,
      }),
    )
  }
  for (const picnic of picnics) {
    if (picnic.seed > 0.5) continue
    for (const side of [-1, 1]) {
      const yaw = (-side * Math.PI) / 2
      enlist(`picnic:${picnic.x},${picnic.z}:${side}`, () =>
        walker([{ x: picnic.x + side * 0.62, z: picnic.z }], {
          seed: picnic.seed * 100 + side * 3 + 4,
          seated: true,
          sit: 1,
          onGrass: true,
          yaw,
          homeYaw: yaw,
          ground: lawn,
        }),
      )
    }
  }
  for (const plaza of plazas) {
    const spot = point(
      { x: plaza.x, z: plaza.z, dx: Math.sin(plaza.seed * 6), dz: -Math.cos(plaza.seed * 6) },
      plaza.radius - 1.3,
    )
    chattingFriends(places, plaza.x + ',' + plaza.z, spot, plaza.seed, lawn, enlist)
    if (plaza.kind !== 'gym') continue
    for (const dx of [-2.4, 2.4])
      enlist(`gym:${plaza.x},${plaza.z}:${dx}`, () =>
        walker([{ x: plaza.x + dx, z: plaza.z + 0.95 }], {
          seed: plaza.seed * 100 + dx,
          exercising: true,
          yaw: 0,
          ground: lawn,
        }),
      )
  }
}

const rushPeaks = [8, 18.5]

export function metroRiders(hour = 12) {
  if (hour < 6 || hour >= 23) return 0
  const peak = Math.max(...rushPeaks.map((at) => 1 - Math.abs(hour - at) / 1.6))
  return 2 + Math.round(Math.max(0, peak) * 5)
}

function metroRoute(walkways, places, entrance) {
  const { halfLength, depth } = metroSize
  const exit = point(entrance, halfLength + 0.9)
  const landing = walkways.near(exit, entrance.street)
  if (!landing) return null
  const curb = spotOn(landing.sidewalk, landing.travelled)
  const reach = distance(exit, curb)
  for (let t = 0; t < reach; t += 1) {
    const spot = { x: lerp(exit.x, curb.x, t / reach), z: lerp(exit.z, curb.z, t / reach) }
    if (places.isInside(spot)) return null
  }
  return {
    path: [point(entrance, -halfLength - 1.2), point(entrance, halfLength), exit, curb],
    stairs: { bottom: 1.2, top: 1.2 + 2 * halfLength, depth },
    landing,
  }
}

function metroPassengers(walkways, places, entrance, hour, enlist) {
  entrance.route ??= metroRoute(walkways, places, entrance) ?? { path: null }
  const { path, stairs, landing } = entrance.route
  if (!path) return
  for (let i = 0; i < metroRiders(hour); i++) {
    const seed = Math.abs(entrance.x * 3.1 + entrance.z + i * 17.3) % 100
    enlist(`metro:${entrance.x},${entrance.z}:${i}`, () =>
      walker(path, {
        walkways,
        seed,
        speed: 1.15 + (seed % 0.45),
        keepRight: 0.25,
        visits: true,
        stairs,
        door: { ...entrance, street: landing.sidewalk.s },
        patience: 60 + ((seed * 7) % 90),
        hidden: true,
        pause: 1 + i * 6 + (seed % 5),
        ground: pavement - stairs.depth,
      }),
    )
  }
}

function waitingForBus(stop, enlist) {
  enlist(`stop:${stop.x},${stop.z}`, () =>
    walker([point(stop, 1.5, -0.48)], {
      seed: Math.abs(stop.x),
      yaw: stop.yaw - 2.2,
      ground: pavement,
      idle: true,
      activity: 'phone',
    }),
  )
}

function streetsBeside(network, spot) {
  const reach = 55
  const nearest = new Map()
  const cells = [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => key(spot.x + i * tile, spot.z + j * tile)))
  for (const s of new Set(cells.flatMap((k) => network.cells.get(k) ?? []))) {
    if (s.length < 20 || !s.name) continue
    const far = distance(spot, point(s, clamp(along(s, spot), 0, s.length)))
    if (far < reach && far < (nearest.get(s.name)?.far ?? Infinity)) nearest.set(s.name, { s, far })
  }
  return [...nearest.values()].map(({ s }) => s)
}

const gameTrack = ([from, to]) =>
  Array.from({ length: 11 }, (_, i) => ({ x: lerp(from.x, to.x, i / 10), z: lerp(from.z, to.z, i / 10) }))

function childrenWithBall(places, walkways, { x, z, streets }, enlist) {
  for (const s of streets) {
    const spot = { x, z }
    const side = Math.sign(across(s, spot)) || 1
    if (!walkways.at(s, side)) continue
    const middle = clamp(along(s, spot), 9, s.length - 9)
    for (const [i, shift] of [-4.5, 4.5].entries()) {
      const id = `ball:${s.x},${s.z}:${side}:${i}`
      const track = openSpot(places, id, (nudge) =>
        gameTrack([-2.5, 2.5].map((t) => point(s, middle + shift + nudge * Math.sign(shift) + t, side * (s.width + 1.4)))))
      if (!track) continue
      const ends = [track[0], track.at(-1)]
      enlist(id, () =>
        walker(ends, {
          seed: (Math.abs(ends[0].x * 1.3 + ends[0].z) + i * 13.7) % 100,
          child: true,
          playsBall: true,
          speed: 1.3,
          travelled: 2.5,
          direction: i ? 1 : -1,
          ground: pavement,
        }),
      )
    }
  }
}

const residentTraits = ({ seed, child, playsBall, senior, runner, dog, stride, tread, look, female, age, speed }) => ({
  tread,
  velocity: Math.min(speed, 1.5),
  playsBall,
  female,
  age,
  seed,
  child,
  senior,
  runner,
  dog,
  stride,
  look,
  speed: child ? 1.5 : 1.25,
})

const farewell = 190
const sight = 126

export function crowd(network, places, stops = [], playgrounds = []) {
  const walkways = sidewalkNetwork(network, places?.channel)
  const playAreas = playgrounds.map(toPoint)
  const members = new Map()
  const gone = new Set()
  let settled = 0,
    started = false
  return {
    around(car, cells, marks, time, hour) {
      for (const [id, person] of members) if (distance(person, car) > farewell) members.delete(id)
      const enlist = (id, create) => {
        if (gone.has(id) || members.has(id)) return
        const person = Object.assign(create(), { id })
        const away = distance(person, car)
        if (away < farewell && (!started || away > sight || person.hidden)) members.set(id, person)
      }
      crossingPeople(walkways, marks, time, enlist)
      const segments = new Set(cells.flatMap((k) => network.cells.get(k) ?? []))
      for (const s of segments) sidewalkPeople(walkways, s, enlist)
      if (places)
        for (const k of cells) {
          visitors(walkways, places, k, enlist)
          parkPeople(places, k, enlist)
        }
      for (const stop of stops) if (distance(stop, car) < 260) waitingForBus(stop, enlist)
      for (const entrance of places?.metro ?? [])
        if (distance(entrance, car) < 160) metroPassengers(walkways, places, entrance, hour, enlist)
      if (places)
        for (const area of playAreas) {
          if (distance(car, area) > farewell) continue
          area.streets ??= streetsBeside(network, area)
          childrenWithBall(places, walkways, area, enlist)
        }
      started = true
      return [...members.values()]
    },
    settle(person, s) {
      const traits = {
        ...residentTraits(person),
        id: `settled:${settled++}`,
        walkways,
        direction: person.seed % 2 < 1 ? -1 : 1,
        ground: pavement,
        keepRight: 0.25,
      }
      const landing = walkways.near(person, s)
      const resident = landing
        ? walker(landing.sidewalk.path, { ...traits, ...landing })
        : walker([{ x: person.x, z: person.z }], { ...traits, idle: true })
      resident.slip = { x: person.x - resident.x, z: person.z - resident.z }
      resident.yaw = person.yaw
      Object.assign(resident, { x: person.x, z: person.z })
      members.set(resident.id, resident)
      return resident
    },
    remove(person) {
      gone.add(person.id)
      members.delete(person.id)
      const friends = person.friends?.members
      if (friends && person.friends !== person.group) friends.splice(friends.indexOf(person), 1)
      const companions = person.group?.members
      if (companions) companions.splice(companions.indexOf(person), 1)
      if (person.group?.leader === person) person.group.leader = companions[0]
    },
    reset() {
      members.clear()
      gone.clear()
      started = false
    },
  }
}
