import * as T from 'three'
import { angle, clamp, lerp, randomSource } from './drive.js'
import { distance } from './rules.js'

const plumages = [
  { body: 0x7d8592, wing: 0xa2a9b4, bars: 0x33363d, head: 0x4d5663, neck: 0x3f6f62 },
  { body: 0x6c7480, wing: 0x7b838f, bars: 0x2b2e35, head: 0x414955, neck: 0x5b4a72 },
  { body: 0x7d8592, wing: 0x99a1ad, bars: 0x33363d, head: 0x4d5663, neck: 0x3f6f62 },
  { body: 0x3b3e45, wing: 0x44474f, bars: 0x26282d, head: 0x2d3036, neck: 0x35584f },
  { body: 0x9b7059, wing: 0xb58c73, bars: 0x6b4736, head: 0x7c5443, neck: 0x8a5a55 },
  { body: 0xe3e0da, wing: 0xefece6, bars: 0xc9c5bd, head: 0xe9e6e0, neck: 0xd6d8d2 },
  { body: 0x858c97, wing: 0xe2e0dc, bars: 0x4a4d55, head: 0x565e6a, neck: 0x47705f },
]
const strollPace = 0.42
const hurryPace = 1.15
const gravity = 9.8

export function flockSize(random) {
  const roll = random()
  return roll < 0.2 ? 1 + Math.floor(random() * 2) : roll < 0.75 ? 3 + Math.floor(random() * 6) : 9 + Math.floor(random() * 8)
}

export function pigeon(spot, random, home = null) {
  const yaw = random() * Math.PI * 2
  return {
    x: spot.x,
    z: spot.z,
    yaw,
    dx: Math.sin(yaw),
    dz: -Math.cos(yaw),
    pigeon: true,
    seed: random() * 100,
    build: 0.92 + random() * 0.17,
    nerve: random(),
    home,
    lift: 0,
    climb: 0,
    pace: 0,
    walked: random() * 4,
    flap: random() * 6,
    beat: 0,
    bank: 0,
    pitch: 0,
    mood: 'peck',
    until: random() * 3,
    random,
  }
}

function changeMood(bird, time) {
  const { random, home } = bird
  const roll = random()
  bird.mood = roll < 0.45 ? 'peck' : roll < 0.84 ? 'stroll' : roll < 0.95 ? 'look' : 'preen'
  bird.until = time + (bird.mood === 'stroll' ? 0.8 + random() * 2.6 : 1 + random() * 3.4)
  const strayed = home && distance(bird, home) > home.radius
  bird.goal = strayed ? Math.atan2(home.x - bird.x, bird.z - home.z) + (random() - 0.5) * 0.7 : bird.yaw + (random() - 0.5) * 2.4
}

function face(bird, goal, quickness, dt) {
  bird.yaw += angle(goal - bird.yaw) * (1 - Math.exp(-dt * quickness))
  bird.dx = Math.sin(bird.yaw)
  bird.dz = -Math.cos(bird.yaw)
}

function forage(bird, threat, peers, time, dt) {
  if (time > bird.until) changeMood(bird, time)
  const wary = threat && threat.distance < threat.reach * 1.7
  if (wary) bird.goal = Math.atan2(bird.x - threat.x, threat.z - bird.z)
  for (const other of peers) {
    if (other === bird || other.start !== undefined) continue
    const far = distance(bird, other)
    if (far > 0.27 || far < 0.001) continue
    bird.goal = Math.atan2(bird.x - other.x, other.z - bird.z)
    bird.x += ((bird.x - other.x) / far) * dt * 0.3
    bird.z += ((bird.z - other.z) / far) * dt * 0.3
  }
  const wanted = wary ? hurryPace : bird.mood === 'stroll' ? strollPace * (0.8 + bird.nerve * 0.5) : 0
  bird.pace += clamp(wanted - bird.pace, -dt * 4, dt * 3)
  if (bird.pace > 0.02 && bird.goal !== undefined) face(bird, bird.goal, 4, dt)
  bird.x += bird.dx * bird.pace * dt
  bird.z += bird.dz * bird.pace * dt
  bird.walked += bird.pace * dt
}

