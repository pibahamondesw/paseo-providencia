import { clamp, lerp } from './drive.js'

const ink = 0x101216,
  trim = 0x1d2025,
  glass = 0x141d25,
  chrome = 0xc9ced4,
  rubber = 0x131417,
  plate = 0xf4f2e8,
  alloy = 0xb4bac1,
  housing = 0x1b2027

export const lamp = { head: 2, tail: 3, right: 4, left: 5, running: 6 }

const heights = [0, 0.07, 0.17, 0.3, 0.44, 0.57, 0.68, 0.74, 0.83, 0.91, 0.965, 1]
const profiles = {
  side: [-0.085, -0.024, -0.03, -0.052, -0.04, -0.014, 0.006, 0.012, -0.006, -0.03, -0.062, -0.115],
  nose: [-0.12, -0.03, 0, 0.004, 0, -0.008, -0.018, -0.028, -0.052, -0.1, -0.16, -0.25],
  tail: [-0.12, -0.04, 0, 0, -0.018, -0.032, -0.034, -0.03, -0.034, -0.05, -0.07, -0.105],
}
const sample = (list, v) => {
  let i = 1
  while (i < heights.length - 1 && v > heights[i]) i++
  return lerp(list[i - 1], list[i], clamp((v - heights[i - 1]) / (heights[i] - heights[i - 1]), 0, 1))
}

const roundness = 0.6
const arcSteps = 9
const angleAt = (x) => Math.asin(clamp(x, 0, 1) ** (1 / roundness)) / (Math.PI / 2)

function outline(spec, frame) {
  const { front, half, wheel, axleFront, axleRear, doorFront, doorSplit, doorRear } = frame
  const rear = -front
  const reach = wheel + 0.06
  const noseDepth = Math.min(0.6, axleFront - reach - front - 0.02),
    tailDepth = Math.min(0.46, rear - axleRear - reach - 0.02)
  const arc = (end) =>
    Array.from({ length: arcSteps }, (_, i) => {
      const angle = (i / (arcSteps - 1)) * (Math.PI / 2)
      const x = Math.sin(angle) ** roundness,
        inward = 1 - Math.max(0, Math.cos(angle)) ** roundness
      const depth = end < 0 ? noseDepth : tailDepth
      const blend = x ** 9
      return { x: half * 0.985 * x, z: end * (rear - depth * inward), nx: blend, nz: end * (1 - blend), end, bow: (1 - x * x) * 0.03 * end }
    })
  const stops = new Set([doorFront, doorSplit, doorRear])
  for (const axle of [axleFront, axleRear]) {
    stops.add(axle - reach - 0.002).add(axle + reach + 0.002)
    for (let k = 0; k <= 8; k++) stops.add(axle - (reach - 0.001) * Math.cos((k * Math.PI) / 8))
  }
  const from = front + noseDepth,
    to = rear - tailDepth
  for (let z = from + 0.3; z < to - 0.2; z += 0.3) if ([...stops].every((stop) => Math.abs(stop - z) > 0.12)) stops.add(z)
  const sides = [...stops]
    .filter((z) => z > from + 0.004 && z < to - 0.004)
    .sort((a, b) => a - b)
    .map((z) => ({ x: half * (1 - 0.015 * Math.abs(z / rear) ** 3), z, nx: 1, nz: 0, end: 0, bow: 0 }))
  const nose = arc(-1),
    tail = arc(1).reverse()
  for (const c of [...nose, ...tail]) c.z += c.bow
  return { columns: [...nose, ...sides, ...tail], reach, firstSide: arcSteps, lastSide: arcSteps + sides.length - 1 }
}

