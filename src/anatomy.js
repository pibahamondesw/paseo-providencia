import * as T from 'three'

export const bones = {
  pelvis: 0,
  spine: 1,
  chest: 2,
  head: 3,
  upperArm: 4,
  forearm: 6,
  hand: 8,
  thigh: 10,
  shin: 12,
  foot: 14,
}
export const boneCount = 16
export const limb = (bone, side) => bone + (side > 0 ? 0 : 1)

export const regions = {
  skin: 0,
  torso: 1,
  arm: 2,
  leg: 3,
  shoe: 4,
  face: 5,
  hair: 6,
  hat: 7,
  skirt: 8,
  frame: 9,
  helmet: 10,
  hand: 11,
  layer: 12,
  accent: 13,
}

const spread = 0.42
export const rest = {
  pelvis: [0, 0.93, 0],
  spine: [0, 1.04, 0],
  chest: [0, 1.2, 0],
  head: [0, 1.55, 0.004],
  shoulder: (side) => [side * 0.158, 1.38, 0.01],
  elbow: (side) => [side * (0.158 + Math.sin(spread) * 0.29), 1.38 - Math.cos(spread) * 0.29, 0.01],
  wrist: (side) => [side * (0.158 + Math.sin(spread) * 0.545), 1.38 - Math.cos(spread) * 0.545, 0.01],
  hip: (side) => [side * 0.092, 0.93, 0],
  knee: (side) => [side * 0.09, 0.5, 0],
  ankle: (side) => [side * 0.088, 0.085, 0.012],
}

const mix = (a, b, t) => a + (b - a) * t
const clamp01 = (t) => Math.max(0, Math.min(1, t))
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const bump = (distance, width) => Math.exp(-((distance / width) ** 2))
const soft = (value, power) => Math.sign(value) * Math.abs(value) ** power

class Sculpture {
  positions = []
  joints = []
  coats = []
  indices = []

  constructor(fine = true) {
    this.fine = fine
  }

  shell(rings, { closed = true } = {}) {
    const start = this.positions.length / 3
    const n = rings[0].length
    for (const ring of rings)
      for (const { at, joint, coat } of ring) {
        this.positions.push(...at)
        this.joints.push(...joint)
        this.coats.push(...coat)
      }
    const faces = []
    for (let j = 1; j < rings.length; j++)
      for (let i = 0; i < (closed ? n : n - 1); i++) {
        const k = (i + 1) % n
        const a = start + (j - 1) * n + i,
          b = start + (j - 1) * n + k,
          c = start + j * n + k,
          d = start + j * n + i
        faces.push([a, b, c], [a, c, d])
      }
    const corner = (i) => this.positions.slice(i * 3, i * 3 + 3)
    let volume = 0
    for (const face of faces) {
      const [a, b, c] = face.map(corner)
      volume +=
        a[0] * (b[1] * c[2] - b[2] * c[1]) -
        a[1] * (b[0] * c[2] - b[2] * c[0]) +
        a[2] * (b[0] * c[1] - b[1] * c[0])
    }
    for (const [a, b, c] of faces) this.indices.push(a, ...(volume > 0 ? [b, c] : [c, b]))
  }

  tube(sections, sides, power = 1) {
    this.shell(
      sections.map(({ center, u, v, joint, coat, wide, deep }) =>
        Array.from({ length: sides }, (_, i) => {
          const a = (i / sides) * Math.PI * 2
          const p = soft(Math.sin(a), power) * wide,
            q = soft(Math.cos(a), power) * deep
          return { at: center.map((value, k) => value + u[k] * p + v[k] * q), joint, coat }
        }),
      ),
    )
  }

  geometry() {
    const geometry = new T.InstancedBufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3))
    geometry.setAttribute('joint', new T.Float32BufferAttribute(this.joints, 3))
    geometry.setAttribute('coat', new T.Float32BufferAttribute(this.coats, 4))
    geometry.setIndex(this.indices)
    geometry.computeVertexNormals()
    return geometry
  }
}

