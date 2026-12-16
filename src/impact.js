import { along, across, point } from './rules.js'
import { clamp, lerp } from './drive.js'

const bodies = {
  beetle: { mass: 820, length: 2.08, width: 0.85 },
  auto: { mass: 1250, length: 2.12, width: 0.92 },
  bus: { mass: 11500, length: 5.23, width: 1.26 },
  motorcycle: { mass: 240, length: 1.07, width: 0.42 },
  bike: { mass: 90, length: 0.92, width: 0.35 },
  walk: { mass: 75, length: 0.28, width: 0.28 },
}
const bodyOf = (a) =>
  a.body
    ? a.body
    : a.bus
      ? bodies.bus
      : a.walk
        ? bodies.walk
        : a.motorcycle
          ? bodies.motorcycle
          : a.bike
            ? bodies.bike
            : bodies.auto
const playerBody = (car) => car.body ?? bodies.beetle
const isExposed = (a) => !!(a.walk || a.bike || a.motorcycle)
const inertia = ({ mass, length, width }) => (mass * (length ** 2 + width ** 2)) / 3

export function overlaps(a, b, tolerance = 0) {
  const { length: front, width: side } = a.edge || a.body || isExposed(a) || a.bus ? bodyOf(a) : bodies.beetle
  const { length, width } = bodyOf(b)
  const cos = Math.abs(a.dx * b.dx + a.dz * b.dz)
  const sin = Math.abs(a.dx * b.dz - a.dz * b.dx)
  return (
    Math.abs(along(a, b)) + tolerance < front + length * cos + width * sin &&
    Math.abs(across(a, b)) + tolerance < side + width * cos + length * sin &&
    Math.abs(along(b, a)) + tolerance < length + front * cos + side * sin &&
    Math.abs(across(b, a)) + tolerance < width + side * cos + front * sin
  )
}

export function gapAhead(a, b) {
  const d = along(a, b)
  if (d <= 0 || d > 38) return Infinity
  const alignment = Math.abs(a.dx * b.dx + a.dz * b.dz)
  const width = b.body
    ? b.body.width
    : b.bus
      ? 1.26
      : b.walk
        ? 0.37
        : b.motorcycle
          ? 0.42
          : b.bike
            ? 0.38
            : 0.9
  const length = b.body
    ? b.body.length
    : b.bus
      ? 5.23
      : b.walk
        ? 0.37
        : b.motorcycle
          ? 1.08
          : b.bike
            ? 0.95
            : 2.15
  if (
    Math.abs(across(a, b)) >
    (a.body ? a.body.width : a.bus ? 1.28 : a.walk ? 0.32 : a.motorcycle || a.bike ? 0.42 : 0.93) +
      width +
      (length - width) * Math.sqrt(Math.max(0, 1 - alignment ** 2))
  )
    return Infinity
  return (
    d -
    (a.body ? a.body.length : a.bus ? 5.23 : a.walk ? 0.28 : a.motorcycle || a.bike ? 0.96 : 2.15) -
    lerp(width, length, alignment)
  )
}

function shallowestAxis(a, sizeA, b, sizeB) {
  const x = b.x - a.x,
    z = b.z - a.z
  let best
  for (const [nx, nz] of [
    [a.dx, a.dz],
    [-a.dz, a.dx],
    [b.dx, b.dz],
    [-b.dz, b.dx],
  ]) {
    const reach = (body, size) =>
      size.length * Math.abs(body.dx * nx + body.dz * nz) + size.width * Math.abs(body.dx * nz - body.dz * nx)
    const separation = x * nx + z * nz
    const depth = reach(a, sizeA) + reach(b, sizeB) - Math.abs(separation)
    if (depth <= 0) return
    const sign = separation < 0 ? -1 : 1
    if (!best || depth < best.depth - 1e-6) best = { nx: nx * sign, nz: nz * sign, depth }
  }
  return best
}

function corners(body, size) {
  return [-1, 1].flatMap((t) => [-1, 1].map((o) => point(body, t * size.length, o * size.width)))
}

function contactPoint(a, sizeA, b, sizeB) {
  const inside = (body, size) => (p) =>
    Math.abs(along(body, p)) <= size.length + 0.05 && Math.abs(across(body, p)) <= size.width + 0.05
  const touching = [
    ...corners(a, sizeA).filter(inside(b, sizeB)),
    ...corners(b, sizeB).filter(inside(a, sizeA)),
  ]
  if (!touching.length) return { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }
  return {
    x: touching.reduce((sum, p) => sum + p.x, 0) / touching.length,
    z: touching.reduce((sum, p) => sum + p.z, 0) / touching.length,
  }
}

