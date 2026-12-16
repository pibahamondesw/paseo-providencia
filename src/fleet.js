import * as T from 'three'
import { clamp, lerp } from './drive.js'

const ink = 0x15181d,
  trim = 0x23262c,
  glass = 0x1c2c38,
  chrome = 0xc9ced4,
  rubber = 0x16171a,
  lens = 0xf6f3e4,
  ember = 0x9c1420,
  plate = 0xf4f2e8

const hatch = { cowl: 0.27, crest: 0.43, fall: 0.86, tail: 0.965, deck: 1 }
const sedan = { cowl: 0.275, crest: 0.42, fall: 0.71, tail: 0.845, deck: 0.96 }
const suv = { cowl: 0.265, crest: 0.39, fall: 0.89, tail: 0.97, deck: 1 }

export const models = {
  baleno: {
    name: 'Suzuki Baleno',
    length: 3.99,
    width: 1.745,
    height: 1.5,
    base: 2.52,
    ...hatch,
    belt: 0.93,
    nose: 0.74,
    grille: 'wide',
  },
  swift: {
    name: 'Suzuki Swift',
    length: 3.84,
    width: 1.735,
    height: 1.52,
    base: 2.45,
    ...hatch,
    cowl: 0.26,
    crest: 0.4,
    belt: 0.95,
    nose: 0.76,
    grille: 'hexagon',
  },
  morning: {
    name: 'Kia Morning',
    length: 3.6,
    width: 1.595,
    height: 1.485,
    base: 2.4,
    ...hatch,
    cowl: 0.235,
    crest: 0.39,
    belt: 0.93,
    nose: 0.75,
    grille: 'slim',
  },
  p208: {
    name: 'Peugeot 208',
    length: 4.06,
    width: 1.745,
    height: 1.43,
    base: 2.54,
    ...hatch,
    cowl: 0.3,
    crest: 0.46,
    belt: 0.93,
    nose: 0.74,
    grille: 'wide',
  },
  yaris: {
    name: 'Toyota Yaris',
    length: 4.43,
    width: 1.73,
    height: 1.475,
    base: 2.55,
    ...sedan,
    belt: 0.93,
    nose: 0.72,
    grille: 'low',
  },
  accent: {
    name: 'Hyundai Accent',
    length: 4.44,
    width: 1.73,
    height: 1.47,
    base: 2.6,
    ...sedan,
    fall: 0.73,
    belt: 0.93,
    nose: 0.73,
    grille: 'hexagon',
  },
  sail: {
    name: 'Chevrolet Sail',
    length: 4.3,
    width: 1.735,
    height: 1.5,
    base: 2.5,
    ...sedan,
    belt: 0.95,
    nose: 0.77,
    grille: 'split',
  },
  v16: {
    name: 'Nissan V16',
    length: 4.33,
    width: 1.65,
    height: 1.375,
    base: 2.43,
    ...sedan,
    cowl: 0.29,
    crest: 0.41,
    fall: 0.72,
    tail: 0.8,
    deck: 0.985,
    belt: 0.87,
    nose: 0.75,
    square: true,
    grille: 'slim',
  },
  rav4: {
    name: 'Toyota RAV4',
    length: 4.6,
    width: 1.855,
    height: 1.685,
    base: 2.69,
    ...suv,
    belt: 1.05,
    nose: 0.92,
    clear: 0.2,
    cladding: true,
    wheel: 0.36,
    grille: 'hexagon',
  },
  zs: {
    name: 'MG ZS',
    length: 4.32,
    width: 1.81,
    height: 1.65,
    base: 2.585,
    ...suv,
    belt: 1.02,
    nose: 0.86,
    clear: 0.17,
    cladding: true,
    wheel: 0.34,
    grille: 'wide',
  },
  l200: {
    name: 'Mitsubishi L200',
    length: 5.3,
    width: 1.815,
    height: 1.79,
    base: 3,
    cowl: 0.265,
    crest: 0.36,
    fall: 0.585,
    tail: 0.63,
    deck: 1,
    belt: 1.12,
    nose: 0.98,
    clear: 0.24,
    cladding: true,
    wheel: 0.385,
    pickup: true,
    grille: 'split',
  },
  partner: {
    name: 'Peugeot Partner',
    length: 4.4,
    width: 1.85,
    height: 1.82,
    base: 2.79,
    ...suv,
    cowl: 0.235,
    crest: 0.36,
    fall: 0.97,
    tail: 0.985,
    belt: 1.06,
    nose: 0.86,
    blind: true,
    grille: 'low',
  },
  dolphin: {
    name: 'BYD Dolphin',
    length: 4.29,
    width: 1.77,
    height: 1.57,
    base: 2.7,
    ...hatch,
    cowl: 0.22,
    crest: 0.38,
    belt: 0.96,
    nose: 0.79,
    grille: 'closed',
  },
  charger: {
    name: 'Dodge Charger',
    length: 5.04,
    width: 1.905,
    height: 1.48,
    base: 3.05,
    ...sedan,
    cowl: 0.31,
    crest: 0.45,
    fall: 0.71,
    tail: 0.86,
    belt: 0.95,
    nose: 0.8,
    wheel: 0.36,
    grille: 'wide',
  },
  sprinter: {
    name: 'Mercedes-Benz Sprinter',
    length: 5.93,
    width: 2.02,
    height: 2.62,
    base: 3.665,
    cowl: 0.135,
    crest: 0.25,
    fall: 0.985,
    tail: 0.995,
    deck: 1,
    belt: 1.2,
    nose: 0.98,
    clear: 0.2,
    wheel: 0.36,
    blind: true,
    upright: true,
    grille: 'wide',
  },
}