const maleTorso = [
  [0.8, 0.06, 0.06, 0.005],
  [0.83, 0.2, 0.15, 0.008],
  [0.87, 0.3, 0.205, 0.012],
  [0.92, 0.33, 0.22, 0.012],
  [0.98, 0.325, 0.212, 0.008],
  [1.04, 0.308, 0.2, 0.002],
  [1.1, 0.3, 0.2, -0.003],
  [1.17, 0.318, 0.21, -0.004],
  [1.25, 0.348, 0.226, -0.004],
  [1.32, 0.365, 0.226, 0],
  [1.375, 0.366, 0.195, 0.008],
  [1.415, 0.338, 0.16, 0.014],
  [1.445, 0.235, 0.14, 0.018],
  [1.468, 0.155, 0.128, 0.017],
  [1.495, 0.118, 0.118, 0.013],
  [1.54, 0.108, 0.114, 0.006],
  [1.6, 0.1, 0.104, 0],
]
const femaleTorso = [
  [0.8, 0.06, 0.06, 0.005],
  [0.83, 0.21, 0.16, 0.01],
  [0.87, 0.32, 0.212, 0.015],
  [0.92, 0.35, 0.226, 0.015],
  [0.98, 0.33, 0.212, 0.01],
  [1.04, 0.278, 0.185, 0.003],
  [1.1, 0.252, 0.172, -0.002],
  [1.17, 0.268, 0.18, -0.003],
  [1.25, 0.298, 0.195, -0.002],
  [1.32, 0.315, 0.195, 0.002],
  [1.375, 0.318, 0.17, 0.009],
  [1.412, 0.296, 0.142, 0.014],
  [1.44, 0.195, 0.124, 0.017],
  [1.462, 0.13, 0.11, 0.015],
  [1.49, 0.1, 0.102, 0.011],
  [1.54, 0.09, 0.098, 0.005],
  [1.6, 0.084, 0.09, 0],
]

function torsoJoint(y) {
  if (y < 1.08) return [bones.pelvis, bones.spine, smooth(0.94, 1.08, y)]
  if (y < 1.4) return [bones.spine, bones.chest, smooth(1.08, 1.3, y)]
  return [bones.chest, bones.head, smooth(1.46, 1.56, y)]
}

function sculptTorso(body, female, sides) {
  const sections = female ? femaleTorso : maleTorso
  const rings = sections.map(([y, w, d, shift]) =>
    Array.from({ length: sides }, (_, i) => {
      const a = ((i + 0.5) / sides) * Math.PI * 2
      const x = soft(Math.sin(a), 0.88) * w * 0.5
      let z = -soft(Math.cos(a), 0.88) * d * 0.5 + shift
      const front = clamp01(Math.cos(a)),
        back = clamp01(-Math.cos(a))
      if (female) z -= 0.034 * front * bump(Math.abs(x) - 0.074, 0.05) * bump(y - 1.262, 0.06)
      else z -= 0.01 * front * bump(Math.abs(x) - 0.08, 0.06) * bump(y - 1.3, 0.05)
      z += (female ? 0.02 : 0.013) * back * bump(Math.abs(x) - 0.075, 0.05) * bump(y - 0.9, 0.06)
      z += 0.006 * back * bump(x, 0.02) * -bump(y - 1.2, 0.16)
      const belly = 0.1 * bump(y - 1.08, 0.13) * (0.55 + 0.6 * front) + 0.045 * smooth(1.46, 1.3, y)
      const drape = y > 1.45 ? 0 : 0.006 + 0.012 * bump(y - 0.95, 0.08)
      return { at: [x, y, z], joint: torsoJoint(y), coat: [regions.torso, y, drape, belly] }
    }),
  )
  body.shell(rings)
}

function along(a, b, t) {
  return a.map((value, i) => mix(value, b[i], t))
}

