import { slope, pavement } from './terrain.js'
import { roundCorners, pavementDepth } from './corners.js'
export const tile = 128
export const key = (x, z) => Math.floor(x / tile) * 1000 + Math.floor(z / tile)
export const clamp = (x, min, max) => Math.max(min, Math.min(max, x))
export const lerp = (a, b, t) => a + (b - a) * t
export const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a))
export const locationOf = ({ x, z }) => ({ lat: -33.427 - z / 110930, lng: -70.61 + x / 92970 })

export function randomSource(seed) {
  return () => ((seed = (Math.imul(1664525, seed) + 1013904223) | 0) >>> 0) / 4294967296
}

export function streetNetwork(roads, busLanes = {}) {
  const cells = new Map()
  const segments = []
  const morningLanes = []
  for (const [road, [name, lanes, path, oneWay = 0, limit = 0]] of roads.entries()) {
    const laneWidth = lanes >= 4 ? 3.1 : lanes === 3 ? 3.4 : 3.74
    let start = 0
    for (let i = 1; i < path.length; i++) {
      const [x, z] = path[i - 1],
        [u, v] = path[i]
      const length = Math.hypot(u - x, v - z)
      if (!length) continue
      const dx = (u - x) / length,
        dz = (v - z) / length
      const s = {
        x,
        z,
        u,
        v,
        dx,
        dz,
        length,
        name,
        oneWay,
        limit: limit || 50,
        lanes,
        road,
        laneWidth,
        busMask: Math.abs(busLanes[road]?.[i - 1] ?? 0),
        width: (lanes * laneWidth) / 2,
        yaw: Math.atan2(dx, -dz),
        start,
        path,
      }
      if (busLanes[road]?.[i - 1] < 0) morningLanes.push(s)
      segments.push(s)
      start += length
      for (
        let a = Math.floor((Math.min(x, u) - 25) / tile);
        a <= Math.floor((Math.max(x, u) + 25) / tile);
        a++
      ) {
        for (
          let b = Math.floor((Math.min(z, v) - 25) / tile);
          b <= Math.floor((Math.max(z, v) + 25) / tile);
          b++
        ) {
          const k = a * 1000 + b
          if (!cells.has(k)) cells.set(k, [])
          cells.get(k).push(s)
        }
      }
    }
  }

  function closest(x, z, ignore, byEdge = false, heading) {
    let best = Infinity,
      result
    for (const s of cells.get(key(x, z)) || []) {
      if (s === ignore) continue
      const t = clamp((x - s.x) * s.dx + (z - s.z) * s.dz, 0, s.length)
      const rx = x - s.x - t * s.dx,
        rz = z - s.z - t * s.dz
      const distance = Math.sqrt(rx * rx + rz * rz)
      const penalty = heading === undefined ? 0 : 4 * (1 - Math.abs(Math.cos(heading - s.yaw)))
      const score = distance - (byEdge ? s.width : 0) + penalty
      if (score < best) {
        result = { s, rx, rz, distance, edge: distance - s.width }
        best = score
      }
    }
    return result
  }
  function nearest(x, z, heading) {
    const direct = closest(x, z, null, false, heading)
    if (direct) return direct
    for (let ring = 1; ring < 30; ring++) {
      let best
      for (let i = -ring; i <= ring; i++)
        for (let j = -ring; j <= ring; j++)
          for (const s of cells.get(key(x + i * tile, z + j * tile)) || []) {
            const t = clamp((x - s.x) * s.dx + (z - s.z) * s.dz, 0, s.length)
            const rx = x - s.x - t * s.dx,
              rz = z - s.z - t * s.dz
            const distance = Math.hypot(rx, rz)
            if (!best || distance < best.distance) best = { s, rx, rz, distance, edge: distance - s.width }
          }
      if (best) return best
    }
  }
  roundCorners(segments, closest)
  let rushHour
  function updateBusLanes(hour) {
    const active = hour >= 7.5 && hour < 10
    if (active === rushHour) return
    rushHour = active
    for (const s of morningLanes) s.busLaneOpen = !active
  }
  return { segments, closest, nearest, cells, updateBusLanes }
}

export function spawn(network) {
  const { s, rx, rz } = network.closest(-535, -34)
  return {
    x: -535 - rx - (s.laneWidth / 2) * s.dz,
    z: -34 - rz + (s.laneWidth / 2) * s.dx,
    yaw: s.yaw,
    speed: 0,
    lift: 0,
    pitch: 0,
    steer: 0,
    street: s.name,
    limit: s.limit,
    brake: false,
    signal: 0,
    blinkTime: 0,
    turning: false,
    reverse: false,
    damage: 0,
    dents: [0, 0, 0, 0],
    shake: 0,
    boost: false,
    pedal: 0,
    tilt: 0,
    drift: 0,
    spin: 0,
    bank: 0,
    ride: 0,
    rideSpeed: 0,
    ridePitch: 0,
    rideRoll: 0,
    climbed: false,
    skid: false,
    onSidewalk: false,
    onGrass: false,
  }
}

