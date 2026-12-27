import { clamp, lerp } from './drive.js'
import { bones, limb, rest } from './anatomy.js'
import { pedalling } from './bicycles.js'

const turn = Math.PI * 2
const fraction = (value) => value - Math.floor(value)
const ease = (t) => t * t * (3 - 2 * t)
const ramp = (a, b, x) => ease(clamp((x - a) / (b - a), 0, 1))

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const scale = (a, s) => [a[0] * s, a[1] * s, a[2] * s]
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const size = (a) => Math.hypot(a[0], a[1], a[2])
const unit = (a) => scale(a, 1 / (size(a) || 1))
const between = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]

const apply = (m, v) => [
  m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
  m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
  m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
]

function rotation(yaw, pitch, roll) {
  const a = Math.cos(yaw),
    b = Math.sin(yaw),
    c = Math.cos(pitch),
    d = Math.sin(pitch),
    e = Math.cos(roll),
    f = Math.sin(roll)
  return [
    a * e + b * d * f,
    -a * f + b * d * e,
    b * c,
    c * f,
    c * e,
    -d,
    -b * e + a * d * f,
    b * f + a * d * e,
    a * c,
  ]
}

function basis(from, to, front) {
  const y = unit(sub(to, from))
  const x = unit(cross(front, y))
  const z = cross(x, y)
  return [x, y, z]
}

const ahead = [0, 0, -1]
const restBases = new Map()
function restBasis(bone, side) {
  const id = limb(bone, side)
  if (!restBases.has(id)) {
    const [from, to] = {
      [bones.upperArm]: [rest.shoulder, rest.elbow],
      [bones.forearm]: [rest.elbow, rest.wrist],
      [bones.thigh]: [rest.hip, rest.knee],
      [bones.shin]: [rest.knee, rest.ankle],
    }[bone]
    restBases.set(id, { origin: from(side), axes: basis(from(side), to(side), ahead) })
  }
  return restBases.get(id)
}

function alignment([p, q, r], [u, v, w]) {
  const m = []
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) m.push(p[i] * u[j] + q[i] * v[j] + r[i] * w[j])
  return m
}

const upperArm = 0.29,
  forearm = 0.255,
  palm = 0.075
const thigh = size(sub(rest.hip(1), rest.knee(1))),
  shin = size(sub(rest.knee(1), rest.ankle(1)))

function bend(from, to, lengthA, lengthB, pole) {
  const line = sub(to, from)
  const distance = clamp(size(line), Math.abs(lengthA - lengthB) + 0.02, lengthA + lengthB - 0.0015)
  const axis = unit(line)
  const t = (lengthA ** 2 - lengthB ** 2 + distance ** 2) / (2 * distance)
  const h = Math.sqrt(Math.max(0, lengthA ** 2 - t ** 2))
  const lean = pole[0] * axis[0] + pole[1] * axis[1] + pole[2] * axis[2]
  const side = unit(sub(pole, scale(axis, lean)))
  return { joint: add(from, add(scale(axis, t), scale(side, h))), end: add(from, scale(axis, distance)) }
}

export const gaits = {
  relaxed: {
    reach: 0.365,
    stance: 0.61,
    lift: 0.07,
    arms: 0.36,
    elbow: 0.22,
    lean: 0.025,
    width: 0.07,
    sway: 0.02,
  },
  brisk: {
    reach: 0.395,
    stance: 0.59,
    lift: 0.08,
    arms: 0.52,
    elbow: 0.42,
    lean: 0.05,
    width: 0.06,
    sway: 0.014,
  },
  swagger: {
    reach: 0.37,
    stance: 0.62,
    lift: 0.075,
    arms: 0.44,
    elbow: 0.26,
    lean: -0.02,
    width: 0.1,
    sway: 0.032,
  },
  slouch: {
    slouch: true,
    crouch: 0.06,
    reach: 0.34,
    stance: 0.63,
    lift: 0.055,
    arms: 0.2,
    elbow: 0.2,
    lean: 0.06,
    width: 0.08,
    sway: 0.016,
  },
  heavy: {
    reach: 0.34,
    stance: 0.65,
    lift: 0.055,
    arms: 0.28,
    elbow: 0.26,
    lean: -0.015,
    width: 0.115,
    sway: 0.034,
  },
  shuffle: {
    crouch: 0.16,
    reach: 0.25,
    stance: 0.68,
    lift: 0.028,
    arms: 0.14,
    elbow: 0.4,
    lean: 0.15,
    width: 0.085,
    sway: 0.02,
  },
  skip: { reach: 0.33, stance: 0.5, lift: 0.12, arms: 0.6, elbow: 0.5, lean: 0.03, width: 0.07, sway: 0.016 },
  run: {
    reach: 0.36,
    stance: 0.37,
    lift: 0.2,
    arms: 0.75,
    elbow: 1.65,
    lean: 0.11,
    width: 0.045,
    sway: 0.008,
  },
}