function sculptArm(body, side, female, sides) {
  const a = rest.shoulder(side),
    b = rest.wrist(side)
  const length = 0.545,
    slim = female ? 0.86 : 1
  const u = [Math.cos(spread), side * Math.sin(spread), 0],
    v = [0, 0, 1]
  const sections = [
    [-0.05, 0.01, 0.012],
    [-0.042, 0.028, 0.03],
    [-0.02, 0.042, 0.046],
    [0.02, 0.05, 0.056],
    [0.065, 0.05, 0.056],
    [0.12, 0.046, 0.052],
    [0.19, 0.043, 0.048],
    [0.25, 0.039, 0.042],
    [0.29, 0.037, 0.039],
    [0.33, 0.039, 0.041],
    [0.38, 0.038, 0.04],
    [0.45, 0.031, 0.034],
    [0.51, 0.024, 0.029],
    [0.545, 0.022, 0.028],
    [0.56, 0.02, 0.026],
  ].map(([s, wide, deep]) => ({
    center: along(a, b, s / length),
    u,
    v,
    wide: wide * slim,
    deep: deep * slim,
    joint:
      s < 0.06
        ? [bones.chest, limb(bones.upperArm, side), smooth(-0.07, 0.05, s)]
        : s < 0.5
          ? [limb(bones.upperArm, side), limb(bones.forearm, side), smooth(0.235, 0.345, s)]
          : [limb(bones.forearm, side), limb(bones.hand, side), smooth(0.5, 0.57, s)],
    coat: [regions.arm, clamp01(s / length), 0.005 + 0.01 * smooth(0.3, 0.54, s), 0.02],
  }))
  body.tube(sections, sides)
}

function sculptHand(body, side, female, sides) {
  const wrist = rest.wrist(side)
  const down = [side * Math.sin(spread), -Math.cos(spread), 0],
    inward = [-side * Math.cos(spread), -Math.sin(spread), 0]
  const size = female ? 0.9 : 1
  const joint = [limb(bones.hand, side), limb(bones.hand, side), 0]
  const at = (s, curl, forward = 0) =>
    wrist.map(
      (value, k) => value + down[k] * s * size + inward[k] * curl * size + (k === 2 ? -forward * size : 0),
    )
  const palm = [
    [-0.012, 0.016, 0.024, 0],
    [0.02, 0.017, 0.031, 0],
    [0.055, 0.017, 0.041, 0.002],
    [0.085, 0.015, 0.041, 0.005],
    [0.112, 0.0135, 0.037, 0.022],
    [0.13, 0.0125, 0.033, 0.045],
    [0.139, 0.011, 0.029, 0.068],
    [0.138, 0.005, 0.017, 0.084],
  ].map(([s, thick, wide, curl]) => ({
    center: at(s, curl),
    u: inward,
    v: [0, 0, 1],
    wide: thick * size,
    deep: wide * size,
    joint,
    coat: [regions.hand, s, 0, 0],
  }))
  body.tube(palm, sides, 0.85)
  const thumb = [
    [0.018, 0.006, 0.02, 0.012],
    [0.045, 0.015, 0.038, 0.0125],
    [0.073, 0.03, 0.041, 0.0105],
    [0.095, 0.046, 0.037, 0.008],
    [0.101, 0.053, 0.035, 0.003],
  ].map(([s, curl, forward, r]) => ({
    center: at(s, curl, forward),
    u: inward,
    v: [0, 0, 1],
    wide: r * size,
    deep: r * size,
    joint,
    coat: [regions.skin, s, 0, 0],
  }))
  body.tube(thumb, Math.max(4, sides - 3))
}