const common = [
  'baleno',
  'swift',
  'morning',
  'yaris',
  'accent',
  'rav4',
  'sail',
  'zs',
  'p208',
  'l200',
  'v16',
  'partner',
  'dolphin',
]
const taxis = ['v16', 'yaris', 'accent']
export const modelOf = (a) => {
  if (a.police) return 'charger'
  if (a.model) return a.model
  const seed = Math.floor(a.seed)
  return seed % 6 === 0 ? taxis[seed % 3] : common[(seed * 5 + 3) % common.length]
}
export const isTaxi = (a) => !a.police && !a.model && Math.floor(a.seed) % 6 === 0

const paints = [
  0xf1f2f0, 0x9da4ab, 0x2a2d33, 0xe8e6df, 0x7f1d22, 0x1f3f6e, 0x5d646c, 0xc7cbcf, 0xb3271f, 0x3a5a78,
  0x16181c, 0x8a7f6d, 0xf1f2f0, 0x2f5d50, 0xc96a24,
]
export const paintOf = (a) =>
  a.police ? 0xf8f8f2 : isTaxi(a) ? 0x14161a : (a.paint ?? paints[Math.floor(a.seed * 3) % paints.length])

function sheet() {
  const parts = new Map()
  const tone = new T.Color()
  const origin = { wheel: [0, 0, 0] }
  const layer = (name) => {
    if (!parts.has(name)) parts.set(name, { position: [], normal: [], color: [], finish: [], wheel: [] })
    return parts.get(name)
  }
  function triangle(points, normals, { color, paint = 0, shine = 0.1, part = 'body' }) {
    const target = layer(part)
    tone.setHex(color)
    points.forEach((p, i) => {
      target.position.push(...p)
      target.normal.push(...normals[i])
      target.color.push(tone.r, tone.g, tone.b)
      target.finish.push(paint, shine)
      target.wheel.push(...origin.wheel)
    })
  }
  const facing = (a, b, c) => {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    const size = Math.hypot(...n)
    return size < 1e-9 ? [0, 0, 0] : n.map((value) => value / size)
  }
  function quad(a, b, c, d, style) {
    const n = facing(a, b, c)
    triangle([a, b, c], [n, n, n], style)
    triangle([a, c, d], [n, n, n], style)
  }
  function grid(rows, style, flip = false) {
    const normals = rows.map((row) => row.map(() => [0, 0, 0]))
    const cell = (i, j) => {
      const corners = [
        [i, j],
        [i, j + 1],
        [i + 1, j + 1],
        [i + 1, j],
      ]
      return flip ? corners.reverse() : corners
    }
    const at = ([i, j]) => rows[i][j]
    for (let i = 0; i < rows.length - 1; i++)
      for (let j = 0; j < rows[0].length - 1; j++) {
        const corners = cell(i, j)
        const [a, b, c, d] = corners.map(at)
        const n = facing(a, c, d).map((value, k) => value + facing(a, b, c)[k])
        for (const [u, v] of corners) n.forEach((value, k) => (normals[u][v][k] += value))
      }
    for (const row of normals)
      for (const n of row) {
        const size = Math.hypot(...n) || 1
        n.forEach((value, k) => (n[k] = value / size))
      }
    for (let i = 0; i < rows.length - 1; i++)
      for (let j = 0; j < rows[0].length - 1; j++) {
        const look = style(i, j)
        if (!look) continue
        const corners = cell(i, j)
        const points = corners.map(at)
        const n = look.flat
          ? Array(4).fill(facing(points[0], points[1], points[2]))
          : corners.map(([u, v]) => normals[u][v])
        triangle([points[0], points[1], points[2]], [n[0], n[1], n[2]], look)
        triangle([points[0], points[2], points[3]], [n[0], n[2], n[3]], look)
      }
  }
  function box(x, y, z, w, h, d, style, pitch = 0) {
    const cos = Math.cos(pitch),
      sin = Math.sin(pitch)
    const p = (a, b, c) => {
      const v = (b * h) / 2,
        u = (c * d) / 2
      return [x + (a * w) / 2, y + v * cos - u * sin, z + v * sin + u * cos]
    }
    const faces = [
      [p(-1, -1, 1), p(1, -1, 1), p(1, 1, 1), p(-1, 1, 1)],
      [p(1, -1, -1), p(-1, -1, -1), p(-1, 1, -1), p(1, 1, -1)],
      [p(1, -1, 1), p(1, -1, -1), p(1, 1, -1), p(1, 1, 1)],
      [p(-1, -1, -1), p(-1, -1, 1), p(-1, 1, 1), p(-1, 1, -1)],
      [p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1)],
      [p(-1, -1, -1), p(1, -1, -1), p(1, -1, 1), p(-1, -1, 1)],
    ]
    for (const face of faces) quad(...face, style)
  }
  function disc(x, y, z, radius, side, style, segments = 14) {
    for (let i = 0; i < segments; i++) {
      const a = (i / segments) * Math.PI * 2,
        b = ((i + 1) / segments) * Math.PI * 2
      const rim = (angle) => [x, y + Math.cos(angle) * radius, z + Math.sin(angle) * radius]
      const look = typeof style === 'function' ? style(i) : style
      const points = side > 0 ? [[x, y, z], rim(b), rim(a)] : [[x, y, z], rim(a), rim(b)]
      triangle(points, Array(3).fill([side, 0, 0]), look)
    }
  }
  function tire(x, y, z, radius, width, side, steerable) {
    origin.wheel = [y, z, steerable ? 2 : 1]
    const segments = 16
    const inner = x - (side * width) / 2,
      outer = x + (side * width) / 2
    const rows = Array.from({ length: segments + 1 }, (_, i) => {
      const a = (i / segments) * Math.PI * 2
      const ring = (at, r) => [at, y + Math.cos(a) * r, z + Math.sin(a) * r]
      return [
        ring(inner, radius),
        ring(outer - side * 0.02, radius),
        ring(outer, radius * 0.93),
        ring(outer, radius * 0.66),
      ]
    })
    grid(rows, () => ({ color: rubber, shine: 0.04 }), side < 0)
    disc(
      outer - side * 0.012,
      y,
      z,
      radius * 0.68,
      side,
      (i) => ({ color: i % 3 ? 0x2b2e33 : chrome, shine: 0.35 }),
      15,
    )
    disc(outer + side * 0.004, y, z, radius * 0.17, side, { color: chrome, shine: 0.5 }, 8)
    origin.wheel = [0, 0, 0]
  }
  return { parts, quad, grid, box, disc, tire }
}