const kneeBend = [
  [0, 6],
  [0.2, 17],
  [0.6, 7],
  [0.82, 17],
  [1, 38],
]
function stanceFlex(t) {
  let i = 1
  while (i < kneeBend.length - 1 && t > kneeBend[i][0]) i++
  const [[a, from], [b, to]] = [kneeBend[i - 1], kneeBend[i]]
  return (lerp(from, to, ease(clamp((t - a) / (b - a), 0, 1))) * Math.PI) / 180
}

function hipOverStance(phase, gait, amount) {
  const p = fraction(phase)
  const t = Math.min(1, p / gait.stance)
  const flex = stanceFlex(t) * amount + (gait.crouch ?? 0) + 0.12 * (1 - amount)
  const leg = Math.sqrt(thigh ** 2 + shin ** 2 + 2 * thigh * shin * Math.cos(flex))
  const forward = gait.reach * amount * (1 - 2 * t)
  const heel = 0.085 + 0.1 * amount * ramp(0.62, 1, t)
  return heel + Math.sqrt(Math.max(0.1, leg ** 2 - forward ** 2))
}

function walkingHip(cycle, gait, amount) {
  const [a, b] = [fraction(cycle), fraction(cycle + 0.5)]
  const overlap = gait.stance - 0.5
  const [front, back] = a < b ? [a, b] : [b, a]
  if (back > gait.stance) return hipOverStance(front, gait, amount)
  return lerp(hipOverStance(back, gait, amount), hipOverStance(front, gait, amount), ramp(0, overlap, front))
}

export function personalGait(base, roll) {
  const vary = (n, spread) => 1 + (roll(n) * 2 - 1) * spread
  return {
    ...base,
    reach: base.reach * vary(41, 0.07),
    arms: base.arms * vary(42, 0.28),
    elbow: base.elbow * vary(43, 0.25),
    width: base.width * vary(44, 0.2),
    sway: base.sway * vary(45, 0.35),
    lift: base.lift * vary(46, 0.15),
    lean: base.lean + (roll(47) - 0.5) * 0.03,
    toeOut: 0.06 + roll(48) * 0.14,
    uneven: (roll(49) - 0.5) * 0.3,
  }
}

export const strideAngle = (travel, gait, height) => ((travel / height) * Math.PI * gait.stance) / gait.reach

function footfall(phase, gait, amount) {
  const p = fraction(phase)
  const reach = gait.reach * amount
  if (p < gait.stance) {
    const t = p / gait.stance
    const toe = 0.32 * (1 - ramp(0, 0.16, t)) - 0.82 * ramp(0.58, 1, t) ** 1.3
    return { forward: reach * (1 - 2 * t), rise: 0, toe: toe * amount }
  }
  const q = (p - gait.stance) / (1 - gait.stance)
  return {
    forward: reach * (2 * ease(q) - 1),
    rise: gait.lift * amount * Math.sin(Math.PI * q ** 0.75),
    toe: lerp(-0.82, 0.32, ramp(0, 0.8, q)) * amount,
  }
}

function plantedAnkle({ forward, rise, toe }, lateral, y = 0) {
  const pivot = toe < 0 ? 0.12 : -0.045
  const lift = toe < 0 ? -Math.sin(toe) * pivot : Math.sin(toe) * 0.045
  return [lateral, y + rest.ankle(1)[1] + rise + lift, -forward - pivot * (1 - Math.cos(toe))]
}

