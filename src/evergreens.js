import { lerp, randomSource } from './drive.js'
import { bough, frond, sprayBranch, sprayLeaves } from './foliage.js'
import { limb } from './limb.js'

const fraction = (value) => value - Math.floor(value)
const golden = Math.PI * (3 - Math.sqrt(5))

export function coniferShape(seed) {
  const size = fraction(seed * 47.3),
    roll = fraction(seed * 31.7)
  const variety = roll < 0.4 ? 'cedar' : roll < 0.72 ? 'pine' : 'cypress'
  const height = { cedar: 7.5, pine: 7, cypress: 6 }[variety] + size * 4
  return { kind: 'conifer', variety, seed, height, crown: variety === 'cypress' ? 0.75 : 2.1, girth: { cedar: 0.24, pine: 0.22, cypress: 0.14 }[variety] }
}

const varieties = {
  cedar(batch, x, z, { height, crown, girth }, random) {
    limb(batch, [x, 0, z], [x, height * 0.96, z], girth, 0.03, 0x5b4a3d, 7)
    const whorls = 15
    for (let level = 0; level < whorls; level++) {
      const t = level / (whorls - 1)
      const y = lerp(1.5, height * 0.95, t ** 0.92)
      const reach = crown * (1 - t) ** 0.8 * (0.86 + random() * 0.26) + 0.24
      const count = t > 0.8 ? 4 : t > 0.5 ? 5 : 7
      for (let i = 0; i < count; i++)
        sprayBranch(batch.foliage, {
          from: [x, y + (random() - 0.5) * 0.35, z],
          yaw: level * golden + (i * Math.PI * 2) / count + (random() - 0.5) * 0.35,
          pitch: lerp(0.02, 0.75, t),
          droop: lerp(0.62, 0.2, t),
          length: reach * (0.84 + random() * 0.3),
          width: reach * 0.46 + 0.16,
          color: 0x2f4f3c,
          tip: 0x6d9076,
          cell: bough,
        })
    }
    sprayBranch(batch.foliage, { from: [x, height * 0.9, z], yaw: 0, pitch: 1.5, length: height * 0.13, width: 0.16, color: 0x54785c, cell: bough })
  },
  pine(batch, x, z, { height, crown, girth, seed }, random) {
    const lean = (fraction(seed * 9.1) - 0.5) * 0.9
    const at = (t) => [x + lean * t * t, height * t, z + lean * 0.4 * t]
    limb(batch, at(0), at(0.45), girth * 1.15, girth * 0.85, 0x6a4c39, 7)
    limb(batch, at(0.45), at(0.95), girth * 0.85, girth * 0.25, 0x8a5b3e, 6)
    for (let i = 0; i < 18; i++) {
      const t = 0.42 + (i / 17) * 0.54
      const from = at(t)
      const yaw = i * golden + seed * 20,
        reach = crown * (1.1 - ((t - 0.6) / 0.6) ** 2) * (0.6 + random() * 0.4)
      const end = [from[0] + Math.cos(yaw) * reach * 0.62, from[1] + reach * 0.3, from[2] + Math.sin(yaw) * reach * 0.62]
      limb(batch, from, end, girth * 0.3, 0.025, 0x7a5540, 4)
      for (let k = 0; k < 7; k++)
        sprayBranch(batch.foliage, {
          from: [end[0], end[1] + (k % 2) * 0.12, end[2]],
          yaw: yaw + (k - 3) * 0.9,
          pitch: random() * 1.1,
          droop: 0.35,
          length: 0.72 + random() * 0.38,
          width: 0.4,
          color: 0x35522f,
          tip: 0x7f9d56,
          cell: bough,
        })
    }
  },
  cypress(batch, x, z, { height, crown, girth, seed }, random) {
    limb(batch, [x, 0, z], [x, height * 0.5, z], girth, girth * 0.7, 0x6b5746, 6)
    const layers = Math.round(height / 0.55)
    for (let i = 0; i < layers; i++) {
      const t = i / (layers - 1)
      const radius = crown * Math.sin(Math.PI * Math.min(1, 0.2 + t * 0.78)) ** 0.7 * (0.9 + random() * 0.15) + 0.06
      sprayLeaves(batch.foliage, x, lerp(0.7, height, t), z, Math.max(0.3, radius), i % 2 ? 0x33533a : 0x3f6142, seed * 9 + i)
      for (let k = 0; k < 4; k++)
        sprayBranch(batch.foliage, {
          from: [x, lerp(0.4, height * 0.94, t), z],
          yaw: i * golden + (k * Math.PI) / 2,
          pitch: 1.12,
          length: radius * 1.7,
          width: radius * 0.42,
          droop: -0.2,
          color: 0x2f4d36,
          tip: 0x5b7d50,
          cell: bough,
        })
    }
  },
}

export function conifer(batch, x, z, shape) {
  varieties[shape.variety](batch, x, z, shape, randomSource(Math.floor(shape.seed * 1e6) + 1))
}

function ringedTrunk(batch, x, z, lean, height, bottom, top, tones) {
  const rings = Math.round(height / 0.36)
  const at = (t) => [x + lean * t * t, height * t, z]
  for (let i = 0; i < rings; i++) {
    const t = i / rings,
      radius = lerp(bottom, top, Math.min(1, t * 1.6)) * (t < 0.06 ? 1.25 : 1)
    limb(batch, at(t), at((i + 1) / rings), radius * 0.93, radius * 1.07, tones[i % tones.length], 8)
  }
  return at(1)
}

function plume(batch, [x, y, z], { count, length, width, from, to, droop, colors, seed, random }) {
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1)
    sprayBranch(batch.foliage, {
      from: [x, y + 0.14 * (1 - t), z],
      yaw: i * golden + seed * 6,
      pitch: lerp(from, to, t) + (random() - 0.5) * 0.16,
      droop: droop * (0.85 + random() * 0.3),
      length: length * (0.86 + random() * 0.22),
      width,
      sag: 0.62,
      color: colors[i % colors.length],
      tip: colors[(i + 1) % colors.length],
      cell: frond,
      segments: 4,
    })
  }
}

export function palm(batch, x, z, { height, crown, girth, seed }) {
  const random = randomSource(Math.floor(seed * 1e6) + 7)
  const lean = (fraction(seed * 5.1) - 0.5) * 0.4
  if (fraction(seed * 17.3) < 0.42) {
    const top = ringedTrunk(batch, x, z, lean * 2, height * 1.18, girth * 1.05, girth * 0.72, [0x8d7a66, 0x7d6b59])
    plume(batch, [top[0], top[1] - 0.18, top[2]], { count: 16, length: crown * 0.5, width: 0.3, from: -0.9, to: -1.4, droop: 0.2, colors: [0x9a7d52, 0x84683f], seed, random })
    plume(batch, top, { count: 26, length: crown * 0.72, width: crown * 0.24, from: 1.4, to: -0.45, droop: 0.95, colors: [0x5e8a45, 0x79a04f, 0x4b763c], seed, random })
    return
  }
  const top = ringedTrunk(batch, x, z, lean, height, girth * 1.75, girth * 1.4, [0x7b6650, 0x69553f, 0x836d55])
  limb(batch, [top[0], top[1] - 0.35, top[2]], [top[0], top[1] + 0.2, top[2]], girth * 1.4, girth * 1.9, 0x8f6f3f, 8)
  plume(batch, top, { count: 34, length: crown * 1.25, width: crown * 0.24, from: 1.35, to: -0.35, droop: 1.35, colors: [0x47733c, 0x5d8a45, 0x3b6536], seed, random })
}