export function bodyShape(spec, frame) {
  const { front, along, clear, belt, nose, wheel, axleFront, axleRear, doorRear } = frame
  const { columns, reach } = outline(spec, frame)
  const cowl = along(spec.cowl),
    tail = along(spec.tail),
    rear = -front
  const deck = spec.pickup ? belt - 0.02 : belt * (1 + (spec.rise ?? (spec.deck === 1 ? 0.055 : 0.05)))
  const topAt = (z) => {
    if (z < cowl) return lerp(nose, belt, clamp((z - front) / (cowl - front), 0, 1) ** 0.62)
    if (spec.pickup) return z > doorRear + 0.05 ? deck : belt + 0.01
    return lerp(belt, deck, clamp((z - cowl) / (Math.min(tail, rear - 0.2) - cowl), 0, 1))
  }
  const bottomAt = (z) => clear + 0.05 * clamp((Math.abs(z) - rear + 0.5) / 0.5, 0, 1)
  const archAt = (z) => {
    for (const axle of [axleFront, axleRear]) {
      const d = Math.abs(z - axle)
      if (d < reach) return wheel + Math.sqrt(reach * reach - d * d)
    }
    return 0
  }
  function pointAt(c, v) {
    const i = clamp(Math.floor(c), 0, columns.length - 2),
      f = c - i
    const mix = (name) => lerp(columns[i][name], columns[i + 1][name], f)
    const x = mix('x'),
      z = mix('z'),
      nx = mix('nx'),
      nz = mix('nz')
    const end = z < 0 ? profiles.nose : profiles.tail
    const inset = Math.abs(nz) * sample(end, v) + (1 - Math.abs(nz)) * sample(profiles.side, v)
    const arch = archAt(z)
    const y = Math.max(lerp(bottomAt(z), topAt(z), v), arch)
    const flare = arch && y < arch + 0.14 ? 0.034 * (1 - (y - arch) / 0.14) ** 0.7 : 0
    return [Math.max(0, x + Math.max(0.35, nx) * inset * (x > 0.02 ? 1 : 0) + flare), y, z + nz * inset]
  }
  const columnFor = (z) => {
    let i = arcSteps
    while (i < columns.length - arcSteps && columns[i].z < z) i++
    const a = columns[i - 1],
      b = columns[i]
    return i - 1 + clamp((z - a.z) / (b.z - a.z || 1), 0, 1)
  }
  return {
    columns,
    pointAt,
    columnFor,
    topAt,
    heightAt: (z, y) => clamp((y - bottomAt(z)) / (topAt(z) - bottomAt(z)), 0, 1),
    noseColumn: (x) => angleAt(x) * (arcSteps - 1),
    tailColumn: (x) => columns.length - 1 - angleAt(x) * (arcSteps - 1),
  }
}

function decals(s, shape) {
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
  return function decal(side, from, to, low, high, style, { out = 0.006, across = 2, up = 3 } = {}) {
    const lowAt = typeof low === 'function' ? low : () => low,
      highAt = typeof high === 'function' ? high : () => high
    const joints = Array.from({ length: Math.max(0, Math.floor(Math.max(from, to)) - Math.ceil(Math.min(from, to)) + 1) }, (_, i) => (Math.ceil(Math.min(from, to)) + i - from) / (to - from))
    const steps = [...Array.from({ length: across + 1 }, (_, i) => i / across), ...joints].sort((a, b) => a - b).filter((f, i, all) => !i || f - all[i - 1] > 0.004)
    const rows = steps.map((f) => {
      const c = lerp(from, to, f)
      return Array.from({ length: up + 1 }, (_, j) => {
        const v = lerp(lowAt(f), highAt(f), j / up)
        const p = shape.pointAt(c, v)
        const a = shape.pointAt(c + 0.05, v),
          b = shape.pointAt(c - 0.05, v),
          t = shape.pointAt(c, Math.min(1, v + 0.02)),
          d = shape.pointAt(c, Math.max(0, v - 0.02))
        const n = cross(
          t.map((value, k) => value - d[k]),
          a.map((value, k) => value - b[k]),
        )
        const size = Math.hypot(...n) || 1
        return p.map((value, k) => (value + (n[k] / size) * out) * (k === 0 ? side : 1))
      })
    })
    const flipped = side < 0 !== from > to
    s.grid(rows, () => style, flipped)
  }
}