const shells = (spec) => {
  const { length, width, height, belt, nose } = spec
  const front = -length / 2
  const along = (t) => front + t * length
  const clear = spec.clear ?? 0.14
  const half = width / 2
  const wheel = spec.wheel ?? 0.31
  const axleFront = along(0.195 + (spec.upright ? -0.03 : 0)),
    axleRear = axleFront + spec.base
  const doorFront = along(spec.cowl) + (spec.upright ? 0.12 : 0.18),
    doorRear = along(lerp(spec.crest, spec.fall, spec.pickup ? 0.97 : spec.upright ? 0.12 : 0.9))
  const doorSplit = spec.blind || spec.pickup === 'single' ? doorRear : lerp(doorFront, doorRear, 0.55)
  return {
    front,
    along,
    clear,
    half,
    wheel,
    axleFront,
    axleRear,
    doorFront,
    doorSplit,
    doorRear,
    height,
    belt,
    nose,
  }
}

function lowerBody(s, spec, frame, livery) {
  const { along, clear, half, belt, nose, doorFront, doorSplit, doorRear } = frame
  const cowl = along(spec.cowl),
    tail = along(spec.tail),
    end = along(1),
    start = along(0)
  const deck = spec.pickup ? belt - 0.04 : belt * (spec.deck === 1 ? 1 : 1.02)
  const bulge = spec.square ? 0.965 : 1
  const stations = [
    [start, 0.66, nose * 0.84, 0.36],
    [start + 0.03, 0.8, nose * 0.95, clear + 0.07],
    [start + 0.14, 0.92, nose, clear],
    [start + 0.42, 0.985, lerp(nose, belt, 0.4), clear],
    [lerp(start + 0.42, cowl, 0.6), 1, lerp(nose, belt, 0.78), clear],
    [cowl, 1, belt, clear],
    [doorFront, 1, belt, clear],
    [doorSplit, 1, belt + 0.01, clear],
    [doorRear, 1, belt + 0.02, clear],
    [Math.max(doorRear + 0.04, tail - 0.1), 0.995, deck, clear],
    [end - 0.3, 0.97, deck, clear + 0.03],
    [end - 0.08, 0.91, deck - 0.02, clear + 0.06],
    [end, 0.8, deck - 0.09, 0.4],
  ].filter(([z], i, all) => i === 0 || z > all[i - 1][0] + 0.001)
  const section = ([z, w, top, bottom]) => {
    const x = half * w
    const right = [
      [0, top + (z < cowl ? 0.035 : 0.012)],
      [x * 0.62, top + (z < cowl ? 0.026 : 0.01)],
      [x * 0.87, top - 0.012],
      [x * 0.965 * bulge, top - 0.075],
      [x, lerp(bottom, top, 0.58)],
      [x * 0.985, lerp(bottom, top, 0.3)],
      [x * 0.95, bottom + 0.05],
      [x * 0.86, bottom],
    ]
    const points = right.map(([px, py]) => [px, py, z])
    return [...points.slice().reverse(), ...right.slice(1).map(([px, py]) => [-px, py, z])]
  }
  const rows = stations.map(section)
  const closeUp = (row, z) => row.map(([x, y]) => [x * 0.02, lerp(y, (nose + 0.3) / 2, 0.98), z])
  rows.unshift(closeUp(rows[0], start - 0.005))
  rows.push(closeUp(rows.at(-1), end + 0.005))
  const bands = rows[0].length - 1
  const side = 5
  const style = (i, j) => {
    const onRight = j < bands / 2
    const band = onRight ? j : bands - 1 - j
    const z = (rows[i][j][2] + rows[i + 1][j][2]) / 2
    const inDoor = z > doorFront && z < doorRear && band >= 1 && band < side
    const part = inDoor
      ? (onRight ? 'door right ' : 'door left ') + (z < doorSplit ? 'front' : 'rear')
      : 'body'
    if (band === 0) return { color: ink, shine: 0.02 }
    if (band === 1 && (spec.cladding || z < start + 0.3 || z > end - 0.3))
      return { color: trim, shine: 0.05, part }
    if (spec.pickup && band >= 6 && z > doorRear + 0.05 && z < end - 0.06) return { color: ink, shine: 0.02 }
    const custom = livery?.({
      z,
      band,
      side: onRight ? 1 : -1,
      start,
      end,
      cowl,
      tail,
      doorFront,
      doorSplit,
      doorRear,
    })
    return custom === undefined
      ? { color: 0xffffff, paint: 1, shine: 0.16, part }
      : { color: custom, shine: 0.16, part }
  }
  s.grid(rows, style)
  for (const at of [doorFront, ...(doorSplit === doorRear ? [] : [doorSplit]), doorRear])
    for (const sign of [-1, 1]) {
      const x = sign * (half + 0.002)
      s.box(x * 0.985, lerp(clear, belt, 0.53), at, 0.035, (belt - clear) * 0.74, 0.014, {
        color: ink,
        shine: 0,
      })
    }
}