function takeOff(bird, threat, time) {
  const { random } = bird
  const away = Math.atan2(bird.x - threat.x, threat.z - bird.z)
  bird.start = time
  bird.climb = 1.5 + random() * 1.1
  bird.airspeed = 1.2 + bird.pace
  bird.top = 5 + random() * 8
  bird.cruise = 8 + random() * 3.5
  bird.heading = away + (random() - 0.5) * 1.5
  bird.veer = (random() < 0.5 ? -1 : 1) * (0.12 + random() * 0.4)
  bird.landing = bird.home ? time + 8 + random() * 11 : Infinity
  if (!bird.home) return
  const a = random() * Math.PI * 2, r = bird.home.radius * (0.45 + random() * 0.5)
  bird.perch = { x: bird.home.x + Math.cos(a) * r, z: bird.home.z + Math.sin(a) * r }
}

const wingbeat = 7.2

function fly(bird, time, dt) {
  const { home } = bird
  const flying = time - bird.start
  const settling = home && time > bird.landing
  if (settling) {
    if (distance(bird, bird.perch) > 2) bird.heading = Math.atan2(bird.perch.x - bird.x, bird.z - bird.perch.z)
  } else {
    bird.heading += bird.veer * dt * clamp(flying - 0.8, 0, 1)
    if (home && distance(bird, home) > 32) bird.heading = Math.atan2(home.x - bird.x, bird.z - home.z)
  }
  const turn = angle(bird.heading - bird.yaw)
  const rate = clamp(turn * 2.4, -2.1, 2.1)
  bird.yaw += rate * dt
  bird.dx = Math.sin(bird.yaw)
  bird.dz = -Math.cos(bird.yaw)
  bird.bank += (clamp((-rate * bird.airspeed) / gravity, -0.85, 0.85) - bird.bank) * (1 - Math.exp(-dt * 6))
  const near = settling ? clamp(distance(bird, bird.perch) / 14, 0, 1) : 1
  const speed = lerp(1.7, bird.cruise, settling ? near : clamp(flying / 1.9, 0, 1))
  bird.airspeed += clamp(speed - bird.airspeed, -dt * 6, dt * 5.5)
  const height = settling ? Math.max(0, near - 0.12) * 7 - 0.3 : bird.top
  const climb = clamp((height - bird.lift) * 0.9, -2.1, flying < 1.4 ? 4.4 : 2.2)
  bird.climb += clamp(climb - bird.climb, -dt * 5, dt * 9)
  bird.lift = Math.max(0, bird.lift + bird.climb * dt)
  const rising = bird.climb > 0.5 || flying < 1.5 || (settling && near < 0.5)
  const gliding = !rising && Math.sin(time * 0.9 + bird.seed) > 0.25
  bird.beat += ((gliding ? 0 : 1) - bird.beat) * (1 - Math.exp(-dt * 7))
  bird.flap += dt * wingbeat * (rising ? 1.2 : 0.86) * Math.PI * 2 * Math.max(0.05, bird.beat)
  const flare = settling && near < 0.4 ? 0.6 : 0
  bird.pitch += (clamp(bird.climb * 0.13, -0.3, 0.62) + flare - bird.pitch) * (1 - Math.exp(-dt * 5))
  bird.x += bird.dx * bird.airspeed * dt
  bird.z += bird.dz * bird.airspeed * dt
  if (!settling || bird.lift > 0.03 || near > 0.5) return
  Object.assign(bird, { start: undefined, alarm: undefined, lift: 0, bank: 0, pitch: 0, pace: 0.5, mood: 'look', until: time + 1 })
}

export function updatePigeon(bird, { threat, peers, time, dt }) {
  if (bird.start !== undefined) return fly(bird, time, dt)
  if (threat && threat.distance < threat.reach + bird.nerve * 1.6) bird.alarm ??= time + bird.nerve * 0.42
  if (bird.alarm === undefined) {
    const startled = peers.some((other) => other.start !== undefined && time - other.start < 0.6 && distance(other, bird) < 1.6)
    if (startled && bird.nerve < 0.8) bird.alarm = time + 0.08 + bird.nerve * 0.35
  }
  if (bird.alarm !== undefined && time >= bird.alarm) return takeOff(bird, threat ?? { x: bird.x - bird.dx, z: bird.z - bird.dz }, time)
  forage(bird, threat, peers, time, dt)
}