function sculptLeg(body, side, female, sides) {
  const knee = rest.knee(side),
    hip = rest.hip(side),
    ankle = rest.ankle(side)
  const full = female ? 1.06 : 1
  const sections = [
    [0.975, 0.05, 0.06, 0.004],
    [0.93, 0.07, 0.088, 0.008],
    [0.87, 0.083, 0.1, 0.01],
    [0.8, 0.085, 0.097, 0.006],
    [0.7, 0.076, 0.084, -0.002],
    [0.6, 0.063, 0.07, -0.006],
    [0.54, 0.056, 0.064, -0.006],
    [0.5, 0.054, 0.061, -0.005],
    [0.46, 0.052, 0.058, 0],
    [0.39, 0.055, 0.064, 0.012],
    [0.31, 0.051, 0.059, 0.014],
    [0.21, 0.038, 0.044, 0.01],
    [0.13, 0.032, 0.037, 0.01],
    [0.075, 0.033, 0.039, 0.012],
  ].map(([y, wide, deep, shift]) => {
    const center =
      y > 0.5 ? along(knee, hip, (y - 0.5) / 0.43) : along(ankle, knee, (y - ankle[1]) / (knee[1] - ankle[1]))
    const thigh = y > 0.6 ? full : 1
    return {
      center: [center[0], y, shift],
      u: [1, 0, 0],
      v: [0, 0, 1],
      wide: wide * thigh,
      deep: deep * thigh,
      joint:
        y > 0.85
          ? [limb(bones.thigh, side), bones.pelvis, smooth(0.86, 1, y) * 0.6]
          : [limb(bones.shin, side), limb(bones.thigh, side), smooth(0.435, 0.565, y)],
      coat: [
        regions.leg,
        clamp01((0.93 - y) / 0.85),
        0.005 + 0.007 * smooth(0.6, 0.42, y) + 0.014 * smooth(0.36, 0.12, y),
        0.036 * smooth(0.35, 0.85, y) + 0.01,
      ],
    }
  })
  body.tube(sections, sides)
}

function sculptShoe(body, side, female, sides) {
  const [x, , z] = rest.ankle(side)
  const slim = female ? 0.9 : 1
  const joint = [limb(bones.foot, side), limb(bones.foot, side), 0]
  const rings = [
    [0.068, 0.012, 0.03, 0.03],
    [0.06, 0.03, 0.07, 0],
    [0.035, 0.037, 0.1, 0],
    [0, 0.039, 0.105, 0],
    [-0.04, 0.039, 0.094, 0],
    [-0.08, 0.043, 0.074, 0],
    [-0.12, 0.047, 0.06, 0],
    [-0.155, 0.043, 0.05, 0.002],
    [-0.182, 0.031, 0.038, 0.006],
    [-0.196, 0.012, 0.024, 0.012],
  ].map(([offset, wide, high, low]) =>
    Array.from({ length: sides }, (_, i) => {
      const a = ((i + 0.5) / sides) * Math.PI * 2
      const across = soft(Math.sin(a), 0.7) * wide * slim
      const inset = side * 0.006 * smooth(0, -0.19, offset)
      const height = mix(low, high, 0.5 + 0.5 * soft(Math.cos(a), 0.6))
      return {
        at: [x + across - inset, height, z + offset * (female ? 0.94 : 1)],
        joint,
        coat: [regions.shoe, height, 0, 0],
      }
    }),
  )
  body.shell(rings)
}

function skull(azimuth, elevation) {
  const x = Math.sin(azimuth) * Math.cos(elevation) * 0.0765
  const y = 0.102 + Math.sin(elevation) * 0.12
  let z = 0.006 - Math.cos(azimuth) * Math.cos(elevation) * 0.097
  const low = clamp01((0.1 - y) / 0.118)
  z -= 0.05 * low ** 1.6
  if (z < -0.08) z = -0.08 + (z + 0.08) * 0.6
  return [x * (1 - 0.1 * low ** 1.4), y, z]
}

function facePoint(azimuth, elevation, female) {
  let [x, y, z] = skull(azimuth, elevation)
  const low = clamp01((0.1 - y) / 0.118)
  x *= 1 - (female ? 0.2 : 0.1) * low ** 1.5
  const front = clamp01(Math.cos(azimuth) * 1.6)
  if (front > 0) {
    const ridge =
      y > 0.058
        ? clamp01((0.118 - y) / 0.06) ** 1.35 * clamp01((0.118 - y) / 0.02)
        : clamp01((y - 0.044) / 0.014)
    const half = 0.0085 + 0.0065 * ridge
    z -= (female ? 0.02 : 0.024) * ridge * bump(x, half) * front
    z += 0.0075 * bump(Math.abs(x) - 0.033, 0.017) * bump(y - 0.105, 0.014) * front
    z -= (female ? 0.002 : 0.0045) * bump(y - 0.129, 0.01) * bump(Math.abs(x) - 0.03, 0.03) * front
    z -= 0.0055 * bump(x, 0.021) * bump(y - 0.032, 0.011) * front
    z += 0.003 * bump(x, 0.03) * bump(y - 0.016, 0.006) * front
    z -= 0.007 * bump(x, 0.02) * bump(y + 0.002, 0.014) * front
  }
  x *= 1 + 0.035 * bump(y - 0.078, 0.02) * bump(Math.abs(azimuth) - 0.9, 0.5)
  return [x, y, z]
}