function greenhouse(s, spec, frame, livery) {
  const { along, half, belt, height, doorFront, doorSplit, doorRear } = frame
  const zc = along(spec.cowl) + 0.02,
    zr0 = along(spec.crest),
    zr1 = along(spec.fall),
    zt = along(spec.tail)
  const roofWidth = spec.upright ? 0.93 : spec.square ? 0.76 : 0.72
  const levels = [0, 0.1, 0.5, 0.86, 1]
  const shape = (v) => {
    const y = lerp(belt - 0.01, height - 0.05, v)
    const bow = Math.sin(v * Math.PI) * 0.03
    return {
      y,
      x: half * lerp(0.945, roofWidth, v ** 1.25) + bow * 0.4,
      front: lerp(zc, zr0, v) - bow,
      rear: lerp(zt, zr1, v) + bow,
    }
  }
  const isGlass = (k) => k === 1 || k === 2
  const paintwork = (zone) => {
    const color = livery?.({ zone })
    return color === undefined ? { color: 0xffffff, paint: 1, shine: 0.16 } : { color, shine: 0.16 }
  }
  for (const sign of [-1, 1]) {
    const splits = levels.map((v) => {
      const { y, x, front, rear } = shape(v)
      const pillar = 0.055
      const stops = [
        front,
        front + pillar,
        Math.max(front + pillar + 0.01, doorSplit - 0.045),
        doorSplit + 0.045,
        Math.max(doorSplit + 0.06, Math.min(doorRear, rear - 0.2)),
        Math.max(doorSplit + 0.08, Math.min(doorRear + 0.07, rear - 0.12)),
        rear - 0.1,
        rear,
      ]
      return stops.map((z) => [sign * x, y, z])
    })
    s.grid(
      splits,
      (i, j) => {
        const part =
          j < 2
            ? `door ${sign > 0 ? 'right' : 'left'} front`
            : j < 4 && !spec.blind
              ? `door ${sign > 0 ? 'right' : 'left'} rear`
              : 'body'
        const panel = { ...paintwork('pillar'), part: j === 2 || j > 4 || j === 0 ? 'body' : part }
        if (!isGlass(i)) return panel
        if (j === 1 || (j === 3 && !spec.blind) || (j === 5 && !spec.blind && zt - doorRear > 0.55))
          return { color: glass, shine: 0.55, part: 'glass ' + part }
        if (j === 2 || (j === 4 && !spec.blind)) return { color: ink, shine: 0.2, part: 'body' }
        return panel
      },
      sign < 0,
    )
  }
  for (const end of [-1, 1]) {
    const rows = levels.map((v) => {
      const { y, x, front, rear } = shape(v)
      const z = end < 0 ? front : rear
      return [-1, -0.88, -0.45, 0, 0.45, 0.88, 1].map((u) => [u * x, y, z + end * 0.055 * (1 - u * u)])
    })
    s.grid(
      rows,
      (i, j) =>
        isGlass(i) && j > 0 && j < 5 && !(end > 0 && spec.upright)
          ? { color: glass, shine: 0.55, part: 'glass body' }
          : paintwork(end < 0 ? 'header' : 'hatch'),
      end < 0,
    )
  }
  const top = shape(1)
  const rows = [0, 0.12, 0.5, 0.88, 1].map((t) =>
    [-1, -0.8, 0, 0.8, 1].map((u) => {
      const bow = t === 0 || t === 1 ? 0.055 * (1 - u * u) * (t ? 1 : -1) : 0
      const crown = Math.sin(Math.PI * clamp(t, 0.08, 0.92)) * 0.045 * (1 - 0.55 * u * u)
      return [u * top.x, top.y + (Math.abs(u) === 1 ? 0 : crown), lerp(top.front, top.rear, t) + bow]
    }),
  )
  s.grid(rows, () => paintwork('roof'), true)
}