const bandOf = (v) => (v < 0.07 ? 0 : v < 0.3 ? 1 : v < 0.44 ? 2 : v < 0.68 ? 3 : 4)

function shell(s, spec, frame, livery, shape) {
  const { along, front, doorFront, doorSplit, doorRear } = frame
  const { columns, pointAt } = shape
  const cowl = along(spec.cowl),
    tail = along(spec.tail)
  const paint = { color: 0xffffff, paint: 1, shine: 0.2 }
  const coat = (band, z, side) => {
    const custom = livery?.({ z, band, side, start: front, end: -front, cowl, tail, doorFront, doorSplit, doorRear })
    return custom === undefined ? paint : { color: custom, shine: 0.2 }
  }
  const middle = (i) => (columns[i].z + columns[i + 1].z) / 2
  for (const side of [1, -1]) {
    const rows = columns.map((_, i) => heights.map((v) => pointAt(i, v)).map(([x, y, z]) => [x * side, y, z]))
    s.grid(
      rows,
      (i, j) => {
        const z = middle(i),
          v = (heights[j] + heights[j + 1]) / 2
        const inDoor = z > doorFront && z < doorRear && j > 0
        const part = inDoor ? `door ${side > 0 ? 'right' : 'left'} ${z < doorSplit ? 'front' : 'rear'}` : 'body'
        if (j === 0 || (spec.cladding && j < 3)) return { color: trim, shine: 0.06, part }
        return { ...coat(bandOf(v), z, side), part }
      },
      side < 0,
    )
  }
  const spans = [-1, -0.92, -0.62, -0.3, 0, 0.3, 0.62, 0.92, 1]
  const crown = (u, z) => (z < cowl ? 0.034 : 0.012) * (1 - u ** 4) + (z < cowl && Math.abs(Math.abs(u) - 0.62) < 0.01 ? 0.012 : 0)
  const rimFront = pointAt(0, 1)[2],
    rimRear = pointAt(columns.length - 1, 1)[2]
  const lid = columns.map((_, i) => {
    const [x, y, z] = pointAt(i, 1)
    return spans.map((u) => [u * x, y + crown(u, z) * clamp((z - rimFront) / 0.75, 0, 1) * clamp((rimRear - z) / 0.4, 0, 1), z])
  })
  s.grid(
    lid,
    (i, j) => {
      const z = middle(i)
      if (spec.pickup && z > doorRear + 0.12 && z < -front - 0.12 && j > 0 && j < spans.length - 2) return { color: ink, shine: 0.02, flat: true }
      return coat(6, z, 0)
    },
    true,
  )
  s.box(0, lerp(frame.clear, frame.nose, 0.45), 0, frame.half * 1.42, (frame.nose - frame.clear) * 0.7, spec.length * 0.84, { color: 0x08090b, shine: 0 })
}