function approach(a, b, step) {
  return a + clamp(b - a, -step, step)
}

export function toggleSignal(car, direction) {
  car.signal = car.signal === direction ? 0 : direction
  car.blinkTime = 0
  car.turning = false
  car.signalYaw = car.yaw
}

export function blinking(car, side) {
  return (car.signal === side || car.signal === 2) && car.blinkTime < 0.36
}

export function waterDepth(x,z){
  const u=x/26,v=z/26
  const i=Math.floor(u),j=Math.floor(v)
  const seed=Math.abs(Math.sin(i*12.31+j*54.7))
  const a=(u-i-.5)*26,b=(v-j-.5)*26
  return seed>.68?clamp(1-a*a/14-b*b/6,0,1):0
}

export function drive(car, network, keys, dt) {
  const water=(car.wet??0)*waterDepth(car.x,car.z)
  car.aquaplaning=water*clamp((Math.abs(car.speed)-12)/7,0,1)
  const throttle =
    car.damage >= 100||car.fuel===0
      ? 0
      : Number(keys.has('KeyW') || keys.has('ArrowUp')) - Number(keys.has('KeyS') || keys.has('ArrowDown'))
  const steering =
    Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft'))
  car.brake = keys.has('Space') || throttle * car.speed < 0
  car.steer = approach(car.steer, steering, dt * (steering ? 3.2 : 5.5))
  car.boost = (keys.has('ShiftLeft') || keys.has('ShiftRight')) && Boolean(throttle || car.brake)
  const pedal = car.brake ? -1 : Math.abs(throttle)
  const gravity = 9.81 * slope(car, car.yaw)
  const previous = (car.pedal || 0) * pedal > 0 ? car.pedal : 0
  car.pedal = approach(previous, pedal, dt * (car.boost ? 10 : car.brake ? 8 : 3))
  if (car.brake || !throttle) {
    const braking = (car.boost ? 13.5 : keys.has('Space') ? 8.2 : 6.8) * (1 - 0.22 * (car.wet ?? 0))*(1-.78*car.aquaplaning)
    const resistance = 0.81 + Math.abs(car.speed) * 0.045
    const force = car.brake ? braking * (0.3 - 0.7 * car.pedal) : resistance
    car.speed = approach(car.speed, 0, dt * (force + Math.sign(car.speed) * gravity))
  } else {
    const { thrust, top } = car.engine ?? { thrust: 1, top: 26 }
    const power = 1 - (car.damage || 0) * 0.005
    const acceleration = throttle > 0 ? (car.boost ? 6.1 : 3.25) * power * thrust : car.boost ? 3.6 : 2.15
    car.speed = approach(
      car.speed,
      throttle > 0 ? top * power : -7,
      dt * (acceleration - Math.sign(throttle) * gravity) * (0.2 + 0.8 * car.pedal),
    )
  }
  const load = car.pedal * Math.sign(car.speed) * Math.min(1, Math.abs(car.speed) / 2)
  car.tilt = lerp(car.tilt || 0, load * (car.boost ? 0.022 : 0.012), 1 - Math.exp(-dt * 6))
  if (car.speed) car.reverse = car.speed < 0 && (car.reverse || throttle < 0)
  else if (!throttle) car.reverse = false
  steerBody(car, keys.has('Space'), dt)
  if (car.signal) {
    car.blinkTime = (car.blinkTime + dt) % 0.72
    if (car.signal !== 2) {
      if (angle(car.yaw - car.signalYaw) * car.signal > 0.48) car.turning = true
      if (car.turning && Math.abs(car.steer) < 0.15) toggleSignal(car, 0)
    }
  }
  car.shake = Math.max(0, (car.shake || 0) - dt * 2.8)
  readStreet(car, network)
  return rollOverCurb(car, network, dt)
}

const asphaltGrip = 9.2
const grassGrip = 5.6
const wheelbase = 1.2
const track = 0.62