function faceDetails(s, spec, frame) {
  const { along, half, nose, belt, clear } = frame
  const front = along(0),
    rear = along(1)
  const wide = {
    slim: [0.9, 0.07],
    wide: [1.12, 0.17],
    hexagon: [0.86, 0.2],
    split: [0.96, 0.15],
    low: [1, 0.09],
    closed: [0.4, 0.03],
  }[spec.grille]
  const dark = { color: ink, shine: 0.2 }
  s.box(0, nose * 0.76, front + 0.005, half * wide[0], wide[1], 0.05, dark)
  s.box(0, clear + 0.17, front + 0.02, half * 1.24, 0.15, 0.06, dark)
  if (spec.grille === 'split')
    s.box(0, nose * 0.76, front - 0.02, half * 0.98, 0.03, 0.02, { color: chrome, shine: 0.6 })
  s.disc(0, nose * 0.77, front - 0.03, 0.001, 1, dark, 3)
  s.box(0, nose * 0.78, front - 0.022, 0.12, 0.07, 0.02, { color: chrome, shine: 0.6 })
  s.box(0, clear + 0.28, front - 0.012, 0.36, 0.12, 0.02, { color: plate, shine: 0.05 })
  s.box(0, spec.deck === 1 ? nose * 0.86 : belt * 0.7, rear + 0.012, 0.4, 0.13, 0.02, {
    color: plate,
    shine: 0.05,
  })
  s.box(0, clear + 0.2, rear - 0.03, half * 1.5, 0.1, 0.06, { color: trim, shine: 0.05 })
  if (spec.upright) {
    for (const side of [-1, 1])
      s.box(side * half * 0.4, 1.86, rear + 0.04, half * 0.6, 0.62, 0.06, { color: glass, shine: 0.55 })
    s.box(0, 1.35, rear + 0.04, 0.025, 1.9, 0.06, dark)
  }
  for (const side of [-1, 1]) {
    const tallLamp = spec.square ? 0.12 : 0.13
    s.box(
      side * half * 0.7,
      nose * 0.86,
      front + 0.055,
      half * 0.4,
      tallLamp,
      0.13,
      { color: lens, shine: 0.5 },
      -0.12,
    )
    s.box(side * half * 0.7, nose * 0.86 - tallLamp / 2, front + 0.045, half * 0.42, 0.02, 0.13, dark)
    const high = spec.deck === 1 && !spec.pickup
    s.box(
      side * half * (high ? 0.83 : 0.73),
      belt * (high ? 0.93 : 0.82),
      rear - 0.045,
      half * (high ? 0.16 : 0.36),
      high ? 0.26 : 0.15,
      0.1,
      { color: ember, shine: 0.4 },
    )
    s.box(side * (half + 0.09), belt + 0.06, frame.doorFront + 0.18, 0.17, 0.12, 0.09, {
      color: 0xffffff,
      paint: 1,
      shine: 0.16,
      part: `door ${side > 0 ? 'right' : 'left'} front`,
    })
    s.box(side * (half - 0.02), belt + 0.03, frame.doorFront + 0.19, 0.12, 0.03, 0.05, {
      ...dark,
      part: `door ${side > 0 ? 'right' : 'left'} front`,
    })
    for (const [z, row] of [
      [frame.doorSplit - 0.14, 'front'],
      ...(frame.doorSplit === frame.doorRear ? [] : [[frame.doorRear - 0.14, 'rear']]),
    ])
      s.box(side * (half + 0.006), belt - 0.15, z, 0.03, 0.028, 0.17, {
        color: chrome,
        shine: 0.45,
        part: `door ${side > 0 ? 'right' : 'left'} ${row}`,
      })
  }
}