export function plazaFlocks() {
  const flocks = new Map()
  return (plaza, car, time) => {
    let flock = flocks.get(plaza)
    if (!flock) {
      const random = randomSource(Math.round(plaza.x * 31 + plaza.z * 7))
      const home = { x: plaza.x, z: plaza.z, radius: plaza.radius * 0.85 }
      const center = { a: random() * 6.3, r: plaza.radius * (0.5 + random() * 0.25) }
      const birds = Array.from({ length: flockSize(random) + 2 }, () => {
        const a = center.a + (random() - 0.5) * 1.6, r = center.r + (random() - 0.5) * 1.6
        return pigeon({ x: plaza.x + Math.cos(a) * r, z: plaza.z + Math.sin(a) * r }, random, home)
      })
      flock = { birds, time }
      flocks.set(plaza, flock)
    }
    const dt = clamp(time - flock.time, 0, 0.1)
    flock.time = time
    if (!dt) return flock.birds
    const moving = Math.abs(car.speed) > 1
    for (const bird of flock.birds) {
      const threat = { x: car.x, z: car.z, distance: distance(car, bird), reach: moving ? 6.5 + Math.abs(car.speed) * 0.35 : 3 }
      updatePigeon(bird, { threat, peers: flock.birds, time, dt })
    }
    return flock.birds
  }
}