function steerBody(car, handbrake, dt) {
  const grip = (car.onGrass ? grassGrip : asphaltGrip) * (1 - 0.3 * (car.wet ?? 0))*(1-.87*car.aquaplaning)
  const desired = (car.speed * car.steer * 0.225) / (1 + 0.013 * car.speed ** 2)
  const limit = (grip * 1.12) / Math.max(1, Math.abs(car.speed))
  const turnRate = clamp(desired, -limit, limit)*(1-.75*car.aquaplaning)
  car.spin = (car.spin || 0) * Math.exp(-dt * 2.6)
  const turn = (turnRate + car.spin) * dt
  car.yaw += turn
  const forward = car.speed,
    sideways = car.drift || 0
  car.speed = forward * Math.cos(turn) + sideways * Math.sin(turn)
  const slide = sideways * Math.cos(turn) - forward * Math.sin(turn)
  const sliding = handbrake && Math.abs(car.speed) > 5
  car.drift = approach(slide, 0, dt * (sliding ? grip * 0.42 : grip))
  car.skid = Math.abs(car.drift) > 1.1 || (sliding && Math.abs(car.speed) > 6)
  car.bank = lerp(car.bank || 0, clamp(turnRate * car.speed, -10, 10) * 0.0062, 1 - Math.exp(-dt * 7))
  car.dx = Math.sin(car.yaw)
  car.dz = -Math.cos(car.yaw)
  car.x += (car.dx * car.speed - car.dz * car.drift) * dt
  car.z += (car.dz * car.speed + car.dx * car.drift) * dt
}

function readStreet(car, network) {
  const { near, depth } = pavementDepth(network, car)
  car.segment = near?.s
  car.onForecourt = depth > 0.1 && !!network.forecourt?.(car)
  car.onSidewalk = depth > 0.1 && !car.onForecourt
  car.onGrass = depth > 3.35 && !car.onForecourt
  car.wrongWay = false
  if (!near) return
  car.street = near.s.name || car.street
  car.limit = near.s.limit
  car.wrongWay = depth < 0.5 && near.s.oneWay * (near.s.dx * car.dx + near.s.dz * car.dz) < -0.7
}

const curbHeight = (depth, paved) => (depth <= 0 ? 0 : depth < 3.35 || paved ? pavement : 0.06)

function rollOverCurb(car, network, dt) {
  const wheels = [1, -1].map((end) =>
    [-1, 1].map((side) =>
      pavementDepth(network, {
        x: car.x + car.dx * wheelbase * end - car.dz * track * side,
        z: car.z + car.dz * wheelbase * end + car.dx * track * side,
      }),
    ),
  )
  const [[frontLeft, frontRight], [rearLeft, rearRight]] = wheels.map((axle) =>
    axle.map(({ depth }) => curbHeight(depth, car.onForecourt)),
  )
  const height = (frontLeft + frontRight + rearLeft + rearRight) / 4
  const pitch = (frontLeft + frontRight - rearLeft - rearRight) / (4 * wheelbase)
  const roll = (frontRight + rearRight - frontLeft - rearLeft) / (4 * track)
  const settle = 1 - Math.exp(-dt * 22)
  car.rideSpeed = (car.rideSpeed || 0) + (240 * (height - (car.ride || 0)) - 17 * (car.rideSpeed || 0)) * dt
  car.ride = Math.max(height - 0.04, (car.ride || 0) + car.rideSpeed * dt)
  car.ridePitch = lerp(car.ridePitch || 0, pitch, settle)
  car.rideRoll = lerp(car.rideRoll || 0, roll, settle)

  const leading = car.speed < 0 ? 1 : 0
  const contact = wheels[leading].reduce((a, b) => (a.depth > b.depth ? a : b))
  const climbed = contact.depth > 0
  const justClimbed = climbed && !car.climbed
  car.climbed = climbed
  if (!justClimbed || contact.depth > 3.35 || car.onForecourt || network.forecourt?.(car, 1.5)) return
  const forward = car.dx * contact.nx + car.dz * contact.nz
  const force = forward * car.speed
  if (force <= 0) return
  car.rideSpeed += Math.min(1.5, force * 0.11)
  car.speed *= 1 - 0.16 * forward ** 2
  car.thud = (car.thud || 0) + 1
  if (force > 4.2 && Math.abs(forward) > 0.32)
    return { actor: 'curb', force, side: contact.nx * -car.dz + contact.nz * car.dx, forward }
}

export const views = ['Seguimiento', 'Conductor', 'Aérea']
export function perspective(index, back, speed, aspect, rig = { back: 0, height: 0, seat: 0 }) {
  const distance = back ? -1 : 1
  const narrow = Math.max(1, 1.28 / aspect)
  switch (index) {
    case 1:
      return {
        z: 0.32,
        x: -0.37,
        height: 1.27 + rig.seat,
        pitch: back ? 0.065 : 0.085,
        fov: clamp((Math.atan(1.5 / aspect) * 360) / Math.PI, 62, 86),
        back,
      }
    case 2:
      return { z: distance * (9 + rig.back * 0.5), height: 16 + rig.back, x: 0, pitch: 1.03, fov: 53, back }
    default:
      return {
        z: distance * (2 + 5 * narrow + rig.back),
        x: 0,
        height: 1.98 * narrow + rig.height,
        pitch: 0.093,
        fov: 49 + Math.abs(speed) * 0.21,
        back,
      }
  }
}