function runningGear(s, frame) {
  const { half, wheel, axleFront, axleRear } = frame
  for (const side of [-1, 1])
    for (const z of [axleFront, axleRear]) {
      s.disc(side * (half + 0.004), wheel + 0.015, z, wheel + 0.055, side, { color: 0x0c0d10, shine: 0 }, 18)
      s.tire(side * (half - 0.085), wheel, z, wheel, 0.2, side, z === axleFront)
    }
}

const liveries = {
  taxi: (c) => (c.zone === 'roof' || c.zone === 'header' ? 0xf7b813 : undefined),
  police: (c) => {
    if (c.zone) return undefined
    const green = 0x145c3c
    if (c.z < c.cowl - 0.1 && c.band >= 5) return green
    return c.band >= 1 && c.band <= 2 ? green : undefined
  },
  ambulance: (c) => (c.zone ? undefined : c.band === 3 ? 0xd8262c : c.band === 2 ? 0x1d4f9c : undefined),
}

export function carParts(model, livery) {
  const spec = models[model]
  const frame = shells(spec)
  const s = sheet()
  lowerBody(s, spec, frame, liveries[livery])
  greenhouse(s, spec, frame, liveries[livery])
  faceDetails(s, spec, frame)
  runningGear(s, frame)
  if (livery === 'taxi')
    s.box(0, spec.height + 0.07, frame.along(spec.crest) + 0.3, 0.5, 0.14, 0.2, {
      color: 0xffe9a8,
      shine: 0.1,
    })
  if (livery === 'police' || livery === 'ambulance')
    s.box(0, spec.height + 0.02, frame.along(spec.crest) + 0.34, 1.1, 0.05, 0.28, { color: ink, shine: 0.3 })
  return { parts: s.parts, spec, frame }
}

export function geometryOf(layers) {
  const geometry = new T.BufferGeometry()
  for (const [name, size] of [
    ['position', 3],
    ['normal', 3],
    ['color', 3],
    ['finish', 2],
    ['wheel', 3],
  ]) {
    const count = layers.reduce((sum, layer) => sum + layer[name].length, 0)
    const data = new Float32Array(count)
    let offset = 0
    for (const layer of layers) {
      data.set(layer[name], offset)
      offset += layer[name].length
    }
    geometry.setAttribute(name, new T.BufferAttribute(data, size))
  }
  return geometry
}

function skyline() {
  const width = 128,
    height = 64
  const stops = [
    [0, 0x23262c],
    [0.44, 0x3a4148],
    [0.51, 0x5d6a70],
    [0.53, 0xffffff],
    [0.64, 0xdcebf2],
    [1, 0x6f9fc4],
  ]
  const data = new Uint8Array(width * height * 4)
  const from = new T.Color(),
    to = new T.Color()
  for (let j = 0; j < height; j++) {
    const t = j / (height - 1)
    const i = Math.max(
      1,
      stops.findIndex(([at]) => at >= t),
    )
    from
      .setHex(stops[i - 1][1], T.LinearSRGBColorSpace)
      .lerp(
        to.setHex(stops[i][1], T.LinearSRGBColorSpace),
        (t - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]),
      )
    for (let x = 0; x < width; x++) {
      const building = x % 8 < 5 && t > 0.5 && t < 0.56 + 0.05 * Math.sin(x)
      const tone = building ? [76, 90, 98] : [from.r * 255, from.g * 255, from.b * 255]
      data.set([...tone, 255], (j * width + x) * 4)
    }
  }
  const map = new T.DataTexture(data, width, height)
  map.colorSpace = T.SRGBColorSpace
  map.mapping = T.EquirectangularReflectionMapping
  map.magFilter = map.minFilter = T.LinearFilter
  map.needsUpdate = true
  return map
}

let surroundings
export const reflectionLevel = { value: 1 }