function cabin(s, spec, frame, livery, { topAt }) {
  const { along, half, belt, height, doorSplit, doorRear } = frame
  const zc = along(spec.cowl) - 0.02,
    zr0 = along(spec.crest),
    zr1 = along(spec.fall),
    zt = along(spec.tail)
  const levels = [0, 0.055, 0.35, 0.65, 0.9, 0.95, 1]
  const roofWidth = spec.upright ? 0.93 : spec.square ? 0.77 : 0.735
  const sweep = (v) => v ** 1.12
  const ring = (v) => {
    const top = v > 0.94
    const x = half * lerp(0.93, roofWidth, v ** 1.3) - (top ? (v - 0.94) * 0.5 : 0)
    const lead = Math.sin(Math.PI * v) * 0.05
    const a = lerp(zc, zr0, sweep(v)) - lead + (top ? (v - 0.94) * 0.9 : 0),
      b = lerp(zt, zr1, sweep(v)) + lead * 0.8 - (top ? (v - 0.94) * 0.6 : 0)
    return { x, a, b }
  }
  const roofLine = (z) => {
    const t = clamp((z - zr0) / (zr1 - zr0), 0, 1)
    return height - 0.055 - (spec.upright || spec.blind ? 0.01 : (spec.droop ?? 0.085)) * clamp((t - 0.25) / 0.75, 0, 1) ** 1.5
  }
  const facesFront = [0, 0.3, 0.6, 0.84, 0.95],
    facesRear = [0.95, 0.84, 0.6, 0.3, 0]
  const loop = (v) => {
    const { x, a, b } = ring(v)
    const y = (z) => lerp((spec.upright || spec.pickup ? belt : topAt(Math.max(zc + 0.05, z))) - 0.02, roofLine(z), v)
    const bow = (u) => 0.12 * (1 - u * u)
    const pillar = 0.07
    const quarter = clamp(doorRear, doorSplit + 0.12, b - 0.2)
    const stops = [
      a + 0.02,
      a + pillar + 0.02,
      Math.max(a + pillar + 0.04, doorSplit - 0.04),
      Math.max(a + pillar + 0.05, doorSplit + 0.04),
      quarter - 0.03,
      quarter + 0.02,
      spec.upright ? b - 0.13 : clamp(quarter + lerp(spec.quarter ?? 0.34, 0.1, v), quarter + 0.04, b - 0.13),
      b - 0.02,
    ]
    const points = [
      ...facesFront.map((u) => [u * x, a - bow(u) + 0.02]),
      ...stops.map((z) => [x, z]),
      ...facesRear.map((u) => [u * x, b + bow(u) * 0.7 - 0.02]),
    ]
    return points.map(([px, z]) => [px, y(clamp(z, a, b)), z])
  }
  const loops = levels.map(loop)
  const count = loops[0].length
  const glazed = (j) => j >= 1 && j <= 3
  const roofPaint = (zone) => {
    const color = livery?.({ zone })
    if (color !== undefined) return { color, shine: 0.2 }
    return zone === 'roof' && spec.blackRoof ? { color: ink, shine: 0.35 } : { color: 0xffffff, paint: 1, shine: 0.2 }
  }
  const sideStart = facesFront.length,
    rearStart = sideStart + 8
  const spacious = zt - doorRear > 0.5 && !spec.pickup
  for (const side of [1, -1]) {
    const word = side > 0 ? 'right' : 'left'
    const rows = Array.from({ length: count }, (_, i) => loops.map((points) => [points[i][0] * side, points[i][1], points[i][2]]))
    s.grid(
      rows,
      (i, j) => {
        const pane = (part) => ({ color: glass, shine: 0.4, part: 'glass ' + part })
        const black = { color: ink, shine: 0.3, part: 'body' }
        if (i < facesFront.length - 1) return glazed(j) ? pane('body') : j === 0 ? black : roofPaint('header')
        if (i >= rearStart) return glazed(j) && !spec.upright ? pane('body') : roofPaint('hatch')
        const k = i - sideStart
        const door = k < 3 ? `door ${word} front` : `door ${word} rear`
        if (k < 1 || k >= 6) return roofPaint('pillar')
        if (j === 0) return { ...black, part: spec.blind && k > 2 ? 'body' : door }
        if (j >= 4) return j === 4 && !(spec.blind && k > 2) ? { ...black, part: k > 4 ? 'body' : door } : { ...roofPaint(j === 5 ? 'pillar' : 'roof'), part: 'body' }
        if (k === 1) return pane(door)
        if (spec.blind) return roofPaint('pillar')
        if (k === 2 || k === 4) return black
        if (k === 3) return pane(door)
        return spacious ? pane('body') : roofPaint('pillar')
      },
      side < 0,
    )
  }
  const spans = [-1, -0.7, -0.35, 0, 0.35, 0.7, 1]
  const rim = loops.at(-1)
  s.grid(
    rim.map(([x, y, z]) => spans.map((u) => [u * x, y + 0.05 * (1 - u * u) * clamp(x / 0.3, 0, 1), z])),
    () => roofPaint('roof'),
    true,
  )
  const ridgeAt = (z) => roofLine(z) + 0.05
  const fallAway = (from, to) => Math.atan2(ridgeAt(from) - ridgeAt(to), to - from)
  if (spec.rails)
    for (const side of [-1, 1])
      for (let k = 0; k < 3; k++) {
        const from = lerp(zr0, zr1, 0.08 + k * 0.28),
          to = lerp(zr0, zr1, 0.08 + (k + 1) * 0.28)
        s.box(side * (ring(1).x - 0.05), (ridgeAt(from) + ridgeAt(to)) / 2 - 0.01, (from + to) / 2, 0.04, 0.045, to - from + 0.01, { color: spec.rails, shine: 0.3 }, fallAway(from, to))
      }
  if (!spec.upright && !spec.square && !spec.pickup) {
    s.box(0, ridgeAt(zr1 - 0.2) + 0.025, zr1 - 0.2, 0.03, 0.06, 0.13, { color: ink, shine: 0.2 }, 0.35)
    if (spec.deck === 1) s.box(0, roofLine(zr1) + 0.004, zr1 + 0.05, half * roofWidth * 1.8, 0.035, 0.2, { ...roofPaint('roof') }, 0.2)
  }
}