const inHead = ([x, y, z]) => [rest.head[0] + x, rest.head[1] + y, rest.head[2] + z]
const onHead = [bones.head, bones.head, 0]

function sculptHead(body, female, [around, rows]) {
  const rings = Array.from({ length: rows }, (_, j) => {
    const elevation = mix(-1.5, 1.5, j / (rows - 1))
    return Array.from({ length: around }, (_, i) => {
      const s = ((i + 0.5) / around) * 2 - 1
      const azimuth = Math.PI * Math.sign(s) * Math.abs(s) ** 1.55
      return {
        at: inHead(facePoint(azimuth, elevation, female)),
        joint: onHead,
        coat: [regions.face, 0, 0, 0.01],
      }
    })
  })
  body.shell(rings)
}

function sculptEar(body, side, sides) {
  const rings = [
    [-0.03, 0.002, 0.004],
    [-0.022, 0.006, 0.01],
    [0, 0.008, 0.015],
    [0.02, 0.009, 0.018],
    [0.031, 0.003, 0.007],
  ].map(([y, wide, deep]) => ({
    center: inHead([side * 0.076, 0.094 + y, 0.016 + y * 0.25]),
    u: [1, 0, side * 0.5],
    v: [0, 0, 1],
    wide,
    deep,
    joint: onHead,
    coat: [regions.skin, 0, 0, 0],
  }))
  body.tube(rings, sides)
}

export function bodyGeometry(female, fine) {
  const body = new Sculpture()
  const sides = fine ? 14 : 7
  sculptTorso(body, female, fine ? 26 : 12)
  for (const side of [1, -1]) {
    sculptArm(body, side, female, sides)
    sculptHand(body, side, female, fine ? 9 : 4)
    sculptLeg(body, side, female, fine ? 16 : 7)
    sculptShoe(body, side, female, fine ? 12 : 6)
    if (fine) sculptEar(body, side, 7)
  }
  sculptHead(body, female, fine ? [40, 34] : [14, 11])
  return body.geometry()
}

const nape = [
  [0, 0.176],
  [0.45, 0.172],
  [0.8, 0.152],
  [1.1, 0.118],
  [1.35, 0.088],
  [1.6, 0.118],
  [1.85, 0.096],
  [2.2, 0.04],
  [Math.PI, 0.02],
]
function hairline(azimuth, line = nape) {
  const a = Math.abs(azimuth)
  let i = 1
  while (i < line.length - 1 && a > line[i][0]) i++
  const [from, to] = [line[i - 1], line[i]]
  return mix(from[1], to[1], clamp01((a - from[0]) / (to[0] - from[0])))
}

function sculptShell(body, { line = nape, thickness, region = regions.hair, rugged = 0, fade = 0.02 }) {
  const around = body.fine ? 38 : 14,
    rows = body.fine ? 20 : 8
  const rings = Array.from({ length: rows }, (_, j) => {
    const elevation = mix(-1.15, 1.54, j / (rows - 1))
    return Array.from({ length: around }, (_, i) => {
      const azimuth = (((i + 0.5) / around) * 2 - 1) * Math.PI
      const [x, y, z] = skull(azimuth, elevation)
      const cover = smooth(0, 1, (y - hairline(azimuth, line)) / fade)
      const lumps = rugged * (0.5 + 0.5 * Math.sin(i * 2.3 + j * 1.7) * Math.cos(j * 2.9 - i * 1.1))
      const out = mix(-0.012, thickness(azimuth, y) + lumps, cover)
      const normal = new T.Vector3(x / 0.0765, (y - 0.1) / 0.12, z / 0.097).normalize()
      return {
        at: inHead([x + normal.x * out, y + normal.y * out, z + normal.z * out]),
        joint: onHead,
        coat: [region, azimuth, 0, 0],
      }
    })
  })
  body.shell(rings)
}