export function solvePosture(p, look, { angle: phase, amount, time, gait = look.gait }) {
  const { girth } = look
  const sit = p.sit ?? 0,
    riding = p.bike || p.moto
  const still = (1 - amount) * (1 - sit) * (riding ? 0 : 1)
  const cycle = phase / turn
  const swing = Math.cos(phase) * amount
  const settle = Math.tanh(3 * Math.sin(time * 0.21 + p.seed * 5.1)) * still * (p.fall || p.recline ? 0 : 1)
  const breath = Math.sin(time * 1.5 + p.seed * 3) * 0.004

  const airborne = gait.stance < 0.45
  const flight = 1 - ramp(0.4, 0.52, gait.stance)
  const beat = Math.cos(2 * (phase - Math.PI * gait.stance))
  const height = lerp(walkingHip(cycle, gait, amount), lerp(0.918, 0.897 + 0.03 * -beat, amount), flight)
  const seat = p.back ? 0.43 : p.driver ? 0.4 : 0.49
  const hips = riding
    ? p.moto
      ? [0, 0.93, 0.24]
      : [0, 1.02, 0.13]
    : [
        Math.cos(phase - Math.PI * gait.stance) * gait.sway * amount + settle * 0.026,
        lerp(height - Math.abs(settle) * 0.006, seat, sit),
        0,
      ]
  const lean = riding
    ? p.moto
      ? 0.36
      : 0.62
    : lerp(gait.lean * (0.45 + 0.55 * amount), p.back ? -0.1 : -0.02, sit)
  const stoop = (p.duck ?? 0) * 0.47 + (look.age === 'senior' ? 0.16 : gait.slouch ? 0.08 : 0)
  const recoil = 0.2 * (p.flinch ?? 0) - 0.1 * (p.punch ?? 0)
  const glance = clamp(p.look || 0, -1.35, 1.35)

  const pelvis = rotation(0.13 * swing, -lean * 0.35, (airborne ? 0.05 : 0.06) * Math.sin(phase) * amount + settle * 0.05)
  const spine = rotation(-0.03 * swing, -lean * 0.8, -settle * 0.03 - 0.02 * Math.sin(phase) * amount)
  const chest = rotation((airborne ? -0.24 : -0.15) * swing - glance * 0.16, -lean - stoop + recoil, -settle * 0.035 + recoil * 0.6 - 0.035 * Math.sin(phase) * amount)
  const spineAt = add(hips, apply(pelvis, sub(rest.spine, rest.pelvis)))
  const chestAt = add(spineAt, apply(spine, sub(rest.chest, rest.spine)))
  const onChest = (point) => add(chestAt, apply(chest, sub(point, rest.chest)))
  const headAt = onChest([rest.head[0], rest.head[1] - 0.02, rest.head[2]])

  const reading = !p.look && !p.startled && ['phone', 'book', 'tablet'].includes(look.activity)
  const nod = reading ? 0.42 : p.talking ? 0.07 * Math.sin(time * 2.6 + p.seed * 2) : 0.03
  const headTurn = -glance * 0.84
  const tilt = p.talking ? 0.05 * Math.sin(time * 1.1 + p.seed) : 0
  const head = rotation(headTurn, (riding ? 0.04 : 0) - nod, tilt)
  const headScale = look.age === 'child' ? 1.3 : look.age === 'teen' ? 1.1 : 1.07

  const limbs = {}
  for (const side of [1, -1]) {
    const hip = add(hips, apply(pelvis, sub(rest.hip(side), rest.pelvis)))
    const step = footfall(cycle + (side > 0 ? 0 : 0.5), gait, amount)
    const free = Math.max(0, -settle * side)
    const stance = lerp(0.094 + 0.03 * (girth - 1) + free * 0.035, gait.width, amount)
    let ankle = plantedAnkle(step, side * stance + hips[0] * 0.35)
    ankle[2] -= free * 0.07
    let toe = step.toe,
      out = side * lerp(0.2 + free * 0.18, gait.toeOut ?? 0.09, amount)
    let knees = [side * 0.12, 0, -1]
    if (p.moto) {
      ankle = [side * 0.27, 0.44, 0.09]
      toe = 0.05
      knees = [side * 0.45, 0.4, -1]
    } else if (p.bike) {
      const pedal = pedalling.pedal(phase, side)
      ankle = [side * 0.105, pedal.y + 0.105, pedal.z + 0.11]
      toe = -0.2 + 0.12 * Math.sin(phase) * side
    } else if (sit > 0) {
      const floor = p.onGrass ? 0.44 : p.seated ? 0.09 : p.back ? 0.26 : 0.235
      const seated = [side * (p.onGrass ? 0.16 : 0.115), floor, p.onGrass ? -0.6 : p.driver ? -0.6 : -0.45]
      ankle = between(ankle, seated, sit)
      toe = lerp(toe, p.onGrass ? 0.6 : 0.08, sit)
      knees = between(knees, [side * 0.2, 0.9, -0.8], sit)
    }
    const leg = bend(hip, ankle, thigh, shin, knees)
    limbs[side] = { hip, knee: leg.joint, ankle: leg.end, toe, out, knees }
  }

  const bellyUp = apply(chest, [0, 1, 0])
  for (const side of [1, -1]) {
    const leg = limbs[side]
    const shoulder = onChest(rest.shoulder(side))
    const target = reachFor(p, look, side, { hips, time, amount, shoulder, headAt })
    let elbow, wrist, hand
    if (target) {
      if (!riding && Math.abs(target[0]) < 0.2 && target[1] < hips[1] + 0.4)
        target[2] -= 0.17 * Math.max(0, girth - 1) * (1 - sit * 0.5)
      const out = target.elbowOut ?? 0.45
      const arm = bend(shoulder, target, upperArm, forearm + palm, [side * out, -1, target.elbowBack ?? 0.35])
      elbow = arm.joint
      hand = arm.end
      wrist = between(elbow, hand, forearm / (forearm + palm))
    } else {
      const pace = -swing * side
      const reach = gait.arms * (1 + side * (gait.uneven ?? 0))
      const angle = reach * pace * (pace < 0 ? 1.15 : 0.85) - (airborne ? 0.35 * amount : 0.05 * amount - 0.03)
      const open =
        0.07 + 0.22 * Math.max(0, girth - 1) + (airborne ? 0.12 : 0) + (look.age === 'child' ? 0.05 : 0)
      const flex = lerp(0.2, airborne ? gait.elbow + 0.3 * pace : gait.elbow * 0.6 + 0.1 + 0.34 * Math.max(0, pace) ** 1.4, amount)
      const direction = (a, spread) => [
        side * Math.sin(spread),
        -Math.cos(a) * Math.cos(spread),
        -Math.sin(a) * Math.cos(spread),
      ]
      elbow = add(shoulder, scale(direction(angle, open), upperArm))
      const lower = direction(angle + flex, airborne ? -0.28 : 0.015)
      wrist = add(elbow, scale(lower, forearm))
      hand = add(wrist, scale(lower, palm))
    }
    Object.assign(leg, { shoulder, elbow, wrist, hand })
  }
  return {
    hips,
    pelvis,
    spine,
    spineAt,
    chest,
    chestAt,
    pitch: -lean - stoop + recoil,
    onChest,
    head,
    headAt,
    headTurn,
    headScale,
    nod,
    limbs,
    breath,
    bellyUp,
  }
}