const grilles = {
  slim: { upper: [0.5, 0.6, 0.69], lower: [0.62, 0.1, 0.29] },
  wide: { upper: [0.6, 0.5, 0.7], lower: [0.7, 0.09, 0.27], bars: 2 },
  hexagon: { upper: [0.5, 0.36, 0.72], lower: [0.72, 0.09, 0.22], bars: 4 },
  split: { upper: [0.56, 0.42, 0.72], lower: [0.7, 0.09, 0.26], bars: 1, chrome: true },
  low: { upper: [0.42, 0.62, 0.7], lower: [0.76, 0.1, 0.38], bars: 2 },
  closed: { lower: [0.7, 0.09, 0.24] },
}

function face(s, spec, shape, decal) {
  const { noseColumn } = shape
  const dark = { color: 0x0c0e11, shine: 0.05 }
  const { upper, lower, bars = 0, chrome: bright } = grilles[spec.grille]
  const eyes = spec.eyes ?? [0.5, 0.6, 0.76]
  for (const side of [1, -1]) {
    const strip = (x, low, high, style, out) => decal(side, noseColumn(0), noseColumn(x), low, high, style, { out })
    if (upper) {
      const [x, low, high] = upper
      strip(x, (f) => low + 0.05 * f ** 3, (f) => high - 0.02 * f ** 3, dark, 0.008)
      for (let n = 1; n <= bars; n++) {
        const v = lerp(low, high, n / (bars + 1))
        strip(x * 0.93, v - 0.008, v + 0.008, { color: bright ? chrome : 0x4a5058, shine: 0.5 }, 0.014)
      }
    }
    const [x, low, high] = lower
    strip(x, low, (f) => high - 0.05 * f ** 2, dark, 0.008)
    decal(side, noseColumn(x + 0.1), noseColumn(0.97), 0.14, 0.3, { color: trim, shine: 0.2 }, { out: 0.009 })
    decal(side, noseColumn(x + 0.16), noseColumn(0.93), 0.215, 0.25, { color: 0xe9eef2, paint: lamp.running, shine: 0.5 }, { out: 0.013 })
    const [inner, bottom, top] = eyes
    const slant = (f) => bottom + 0.035 * f,
      crest = (f) => top + 0.03 * f
    decal(side, noseColumn(inner), noseColumn(1) + 0.9, slant, crest, { color: housing, shine: 0.28 }, { out: 0.01, across: 7 })
    const within = (f) => lerp(noseColumn(inner), noseColumn(1) + 0.9, f)
    for (const f of [0.12, 0.36]) decal(side, within(f), within(f + 0.18), (g) => slant(f) + 0.02, (g) => crest(f) - 0.035, { color: 0xf3f6f8, paint: lamp.head, shine: 0.7 }, { out: 0.014, across: 2 })
    decal(side, within(0.04), within(0.84), (f) => crest(f) - 0.026, (f) => crest(f) - 0.008, { color: 0xf5f8fb, paint: lamp.running, shine: 0.6 }, { out: 0.016, across: 6 })
    decal(side, within(0.62), within(0.9), (f) => slant(0.7) + 0.012, (f) => slant(0.7) + 0.05, { color: 0xd98b3a, paint: side > 0 ? lamp.right : lamp.left, shine: 0.5 }, { out: 0.015, across: 3 })
    if (spec.lightBar) strip(inner, top - 0.012, top + 0.008, { color: 0xf5f8fb, paint: lamp.running, shine: 0.6 }, 0.012)
    strip(0.075, 0.6, 0.665, { color: chrome, shine: 0.7 }, 0.02)
    strip(0.2, 0.33, 0.43, { color: plate, shine: 0.05 }, 0.018)
  }
}