function sculptCurtain(body, { from, end, opening, flare = 0 }) {
  const rows = 9,
    arc = 13
  const rings = Array.from({ length: rows }, (_, j) => {
    const y = mix(from, end, j / (rows - 1))
    const t = j / (rows - 1)
    const thick = 0.02 * Math.sin(Math.PI * Math.min(0.94, 0.35 + t * 0.62))
    const face = (i, inner) => {
      const azimuth = mix(opening, Math.PI * 2 - opening, i / (arc - 1))
      const edge = Math.sin((i / (arc - 1)) * Math.PI) ** 0.4
      const drop = y < 0.02 ? smooth(0.02, -0.1, y) : 0
      const wide = 0.083 + flare * t + 0.012 * drop - (inner ? thick * edge : 0)
      const deep = 0.102 + 0.014 * drop - (inner ? thick * edge : 0)
      return {
        at: inHead([Math.sin(azimuth) * wide, y, 0.008 + 0.018 * drop - Math.cos(azimuth) * deep]),
        joint: [bones.head, bones.chest, 0.75 * smooth(0.03, -0.12, y)],
        coat: [regions.hair, azimuth, 0, 0],
      }
    }
    return [
      ...Array.from({ length: arc }, (_, i) => face(i, false)),
      ...Array.from({ length: arc }, (_, i) => face(arc - 1 - i, true)),
    ]
  })
  body.shell(rings)
}

function sculptTail(body, points, region = regions.hair) {
  body.tube(
    points.map(([x, y, z, r]) => ({
      center: inHead([x, y, z]),
      u: [1, 0, 0],
      v: [0, 0.3, 1],
      wide: r,
      deep: r,
      joint: [bones.head, bones.chest, 0.4 * smooth(0.02, -0.1, y)],
      coat: [region, x * 40, 0, 0],
    })),
    9,
  )
}

const level = (height) => [
  [0, height],
  [Math.PI, height],
]
const tight = () => 0.007
const trimmed = (azimuth, y) => 0.006 + 0.014 * smooth(0.12, 0.2, y)
const full = (azimuth, y) => 0.012 + 0.01 * smooth(0.12, 0.2, y)