function exchangeMomentum(a, b, { nx, nz, x, z }, restitution, friction) {
  const arm = (body) => ({ x: x - body.x, z: z - body.z })
  const armA = arm(a),
    armB = arm(b)
  const velocityAt = (body, r) => ({ x: body.vx - body.spin * r.z, z: body.vz + body.spin * r.x })
  const va = velocityAt(a, armA),
    vb = velocityAt(b, armB)
  const rx = va.x - vb.x,
    rz = va.z - vb.z
  const closing = rx * nx + rz * nz
  if (closing <= 0) return 0
  const resistance = (ux, uz) =>
    a.inverseMass +
    b.inverseMass +
    (armA.x * uz - armA.z * ux) ** 2 * a.inverseInertia +
    (armB.x * uz - armB.z * ux) ** 2 * b.inverseInertia
  const push = (ux, uz, impulse) => {
    a.vx -= ux * impulse * a.inverseMass
    a.vz -= uz * impulse * a.inverseMass
    a.spin -= (armA.x * uz - armA.z * ux) * impulse * a.inverseInertia
    b.vx += ux * impulse * b.inverseMass
    b.vz += uz * impulse * b.inverseMass
    b.spin += (armB.x * uz - armB.z * ux) * impulse * b.inverseInertia
  }
  const normalImpulse = ((1 + restitution) * closing) / resistance(nx, nz)
  const tx = -nz,
    tz = nx
  const rubbing = rx * tx + rz * tz
  const grip = friction * normalImpulse
  push(nx, nz, normalImpulse)
  push(tx, tz, clamp(rubbing / resistance(tx, tz), -grip, grip))
  return closing
}

function moving(body, size, vx, vz, spin) {
  return { x: body.x, z: body.z, vx, vz, spin, inverseMass: 1 / size.mass, inverseInertia: 1 / inertia(size) }
}

function carInMotion(car) {
  const drift = car.drift || 0
  return moving(
    car,
    playerBody(car),
    car.dx * car.speed - car.dz * drift,
    car.dz * car.speed + car.dx * drift,
    car.spin || 0,
  )
}

function applyMotion(car, { vx, vz, spin }) {
  const settled = (value) => (Math.abs(value) < 0.02 ? 0 : value)
  car.speed = settled(vx * car.dx + vz * car.dz)
  car.drift = settled(vz * car.dx - vx * car.dz)
  car.spin = clamp(spin, -3.2, 3.2)
}

const contactForce = (closing, mass) =>
  closing * Math.min(1, 1.3 * Math.sqrt(mass / (mass + bodies.beetle.mass)))

export function collision(car, actors) {
  if (!car.speed && !car.drift) return
  for (const actor of actors) {
    const range = (actor.bus ? 8 : 5) + playerBody(car).length - 2 + (actor.body ? actor.body.length - 2 : 0)
    if (Math.abs(car.x - actor.x) > range || Math.abs(car.z - actor.z) > range) continue
    if (actor.incident && isExposed(actor)) continue
    const size = bodyOf(actor)
    const axis = shallowestAxis(car, playerBody(car), actor, size)
    if (!axis) continue
    const touch = { ...axis, ...contactPoint(car, playerBody(car), actor, size) }
    const speed = actor.speed || 0
    const previous = actor.incident ?? { vx: actor.dx * speed, vz: actor.dz * speed, spin: 0 }
    const player = carInMotion(car)
    const other = moving(actor, size, previous.vx, previous.vz, previous.spin)
    const impactSpeed = Math.abs(car.speed)
    const closing = exchangeMomentum(player, other, touch, isExposed(actor) ? 0.05 : 0.14, 0.38)
    if (!closing) continue
    applyMotion(car, player)
    const retreat = isExposed(actor)
      ? 0
      : axis.depth * (actor.incident ? size.mass / (size.mass + playerBody(car).mass) : 1)
    car.x -= axis.nx * retreat
    car.z -= axis.nz * retreat
    const gentle = !isExposed(actor) && !actor.incident && closing < 1.1
    if (gentle) {
      actor.touched = true
      continue
    }
    actor.incident = {
      ...actor.incident,
      vx: other.vx,
      vz: other.vz,
      spin: clamp(other.spin, -4, 4),
      age: 0,
      sign: Math.sign(across(actor, car) || 1),
      rest: 2 + closing * 0.42,
      force: closing,
    }
    const force = contactForce(closing, size.mass)
    actor.fatal ??= !!actor.walk && impactSpeed * 3.6 >= 50
    actor.damage ??= 0
    actor.dents ??= [0, 0, 0, 0]
    if (closing > 1) damage(actor, { force, forward: along(actor, touch), side: across(actor, touch) })
    actor.speed = 0
    actor.brake = true
    actor.crossing = false
    if (closing < 1) continue
    return { actor, force, side: across(car, touch), forward: along(car, touch) }
  }
}