function back(s, spec, shape, decal) {
  const { tailColumn } = shape
  const red = { color: 0x9c1420, paint: lamp.tail, shine: 0.6 }
  const [inner, low, high] = spec.tails ?? (spec.pickup || spec.blind ? [0.86, 0.5, 0.86] : [0.55, 0.66, 0.8])
  for (const side of [1, -1]) {
    const strip = (x, a, b, style, out) => decal(side, tailColumn(0), tailColumn(x), a, b, style, { out })
    const outer = tailColumn(1) - 0.7
    decal(side, tailColumn(inner), outer, (f) => low + 0.02 * f, (f) => high + 0.02 * f, { color: 0x3a0d12, shine: 0.3 }, { out: 0.01, across: 7 })
    const within = (f) => lerp(tailColumn(inner), outer, f)
    decal(side, within(0.05), within(0.94), high - 0.05, high + 0.004, red, { out: 0.015, across: 6 })
    decal(side, within(0.5), within(0.94), low + 0.02, high - 0.055, red, { out: 0.014, across: 4 })
    decal(side, within(0.08), within(0.46), low + 0.02, high - 0.06, { color: 0xc77a35, paint: side > 0 ? lamp.right : lamp.left, shine: 0.5 }, { out: 0.014, across: 3 })
    if (spec.tailBar) strip(inner + 0.01, high - 0.035, high, red, 0.013)
    strip(0.72, 0.08, 0.27, { color: trim, shine: 0.1 }, 0.008)
    decal(side, tailColumn(0.5), tailColumn(0.64), 0.115, 0.165, { color: chrome, shine: 0.5 }, { out: 0.014 })
    decal(side, tailColumn(0.78), tailColumn(0.93), 0.215, 0.25, { color: 0x8a1520, shine: 0.4 }, { out: 0.011 })
    strip(0.22, 0.45, 0.56, { color: plate, shine: 0.05 }, 0.014)
    strip(0.07, 0.7, 0.76, { color: chrome, shine: 0.7 }, 0.012)
  }
}