export const headwear = {
  short: (body) => sculptShell(body, { thickness: trimmed }),
  swept: (body) =>
    sculptShell(body, {
      thickness: (azimuth, y) => 0.007 + (0.022 + 0.012 * Math.sin(azimuth + 0.8)) * smooth(0.13, 0.205, y),
    }),
  fringe: (body) =>
    sculptShell(body, {
      thickness: tight,
      line: nape.map(([a, y]) => [a, Math.min(0.2, y + 0.13 * smooth(1.5, 0.5, a))]),
    }),
  curly: (body) =>
    sculptShell(body, { thickness: (a, y) => 0.024 + 0.014 * smooth(0.05, 0.2, y), rugged: 0.018 }),
  long: (body) => {
    sculptShell(body, { thickness: full })
    sculptCurtain(body, { from: 0.15, end: -0.15, opening: 1.12 })
  },
  bob: (body) => {
    sculptShell(body, { thickness: full })
    sculptCurtain(body, { from: 0.15, end: 0.005, opening: 1.02, flare: 0.016 })
  },
  bun: (body) => {
    sculptShell(body, { thickness: trimmed })
    sculptTail(body, [
      [0, 0.222, 0.075, 0.012],
      [0, 0.216, 0.088, 0.034],
      [0, 0.2, 0.105, 0.042],
      [0, 0.18, 0.115, 0.034],
      [0, 0.168, 0.118, 0.008],
    ])
  },
  ponytail: (body) => {
    sculptShell(body, { thickness: trimmed })
    sculptTail(body, [
      [0, 0.17, 0.085, 0.012],
      [0, 0.165, 0.118, 0.022],
      [0, 0.12, 0.142, 0.029],
      [0, 0.05, 0.142, 0.027],
      [0, -0.03, 0.132, 0.02],
      [0, -0.085, 0.126, 0.006],
    ])
  },
  cap: (body) => {
    sculptShell(body, {
      line: level(0.142),
      thickness: (a, y) => 0.019 + 0.014 * smooth(0.15, 0.19, y),
      region: regions.hat,
      fade: 0.012,
    })
    const brim = (lift) =>
      Array.from({ length: 12 }, (_, i) => {
        const a = mix(-1.15, 1.15, i / 11)
        return (reach) => ({
          at: inHead([
            Math.sin(a) * (0.082 + reach * 0.1),
            0.152 + lift - reach * 0.12 * Math.cos(a),
            -0.02 - Math.cos(a) * (0.07 + reach),
          ]),
          joint: onHead,
          coat: [regions.hat, a, 0, 0],
        })
      })
    const upper = brim(0.006),
      lower = brim(0)
    body.shell(
      [
        lower.map((at) => at(0)),
        lower.map((at) => at(0.072)),
        upper.map((at) => at(0.072)),
        upper.map((at) => at(0)),
      ],
      { closed: false },
    )
  },
  cyclist: (body) =>
    sculptShell(body, {
      line: level(0.14),
      thickness: (a, y) => 0.028 + 0.012 * smooth(0.14, 0.22, y),
      region: regions.hat,
      fade: 0.012,
    }),
  motorcyclist: (body) =>
    sculptShell(body, {
      line: level(-0.03),
      thickness: () => 0.034,
      region: regions.helmet,
      fade: 0.03,
    }),
  beanie: (body) =>
    sculptShell(body, {
      line: level(0.118).map(([a, y]) => [a, y + (a ? -0.03 : 0.012)]),
      thickness: (a, y) => 0.013 + 0.015 * smooth(0.125, 0.165, y) + 0.01 * smooth(0.17, 0.22, y),
      region: regions.hat,
      fade: 0.01,
    }),
  collar: (body) => {
    const arc = 17
    const ring = (wide, deep, y, dip) =>
      Array.from({ length: arc }, (_, i) => {
        const a = mix(0.2, Math.PI * 2 - 0.2, i / (arc - 1))
        const front = clamp01(Math.cos(a))
        return {
          at: [Math.sin(a) * wide, y - dip * front, 0.013 - Math.cos(a) * deep],
          joint: [bones.chest, bones.head, 0.12],
          coat: [regions.layer, 0, 0, 0],
        }
      })
    body.shell([ring(0.058, 0.06, 1.462, 0.012), ring(0.061, 0.063, 1.503, 0.02), ring(0.066, 0.068, 1.505, 0.022), ring(0.089, 0.088, 1.456, 0.034)], { closed: false })
  },
  hood: (body) => {
    const steps = 15
    body.tube(
      Array.from({ length: steps }, (_, i) => {
        const a = mix(0.75, Math.PI * 2 - 0.75, i / (steps - 1))
        const back = clamp01(-Math.cos(a))
        const thick = 0.016 + 0.03 * back
        const out = [Math.sin(a), 0, -Math.cos(a)]
        return {
          center: [Math.sin(a) * 0.088, 1.445 + 0.018 * back, 0.016 - Math.cos(a) * (0.08 + 0.02 * back)],
          u: out,
          v: [0, 1, 0],
          wide: i % (steps - 1) ? thick : 0.004,
          deep: i % (steps - 1) ? thick * 1.25 : 0.004,
          joint: [bones.chest, bones.head, 0.1],
          coat: [regions.layer, 0, 0, 0],
        }
      }),
      7,
    )
  },
  scarf: (body) => {
    const steps = 17
    body.tube(
      Array.from({ length: steps }, (_, i) => {
        const a = (i / (steps - 1)) * Math.PI * 2
        return {
          center: [Math.sin(a) * 0.076, 1.482 - 0.022 * Math.cos(a), 0.012 - Math.cos(a) * 0.076],
          u: [Math.sin(a), 0, -Math.cos(a)],
          v: [0, 1, 0],
          wide: 0.026,
          deep: 0.036 + 0.006 * Math.sin(i * 2.1),
          joint: [bones.chest, bones.head, 0.35],
          coat: [regions.accent, 0, 0, 0],
        }
      }),
      7,
    )
    body.tube(
      [
        [1.46, 0.02],
        [1.42, 0.036],
        [1.32, 0.038],
        [1.2, 0.04],
        [1.13, 0.041],
      ].map(([y, wide]) => ({
        center: [0.045, y, -0.108 - 0.012 * bump(y - 1.3, 0.09)],
        u: [1, 0, 0],
        v: [0, 0, 1],
        wide,
        deep: 0.011,
        joint: [bones.chest, bones.spine, smooth(1.3, 1.1, y)],
        coat: [regions.accent, 0, 0, 0],
      })),
      7,
    )
  },
  coat: (body) => {
    const around = 22,
      rows = 7
    body.shell(
      Array.from({ length: rows }, (_, j) => {
        const t = j / (rows - 1)
        return Array.from({ length: around }, (_, i) => {
          const a = mix(0.13 + 0.12 * t, Math.PI * 2 - 0.13 - 0.12 * t, i / (around - 1))
          const fold = 0.006 * t * Math.sin(a * 5)
          const wide = mix(0.182, 0.25, smooth(0, 0.6, t)) + fold,
            deep = mix(0.135, 0.205, smooth(0, 0.6, t)) + fold
          const x = Math.sin(a) * wide
          return {
            at: [x, 1.05 - 0.49 * t, 0.012 - Math.cos(a) * deep],
            joint: [bones.pelvis, limb(bones.thigh, x), 0.85 * smooth(0.05, 0.6, t) * smooth(0, 0.09, Math.abs(x))],
            coat: [regions.layer, 0, 0, 0.05],
          }
        })
      }),
      { closed: false },
    )
  },
  glasses: (body) => {
    for (const side of [-1, 1]) {
      const rim = Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2
        return Array.from({ length: 4 }, (_, j) => {
          const b = (j / 4) * Math.PI * 2
          const r = 0.0185 + Math.cos(b) * 0.0022
          return {
            at: inHead([
              side * 0.034 + Math.cos(a) * r * 1.1,
              0.104 + Math.sin(a) * r * 0.86,
              -0.093 + Math.sin(b) * 0.0022,
            ]),
            joint: onHead,
            coat: [regions.frame, 0, 0, 0],
          }
        })
      })
      body.shell([...rim, rim[0]])
      const bar = (a, b) =>
        body.tube(
          [a, b].map((center) => ({
            center: inHead(center),
            u: [0, 1, 0],
            v: [1, 0, 0],
            wide: 0.0025,
            deep: 0.0025,
            joint: onHead,
            coat: [regions.frame, 0, 0, 0],
          })),
          4,
        )
      bar([side * 0.053, 0.108, -0.092], [side * 0.078, 0.108, -0.03])
      bar([side * 0.078, 0.108, -0.03], [side * 0.08, 0.1, 0.012])
      if (side > 0) bar([-0.014, 0.108, -0.096], [0.014, 0.108, -0.096])
    }
  },
}

export function headwearGeometry(style, fine) {
  const body = new Sculpture(fine)
  headwear[style](body)
  return body.geometry()
}

export function skirtGeometry() {
  const body = new Sculpture()
  const sides = 20,
    rows = 7
  const rings = Array.from({ length: rows }, (_, j) => {
    const t = j / (rows - 1)
    return Array.from({ length: sides }, (_, i) => {
      const a = (i / sides) * Math.PI * 2
      const fold = 0.008 * t * Math.sin(a * 6)
      const wide = mix(0.138, 0.212, t ** 0.75) + 0.034 * bump(t - 0.28, 0.2) + fold
      const deep = mix(0.096, 0.168, t ** 0.75) + 0.03 * bump(t - 0.28, 0.2) + fold
      const x = Math.sin(a) * wide
      return {
        at: [x, 1.05 - t, 0.006 + Math.cos(a) * deep],
        joint: [
          bones.pelvis,
          limb(bones.thigh, x),
          0.92 * smooth(0.08, 0.45, t) * smooth(0, 0.07, Math.abs(x)),
        ],
        coat: [regions.skirt, t, 0, 0.05],
      }
    })
  })
  body.shell(rings)
  return body.geometry()
}