function closestOnPath(path, closed, p) {
  let best
  for (let i = closed ? 0 : 1; i < path.length; i++) {
    const [ax, az] = path[(i || path.length) - 1],
      [bx, bz] = path[i]
    const dx = bx - ax,
      dz = bz - az
    const t = clamp(((p.x - ax) * dx + (p.z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1)
    const x = ax + dx * t,
      z = az + dz * t
    const distance = Math.hypot(x - p.x, z - p.z)
    if (!best || distance < best.distance) best = { x, z, distance }
  }
  return best
}

export function contains(path, p) {
  let inside = false
  for (let i = 0, j = path.length - 1; i < path.length; j = i++) {
    const [ax, az] = path[i],
      [bx, bz] = path[j]
    if (az > p.z !== bz > p.z && p.x < ((bx - ax) * (p.z - az)) / (bz - az) + ax) inside = !inside
  }
  return inside
}

export function penetration(solid, p, radius) {
  if (solid.radius) {
    const x = solid.x - p.x,
      z = solid.z - p.z
    const distance = Math.hypot(x, z) || 1e-6
    const depth = radius + solid.radius - distance
    if (depth <= 0) return
    return {
      nx: x / distance,
      nz: z / distance,
      depth,
      x: p.x + (x / distance) * radius,
      z: p.z + (z / distance) * radius,
    }
  }
  const near = closestOnPath(solid.path, solid.closed, p)
  const inside = solid.closed && contains(solid.path, p)
  if (!inside && near.distance >= radius) return
  const scale = (inside ? -1 : 1) / (near.distance || 1e-6)
  return {
    nx: (near.x - p.x) * scale,
    nz: (near.z - p.z) * scale,
    depth: inside ? radius + near.distance : radius - near.distance,
    x: near.x,
    z: near.z,
  }
}

const immovable = { vx: 0, vz: 0, spin: 0, inverseMass: 0, inverseInertia: 0 }

export function hitSolids(car, solids) {
  let strongest
  const { length, width } = playerBody(car)
  const end = length - width
  const offsets = length > 2.7 ? [end, end / 2, 0, -end / 2, -end] : [end, 0, -end]
  for (const solid of solids) {
    for (const offset of offsets) {
      const touch = penetration(solid, point(car, offset), width)
      if (!touch) continue
      const player = carInMotion(car)
      const closing = exchangeMomentum(player, { ...immovable, x: touch.x, z: touch.z }, touch, 0.16, 0.3)
      if (closing) applyMotion(car, player)
      car.x -= touch.nx * touch.depth
      car.z -= touch.nz * touch.depth
      if (closing > 2 && closing > (strongest?.force ?? 0))
        strongest = { actor: solid, force: closing, side: across(car, touch), forward: along(car, touch) }
    }
  }
  return strongest
}

export function knockOver(car, props) {
  let first
  for (const prop of props) {
    if (prop.knock) continue
    const t = along(car, prop),
      o = across(car, prop)
    const { length, width } = playerBody(car)
    if (Math.abs(t) > length + prop.reach || Math.abs(o) > width + prop.reach) continue
    const speed = Math.hypot(car.speed, car.drift || 0)
    if (speed < 0.4) continue
    const { vx, vz } = carInMotion(car)
    const fling = 0.75 + (prop.seed % 1) * 0.35
    prop.knock = {
      vx: vx * fling - car.dz * o * 1.2,
      vz: vz * fling + car.dx * o * 1.2,
      vy: Math.min(4.2, speed * 0.28),
      height: 0,
      spin: (prop.seed % 1 < 0.5 ? -1 : 1) * Math.min(5, speed * 0.4),
      yaw: 0,
      roll: 0,
    }
    car.speed *= 0.94
    car.shake = Math.min(1, (car.shake || 0) + speed / 45)
    first ??= { actor: prop, force: speed * 0.18, side: o, forward: t }
  }
  return first
}

export function tumble(prop, dt) {
  const { knock } = prop
  if (!knock || knock.settled) return
  prop.x += knock.vx * dt
  prop.z += knock.vz * dt
  knock.vy -= 9.81 * dt
  knock.height += knock.vy * dt
  if (knock.height < 0) {
    knock.height = 0
    knock.vy = knock.vy < -1 ? -knock.vy * 0.3 : 0
  }
  const drag = Math.exp(-dt * (knock.height > 0.02 ? 0.3 : 3.1))
  knock.vx *= drag
  knock.vz *= drag
  knock.spin *= Math.exp(-dt * 1.7)
  knock.yaw += knock.spin * dt
  knock.roll = Math.min(Math.PI / 2, knock.roll + dt * 5)
  knock.settled = knock.roll === Math.PI / 2 && knock.height === 0 && Math.hypot(knock.vx, knock.vz) < 0.05
}

export function damage(car, hit) {
  const amount =
    hit.actor === 'curb'
      ? Math.min(9, Math.max(1, Math.round((hit.force - 3) * 0.52)))
      : hit.actor?.prop
        ? 1
        : Math.min(65, Math.max(2, Math.round(hit.force ** 1.34 * 1.3)))
  car.damage = Math.min(100, car.damage + amount)
  car.shake = Math.min(1, hit.force / 13)
  const zone = Math.abs(hit.forward) > Math.abs(hit.side) ? (hit.forward > 0 ? 0 : 1) : hit.side > 0 ? 2 : 3
  car.dents[zone] = Math.min(1, car.dents[zone] + amount / 60)
  if (car.damage >= 100) car.speed = 0
}

function getUpAndLeave(a, motion, dt, network) {
  if (!motion.exit) {
    const { s } = network.nearest(a.x, a.z)
    const side = across(s, a) >= 0 ? 1 : -1
    const onStreet = Math.abs(across(s, a)) < s.width + 0.5
    motion.exit = onStreet ? point(s, along(s, a), side * (s.width + 0.85)) : { x: a.x, z: a.z }
  }
  const dx = motion.exit.x - a.x,
    dz = motion.exit.z - a.z
  a.speed = 0
  if (Math.hypot(dx, dz) <= 0.1) return
  a.yaw = Math.atan2(dx, -dz)
  a.speed = 0.8
  a.dx = Math.sin(a.yaw)
  a.dz = -Math.cos(a.yaw)
  a.x += a.dx * dt * a.speed
  a.z += a.dz * dt * a.speed
}

function shareMomentum(a, b) {
  const motion = a.incident
  const share = bodyOf(a).mass / (bodyOf(a).mass + bodyOf(b).mass)
  const speed = b.speed || 0
  const vx = (motion.vx - b.dx * speed) * share,
    vz = (motion.vz - b.dz * speed) * share
  const force = Math.hypot(vx, vz)
  if (force < 0.9) return false
  const twist = clamp(across(b, a) * 0.35, -1, 1)
  b.incident = {
    vx: b.dx * speed + vx,
    vz: b.dz * speed + vz,
    spin: twist * force * 0.3,
    age: 0,
    sign: Math.sign(across(b, a) || 1),
    rest: 2 + force * 0.42,
    force,
  }
  b.damage ??= 0
  b.dents ??= [0, 0, 0, 0]
  damage(b, { force, forward: along(b, a), side: across(b, a) })
  b.speed = 0
  b.brake = true
  return true
}

export function afterImpact(a, dt, network, vehicles, blocked = () => false) {
  const motion = a.incident
  motion.age += dt
  if (isExposed(a)) {
    const fall = Math.min(1, motion.age / 0.42)
    const rise = a.walk && !a.fatal ? Math.min(1, Math.max(0, (motion.age - motion.rest) / 1.15)) : 0
    a.fall = motion.sign * Math.PI * 0.5 * (fall * fall - rise)
    if (rise === 1) {
      getUpAndLeave(a, motion, dt, network)
      return
    }
  }
  if (motion.age > 4) return
  const x = a.x,
    z = a.z,
    yaw = a.yaw
  a.x += motion.vx * dt
  a.z += motion.vz * dt
  a.yaw += motion.spin * dt
  a.dx = Math.sin(a.yaw)
  a.dz = -Math.cos(a.yaw)
  const drag = Math.exp(-dt * (a.walk ? 3.6 : 1.85))
  motion.vx *= drag
  motion.vz *= drag
  motion.spin *= drag
  const stop = () => {
    Object.assign(a, { x, z, yaw, dx: Math.sin(yaw), dz: -Math.cos(yaw) })
    motion.vx = motion.vz = motion.spin = 0
  }
  if (blocked(a, isExposed(a) ? 0.3 : bodyOf(a).width + 0.25)) {
    stop()
    return
  }
  if (a.walk) return
  const struck = vehicles.find((b) => {
    if (b === a || !overlaps(a, b)) return false
    const separating = (a.x - b.x) * motion.vx + (a.z - b.z) * motion.vz > 0
    return b !== vehicles[0] || !separating
  })
  if (!struck) return
  const chained = struck !== vehicles[0] && !struck.incident && shareMomentum(a, struck)
  stop()
  return chained ? struck : undefined
}