function plump() {
  const rings = [[-0.19, 0.012, 0.02], [-0.155, 0.045, 0.026], [-0.09, 0.066, 0.012], [-0.01, 0.07, 0], [0.07, 0.056, 0.008], [0.14, 0.03, 0.022], [0.17, 0.012, 0.028]]
  const positions = [], indices = []
  for (const [i, [z, r, y]] of rings.entries())
    for (let j = 0; j < 9; j++) {
      const a = (j / 9) * Math.PI * 2
      positions.push(Math.cos(a) * r, y + Math.sin(a) * r * 0.96, z)
      if (!i) continue
      const here = i * 9 + j, next = i * 9 + ((j + 1) % 9)
      indices.push(here - 9, next - 9, here, here, next - 9, next)
    }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

function feather(outline) {
  const shape = new T.Shape(outline.map(([x, y]) => new T.Vector2(x, y)))
  return new T.ExtrudeGeometry(shape, { depth: 0.006, bevelEnabled: false }).rotateX(Math.PI / 2)
}

const armWing = () => feather([[0, -0.055], [0.15, -0.07], [0.15, 0.06], [0, 0.075]])
const handWing = () => feather([[0, -0.07], [0.09, -0.05], [0.2, 0.035], [0.17, 0.062], [0.08, 0.07], [0, 0.06]])
const fan = () => feather([[-0.02, 0], [0.02, 0], [0.062, 0.12], [0, 0.135], [-0.062, 0.12]])

export function pigeonArtist({ batch, bead, orb, root }) {
  const body = batch(plump(), 192)
  const arm = batch(armWing(), 256, new T.MeshLambertMaterial({ side: T.DoubleSide }))
  const hand = batch(handWing(), 256, new T.MeshLambertMaterial({ side: T.DoubleSide }))
  const tail = batch(fan(), 192, new T.MeshLambertMaterial({ side: T.DoubleSide }))

  function wings({ flap, beat }, { wing, body }) {
    const swing = Math.sin(flap)
    const lift = lerp(0.12, 0.18 + swing * 0.82, beat)
    const fold = lerp(0.05, -0.1 + Math.cos(flap) * 0.55, beat)
    const sweep = lerp(0.12, Math.max(0, Math.cos(flap)) * 0.35, beat)
    for (const side of [-1, 1]) {
      const reach = 0.15 * Math.cos(lift), rise = 0.15 * Math.sin(lift)
      arm(wing, side * 0.04, 0.145, -0.02, side, 1, 1, 0, 0, side * lift)
      hand(body, side * (0.04 + reach), 0.145 + rise, -0.02, side, 1, 1, 0, -side * sweep, side * (lift + fold))
    }
  }

  function foldedWings({ wing, bars }) {
    for (const side of [-1, 1]) {
      orb(wing, side * 0.05, 0.132, 0.022, 0.05, 0.1, 0.225, 0.22)
      bead(bars, side * 0.066, 0.118, 0.066, 0.028, 0.07, 0.018, 0.5)
      bead(bars, side * 0.064, 0.112, 0.094, 0.026, 0.056, 0.016, 0.5)
      bead(bars, side * 0.03, 0.104, 0.135, 0.026, 0.026, 0.12, 0.3)
    }
  }

  function legs({ walked, pace }) {
    const swing = clamp(pace / strollPace, 0, 1)
    for (const side of [-1, 1]) {
      const phase = walked * 22 + (side > 0 ? 0 : Math.PI)
      const step = Math.sin(phase) * 0.028 * swing
      const raise = Math.max(0, Math.cos(phase)) * 0.018 * swing
      bead(0xb7565a, side * 0.026, 0.038 + raise * 0.6, step * 0.5, 0.013, 0.076, 0.013, -step * 9)
      bead(0xb7565a, side * 0.026, 0.006 + raise, step - 0.012, 0.03, 0.011, 0.05)
    }
  }

  function headOf(bird, colors, time, near) {
    const { mood, walked, pace, seed, start } = bird
    const flying = start !== undefined
    const thrust = flying ? -0.02 : pace > 0.05 ? -0.026 * (((walked * 7) % 1) < 0.62 ? 1 - ((walked * 7) % 1) / 0.62 : (((walked * 7) % 1) - 0.62) / 0.38) : 0
    const bout = Math.sin(time * 0.8 + seed) > -0.35
    const dip = !flying && mood === 'peck' && pace < 0.1 && bout ? Math.max(0, Math.sin(time * 7.5 + seed * 3)) ** 0.6 : 0
    const preen = !flying && mood === 'preen' ? 0.7 + 0.3 * Math.sin(time * 5) : 0
    const glance = flying || dip ? 0 : Math.sign(Math.sin(time * 1.7 + seed)) * 0.045 * Number(mood === 'look')
    const x = glance + preen * 0.05
    const y = lerp(0.262, 0.045, dip) - preen * 0.055 - (flying ? 0.075 : 0)
    const z = lerp(-0.105, -0.2, dip) + thrust + preen * 0.07 - (flying ? 0.075 : 0)
    const draw = near ? orb : bead
    const chest = flying ? 0.13 : 0.15, front = -0.07
    draw(colors.neck, x * 0.5, (y + chest) / 2, (z + front) / 2 + 0.004, 0.084, Math.hypot(y - chest, z - front) + 0.045, 0.088, Math.atan2(z - front, y - chest))
    draw(colors.head, x, y, z, 0.056, 0.053, 0.066)
    bead(0x2c2a2b, x, y - 0.004 - dip * 0.02, z - 0.041, 0.014, 0.013, 0.036, dip * 1.1)
    bead(0xe4e1dc, x, y + 0.004, z - 0.03, 0.017, 0.011, 0.014)
    for (const side of [-1, 1]) bead(0xd8622c, x + side * 0.024, y + 0.005, z - 0.01, 0.01)
  }

  return (bird, time, near = true) => {
    const colors = plumages[Math.floor(bird.seed) % plumages.length]
    const flying = bird.start !== undefined
    if (flying) {
      root.rotation.x += bird.pitch
      root.rotation.z += bird.bank
      root.updateMatrix()
    }
    if (flying) body(colors.body, 0, 0.128, 0, 1)
    else body(colors.body, 0, 0.128, 0.004, 1, 1, 1, 0.24)
    const spread = flying ? 0.8 + clamp(bird.pitch, 0, 0.6) * 1.8 : 0.55
    const droop = flying ? 0.05 : 0.3, height = flying ? 0.142 : 0.108
    tail(colors.wing, 0, height, 0.11, spread, 1, 1.05, droop)
    if (near) tail(colors.bars, 0, height - 0.012, 0.137, spread * 0.98, 1, 0.9, droop)
    if (flying) wings(bird, colors)
    else {
      foldedWings(colors)
      if (near) legs(bird)
    }
    headOf(bird, colors, time, near)
  }
}