const reaching = (x, y, z, extra) => Object.assign([x, y, z], extra)

function reachFor(p, look, side, { hips, time, amount, shoulder, headAt }) {
  const [, y, z] = hips
  const { activity } = look
  if (p.punch && side === 1)
    return reaching(lerp(0.2, 0.06, p.punch), y + lerp(0.3, 0.44, p.punch), z - lerp(0.02, 0.62, p.punch), {
      elbowOut: 0.9,
    })
  if (p.flinch && side === -1)
    return reaching(lerp(-0.2, 0.17, p.flinch), y + lerp(0, 0.36, p.flinch), z - 0.2, { elbowOut: 0.7 })
  if (p.grip && side === 1) return [...p.grip]
  const custom = side === (p.customer ? -1 : 1) && (p.bag || p.reach)
  if (custom) return reaching(side * 0.33, y - 0.02 + 0.37 * (p.reach ?? 0), -0.12 - 0.34 * (p.reach ?? 0))
  if (p.hands) return reaching(side * p.hands.spread, y + p.hands.height, z - p.hands.reach)
  if (p.dog && side === 1) return reaching(0.31, y + 0.09, z - 0.24)
  if (p.moto) return reaching(side * 0.36, 1.2, -0.56, { elbowOut: 1, elbowBack: 0.2 })
  if (p.bike) return reaching(side * 0.25, 1.12, -0.42, { elbowOut: 0.5 })
  if (p.driver && !p.bag && (p.sit ?? 0) > 0.8)
    return reaching(side * 0.17, y + 0.34, z - 0.44, { elbowOut: 0.6 })
  if (side === 1 && p.wave !== undefined)
    return reaching(0.34 + 0.09 * Math.sin(p.wave * 6), headAt[1] + 0.2, z - 0.12, { elbowOut: 1.4 })
  if (p.reachDoor && side === (p.reachSide ?? 1))
    return reaching(
      side * lerp(0.24, 0.28, p.reachDoor),
      lerp(y - 0.1, y + 0.14, p.reachDoor),
      lerp(z - 0.04, z - 0.46, p.reachDoor),
    )
  if (p.holding && side === p.holding) return reaching(side * 0.3, p.child ? y + 0.26 : y - 0.1, z - 0.02)
  if (p.stroller) return reaching(side * 0.19, y + 0.12, z - 0.38)
  if (p.talking) {
    const turnOf = Math.sin(time * 0.5 + p.seed * 2) * side
    if (turnOf > 0) {
      const beat = Math.sin(time * 2.7 + p.seed)
      return reaching(
        side * (0.2 + 0.05 * beat),
        y + lerp(-0.1, 0.16 + 0.05 * Math.cos(time * 3.3 + p.seed), ramp(0, 0.4, turnOf)),
        z - lerp(0.06, 0.27, ramp(0, 0.4, turnOf)),
      )
    }
  }
  if (activity === 'phone' && side === 1) return reaching(0.06, y + 0.27, z - 0.27)
  if (activity === 'call' && side === 1)
    return reaching(0.115, headAt[1] + 0.07, headAt[2] - 0.005, { elbowOut: 0.7 })
  if (activity === 'donations' && side === 1) return reaching(0.25, y + 0.18, z - 0.4)
  if (activity === 'strawberries' || activity === 'asparagus')
    return reaching(side * 0.21, y + 0.13, z - 0.32)
  if (activity === 'coffee' && side === 1) return reaching(0.14, y + 0.19, z - 0.25)
  if (activity === 'cane' && side === 1) return reaching(0.24, y - 0.08, z - 0.16)
  if (activity === 'newspaper' && side === 1) return reaching(0.2, y + 0.04, z - 0.16)
  if (activity === 'book' || activity === 'tablet') return reaching(side * 0.1, y + 0.2, z - 0.28)
  if (p.umbrella && side === -1) return reaching(-0.12, y + 0.26, z - 0.2)
  if ((p.sit ?? 0) > 0.5) return reaching(side * 0.1, y + 0.11, z - 0.34)
  if (amount > 0.5 || p.exercising || p.uniform || p.bag) return null
  const habit = fraction(p.seed * 4.37)
  if (habit < 0.2) return reaching(side * 0.175, y + 0.0, z - 0.075, { elbowOut: 0.9, elbowBack: 0.9 })
  if (habit < 0.32 && p.idle)
    return reaching(side * -0.07, y + 0.2 - side * 0.02, z - 0.16 - (side > 0 ? 0.02 : 0), { elbowOut: 0.7 })
  if (habit < 0.45) return reaching(side * 0.02, y - 0.03, z - 0.17)
  return null
}