function flanks(s, spec, frame, shape, decal) {
  const { half, belt, doorFront, doorSplit, doorRear } = frame
  const { columnFor, heightAt } = shape
  const seam = { color: 0x0a0b0d, shine: 0 }
  const cuts = [doorFront, ...(doorSplit === doorRear ? [] : [doorSplit]), doorRear]
  for (const side of [1, -1]) {
    const word = side > 0 ? 'right' : 'left'
    for (const z of cuts) decal(side, columnFor(z - 0.006), columnFor(z + 0.006), 0.1, 0.985, seam, { out: 0.003, across: 1, up: 6 })
    decal(side, columnFor(doorFront), columnFor(doorRear), 0.1, 0.115, seam, { out: 0.003, across: 5 })
    for (const [z, row] of [
      [doorSplit - 0.17, 'front'],
      ...(doorSplit === doorRear ? [] : [[doorRear - 0.17, 'rear']]),
    ]) {
      const v = heightAt(z, belt - 0.15)
      decal(side, columnFor(z - 0.09), columnFor(z + 0.09), v - 0.02, v + 0.02, { color: 0xffffff, paint: 1, shine: 0.4, part: `door ${word} ${row}` }, { out: 0.032, across: 2 })
      decal(side, columnFor(z - 0.08), columnFor(z + 0.08), v - 0.032, v - 0.012, seam, { out: 0.006, across: 2 })
    }
    const mirror = { part: `door ${word} front` }
    const z = doorFront + 0.2
    s.box(side * (half + 0.075), belt + 0.085, z, 0.19, 0.125, 0.085, { ...mirror, color: 0xffffff, paint: 1, shine: 0.25 }, -0.12)
    s.box(side * (half + 0.075), belt + 0.082, z + 0.044, 0.165, 0.1, 0.012, { ...mirror, color: 0x5d6a72, shine: 0.8 }, -0.12)
    s.box(side * (half - 0.03), belt + 0.03, z, 0.13, 0.03, 0.06, { ...mirror, color: ink, shine: 0.2 })
    s.box(side * (half + 0.075), belt + 0.09, z - 0.047, 0.13, 0.016, 0.012, { ...mirror, color: 0xd98b3a, paint: side > 0 ? lamp.right : lamp.left, shine: 0.4 })
  }
}

function wheels(s, spec, frame) {
  const { half, wheel, axleFront, axleRear } = frame
  for (const side of [-1, 1]) for (const z of [axleFront, axleRear]) s.wheel(side * (half - 0.1), wheel, z, wheel, 0.21, side, z === axleFront, spokes[spec.rims ?? 'twin'])
}

function arches(s, { wheel, axleFront, axleRear, clear }, { pointAt, columnFor, heightAt }) {
  const inner = wheel + 0.05,
    broad = 0.075
  for (const side of [1, -1])
    for (const axle of [axleFront, axleRear]) {
      const rows = []
      for (let k = 0; k <= 14; k++) {
        const angle = lerp(-0.18, Math.PI + 0.18, k / 14)
        rows.push(
          [0, 0.5, 1].map((f) => {
            const r = inner + broad * f
            const z = axle - r * Math.cos(angle),
              y = Math.max(clear + 0.03, wheel + r * Math.sin(angle))
            const x = pointAt(columnFor(z), heightAt(z, y))[0]
            return [side * (x + (f === 1 ? 0.004 : 0.02)), y, z]
          }),
        )
      }
      s.grid(rows, () => ({ color: trim, shine: 0.06 }), side < 0)
    }
}

const spokes = {
  twin: { count: 5, width: 0.16, gap: 0.2, tone: alloy, rubber },
  turbine: { count: 9, width: 0.13, gap: 0, tone: 0xa7aeb6, rubber },
  dark: { count: 5, width: 0.2, gap: 0.26, tone: 0x565c63, rubber },
  steel: { count: 12, width: 0.24, gap: 0, tone: 0x9298a0, rubber },
}

export function coachwork(s, spec, frame, livery) {
  const shape = bodyShape(spec, frame)
  const decal = decals(s, shape)
  shell(s, spec, frame, livery, shape)
  cabin(s, spec, frame, livery, shape)
  face(s, spec, shape, decal)
  back(s, spec, shape, decal)
  flanks(s, spec, frame, shape, decal)
  if (spec.cladding) arches(s, frame, shape)
  wheels(s, spec, frame)
  if (spec.upright) {
    const rear = -frame.front
    for (const side of [-1, 1]) s.box(side * frame.half * 0.4, 1.86, rear + 0.005, frame.half * 0.6, 0.62, 0.05, { color: glass, shine: 0.55 })
    s.box(0, 1.35, rear + 0.005, 0.02, 1.9, 0.05, { color: ink, shine: 0 })
  }
}