export function bodywork(transparent = false) {
  surroundings ??= skyline()
  const material = new T.MeshPhongMaterial({
    vertexColors: true,
    envMap: surroundings,
    combine: T.MixOperation,
    reflectivity: 1,
    specular: 0x3a3a3a,
    shininess: 60,
    side: T.DoubleSide,
  })
  if (transparent) Object.assign(material, { transparent: true, opacity: 0.42, depthWrite: false })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.reflectionLevel = reflectionLevel
    shader.vertexShader =
      `attribute vec2 finish;
      attribute vec3 wheel;
      attribute vec4 dents;
      attribute vec4 motion;
      varying float shine;
      varying float coverage;
      ` +
      shader.vertexShader
        .replace(
          '#include <color_vertex>',
          '#include <color_vertex>\nvColor.rgb=mix(color.rgb,color.rgb*instanceColor.rgb,finish.x);',
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
        shine=finish.y;
        coverage=motion.z;
        if(wheel.z>.5){
          vec2 hub=transformed.yz-wheel.xy;
          float c=cos(motion.x),s=sin(motion.x);
          transformed.yz=wheel.xy+vec2(hub.x*c-hub.y*s,hub.x*s+hub.y*c);
          if(wheel.z>1.5){
            float hubX=sign(transformed.x)*.76;
            vec2 arm=vec2(transformed.x-hubX,transformed.z-wheel.y);
            float k=cos(motion.y),q=sin(motion.y);
            transformed.x=hubX+arm.x*k+arm.y*q;
            transformed.z=wheel.y-arm.x*q+arm.y*k;
          }
        }
        float crush=(transformed.z<0.?dents.x:dents.y)*pow(max(0.,abs(transformed.z)-1.15),2.);
        float fold=(transformed.x<0.?dents.w:dents.z)*max(0.,abs(transformed.x)-.35)*max(0.,1.-abs(transformed.z)*.5);
        transformed.z-=sign(transformed.z)*crush*(.36+.06*sin(transformed.x*12.));
        transformed.y+=crush*(.1*sin(transformed.x*8.)+.05)+fold*.1*sin(transformed.z*11.);
        transformed.x-=sign(transformed.x)*fold*(.46+.12*cos(transformed.y*18.));`,
        )
    shader.fragmentShader =
      'varying float shine;varying float coverage;uniform float reflectionLevel;\n' +
      shader.fragmentShader
        .replace(
          '#include <clipping_planes_fragment>',
          `#include <clipping_planes_fragment>
        if(coverage<1.0 && fract(52.982*fract(dot(gl_FragCoord.xy,vec2(0.06711,0.00584))))>=coverage) discard;`,
        )
        .replace('#include <specularmap_fragment>', 'float specularStrength=shine*reflectionLevel;')
  }
  return material
}

const variants = [...common, 'charger', 'sprinter'].map((model) => [
  model,
  model === 'charger' ? 'police' : model === 'sprinter' ? 'ambulance' : undefined,
])
for (const model of taxis) variants.push([model, 'taxi'])
const variantKey = (model, livery) => model + (livery ? ' ' + livery : '')

export function fleet(scene, capacity = 36) {
  const material = bodywork()
  const lines = new Map()
  const tint = new T.Color()
  function lineFor(key) {
    if (lines.has(key)) return lines.get(key)
    const [model, livery] = variants.find(([m, l]) => variantKey(m, l) === key)
    const { parts, spec, frame } = carParts(model, livery)
    const geometry = geometryOf([...parts.values()])
    const dents = new T.InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(
      T.DynamicDrawUsage,
    )
    const motion = new T.InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(
      T.DynamicDrawUsage,
    )
    geometry.setAttribute('dents', dents)
    geometry.setAttribute('motion', motion)
    const mesh = new T.InstancedMesh(geometry, material, capacity)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.setColorAt(0, tint.setHex(0xffffff))
    mesh.instanceColor.setUsage(T.DynamicDrawUsage)
    mesh.castShadow = mesh.receiveShadow = true
    mesh.frustumCulled = false
    mesh.count = 0
    scene.add(mesh)
    const line = { mesh, dents, motion, spec, frame }
    lines.set(key, line)
    return line
  }
  return {
    begin() {
      for (const { mesh } of lines.values()) mesh.count = 0
    },
    park(a, matrix, visibility) {
      const line = lineFor(variantKey(modelOf(a), a.police ? 'police' : isTaxi(a) ? 'taxi' : undefined))
      const { mesh } = line
      if (mesh.count < capacity) {
        const i = mesh.count++
        const [front, rear, right, left] = a.dents ?? [0, 0, 0, 0]
        mesh.setMatrixAt(i, matrix)
        mesh.setColorAt(i, tint.setHex(paintOf(a)))
        line.dents.setXYZW(i, front, rear, right, left)
        line.motion.setXYZW(
          i,
          -((a.rolled ?? 0) / line.frame.wheel) % (Math.PI * 2),
          a.wheelAngle ?? 0,
          visibility,
          0,
        )
      }
      return line
    },
    finish() {
      for (const { mesh, dents, motion } of lines.values()) {
        mesh.visible = mesh.count > 0
        if (!mesh.count) continue
        for (const [attribute, size] of [
          [mesh.instanceMatrix, 16],
          [mesh.instanceColor, 3],
          [dents, 4],
          [motion, 4],
        ]) {
          attribute.clearUpdateRanges()
          attribute.addUpdateRange(0, mesh.count * size)
          attribute.needsUpdate = true
        }
      }
    },
  }
}

export function fireEngine() {
  const s = sheet()
  const spec = { length: 8.2, width: 2.5, height: 3.05, crest: 0.08, deck: 1 }
  const frame = {
    front: -4.1,
    half: 1.25,
    wheel: 0.5,
    axleFront: -2.75,
    axleRear: 2.1,
    nose: 1.15,
    belt: 1.5,
    clear: 0.42,
  }
  const red = { color: 0xffffff, paint: 1, shine: 0.18 },
    steel = { color: 0xb8bec4, shine: 0.35 },
    white = { color: 0xf4f2ea, shine: 0.12 },
    dark = { color: ink, shine: 0.1 },
    window = { color: glass, shine: 0.55 }
  const cabProfile = [
    [-4.1, 0.55, 1.45],
    [-4.06, 0.45, 1.6],
    [-3.82, 0.42, 2.62],
    [-3.6, 0.42, 2.82],
    [-2.02, 0.42, 2.82],
  ]
  for (const side of [-1, 1]) {
    for (let i = 1; i < cabProfile.length; i++) {
      const [z0, b0, t0] = cabProfile[i - 1],
        [z1, b1, t1] = cabProfile[i]
      const x = side * 1.25
      const face = [
        [x, b0, z0],
        [x, b1, z1],
        [x, t1, z1],
        [x, t0, z0],
      ]
      s.quad(...(side < 0 ? face : face.reverse()), { ...red, part: 'body' })
    }
    s.box(side * 1.255, 2.1, -3.2, 0.02, 0.86, 0.82, window)
    s.box(side * 1.255, 2.1, -2.38, 0.02, 0.86, 0.56, window)
    s.box(side * 1.258, 1.4, -2.72, 0.012, 1.9, 0.02, dark)
    s.box(side * 1.27, 1.45, -2.86, 0.04, 0.05, 0.2, steel)
    s.box(side * 1.258, 1.28, 1, 0.014, 0.22, 6.2, white)
    s.box(side * 1.262, 1.12, 1, 0.014, 0.07, 6.2, { color: 0xe9d23c, shine: 0.2 })
    for (let i = 0; i < 4; i++) {
      const z = -1.2 + i * 1.28
      s.box(side * 1.262, 1.98, z, 0.02, 1, 1.12, steel)
      for (let j = 0; j < 5; j++) s.box(side * 1.275, 1.62 + j * 0.18, z, 0.01, 0.02, 1.1, dark)
    }
    s.box(side * 0.93, 1.02, -4.12, 0.42, 0.24, 0.06, { color: lens, shine: 0.5 })
    s.box(side * 1.02, 1.15, 4.12, 0.2, 0.4, 0.05, { color: ember, shine: 0.4 })
    s.box(side * 1.5, 2.15, -3.95, 0.16, 0.5, 0.12, dark)
    s.box(side * 1.37, 2.36, -3.95, 0.2, 0.04, 0.05, dark)
    s.box(side * 0.34, 3.32, 0.5, 0.07, 0.1, 7.1, steel)
    for (const z of [frame.axleFront, frame.axleRear]) {
      s.disc(side * 1.262, 0.52, z, 0.6, side, { color: 0x0c0d10, shine: 0 }, 18)
      s.tire(side * 1.13, 0.5, z, 0.5, 0.3, side, z < 0)
    }
  }
  for (let i = 0; i < 18; i++) s.box(0, 3.32, -2.9 + i * 0.4, 0.66, 0.05, 0.05, steel)
  const slope = (z0, y0, z1, y1, style, half = 1.25) =>
    s.quad([-half, y0, z0], [half, y0, z0], [half, y1, z1], [-half, y1, z1], style)
  for (let i = 1; i < cabProfile.length; i++)
    slope(cabProfile[i - 1][0], cabProfile[i - 1][2], cabProfile[i][0], cabProfile[i][2], red)
  slope(-4.075, 1.66, -3.84, 2.56, window, 1.12)
  slope(-4.1, 0.55, -4.1, 1.45, red)
  s.box(0, 1.02, -4.13, 1.2, 0.36, 0.04, dark)
  s.box(0, 0.6, -4.2, 2.5, 0.3, 0.3, white)
  s.box(0, 1.28, -4.13, 2.1, 0.05, 0.05, { color: chrome, shine: 0.6 })
  s.box(0, 1.8, 1.04, 2.5, 2.14, 6.14, red)
  s.box(0, 2.94, 1.04, 2.5, 0.14, 6.14, white)
  s.box(0, 0.62, 0.2, 2.1, 0.4, 7.4, dark)
  s.box(0, 1.7, 4.12, 1.9, 1.5, 0.03, steel)
  s.box(0, 0.64, 4.18, 2.44, 0.24, 0.16, white)
  s.box(0, 2.95, -3, 1.9, 0.12, 0.34, dark)
  s.box(0, 3.14, -1.65, 0.3, 0.5, 0.3, { color: 0xc9332a, shine: 0.2 })
  s.box(0, 3.42, -1.95, 0.11, 0.11, 0.8, steel, 0.1)
  return { parts: s.parts, spec, frame }
}