const frontOf = (bent, from, to, fallback, sign) => {
  const inner = scale(sub(between(from, to, 0.5), bent), sign)
  return add(scale(unit(inner), Math.min(1, size(inner) * 25)), scale(fallback, 0.08))
}

export function writeBones(data, offset, root, posture) {
  const e = root.elements
  const put = (bone, m, anchor, at, sized = 1) => {
    const t = sub(at, scale(apply(m, anchor), sized))
    for (let row = 0; row < 3; row++) {
      const i = offset + bone * 12 + row * 4
      const a = e[row],
        b = e[row + 4],
        c = e[row + 8]
      data[i] = (a * m[0] + b * m[3] + c * m[6]) * sized
      data[i + 1] = (a * m[1] + b * m[4] + c * m[7]) * sized
      data[i + 2] = (a * m[2] + b * m[5] + c * m[8]) * sized
      data[i + 3] = a * t[0] + b * t[1] + c * t[2] + e[row + 12]
    }
  }
  put(bones.pelvis, posture.pelvis, rest.pelvis, posture.hips)
  put(bones.spine, posture.spine, rest.spine, posture.spineAt)
  put(bones.chest, posture.chest, rest.chest, posture.chestAt, 1 + posture.breath)
  put(bones.head, posture.head, rest.head, posture.headAt, posture.headScale)
  for (const side of [1, -1]) {
    const { shoulder, elbow, wrist, hip, knee, ankle, toe, out, knees } = posture.limbs[side]
    const align = (bone, from, to, front) => {
      const { origin, axes } = restBasis(bone, side)
      const m = alignment(basis(from, to, front), axes)
      put(limb(bone, side), m, origin, from)
      return m
    }
    const flexed = frontOf(elbow, shoulder, wrist, ahead, 1)
    align(bones.upperArm, shoulder, elbow, flexed)
    const lower = align(bones.forearm, elbow, wrist, flexed)
    put(limb(bones.hand, side), lower, rest.wrist(side), wrist)
    const kneeling = frontOf(knee, hip, ankle, knees, -1)
    align(bones.thigh, hip, knee, kneeling)
    align(bones.shin, knee, ankle, kneeling)
    put(limb(bones.foot, side), rotation(-out, toe, 0), rest.ankle(side), ankle)
  }
}
